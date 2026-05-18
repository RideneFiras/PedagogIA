# Components — UI primitives

## Purpose
Cross-cutting, dark-theme-native form/UI primitives used by every authenticated screen. Built on the design tokens defined in `frontend/app/globals.css` and `frontend/tailwind.config.ts` — they consume the existing `.input`, `.field-error`, `.form-summary`, and `[aria-invalid="true"]` selectors rather than restyling them.

## Public surface

- **`Select<T>`** (`Select.tsx`) — single-value custom dropdown that mirrors the native `<select>` API. Replaces every native `<select>` on the app side. Desktop renders an anchored popover; mobile (< 640 px) renders a framer-motion bottom-sheet with dimmed overlay — never the OS sheet. Props: `value`, `onChange`, `options: { value, label, description? }[]`, `placeholder`, `label`, `hint`, `error`, `required`, `disabled`, `searchable` (auto-on if > 8 options), `clearable` (auto-on if not required), `name` (forwarded to a hidden input for native form submit), `id`, `className`. Type-ahead works without the search box; ↑/↓/Home/End/Enter/Esc/Tab all wired; ARIA `combobox` + `listbox` + `option` roles, `aria-activedescendant` for highlight, `aria-invalid` on the trigger when `error` is set.
- **`FieldError`** (`FieldError.tsx`) — inline `<p className="field-error" role="alert">` with an `AlertCircle` icon. Renders nothing when `children` is empty so callers can pass an error string conditionally without wrapping in `{err && …}`. Accepts `id` so the related input can reference it via `aria-describedby`.
- **`FormSummary`** (`FieldError.tsx`) — top-of-form recap panel using `.form-summary`. `role="alert"` + `aria-live="assertive"` for immediate SR announcement. Renders nothing when `errors` is empty. Title is French/tutoiement: "Vérifie ces champs avant de continuer :".
- **`InviteColleagueButton`** (`InviteColleagueModal.tsx`) — frontend-only growth stub. Renders a trigger (default labelled button, or custom `children` for the sidebar nav-style variant) and opens a modal with a copyable `https://pedagogia.tn/?invite=<viewer_id>` URL + Web Share API fallback (mobile). Props: `viewerId` (required), `variant?: "outline" | "primary"`, `className?`, `children?`. Lives here because it's mounted from both the feed empty state and the sidebar. No backend wiring yet.
- **`Avatar`** (`Avatar.tsx`) — single source of truth for rendering a teacher's avatar. Prefers `profile.avatar_url` (renders via `next/image` with `object-cover` — the Supabase Storage host is whitelisted in `frontend/next.config.js` `images.remotePatterns`) and falls back to the gradient + initials `.avatar` token when null. Props: `profile: { id, full_name, avatar_url }`, `size?: number` (default 40), `className?`, `textClassName?` (default `text-sm`), `ariaHidden?` (default `true`), `priority?: boolean` (forwarded to `next/image` for above-the-fold renders like the profile hero). Always pair with a nearby visible name so `ariaHidden` can stay on. Used by feed cards, post detail, comments, profile view, sidebar UserMenu, welcome card.
- **`AvatarUpload`** (`AvatarUpload.tsx`) — round avatar with a camera overlay that opens a file picker; uploads directly to the Supabase Storage `avatars` bucket at `{userId}/avatar.{ext}` (`upsert: true`), then calls `onUploaded(publicUrl)` with a cache-busting query string. Client-side validation: MIME ∈ {jpeg, png, webp}, ≤ 5 MB raw, center-cropped + downscaled to ≤ 512×512 via canvas before upload. Renders the gradient + initials as preview when `currentUrl` is null. Inline `<FieldError>` surfaces upload errors in French. Props: `currentUrl: string | null`, `fullName: string`, `userId: string`, `onUploaded: (url: string) => void`, `size?: number` (default 96). Owner-only — never render on a public profile view.
- **`ImageUpload`** (`ImageUpload.tsx`) — multi-file composer image picker for Phase 1.5.G post attachments. Renders a row of 80×80 rounded thumbnail tiles followed by an "+ Ajouter" tile (lucide `ImagePlus`); each thumbnail has a × delete button. Controlled — parent owns the `images: UploadedImage[]` state. Uploads directly to the Supabase Storage `post-attachments` bucket at `{userId}/{postDraftId}/{position}.{ext}` (`upsert: true`). Client-side validation: MIME ∈ {jpeg, png, webp}, ≤ 5 MB raw, downscaled to ≤ 2000 px on the longest edge (aspect-preserving, not square-cropped — these are full images, not avatars), re-encoded as JPEG 0.85 (PNG passes through). Local `URL.createObjectURL` previews show while uploads run, then swap to the public URL on success; revoked on unmount. Per-file errors surfaced via `<FieldError>` in French. Props: `userId: string`, `postDraftId?: string` (auto-generated when omitted), `maxImages?: number` (default 4), `images: UploadedImage[]`, `onChange: (next: UploadedImage[]) => void`. Type: `UploadedImage = { url: string; localPreview?: string }` — `url === ""` while still uploading.

## Data
- `SelectOption<T extends string>`: `{ value: T; label: string; description?: string }`.
- `SelectProps<T>`: shape above. `value` is `T | null`; clearing emits `onChange(null)`.
- `FieldError` consumes `ReactNode` children.
- `FormSummary` consumes `errors: string[]` — typically `summary` from `useFieldErrors`.

## Dependencies
- `lucide-react` (Check, ChevronDown, X, Search, AlertCircle, Camera, Loader2).
- `framer-motion` (popover fade + mobile bottom-sheet slide).
- `frontend/app/globals.css` — `.input`, `.field-error`, `.form-summary`, `[aria-invalid="true"]`, `.avatar`, `.text-caption`, `.text-h3`.
- `frontend/lib/utils/avatar.ts` — `initials()` + `avatarGradient(seed)` for `<Avatar>` / `<AvatarUpload>` fallbacks.
- `frontend/lib/supabase/browser.ts` — `<AvatarUpload>` uploads directly via the browser Supabase client (no backend endpoint).
- `frontend/hooks/useFieldErrors.ts` — pairs naturally with these primitives; `summary` plugs straight into `FormSummary`.

## Conventions / gotchas
- The `Select` trigger reuses `.input` for visual parity. **Do not re-style the error state locally** — `[aria-invalid="true"]` on `.input` (set on the trigger via the `error` prop) already paints the red border/ring from globals.css.
- Body scroll is locked while the mobile sheet is open; restored on close.
- Option selection uses `onMouseDown` (not `onClick`) to beat the outside-click handler.
- `useIsMobile` is inlined inside `Select.tsx` to avoid spawning a new dep/file. Breakpoint matches Tailwind's `sm` (640 px).
- For native form integration, pass `name` — a hidden input mirrors `value`.
