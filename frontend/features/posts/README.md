# Feature — Posts

## Purpose
Everything around a single post: feed card, full detail page (public), compose form, share button.

## Public surface
- `<ComposeForm reference onPostCreated>` — collapsed title that expands; new fields (custom `<Select>` for matière/niveau, char counter, auto-grow textarea, AI-tease button, disabled image-upload stub, validated through `useFieldErrors` + `<FormSummary>`).
- `<PostCard post subjectMap levelMap regionMap? onUpdate onDelete?>` — feed row. Body is `<Link>`-wrapped to the detail page; actions row stays interactive. Includes 3-dot owner menu (Modifier / Supprimer), `.chip-display` chips for matière + niveau + région, disabled `Bookmark` stub, "Voir N commentaires" affordance, "J'aime · N" / "Commenter · N" with zero-counts hidden.
- `<PostDetail initialPost initialComments reference viewer>` — `viewer: Profile | null`. Renders public-page in anon mode (sign-up overlay, read-only comments, slim top bar) and full interactive view for logged-in viewers.
- `<PostDetailNotFound viewer>` / `<PostDetailError viewer>` — graceful in-chrome empty/error states the route page falls back to.
- `<ShareButton postId postTitle? compact?>` — Web Share API → clipboard → `prompt()` fallback chain. Shows "Lien copié" for 2 s.

## Data
- All components consume the shared `Post`, `Comment`, `Profile`, `Page<T>`, `ReferenceData` types from `@/types/api`.
- Composer POSTs `{ title, body, subject|null, level|null }` with `title.length ≤ 200`, `title.trim().length ≥ 3`, body non-empty.
- `PostCard` accepts maps so the parent (feed / profile) builds them once.

## Dependencies
- `@/features/comments/comments-thread` — interactive comments for logged-in viewers (the anon read-only variant is inlined in `post-detail.tsx`).
- `@/features/auth/google-button` + `signInWithGoogle` — sign-up CTA in the slim top bar and the sticky overlay.
- `@/components/ui/Select` — custom dropdown in the composer (matière / niveau).
- `@/components/ui/FieldError` + `@/hooks/useFieldErrors` — validation surface in the composer.
- `@/lib/api/client` for likes / deletes / creates; `@/lib/api/server` (in the page) for the OG-metadata fetch + initial load.
- `@/lib/utils/avatar`, `framer-motion`, `next/link`, `next/image`.

## Conventions / gotchas
- **Route lives at `app/app/posts/[id]/page.tsx`** — deliberately OUTSIDE `(shell)`. Anon viewers reach it; `app/layout.tsx` allow-lists `/app/posts/*` past the auth gate. The page exports its own `generateMetadata` so the OG tags fetch server-side (no client-side flash).
- **Dual-mode rendering**: `viewer === null` triggers anon paths everywhere (no "Retour au fil" link, no `ShareButton` interaction, no comment composer, plus a sign-up overlay). Don't add interactions without gating on `isAnon`.
- **Sign-up overlay** triggers via `IntersectionObserver` on a hidden sentinel just below the post body (~end of article). Any anon interaction with the actions row forces it open. Dismissal persists in `sessionStorage` (`pedagogia.signup-overlay.dismissed`).
- **Card click → detail**: the title/body/tags area is a single `<Link>`. Actions row is outside, so taps on like/comment/share don't double-fire navigation.
- **Zero-count hide**: render counts only when ≥ 1. Icons stay clickable regardless.
- **Title typography** is uniform `.text-h3` on the card (line-clamp-3 absorbs length variance — adaptive sizing felt fussy) and `.text-h1` on the detail hero.
- **Image upload / bookmark / who-liked / inline edit** are reserved stubs (disabled or routes-to-be) — Phase 1.5.
- Composer sends `null` (not `""`) for unset `subject` / `level`. Errors clear live as a field becomes valid; `<FormSummary>` only appears on submit attempt.
