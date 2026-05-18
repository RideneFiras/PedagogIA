"""Thin httpx wrapper around the GitHub Models marketplace inference API.

Why GitHub Models:
  - Free for MVP testing (per-token rate-limited but $0 spend).
  - OpenAI-compatible Chat Completions API — drop-in for gpt-4o-mini,
    gpt-4o, claude-3.5-sonnet, llama-3.1-405b, etc.
  - One env-var swap (`AI_MODEL`) to change provider without redeploying.

Endpoint URL (2026 status, may drift — keep both for now):
  - Primary (Azure-hosted, used by current GitHub Models docs):
      https://models.inference.ai.azure.com/chat/completions
  - Alternate (newer, github-domain-routed):
      https://models.github.ai/inference/chat/completions
We default to the Azure URL because it's the one the official `azure-ai-inference`
client and the GitHub Models documentation both point at as of 2026-05.
Override via `AI_BASE_URL` env var if GitHub flips defaults later — no code
change required.

Auth:
  - `Authorization: Bearer ${GITHUB_TOKEN}` — fine-grained or classic PAT with
    `models:read` scope. Personal token only; never log it, never echo it.

JSON parsing strategy:
  - First attempt: pass `response_format={"type": "json_object"}` (OpenAI
    convention). GitHub Models honours it for most models.
  - Fallback: if the response body isn't strict JSON, strip a single fenced
    ```json``` block (or any first `{...}` substring) and re-parse. This
    keeps us alive on models that quietly ignore `response_format`.

Retry posture:
  - One retry on HTTP 429 / 5xx with a 2 s sleep. Anything else (4xx) raises
    immediately so the caller can refund the credit cleanly.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import time
from dataclasses import dataclass

import httpx

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Configuration — module-level so a single env read powers every call.
# ---------------------------------------------------------------------------
DEFAULT_BASE_URL = "https://models.inference.ai.azure.com/chat/completions"
DEFAULT_MODEL = "gpt-4o-mini"
REQUEST_TIMEOUT_S = 60.0  # AI generation can take 20-30s on a cold model.
RETRY_BACKOFF_S = 2.0


def _base_url() -> str:
    return os.getenv("AI_BASE_URL", DEFAULT_BASE_URL)


def _model_name() -> str:
    return os.getenv("AI_MODEL", DEFAULT_MODEL)


def _api_token() -> str | None:
    return os.getenv("GITHUB_TOKEN") or None


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------
@dataclass(frozen=True)
class GenerationResult:
    """Result of a successful generation call."""

    title: str
    body: str
    model: str
    latency_ms: int


class AiProviderError(RuntimeError):
    """Raised when the upstream provider fails or returns unparseable output.

    The service layer maps this to a 502 Bad Gateway and refunds the credit so
    the user can retry without losing a free generation.
    """


async def generate_smart_prep(system_prompt: str, user_prompt: str) -> GenerationResult:
    """Single call to the chat-completions endpoint, with one retry on 429/5xx.

    Returns `GenerationResult` on success; raises `AiProviderError` on any
    upstream / parsing failure. The caller (service layer) handles the
    credit-refund choreography.
    """
    token = _api_token()
    if not token:
        raise AiProviderError("AI provider not configured — missing GITHUB_TOKEN.")

    url = _base_url()
    model = _model_name()

    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        # OpenAI-compatible — most GitHub Models hosts honour this for gpt-4o*
        # and silently ignore it for some models, hence the fallback parser.
        "response_format": {"type": "json_object"},
        "temperature": 0.7,
        # Cap output to keep latency / token cost predictable. body ≤ 800 words
        # is comfortably under 2 000 output tokens.
        "max_tokens": 2048,
    }
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
        # GitHub Models accepts an optional `User-Agent` but does not require
        # additional headers. We do NOT send the X-GitHub-Api-Version header
        # because the inference endpoint is OpenAI-compatible, not REST-versioned.
    }

    started = time.perf_counter()

    async def _do_once(client: httpx.AsyncClient) -> httpx.Response:
        return await client.post(url, json=payload, headers=headers)

    last_exc: Exception | None = None
    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_S) as client:
        for attempt in (1, 2):
            try:
                resp = await _do_once(client)
            except httpx.HTTPError as exc:
                last_exc = exc
                logger.warning("AI provider transport error (attempt %d): %s", attempt, exc)
                if attempt == 1:
                    await asyncio.sleep(RETRY_BACKOFF_S)
                    continue
                raise AiProviderError("AI provider unreachable.") from exc

            if resp.status_code == 429 or 500 <= resp.status_code < 600:
                logger.warning(
                    "AI provider %d (attempt %d) — retrying once",
                    resp.status_code,
                    attempt,
                )
                if attempt == 1:
                    await asyncio.sleep(RETRY_BACKOFF_S)
                    continue
                raise AiProviderError(
                    f"AI provider returned {resp.status_code} after retry."
                )

            if resp.status_code != 200:
                # Definite 4xx — don't retry, don't echo the body (may contain
                # an upstream error message we'd rather not surface verbatim).
                logger.warning("AI provider %d — no retry", resp.status_code)
                raise AiProviderError(
                    f"AI provider rejected the request ({resp.status_code})."
                )

            break
        else:  # pragma: no cover — loop always returns via raise or break
            raise AiProviderError("AI provider unreachable.") from last_exc

    latency_ms = int((time.perf_counter() - started) * 1000)

    try:
        data = resp.json()
    except ValueError as exc:
        raise AiProviderError("AI provider returned non-JSON envelope.") from exc

    try:
        content: str = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise AiProviderError("AI provider response missing message content.") from exc

    title, body = _parse_payload(content)
    return GenerationResult(title=title, body=body, model=model, latency_ms=latency_ms)


# ---------------------------------------------------------------------------
# Internals — JSON parsing with fenced-block fallback.
# ---------------------------------------------------------------------------
_FENCE_RE = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.DOTALL | re.IGNORECASE)
_FIRST_OBJ_RE = re.compile(r"(\{.*\})", re.DOTALL)


def _parse_payload(content: str) -> tuple[str, str]:
    """Extract `(title, body)` from the model's text payload.

    Tries strict JSON first (when `response_format` works); falls back to a
    fenced ```json``` block; finally tries the first `{...}` substring. Raises
    `AiProviderError` if none of these yield a usable `{title, body}` shape.
    """
    candidates: list[str] = [content.strip()]

    fence_match = _FENCE_RE.search(content)
    if fence_match:
        candidates.append(fence_match.group(1))

    first_obj_match = _FIRST_OBJ_RE.search(content)
    if first_obj_match:
        candidates.append(first_obj_match.group(1))

    for raw in candidates:
        try:
            data = json.loads(raw)
        except (ValueError, TypeError):
            continue
        if not isinstance(data, dict):
            continue
        title = data.get("title")
        body = data.get("body")
        if isinstance(title, str) and isinstance(body, str) and title and body:
            return title.strip(), body.strip()

    raise AiProviderError("AI provider response was not parseable JSON {title, body}.")
