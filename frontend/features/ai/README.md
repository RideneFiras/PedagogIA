# Feature — AI (Smart Prep)

## Purpose
Phase 2.A — first AI feature shipped E2E. Anchors the composer's "Créer avec l'IA" entry point. A teacher picks `matière → niveau → chapitre → format` (+ optional context), gets back a French-language `{title, body}` they can review and publish or save as draft. Backed by `backend/app/modules/ai` (GitHub Models marketplace).

## Public surface
- `<SmartPrepModal open onClose reference onGenerated initialCredits?>` — vertical 5-section form in a centred modal:
  - Matière (`<Select>`) — required, reference subjects
  - Niveau (`<Select>`) — required, reference levels
  - Chapitre (text input) — required, 5..200 chars, char counter, warns at 90 %
  - Format (chip-radio: Fiche · Quiz · Exercices) — required, default "Fiche"
  - Contexte supplémentaire (textarea) — optional, ≤500 chars, char counter
  - Submit "Générer" → loading spinner with copy "Génération en cours… (~10-30s)" → `onGenerated(title, body)` → modal closes.
  - Below submit: caption "Il te reste X crédits gratuits" — fetched from `GET /ai/credits` on open.
  - On `credits === 0` the body flips to the `<PaywallPanel>`: friendly message + email collector + Fermer button. The email collector resolves client-side to a "Merci !" state (no backend wiring).

## Data
- Consumes the shared `ReferenceData`, `SmartPrepFormat`, `SmartPrepResponse`, `AiCreditInfo` types from `@/types/api`.
- Validation in-modal (UX layer): matière + niveau required, chapitre `≥ 5 / ≤ 200`, context `≤ 500`. Repeated server-side by `SmartPrepRequest` for defence in depth.
- POST `/ai/smart-prep` payload: `{ subject, level, chapitre, format, additional_context }`.

## Dependencies
- `@/components/ui/Select` — matière / niveau dropdowns (mobile bottom-sheet idiom inherited).
- `@/components/ui/FieldError` — inline submit error.
- `@/lib/api/client` — `api()` + `ApiError`; `ApiError.status === 402` flips the modal to the paywall state.
- `framer-motion`, `lucide-react`, React. No new deps.

## Conventions / gotchas
- **Vertical form, not steps.** At 390 px the steps idiom adds chrome (back / next / progress) for no payoff; a single scrollable card is shorter and faster.
- **Credits caption is two-state.** `null` (still loading) → "se chargent…" / `> 0` → "Il te reste X crédits" / `=== 0` → paywall body replaces the form. We never block submit on the credits read — the server is source of truth (a 402 response also flips us into paywall mode).
- **Format chip-radio uses `.chip-select` + `.chip-active`** from globals.css (CLAUDE.md §5 — do not improvise). When active the chip flips to teal background + bg-coloured label; the hint colour follows to stay legible.
- **Disabled close while submitting.** A 30-second generation must not be torn down by an accidental Esc or backdrop click — both are no-ops during `submitting`, the X icon is `disabled`, and the spinner copy reads as "in progress" so the user understands the wait.
- **Reset-on-close.** When `open` flips false, form state clears (subject / level / chapitre / format / context / error / submitting) so the next open is a clean slate. Credits are NOT reset — they're a remote read; the next open issues a fresh `GET /ai/credits`.
- **No long-running optimistic state.** Unlike the bookmark toggle, we DO NOT decrement `credits` client-side before the response — credit accounting lives on the server (decrement-first + refund-on-failure), and we read the authoritative `credits_remaining` from the success body.
- **`onGenerated` is called once on success.** The parent owns "did the user actually publish what came back?" — we don't track it here. The credit is spent the moment the call returns; if the user trashes the output and re-generates, that's a second credit spent (matches the audit-then-build owner direction in NEXT_STEPS §2.A).
- **Phase 2.B hand-off.** When textbook ingestion ships, NO frontend change is needed — the backend service splices the retrieved passages into the prompt; the wire contract here is stable.
