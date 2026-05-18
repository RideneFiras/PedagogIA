# Module — AI (Smart Prep)

## Purpose
Phase 2.A — first AI feature shipped E2E. Generates a Tunisian-curriculum-aligned fiche, quiz or exercices block in the composer flow. Backed by the GitHub Models marketplace (free for MVP), gated by a 5-credit-per-teacher free tier.

## Public surface

Routes (mounted at `/ai`):

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET  | `/ai/credits`     | required | Read caller's `ai_credits_remaining` — used by the modal on open. `60/min/user`. |
| POST | `/ai/smart-prep`  | required | Generate `{title, body}` from `{subject, level, chapitre, format, additional_context?}`. Returns `SmartPrepResponse`. `5/min/user`. |

### Wire shapes

```jsonc
// POST /ai/smart-prep — request
{
  "subject": "mathematiques",                // reference id, whitelisted
  "level":   "college-9",                    // reference id, whitelisted
  "chapitre": "Le théorème de Pythagore",    // 5..200 chars
  "format": "fiche",                         // 'fiche' | 'quiz' | 'exercices'
  "additional_context": "pour des élèves en difficulté"  // optional ≤500
}

// POST /ai/smart-prep — response (200)
{
  "title": "Fiche — Le théorème de Pythagore (9ème année)",
  "body":  "**Objectif**\n…",
  "credits_remaining": 4
}

// POST /ai/smart-prep — paywall (402)
{ "detail": "Crédits épuisés" }

// POST /ai/smart-prep — provider failure (502, credit refunded)
{ "detail": "La génération a échoué. Réessaie dans un instant." }
```

## Data
- `profiles.ai_credits_remaining: smallint NOT NULL DEFAULT 5` — added by `migrations/0011_ai_credits.sql`. Source of truth for the free-tier quota.
- `public.ai_generations` — append-only analytics log. RLS gates SELECT / INSERT to `auth.uid() = user_id`. No UPDATE / DELETE. Columns: `id`, `user_id`, `subject`, `level`, `chapitre`, `format`, `additional_context`, `output_title`, `output_body`, `model`, `latency_ms`, `created_at`.
- Schemas in `schemas.py`: `SmartPrepRequest`, `SmartPrepResponse`, `AiCreditInfo`. Subject + level validated against `reference.SUBJECT_IDS` / `LEVEL_IDS`.

## Dependencies
- `app.core.deps` (`require_user`, `get_db`) — auth + DB session.
- `app.modules.reference.data` — whitelist validation + slug-to-French-label lookup for the prompt template.
- `httpx` — single library call to the GitHub Models endpoint.
- Used by `profiles` (the `ProfileOut` schema surfaces `ai_credits_remaining`; frontend reads it on profile bootstrap to pre-render the credits caption).

## Conventions / gotchas
- **Decrement-FIRST credit transaction.** `_try_decrement_credit` runs an atomic `UPDATE profiles SET ai_credits_remaining = ai_credits_remaining - 1 WHERE id = :user_id AND ai_credits_remaining > 0 RETURNING ai_credits_remaining`. No row matches → 402 Payment Required. This defends against double-spend on concurrent calls. Refund (`+1`) happens only when the provider call raises `AiProviderError`.
- **Endpoint URL.** Default `https://models.inference.ai.azure.com/chat/completions` (Azure-hosted, current GitHub Models docs). Override with `AI_BASE_URL` env var if GitHub flips defaults; the newer `https://models.github.ai/inference/chat/completions` route is documented in `client.py` as the alternate.
- **Model.** Default `gpt-4o-mini` (cheap, fast, fine for the v1 prompt). Swap via `AI_MODEL` env var to `gpt-4o`, `claude-3.5-sonnet`, `llama-3.1-405b`, etc — same OpenAI-compatible body shape, no code change.
- **JSON parsing fallback.** `response_format={"type": "json_object"}` is sent on every call. For models that ignore it, `_parse_payload` walks: strict JSON → fenced ```json``` block → first `{...}` substring. Raises `AiProviderError` only when none parse.
- **Retry posture.** One retry on HTTP 429 / 5xx with `2 s` backoff. Anything else (4xx) raises immediately so the service can refund the credit cleanly. Total worst-case latency ≈ `2 × (60 s timeout)` + `2 s` sleep — bounded.
- **Analytics insert is best-effort.** A failed `ai_generations` write is swallowed (logged) — we don't want a log error to block a successful generation. The user keeps the output; we keep the credit spend.
- **`GITHUB_TOKEN` is server-only.** Never logged, never echoed to the frontend, never bundled. Generate at https://github.com/settings/tokens with the `models:read` scope.
- **Rate limit (5/min/user) is declarative.** The decorator stays in place even though `limiter.enabled = False` globally — it re-arms cleanly once the response-header injection bug in `main.py` is fixed.
- **Phase 2.B hand-off.** When textbook ingestion ships, `service.generate` is the splice point: after `user_prompt` is built and before `generate_smart_prep` is called, fetch the top-k retrieved passages (subject + level + chapitre keys) and inject them as an extra user-message block titled "EXTRAITS DU MANUEL". `prompts.py` does not need to change — the retrieved passages should look like extra context, not extra instructions.
- **Provider failure shape.** 502 (`Bad Gateway`) with French detail "La génération a échoué. Réessaie dans un instant." Credit refunded server-side; frontend's "Réessayer" button is therefore safe to wire as a plain re-submit.
