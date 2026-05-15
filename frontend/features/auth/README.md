# Feature — Auth

## Purpose
Client-side helpers for Supabase Google OAuth: sign-in trigger, sign-out, a styled Google button used on the landing.

## Public surface
- `signInWithGoogle(next: string = "/app"): Promise<void>` — kicks off the OAuth flow with `prompt: "select_account"`
- `signOut(): Promise<void>` — clears the Supabase session
- `<GoogleButton variant="primary" | "outline" | "pill" size="md" | "lg" label withIcon next>` — the official Google CTA, used in the landing nav

## Dependencies
- `@/lib/supabase/browser` — the singleton browser client
- `lucide-react` for the fallback `<LogIn>` icon when `withIcon={false}`

## Conventions / gotchas
- The auth callback route handler lives at `app/auth/callback/route.ts` (NOT under this feature folder) — it must exchange the code for a session and redirect, and it runs server-side. Keep both pieces aware of `next` param contract.
- The bearer token is attached to API calls automatically by `lib/api/client.ts` and `lib/api/server.ts` — don't hand-roll fetches.
- `signInWithGoogle` redirects via Supabase; calling code never reaches the line after.
- Errors from `signInWithOAuth` are thrown — buttons should catch + surface; never silently swallow.
