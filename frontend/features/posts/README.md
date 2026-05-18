# Feature — Posts

## Purpose
Everything around a single post: feed card, full detail page (public), compose form, share button.

## Public surface
- `<ComposeForm reference onPostCreated>` — collapsed title that expands; custom `<Select>` for matière/niveau, char counter, auto-grow textarea, AI-tease button, live image upload via `<ImageUpload>` (1–4 images, direct-to-Supabase), validated through `useFieldErrors` + `<FormSummary>`. Generates a `draftId` per composer session so all uploads land in `{userId}/{draftId}/...` inside the `post-attachments` bucket. Three CTAs (left → right): **Annuler · Enregistrer comme brouillon · Publier**. The draft button POSTs `is_draft: true` and surfaces an inline "Brouillon enregistré" toast with a link to `/app/drafts`; `onPostCreated` is only called for published posts (drafts never enter the feed).
- `<PostCard post subjectMap levelMap regionMap? onUpdate onDelete?>` — feed row. Body is `<Link>`-wrapped to the detail page; actions row stays interactive. Includes 3-dot owner menu (Modifier / Supprimer), `.chip-display` chips for matière + niveau + région, disabled `Bookmark` stub, "Voir N commentaires" affordance, "J'aime · N" / "Commenter · N" with zero-counts hidden. Renders post attachments via the inline `<AttachmentThumbs>` helper: single image full-width (max-h-[400px], object-cover), 2+ images as a 2-col grid showing the first two with a "+N" overlay on the second when the total exceeds 2. **Defensive draft badge**: if a `post.is_draft === true` ever reaches the card (it shouldn't, because the backend filters drafts out of the public feed), a "Brouillon" pill renders top-right so the row reads correctly rather than blending in.
- `<PostDetail initialPost initialComments reference viewer>` — `viewer: Profile | null`. Renders public-page in anon mode (sign-up overlay, read-only comments, slim top bar) and full interactive view for logged-in viewers. Attachments live in a `<section id="attachments">`: a single image renders as a hero ABOVE the title (object-contain, max-h-[720px]); 2+ images render BELOW the body as a vertical stack (`gap-4`, each full-width object-contain, max-h-[720px]) so nothing gets cropped. When the viewer IS the author AND the post is a draft, a teal "Brouillon — visible uniquement par toi" banner with a [Publier] button renders above the article; the button PATCHes `is_draft: false` and refreshes the post state in place.
- `<PostDetailNotFound viewer>` / `<PostDetailError viewer>` — graceful in-chrome empty/error states the route page falls back to.
- `<ShareButton postId postTitle? compact?>` — Web Share API → clipboard → `prompt()` fallback chain. Shows "Lien copié" for 2 s.

## Data
- All components consume the shared `Post`, `Comment`, `Profile`, `Page<T>`, `ReferenceData` types from `@/types/api`. `Post.attachments: PostAttachment[]` (id / url / position).
- Composer POSTs `{ title, body, subject|null, level|null, attachment_urls: string[] }` with `title.length ≤ 200`, `title.trim().length ≥ 3`, body non-empty, attachments capped at 4.
- `PostCard` accepts maps so the parent (feed / profile) builds them once.

## Dependencies
- `@/features/comments/comments-thread` — interactive comments for logged-in viewers (the anon read-only variant is inlined in `post-detail.tsx`).
- `@/features/auth/google-button` + `signInWithGoogle` — sign-up CTA in the slim top bar and the sticky overlay.
- `@/components/ui/Select` — custom dropdown in the composer (matière / niveau).
- `@/components/ui/ImageUpload` — composer image picker (direct-to-Supabase upload, 1–4 images per post). Depends transitively on `@/lib/supabase/browser` and the `post-attachments` Storage bucket.
- `@/components/ui/FieldError` + `@/hooks/useFieldErrors` — validation surface in the composer.
- `@/lib/api/client` for likes / deletes / creates; `@/lib/api/server` (in the page) for the OG-metadata fetch + initial load.
- `@/lib/utils/avatar`, `framer-motion`, `next/link`, `next/image`. Post-attachment hostname pattern is whitelisted in `frontend/next.config.js` so `<Image>` can render bucket URLs directly.

## Conventions / gotchas
- **Route lives at `app/app/posts/[id]/page.tsx`** — deliberately OUTSIDE `(shell)`. Anon viewers reach it; `app/layout.tsx` allow-lists `/app/posts/*` past the auth gate. The page exports its own `generateMetadata` so the OG tags fetch server-side (no client-side flash).
- **Dual-mode rendering**: `viewer === null` triggers anon paths everywhere (no "Retour au fil" link, no `ShareButton` interaction, no comment composer, plus a sign-up overlay). Don't add interactions without gating on `isAnon`.
- **Sign-up overlay** triggers via `IntersectionObserver` on a hidden sentinel just below the post body (~end of article). Any anon interaction with the actions row forces it open. Dismissal persists in `sessionStorage` (`pedagogia.signup-overlay.dismissed`). The dimmed backdrop is also tap-to-dismiss (mobile sheet idiom). The Google CTA inside passes `window.location.pathname` as `next` so post-sign-in the user lands BACK on the post (not the default `/app` feed).
- **Card click → detail**: the title/body/tags area is a single `<Link>`. Actions row is outside, so taps on like/comment/share don't double-fire navigation.
- **"Voir N commentaires"** on `<PostCard>` links to `/app/posts/{id}#comments`. The detail page's comments section has `id="comments"` + `scroll-margin-top: 5rem` to clear the sticky slim top bar on anchor jumps.
- **Zero-count hide**: render counts only when ≥ 1. Icons stay clickable regardless.
- **Title typography** is uniform `.text-h3` on the card (line-clamp-3 absorbs length variance — adaptive sizing felt fussy) and `.text-h1` on the detail hero.
- **Bookmark / who-liked / inline edit** are reserved stubs (disabled or routes-to-be) — Phase 1.5. **Image upload is live** (Phase 1.5.G): composer `<ImageUpload>`, card thumbnail grid via `<AttachmentThumbs>`, detail hero / vertical stack inside `<section id="attachments">`.
- **OG image** falls back to `/logo.png` (declared as 1200×630 in metadata) until per-post images land in 1.5.G. The actual file is a 1600×522 wordmark, so social previews will letterbox it on a dark band — acceptable as a brand stamp; revisit once posts carry their own attachments.
- **Sitemap + robots** live at `app/sitemap.ts` and `app/robots.ts` (Next.js native — no `next-sitemap` package). The sitemap fetches up to 1000 public post URLs from `GET /posts` with `revalidate: 3600`, emits `/` + `/app/posts/{id}` entries, and points to itself from `/robots.txt`. Site origin comes from `NEXT_PUBLIC_SITE_URL` (defaults to `http://localhost:3010`).
- Composer sends `null` (not `""`) for unset `subject` / `level`. Errors clear live as a field becomes valid; `<FormSummary>` only appears on submit attempt.
