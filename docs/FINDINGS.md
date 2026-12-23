# Pedagog'IA — E2E Walkthrough Findings

> Running log of observations, gaps, and improvement ideas captured during the Playwright walkthrough on **2026-05-15**.
> **Nothing here gets fixed yet.** This doc feeds the upgrade plan that follows the full E2E pass.

**Audience bar (CLARIFIED 2026-05-15 per owner):** Tunisian **teachers** — **no specific age range**. Earlier "25 to 60" mention was illustrative, not a constraint. The platform serves the full teacher population: young teachers and veteran teachers both, primary and beyond. The design constraints from CLAUDE.md §1 still hold (Facebook idiom, French/tutoiement, big touch targets ≥ 44 px, mobile-first 80 % phone traffic, recognition by face, no jargon, readable type 16 px base / 22 px reading blocks). No CLAUDE.md update needed for age — the rest of §1 remains accurate.

Severity legend:
- 🔴 **blocker** — breaks the audience promise or a feature
- 🟠 **important** — visible polish gap or missing Facebook-idiom expectation
- 🟡 **nice** — refinement, copy nit, micro-interaction
- 🔵 **idea** — net-new addition worth discussing
- ⚪ **doc** — internal doc / contract drift

Tags: `[landing]` `[auth]` `[onboarding]` `[feed]` `[post]` `[profile]` `[mobile]` `[ai-placeholder]` `[a11y]` `[perf]` `[copy]` `[visual]` `[interaction]` `[trust]`

### Audit lens — what we document (per owner direction 2026-05-15)

> Teachers in our audience **judge the product by how it looks and feels** as much as by what it does. The polish bar is non-negotiable: a flagged visual is as legitimate a finding as a flagged backend bug. We document **from the biggest to the smallest thing**.

For every screen we log:

1. **Functional** — does the thing work, does it have the right fields, does the data flow correctly.
2. **Visual** — composition, hierarchy, density, color, spacing, typography, iconography, illustration, polish, "does this look trustworthy for a school-grade product".
3. **Interaction** — input choices (dropdown vs radio vs chips vs free-text), tap targets, error placement, focus order, hover/active states, mobile behaviour, animation.
4. **Copy / tone** — tutoiement vs vouvoiement, jargon, length, reassurance for the 40–60 audience.
5. **Trust / reassurance** — what's missing that would calm a non-technical 50-year-old teacher (privacy notes, social proof, "tu peux modifier après", etc.).

No improvement is too small to log. Roadmap prioritisation happens after the walkthrough — we'll be ruthless then.

---

## 1. Landing page (desktop, 1280 × 800)

Screenshots: `screenshots/01-landing-desktop-above-fold.png`, `screenshots/03-landing-desktop-full-after-scroll.png`, `screenshots/04-landing-desktop-ai-cards.png`

### What's there
- Header: logo + nav (Fonctionnalités · Technologie IA · Tarifs · Pour les écoles) + "Se connecter" CTA.
- Hero: "Gagne 3 h par jour grâce à l'IA." + sub + 4 stats (250 000 enseignants, >40 % burn-out, 15–20 h perdues/sem, 3–4 h gagnées/jour) + dual CTA (Commencer gratuitement / Demander une démo) + animated fiche mock ("Théorème de Pythagore").
- Pain section: "L'enseignant tunisien croule sous les tâches de préparation."
- **3 outils** cards:
  - **Module 1 — Smart Prep** · Préparation assistée → génère fiches/quiz/exercices, 1 h 30 → 2 min par fiche.
  - **Module 2 — Co-création** · Communauté nationale → partage/récupère ressources, likes/étoiles/commentaires. **(← this is the only module actually built today: the social feed.)**
  - **Module 3 — Zen Pro** · Bien-être enseignant → suivi du temps + ligne d'écoute + assistance juridique.
- "Une IA pensée pour l'école tunisienne" — feature grid (4 items).
- Pricing: Gratuit (0 DT) / Premium (29 DT).
- Final CTA split B2C ("Tu es enseignant ?") + B2B ("Vous êtes directeur, inspecteur ou responsable d'établissement ?").
- Footer: Produit / Ressources / Entreprise / Social columns.

### Findings

- ⚪ `[landing][ai-placeholder]` **CLAUDE.md drift on module names.** §1 of CLAUDE.md lists the three Phase 2 modules as Smart Prep / Smart Scan / Zen Pro. The landing actually ships Smart Prep / **Co-création** / Zen Pro — Smart Scan is not present, and "Co-création" (the social MVP, the only thing actually built) is positioned as a module on equal footing. Either the landing or CLAUDE.md should be the source of truth. *Owner decision: which trio?*
- 🟠 `[landing][copy]` **Hero promise vs. reality.** "Gagne 3 h par jour grâce à l'IA" sets the AI as the headline value prop. The product currently only delivers the social platform. Once a teacher signs up and lands on `/app`, there's no AI to be found. Consider either softening the hero or making the social experience the explicit first promise with AI as "à venir" — to avoid the bait-and-switch feeling. *Tied to the AI placeholder strategy we'll decide.*
- 🟡 `[landing][copy]` **Stat sourcing.** "250 000 enseignants", ">40 % burn-out", "15–20 h perdues/semaine" — no attribution. For a B2B-aimed school landing this matters. Add small "Source : …" footnotes or a `/sources` page.
- 🟡 `[landing][ai-placeholder]` Zen Pro card promises "assistance juridique en cas de litige" — that's a heavy commitment. If we're not 100 % sure we'll ship a legal hotline, soften the wording (e.g. "orientation vers des ressources juridiques").
- 🔵 `[landing]` No section showcases the **social platform itself** — there's no "voici à quoi ressemble le fil" preview. Given the social platform is what actually exists today, a single phone mockup of the feed would close the credibility gap immediately.
- 🟡 `[landing][copy]` "Demander une démo" CTA — no link target verified yet; check it routes somewhere sensible (form / mailto).
- 🟡 `[landing]` Footer has "Roadmap" link in Produit column — CLAUDE.md §5 says **no roadmap mentions on public pages**. Verify the destination; remove if it exposes the phase plan.
- 🟡 `[landing][perf]` Console: `404 /favicon.ico`. One-line fix later, but worth a real favicon (the brand wordmark icon would do).
- ⚪ `[landing]` `whileInView` reveals don't trigger on `fullPage` screenshot — confirmed the gotcha from CLAUDE.md §9. Captured both pre- and post-scroll states to document this for future reviewers.

### Visual / aesthetic critique — landing desktop
- 🟠 `[landing][visual]` **Above-the-fold composition feels half-finished.** The hero text sits on the left, the fiche mockup on the right — but the whole thing is **vertically squashed** in the top quarter of the viewport (~200 px tall hero block) and the rest of the page below the hero is one giant near-black void until the next section starts. Reads as "starter template" not "polished product". Compare to Notion, Linear, Vercel — their heroes use the full viewport height with intentional rhythm.
- 🟠 `[landing][visual]` **No real product imagery anywhere.** The only visual artefact is a tiny stylised fiche card; the rest of the page is text, text, text on a single dark navy. The 4-feature grid, the pricing, the CTA section all use the same surface card with a small icon — same shape, same color, same density. **It's monotonous.** A real teacher won't scroll past section 2.
- 🟠 `[landing][visual]` **Card iconography is generic.** The teal lucide icons used inside cards are clean but unbranded — they could be any SaaS. Pedagog'IA needs at least one "this is for me" visual cue per section (a Tunisian map silhouette, a handwritten arabic letter glyph, a worksheet thumbnail, *something*).
- 🟡 `[landing][visual]` **Single ambient teal glow at top** never repeats — feels random. Either reuse the glow as a section accent (one per major break) or remove.
- 🟡 `[landing][visual]` **All-caps "MODULE 1/2/3"** above each card adds visual noise and emphasises a hierarchy nobody needs (teachers don't care which module number Smart Prep is).
- 🟡 `[landing][visual]` **Footer is dim and undersized.** 4 columns are barely-readable muted text — for a teacher audience expecting "trustworthy school-grade institution" this reads as unfinished.

### Open questions for the owner
- Is the **AI in the post composer** ("✨ Créer avec l'IA" stub) the only AI placeholder we want inside the authenticated app for now, with the landing keeping its broader AI vision? Or do we also want a sidebar entry?
- Should Smart Scan be **removed** from CLAUDE.md to match what the landing already commits to?

---

## 2. Landing page (mobile 390 px)

Screenshots: `screenshots/06-landing-mobile-fullbody.jpeg`, `screenshots/07-landing-mobile-menu-open.jpeg`

### What's there
- Header collapses to **logo + "Se connecter" pill + hamburger** ("Ouvrir le menu" — a11y label is good).
- Hamburger drawer reveals the 4 nav items vertically (Fonctionnalités · Technologie IA · Tarifs · Pour les écoles).
- Hero stacks cleanly: title → sub → 2×2 stat grid → full-width primary CTA + outline secondary CTA → fiche mock card.
- 3 outils cards stack vertically — generous padding, comfortable tap targets.
- Pricing stacks Gratuit → Premium vertically (both full-width).
- Final CTA: B2C "Tu es enseignant ?" + B2B "Vous êtes directeur, inspecteur ou responsable d'établissement ?" stack.
- Footer: 4 columns become 2×2 grid (Produit, Ressources, Entreprise, Social).

### Findings

- 🟠 `[mobile][perf]` **33 font faces.** Playwright's `waitForFontsReady` timed out repeatedly on `page.screenshot` at 390 px — a real-world tell that the cold-start font payload is heavy. `next/font` is loading every weight (300/400/500/600/700/800, italic + roman, subsets) of both Montserrat and Inter. On a 3G/4G phone the FOIT will be visible. Trim to the weights actually used (likely 400/500/600/700 max).
- 🟠 `[copy]` **"MODULE 1 · SMART PREP" / "MODULE 2 · CO-CRÉATION" / "MODULE 3 · ZEN PRO"** card labels feel like a course catalogue, not a product. "Module" is reasonable internally, but on a public landing for non-technical teachers it reads as jargon. *Suggestion: drop the "MODULE N" prefix, keep the brand name + tagline.*
- 🟡 `[mobile]` Hero stat grid: `250 000` and `>40 %` are visually heavy while `15-20 h` and `3-4 h` are lighter — the four-up rhythm wobbles. Either equalise font sizing or pick the two highest-impact stats.
- ✅ `[mobile]` Tutoiement is respected B2C side ("Aucun outil pensé pour **toi**", "Tu es enseignant ?") — matches CLAUDE.md §5.
- ✅ `[mobile]` Vouvoiement respected B2B side ("**Vous** êtes directeur…") — matches.
- 🟡 `[mobile]` "Et si l'Intelligence Artificielle changeait la donne ?" — long, italic, mid-section. Consider tightening — feels slogan-y but reads slow.
- 🟡 `[mobile][copy]` Pricing "Premium 29 DT" — "/ mois" microcopy is small. Big touch targets matter (CLAUDE.md §1 says ≥44 px) — check the "Essayer gratuit 14 j" button height.
- 🔵 `[mobile]` The hamburger drawer is a full-page overlay — fine. But once open, there's **no visible close button** in the screenshot (need to re-click hamburger). Worth a clear ✕ for the 40–60 audience.
- 🟡 `[mobile]` "Roadmap" link in the footer (Produit column) is the same anti-pattern as desktop — CLAUDE.md §5 forbids roadmap mentions on public pages.

### Visual / aesthetic critique — landing mobile
- 🟠 `[mobile][visual]` **Hero stat grid (2×2) looks unbalanced.** Numbers wildly different in length (`250 000` vs `>40 %`) but rendered same font size, no separator, no rhythm. Either align the four to a fixed width or pick the two strongest stats and drop the others.
- 🟠 `[mobile][visual]` **Card padding is generous but the cards are visually identical.** Three product cards stacked, then four feature cards stacked — that's 7 near-identical dark rectangles. A teacher scrolling will see one card and think they've seen all of them. Vary card styling, add 1–2 illustrative thumbnails, alternate background tint per section.
- 🟠 `[mobile][visual]` **Pricing section "Premium" highlight is weak.** The popular plan should obviously pop — currently both cards share the same surface and the Premium one is barely brighter. A glow/border/badge ("Le plus populaire") would help.
- 🟡 `[mobile][visual]` **Footer collapses to 2×2 micro-text** — at 390 px the column labels (PRODUIT, RESSOURCES…) are tiny and hard to tap. Worth restacking single-column with bigger tap targets for the 40–60 audience.



## 3. Auth + onboarding

### Pre-auth observations
- ⚪ `[auth]` "Se connecter" → goes straight to Google OAuth (no in-page email/password fallback, no `/login` intermediate screen). For the 40–60 audience this is **good** — fewer choices — but means a Google account is mandatory. Worth confirming this is intentional (it appears to be).
- 🟡 `[auth]` Supabase project ID is visible in the OAuth redirect URL (`dqrmlneynrxclkrmftzy.supabase.co/auth/v1/callback`). Standard for Supabase OAuth, not a vulnerability (RLS protects data), but worth noting that the project ref is essentially public. No action.

### Onboarding observations

Screenshots: `screenshots/08-onboarding-desktop.jpeg`, `screenshots/09-onboarding-empty-validation.jpeg`

**What's there:** Logo (small, top), "Bienvenue sur Pedagog'IA" pill, big title "Présente-toi en 30 secondes.", helper paragraph, 4 fields (Ton nom complet*, Ton école, Ton gouvernorat, Tes matières*), "Continuer" button.

#### Functional findings
- 🔴 `[onboarding]` **No "Niveau enseigné" field.** The feed filters by level (CLAUDE.md §6 lists `?level=` on `/posts`) and posts carry a level. But onboarding never asks. Either levels live only on the post side (in which case fine, but then we should clarify in CLAUDE.md), or onboarding is missing a critical field.
- 🟠 `[onboarding]` **Subject list overshoots the stated audience.** CLAUDE.md §1 says "40–60-year-old Tunisian primary-school teacher", yet the chips include Philosophie, Économie et gestion, Italien, Espagnol, Allemand, Chinois — none of which exist in Tunisian primary school. Either (a) the audience is actually broader than CLAUDE.md claims and we should update CLAUDE.md, or (b) the chips should be filtered to primary-school subjects (Arabe, Français, Mathématiques, Éveil scientifique, Éducation islamique/civique/physique, Musique, Arts plastiques).
- 🟠 `[onboarding][copy]` **Helper text on "Ton école" is ambiguous.** "Le nom complet, comme il apparaît dans les documents officiels." → reads momentarily as "your full name". Should be "**Le nom complet de ton école**, comme dans les documents officiels."
- 🟠 `[onboarding][a11y]` **Validation error placement is bad.** When the user clicks "Continuer" with an empty name, the error "Ton nom doit faire au moins 2 caractères." appears as a **single block at the bottom of the form**, not inline with the field. The user has to look up and figure out which field caused it. Also: no red color, no icon, no `aria-live`. For the 40–60 audience this is a real blocker.
- 🟠 `[onboarding]` **No avatar / profile photo upload.** CLAUDE.md flags this as Phase 1.5, but per §1 ("recognition by face > by name") this is arguably the most important Phase 1.5 item to pull forward. Acceptable to skip in onboarding (add later in `/profile/edit`), but worth a "Ajouter une photo" optional field with skip.
- 🟡 `[onboarding]` **No "Bio" field.** Profile has one but onboarding doesn't ask. Probably intentional (keep onboarding short) — fine, but mark as deliberate.
- 🟡 `[onboarding][copy]` **Placeholders look like real data.** "Khadija Ben Salah", "École primaire El Manar 1" — for a tired teacher this can read as pre-filled and they may hit Continuer without realising they need to type. Use lighter placeholder color or prefix with "ex. ".
- 🟡 `[onboarding]` **"Continuer" button is small and not full-width.** ≥ 44 px height target is met but visually it floats; should be wider (form-width).
- 🟡 `[onboarding]` **No "Pourquoi ces infos ?" rationale link.** Privacy-savvy teachers may hesitate to type school name; a tiny "Pourquoi ces infos ?" expandable would calm them.
- 🟡 `[onboarding]` **No "Passer" / skip for non-required fields.** Bio and école are not starred, but it's not visually obvious you can leave them empty.

#### Visual / aesthetic critique — onboarding desktop
- 🟠 `[onboarding][visual]` **Layout is left-aligned in a narrow column on a 1280 px viewport.** Result: a massive empty teal-glow background to the left and right of the form. The form floats orphaned, not centered. Either center the column properly, or use the empty space (e.g., an illustration / reassuring imagery / "Khadija — Maths, Sfax" social-proof card on the side).
- 🟠 `[onboarding][visual]` **Title is oversized for an onboarding form.** "Présente-toi en 30 secondes." is hero-scale (~60 px) on a screen where the action is filling 4 small fields. Tone it down or pair it with an inviting illustration.
- 🟠 `[onboarding][visual]` **"Bienvenue sur Pedagog'IA" badge** is a vestigial pill that adds nothing — feels like a copy-paste from the marketing landing. Remove or make it functional ("Étape 1 sur 2").
- 🟠 `[onboarding][visual]` **No progress indicator.** "30 secondes" promises brevity, but the user has no signal of where they are. Add a one-line progress (e.g., "Étape 1/1" or "Quasi terminé !").
- 🟠 `[onboarding][visual]` **Native `<select>` for "Ton gouvernorat"** breaks the dark theme — it's an OS dropdown with default OS colors, contrasting badly with the styled inputs above. Build a custom select (same styling as `.input`).
- 🟠 `[onboarding][visual]` **Input field contrast is too low.** The dark navy field on dark navy background with a thin rgba(255,255,255,0.1) border is barely visible — the user has to hunt for where to click. Increase border opacity or add a subtle fill differentiation.
- 🟠 `[onboarding][visual]` **Subject chips have no "selected" state shown.** When none are picked the chips look interactive, but there's no visual cue that toggling them changes anything until you click. A 1-line hint or a clearly-different selected color spec (`.chip-active` exists per CLAUDE.md §5 — verify it's wired) is needed.
- 🟡 `[onboarding][visual]` **Logo orphan.** "Pedagog'IA" wordmark sits tiny and alone at the top of the form column with no header bar — feels like it forgot to load. Either give it a real header, or remove it (the title carries the brand already).
- 🟡 `[onboarding][visual]` **Validation error styling is plain text in a panel** — no icon, no red, no urgency. Looks like a system note, not a "fix this".
- 🔵 `[onboarding][idea]` **The 40–60 audience benefits from concrete reassurance** ("Tes données restent en Tunisie", "Tu pourras tout modifier après"). Currently the page is pure form, no reassurance, no warmth beyond the title.





## 4. Authenticated app — feed (`/app`)

Screenshots: `screenshots/11-feed-empty-desktop.jpeg`, `screenshots/12-feed-empty-full.jpeg`

**Owner verdict 2026-05-15:** *"I don't like the Fil page."* — Agreed. The current state reads as a settings panel, not a Facebook-like social feed. This page is the single most important screen in Phase 1 and it currently fails the audience test.

### What's there
- **Left sidebar**: tiny faded logo, two text nav items ("Fil" / "Profil"), user pill ("FT" gradient avatar + name + school), "Se déconnecter" link bottom.
- **Main column** (narrow, centered, leaves the right half of the viewport empty):
  - "Bonjour Fatma 👋" greeting
  - "Le fil" H1 + descriptive paragraph
  - Compose box (text placeholder only: "Partage une fiche, une astuce, une question…")
  - Search box ("Chercher une fiche, un mot-clé…")
  - "Filtrer le fil" panel with 3 native `<select>` dropdowns (Matière / Niveau / Région — all "toutes")
  - Empty state card: news icon + "Le fil est encore vide." + warm helper copy

### Functional findings
- ✅ Sidebar navigation works, correct items per Phase 1 (Fil + Profil + logout).
- ✅ User pill shows initials + name + school (recognition by name; face TBD in Phase 1.5).
- ✅ Empty state copy is warm and tutoiement-respecting.
- 🔴 `[feed][interaction]` **Composer is a static input, not a Facebook-pattern entry point.** No avatar inline, no inline actions (image, AI, link, mood), no opening-modal affordance. Teachers used to Facebook will not recognise this as "where I write a post".
- 🔴 `[feed][interaction]` **Filters are pre-expanded and front-loaded.** Facebook never shows three dropdowns above the feed. Filters should be collapsed by default, behind a single button ("Filtrer"), or live as horizontal pill chips above the feed.
- 🔴 `[feed][interaction]` **Three native `<select>` dropdowns** (Matière, Niveau, Région) — same inconsistency as onboarding's gouvernorat. On mobile these become OS sheets that don't match the dark theme. Use a custom dropdown OR (better) horizontal chip rows for Matière + Niveau, dropdown only for Région (because it's 24 items).
- 🟠 `[feed]` **No global search at the top** — search is buried mid-page. Facebook puts search in the header. On desktop, the search field is also visually identical to the compose field — easy to confuse.
- 🟠 `[feed]` **No notifications affordance** at all (matches Phase 1.5 plan, but a placeholder bell icon in the sidebar with "Bientôt" tooltip would set the right expectation).
- 🟠 `[feed]` **No "Inviter un collègue" / referral button.** Critical for a social platform with a cold start; teachers' biggest worry will be "qui d'autre est là".
- 🟠 `[feed]` **No bookmarks / "Mes ressources" section.** Phase 1.5 item, but the absence of a visible placeholder makes the platform feel one-dimensional.
- 🟡 `[feed]` **No way to refresh the feed** without reloading the page (no pull-to-refresh, no "Nouveaux posts" sticky button).
- 🟡 `[feed]` **Active "Fil" sidebar item has subtle highlight** (slightly lighter surface) — the cue could be much stronger (left border accent, or filled background).

### Visual / aesthetic critique
- 🔴 `[feed][visual]` **The whole right half of the desktop viewport is empty.** Content column is ~750 px wide, viewport is 1280 px — leaves a ~530 px void of pure navy on the right. Reads as "the page didn't finish loading". Either widen the column, or add a right rail (suggestions / online colleagues / saved / branded promo for AI features).
- 🔴 `[feed][visual]` **Sidebar is too sparse.** Two nav items + user pill = ~70 % empty vertical space. Either add more groups (Notifications · Messages · Sauvegardé · Communauté · Aide — even as disabled stubs), or compress the sidebar to a slim icon rail.
- 🔴 `[feed][visual]` **Logo opacity in sidebar is so low** the brand mark looks broken / loading. Bring it to full opacity, give it 16–20 px of padding around.
- 🔴 `[feed][visual]` **"Bonjour Fatma 👋" and "Le fil" stack as competing titles.** Pick one. Facebook pattern: small greeting OR section name, not both. Suggest dropping "Le fil" (the sidebar already shows it) and keeping the greeting.
- 🔴 `[feed][visual]` **Composer has no avatar in it.** Every familiar social feed (FB, LinkedIn, Twitter) shows your face in the composer. For 40–60 teachers that single visual cue is the strongest "this is my space" signal — and it's missing.
- 🟠 `[feed][visual]` **Filter card is enormous.** Title "Filtrer le fil" + icon + 3 stacked dropdowns occupies ~250 px height on a screen that has no content yet. Even with posts it would be too heavy. Collapse to a single row of pill chips.
- 🟠 `[feed][visual]` **Empty state is pushed below the fold.** The hero/compose/filter chrome eats >700 px before the "Le fil est encore vide." card appears. New users see filters instead of an invitation to act.
- 🟠 `[feed][visual]` **No illustration in the empty state.** Just an icon in a teal pill. For an empty feed this is the prime moment for warmth — a small illustration of teachers sharing, or a Tunisia map, or even a sample fake post card with "ceci est un exemple".
- 🟡 `[feed][visual]` **User-pill avatar "FT" is a basic gradient circle.** Fine as a fallback, but in CLAUDE.md §1 "recognition by face" matters — make sure Phase 1.5 photo upload is high-priority.
- 🟡 `[feed][visual]` **"Se déconnecter" at the bottom is plain text.** Usually hidden behind a user-menu in social apps. Consider moving it under a click on the user pill.

### Interaction findings
- 🟠 `[feed][interaction]` **No keyboard shortcuts** (Esc to close composer, `/` to focus search, `n` to start a new post) — fine for now, but worth a thought once feed has content.
- 🟠 `[feed][interaction]` **No skeleton loader** when feed is loading — only a static empty-state. Worth checking how it looks with slow network.
- 🟡 `[feed][interaction]` **Filters apply on change vs. submit?** Unclear from looking. Should apply optimistically with a visible "Effacer les filtres" affordance.

### Trust / reassurance
- 🟠 `[feed][trust]` **No "qui est en ligne" / "X enseignants ont rejoint cette semaine" social proof.** Critical for cold-start trust on a platform whose value depends on density.
- 🟠 `[feed][trust]` **No help / contact / FAQ link visible** in sidebar or anywhere. Teacher gets stuck → no escape valve.
- 🟡 `[feed][trust]` **No "Bienvenue Fatma, voici comment ça marche" first-time tooltip / mini-tour.** First-time users land on an empty fil with no instructions.

### AI placeholder considerations (per owner direction)
- 🔵 `[feed][ai-placeholder]` **Composer is the natural slot for "✨ Créer avec l'IA".** A secondary button in the composer ("✨ Créer avec l'IA — bientôt") would (a) stake the UX slot for the future AI flow you described (subject → module → chapitre → format → credits), (b) reinforce the landing's AI promise without lying about availability.
- 🔵 `[feed][ai-placeholder]` Sidebar could have an "✨ IA" disabled item with "Bientôt disponible" tooltip — sets expectations.

### Composer (expanded) findings

Screenshots: `screenshots/13-feed-composer-focused.jpeg`, `screenshots/14-composer-filled.jpeg`, `screenshots/15-feed-with-post.jpeg`, `screenshots/16-feed-after-publish.jpeg`

- 🔴 `[feed][composer][interaction]` **Composer expands inline rather than opening a modal or focused state.** Familiar Facebook pattern: click composer → modal with full attention. Inline expansion is fine technically but: (a) the expanded composer is half-hidden between the still-present filter card and the search field, (b) the page becomes noisy, (c) the user doesn't get a "focused" feel.
- 🔴 `[feed][composer][interaction]` **5 native `<select>`s in the full flow** (2 in composer Matière/Niveau optionnel + 3 in filters). All native, all OS-styled, all clashing with the dark theme. Cross-cutting custom dropdown component needed.
- 🔴 `[feed][composer]` **No image/file upload, no link insert, no formatting** (bold, list). For a "fiche partagée" use case, attaching even a single image (a worksheet photo) is table-stakes — and is explicitly listed for Phase 1.5.
- 🔴 `[feed][composer][ai-placeholder]` **No slot for the AI-create flow** that the owner described (subject → module → chapitre → format → save-or-post → credits). The composer needs a clear secondary entry point ("✨ Créer avec l'IA") even if disabled today, so it doesn't have to be ripped open later.
- 🔴 `[feed][composer]` **No "Save as draft" affordance.** Per owner's AI flow, the credit-consuming generation should let the user "save or post" — currently the only outcome is publish. Even without AI, drafts are common ("I'll finish this fiche tomorrow").
- 🟠 `[feed][composer][visual]` **"Annuler" is a plain text link, "Publier" is a teal pill** — visually unequal weight. Convention says destructive=text, primary=pill, which is fine — but for the 40–60 audience an "Annuler" button (outlined) is clearer than a hyperlink.
- 🟠 `[feed][composer]` **Body textarea is small** (~120 px tall). Fiches descriptions can be long. Auto-grow or make it bigger by default.
- 🟠 `[feed][composer]` **No char counter** (max length is 200 on title per the HTML — but user has no idea).
- 🟡 `[feed][composer]` **Spell-check red underlines visible** in screenshots — that's the browser default, not styled. Could be intentional (helps teachers), but harsh visually.
- 🟡 `[feed][composer]` **No "Aperçu" / preview** before publish — fine for a Twitter-style short post, but for a fiche-style content piece, a 1-second preview would calm the user.

### Post card findings (own post, just published)

Screenshot: `screenshots/16-feed-after-publish.jpeg`

- ✅ Card has avatar + name + school + relative time ("à l'instant") — good identity cluster.
- ✅ Actions row: like / comment / share — matches Facebook idiom.
- 🔴 `[feed][post-card][interaction]` **No 3-dot menu for own posts** — can't edit or delete from the card. CLAUDE.md §6 says `PATCH /posts/{id}` and `DELETE /posts/{id}` exist for "own only". So the API supports it but the UI doesn't expose it.
- 🔴 `[feed][post-card]` **No bookmark / "Enregistrer" affordance.** Phase 1.5, but absence is felt — Facebook has this prominent.
- 🟠 `[feed][post-card][visual]` **Zero-counts shown as "0"** ("❤ 0" "💬 0"). Facebook & LinkedIn hide zero counts entirely or show a tiny dot. Visually they look like clickable badges with content.
- 🟠 `[feed][post-card]` **No subject / level / region tags visible on the card** — even though the model supports them. So a teacher scanning the feed can't tell at a glance "this is Maths 5ème" or "Histoire CP". Critical for filtering trust.
- 🟠 `[feed][post-card][interaction]` **"Partager" — destination unclear** (copy link? native share? open dialog?). Verify in next click.
- 🟠 `[feed][post-card]` **Card is not clickable as a whole** to open detail — only the actions are. Standard Facebook pattern: clicking card body opens detail. Need to verify.
- 🟡 `[feed][post-card][visual]` **Title typography is big and teal** — for a 3-line title this dominates the card heavily. Consider tighter weight or smaller size when title is long.
- 🟡 `[feed][post-card][visual]` **Avatar is small** (~32 px) compared to the name beside it. For face-recognition focus (CLAUDE.md §1), bumping to 40 px would help.
- 🟡 `[feed][post-card]` **No "Voir tous les commentaires" / "Voir le post"** affordance.





## 5. Authenticated app — post detail (`/app/posts/[id]`) + comments

Screenshots: `17-post-detail-500.jpeg` (failed — page renders Next.js dev overlay only)

### 🔴 BLOCKER — post detail is completely broken

- 🔴 `[post][backend][bug]` **`GET /posts/{id}` returns 500 universally.** Confirmed via three independent probes (2026-05-15):
  1. Direct `curl http://localhost:8000/posts/<id>` → HTTP 500 "Internal Server Error".
  2. **Logged-out cold visit** (owner pasted post URL into fresh browser, not logged in) → `Request failed (500)` at `lib/api/server.ts:48` (`apiServer`).
  3. **Different logged-in account** (owner tried with a second Google account) → identical `Request failed (500)`.
  The frontend Server Component `app/app/(shell)/posts/[id]/page.tsx:23` errors out in `Promise.all`. **The single most important "social" interaction — opening a post — is broken in main, and broken the same way for every viewer state (anon, owner, other user).**
- 🔴 **Root cause (confirmed from code)**: `backend/app/modules/posts/repository.py:20-21` — `get()` uses `db.get(Post, post_id)` which does **not eagerly load** `Post.author`. Then `service.read()` at `service.py:91-95` does `if post.author is None` — that attribute access in async SQLAlchemy triggers a lazy load, which is forbidden under asyncpg and raises `MissingGreenlet`. The feed listing endpoint works because `repository.list_feed` uses a joined query with `selectinload`/`joinedload`. Same pattern needs to apply to the by-id path.
- 🟠 **Symptom for the user:** click on a post card → blank page / dev overlay in dev / generic 500 in prod. No graceful "Désolé, ce post est introuvable" fallback.
- 🟠 **No error boundary** in the post detail page to fall back to a friendly state.
- ⚪ **Test gap:** there are no tests in the repo, so this regression wasn't caught.

### What we CAN'T audit visually until the bug is fixed
- Post detail page layout (hero, body, metadata, author block).
- Comment thread (existence, indent, sort order).
- Comment composer.
- Delete-own-comment affordance.
- Edit / delete own post UI.
- Like list / "who liked this".
- Share button destination.

### Findings derivable from code-read (without rendering)
- 🔴 `[post]` Per CLAUDE.md §6, `GET /posts/{id}/comments` exists (verified 200) and returns paged comments — but there is **no UI surface for "who liked"** anywhere in the codebase. To support the owner's request "see who liked my post", the backend needs a `GET /posts/{id}/likes` endpoint (currently no such route exists) + a frontend list component (modal or inline expansion).
- 🔴 `[post]` Comments thread component is shipped in `frontend/features/comments/` but its visual quality cannot be audited until we can render the page. Add to follow-up audit list once bug is patched.
- 🟠 `[post]` Share button — code uses `posts/share-button` but destination behaviour TBD (copy link? web share API? open dialog?). Verify on next pass.



## 6. Authenticated app — profile (own + edit + public)

Screenshots: `screenshots/18-profile-own.jpeg`, `screenshots/19-profile-edit.jpeg`, `screenshots/20-profile-public.jpeg`

### Own profile (`/app/profile`)

**What's there:** Hero card (FT gradient avatar, name, "École primaire Ibn Khaldoun · Tunis", subject chips Arabe/Mathématiques/Éveil scientifique, "Modifier mon profil" outlined button) → "Tes publications" → post list.

#### Functional
- ✅ Recognises own viewing → shows "Modifier mon profil".
- 🔴 `[profile]` **No bio displayed.** Edit page has a "Ta bio" textarea (0/2000) — but the public/own profile page never shows the bio at all, even when filled. Critical "about me" gap.
- 🔴 `[profile]` **No follow / friend / message buttons** anywhere — at all (Phase 1.5).
- 🔴 `[profile][interaction]` **Subject chips look interactive but are static.** Per audience expectation: clicking "Arabe" should filter "Tes publications" to Arabic posts. Currently chips are decorative.
- 🟠 `[profile]` **No stats** — no "X publications · Y abonnés · Z j'aime reçus". Facebook always shows post count and basic counters.
- 🟠 `[profile]` **No tabs** — Facebook profile has Publications · À propos · Photos · Amis. We need at least Publications · À propos (for bio).
- 🟠 `[profile]` **Public profile (other teacher) — features we can't audit until there is a second account.** Need to verify: "Tes publications" copy change to "Publications de X" when viewed by another user. (Verify on next pass.)
- 🟠 `[profile]` **No "Partager mon profil" / "Inviter à suivre" action.** Critical Phase 1.5 growth lever.
- 🟡 `[profile]` **No "joined date".** "Membre depuis avril 2026" is a small trust cue.

#### Visual / aesthetic
- 🔴 `[profile][visual]` **Same huge empty right half** as the feed — the page hero takes ~200 px, then "Tes publications" + one card, and everything below is empty navy void. A right rail (suggestions to follow / shared subjects / community of teachers in same school or region) would close this.
- 🔴 `[profile][visual]` **No cover image / banner.** Facebook profiles have a banner — gives instant personality. Even an auto-generated gradient based on subject/school would work for now.
- 🔴 `[profile][visual]` **No real avatar** — gradient initials only (Phase 1.5 photo upload is the #1 visual upgrade per "recognition by face" rule).
- 🟠 `[profile][visual]` **Hero card is one big surface** with everything in it (avatar, name, school, region, chips, action). It's fine, but a Facebook-style two-row layout (banner + below: avatar + name + actions) feels more "complete".
- 🟠 `[profile][visual]` **"Tes publications" heading is plain** — no count beside it ("Tes publications · 1"), no underline, no filter buttons.
- 🟠 `[profile][visual]` **Subject chips are visually identical to selectable chips** elsewhere (composer/onboarding/edit). Pattern collision — same shape means different things in different contexts. Need a distinct "display chip" variant.
- 🟡 `[profile][visual]` **Avatar size (~64 px)** is medium — could be 96 or 112 for proper hero presence.

### Edit profile (`/app/profile/edit`)

**What's there:** Same form as onboarding + **bio textarea** (0/2000 char counter) + "Enregistrer" (teal) and "Annuler" (outlined) buttons.

#### Functional
- ✅ "Annuler" is a proper outlined button (better than composer's text link).
- ✅ Char counter on bio (0/2000) — small win.
- 🔴 `[profile-edit]` **No avatar photo upload.** Should at least have a placeholder slot "Ajouter une photo (bientôt)".
- 🔴 `[profile-edit]` **No "Niveau enseigné" field.** Same gap as onboarding — confirmed system-wide missing data point.
- 🟠 `[profile-edit]` **Form is the same as onboarding** — no extra fields. So either onboarding is missing fields or the edit page is. Decide which is the canonical "complete" version.
- 🟠 `[profile-edit]` **No notifications / privacy / account / delete account sections.** Currently profile edit is the ONLY settings page that exists. As the product grows we'll need separate tabs (Profil · Notifications · Confidentialité · Compte · Aide).
- 🟡 `[profile-edit]` **Helper text under "Ton école" same ambiguity** as onboarding ("Le nom complet, comme il apparaît dans les documents officiels.") — fix in both.
- 🟡 `[profile-edit]` **No "Voir mon profil public" preview button.**

#### Visual
- 🟠 `[profile-edit][visual]` Same empty right space.
- 🟠 `[profile-edit][visual]` Same native `<select>` for gouvernorat.
- 🟠 `[profile-edit][visual]` Bio textarea is large (~150 px) — fine.
- 🟡 `[profile-edit][visual]` "Modifier mon profil" title huge again.

### Public profile by ID (`/app/profile/{id}`)
Verified the page renders for own ID (correctly auto-detects and shows the edit button). **Can't audit "another teacher's profile" view without a second account** — flagged as a next-pass item.

---

## 7. Authenticated app — mobile (390 × 844)

Screenshots: `screenshots/21-feed-mobile.jpeg`

### Feed
- 🔴 `[mobile][feed]` **Header overlap.** Hamburger (☰) + logo + "FT" avatar pill sit at the top, but they overlap the "Bonjour Fatma 👋" line visually — the avatar pill drifts on top of the greeting because of insufficient top padding on the main content area.
- 🔴 `[mobile][feed]` **Composer placeholder is truncated** — "Partage une fiche, une astuce, une quest" cuts mid-word. Either shorten the placeholder for mobile or allow it to wrap to a second line.
- 🔴 `[mobile][feed]` **Same filter-chrome dominance problem as desktop, worse here.** Composer + search + filter card together eat ~700 px before the first post — that's the entire above-the-fold on a 390×844 phone. New users see filters, not content.
- 🔴 `[mobile][feed][interaction]` **No bottom tab bar.** Facebook mobile uses a fixed bottom nav (Home · Friends · Notifications · Menu). For 80 % phone traffic this is the single most expected mobile pattern and we don't have it.
- 🟠 `[mobile][feed]` **Native `<select>` filters become OS sheets on mobile** — clashing with the dark theme even worse than desktop.
- 🟠 `[mobile][feed]` **Hamburger menu's content** is the sidebar from desktop — need to verify the drawer at this viewport (didn't open it on this pass; do on next).
- 🟠 `[mobile][feed]` **No floating action button** for "Nouvelle publication" — a 56 px FAB bottom-right is the universal mobile compose entry. Currently the user has to scroll up past the filter card to find the composer.
- 🟡 `[mobile][feed]` **"Bonjour Fatma 👋" + "Le fil"** still stack as two titles, eating more vertical space than they should on a tiny screen.

### Other mobile screens
- ⚪ Onboarding mobile, profile mobile, profile-edit mobile not specifically audited this pass — likely share most issues with their desktop counterparts (narrow column, native select, no avatar upload).





## 8. Backend / API observations

### Confirmed bugs
- 🔴 **`GET /posts/{id}` returns 500.** Documented in §5. Root cause in `repository.py:20-21`. Same pattern is fine in `list_feed` (uses joined load).
- 🟡 **No backend tests at all.** `backend/pyproject.toml` declares `pytest` + `pytest-asyncio` as dev deps but there's no `tests/` directory in the repo. The 500 above would have been caught by a single test.
- 🟡 **`echo=True` on SQLAlchemy engine in dev.** Logs every query (verified during this session). Fine for local debugging but should be `echo=False` (or `echo="debug"` flag-gated) by default — currently it makes server logs near-unreadable during a normal browsing session.
- ⚪ **`python-jose` declared in deps** but `core/security.py` validates tokens via `httpx` to Supabase's `/auth/v1/user`. Either remove `python-jose` (per the suggestion in my earlier `/init` review) or document why it's kept.

### Missing endpoints needed to support upcoming UI work
- 🔴 **`GET /posts/{id}/likes`** — needed to render "Khadija et 12 autres ont aimé" (owner request).
- 🔴 **`POST /follow/{user_id}`, `DELETE /follow/{user_id}`, `GET /profiles/{id}/followers`, `GET /profiles/{id}/following`** — the follow/friend system has no backend support yet.
- 🔴 **`GET /profiles?q=` / `?subject=` / `?school=` / `?region=`** — search/discover other teachers. Currently you can only `GET /profiles/{id}` if you already know the ID. The "search for friends" the owner requested needs a list-with-filters endpoint.
- 🔴 **`POST /posts/{id}/comments/{comment_id}/like` and equivalents** — comment reactions (Phase 1.5 reactions extend beyond like, but at minimum we need comment-level likes for replies to feel responsive).
- 🟠 **`GET /me/notifications`, `POST /me/notifications/read`** — in-app notifications (Phase 1.5).
- 🟠 **`POST /uploads/avatars` / `POST /uploads/post-images`** — image uploads (Phase 1.5).
- 🟠 **`POST /posts/{id}/bookmark`, `GET /me/bookmarks`** — bookmarks (Phase 1.5).
- 🟠 **`POST /messages` + `GET /threads`** — direct messages (Phase 1.5).
- 🟠 **`POST /posts/draft`, `GET /me/drafts`** — drafts and the AI-credit "save or post" flow (Phase 2 prep).

### Data model gaps
- 🟠 **No `level` on `Profile`** — teacher's level (CP, CE1, ...) isn't stored, but feed filters by level. Either drop the level filter or capture level on profile.
- 🟠 **Bio field exists in `Profile`** but isn't surfaced on profile view (frontend gap, not backend).
- 🟠 **`Post.subject` and `Post.level` are free-string columns** (validated against whitelist) — once we have AI categories (module → chapitre), the schema will need richer taxonomy joins.
- 🟠 **No `Profile.role`** — can't tell "directeur" from "enseignant" from "inspecteur" (B2B audience exists per landing copy).
- 🟠 **No soft-delete on posts** — deleted posts are gone forever, breaking referential integrity if comments referenced them.

### Security & privacy posture (CLAUDE.md §8 compliance check)
- ✅ Backend validates JWT via `GET /auth/v1/user` (no JWT secret stored locally) — matches §8.
- ✅ All inputs are Pydantic-validated.
- ✅ Pagination capped.
- ⚪ **RLS verification not done in this audit pass** — CLAUDE.md says every table must have RLS. Worth a one-shot script to confirm in Supabase before any go-live.
- 🟡 **CORS not verified at runtime** — confirm `FRONTEND_ORIGIN` is set tightly.
- 🟡 **No rate limiting** anywhere visible — for a public API a brute-force surface exists on `/posts` and `/profiles/{id}`.

---

## 9. Cross-cutting findings

### Error/validation handling (system-wide)
- 🔴 `[a11y][visual]` **Errors are under-styled across the entire app.** Both onboarding ("Ton nom doit faire au moins 2 caractères.") and composer ("Le contenu ne peut pas être vide.") render errors as plain text in a thin panel — no red, no icon, no urgency cue. For a 25–60 audience this is a real blocker: half the users will miss the message.
- 🔴 **Error placement is inconsistent.** Onboarding dumps errors at the bottom of the whole form; composer puts them inline near the body. Pick one pattern and apply it everywhere (recommendation: inline next to the offending field + a single top-of-form summary on submit).
- 🟠 **Errors don't always clear** when the field becomes valid (observed in onboarding — "Ton nom doit faire au moins 2 caractères." stayed visible after the name was filled until Continuer was re-clicked).
- 🟠 **No `aria-live` regions for error announcements** (need to verify; if missing, screen readers don't catch error states).
- 🟠 **No success states.** Posting a fiche just collapses the composer — no "✅ Publié" toast. Saving a profile gives no confirmation either (need to verify on edit save).

### Form controls (system-wide)
- 🔴 `[interaction]` **Native `<select>` is used everywhere** (onboarding gouvernorat + composer Matière/Niveau + feed filters × 3 + edit gouvernorat). On dark theme they look broken; on mobile they become OS sheets. **One custom `<Select>` component is needed and would fix all six instances at once.**
- 🟠 **`.chip` is overloaded** — used for selectable chips (onboarding/composer), display chips (profile), and filter chips (future). Same shape, different semantics. Need at least two variants.
- 🟠 **Buttons are not consistent** across the app — composer's "Annuler" is a text link, profile-edit's "Annuler" is an outlined button. Standardise the destructive/cancel pattern.

### Typography & density
- 🟠 **Page titles are oversized** in interior pages — "Présente-toi en 30 secondes." and "Modifier mon profil" both compete with the actions below. CLAUDE.md §5 says 16 px body / 22 px reading blocks; page titles need a calibrated scale.
- 🟠 **Empty horizontal space at desktop** — every authenticated page leaves ~530 px on the right untouched. Either content column widens or a right rail appears.
- 🟡 **No clear modular scale** for headings (h1/h2/h3). The same teal title style appears at multiple sizes with no obvious system.

### Iconography & illustrations
- 🟠 **All icons are stock lucide-react.** Clean but generic — no Tunisia-specific visual cue anywhere on the platform.
- 🟠 **Zero illustrations in empty states.** Empty feed is the warmest opportunity for a small drawing of teachers; we have an icon in a pill.
- 🟠 **No favicon** — `404 /favicon.ico` is a console error on every page.

### Performance
- 🟠 `[perf]` **33 font faces loaded by `next/font`** — every weight × style × subset of Montserrat and Inter. Trim to 4–5 weights total. Visible side effect: Playwright `waitForFontsReady` timed out repeatedly during this session.
- 🟠 `[perf]` **Backend `echo=True`** floods logs.
- 🟡 `[perf]` **No image optimisation** (no images on site yet beyond logo) — when avatars/post images land, ensure `next/image` is used.

### Accessibility (partial — not a full a11y audit)
- 🟠 **Color contrast on inputs is low** (dark navy on dark navy with rgba 0.1 border).
- 🟠 **Focus rings** not visibly distinct from default browser styles — verify.
- 🟠 **No `aria-live` on error messages** — verify.
- 🟠 **Native `<select>` is accessible** by accident (it's native), but the custom replacement we're about to build must keep that.

### Copy & tone
- ✅ **Tutoiement / vouvoiement split is consistent** between B2C (tu) and B2B (vous). Good.
- 🟡 **Some helper texts are ambiguous** ("Le nom complet, comme il apparaît dans les documents officiels." under "Ton école" reads momentarily as referring to the user's name).
- 🟡 **Marketing landing uses "Module 1/2/3" labelling** for Smart Prep / Co-création / Zen Pro — jargony for the audience.
- 🟡 **"Roadmap" link in footer** — CLAUDE.md §5 says no roadmap mentions on public pages.

### Trust & social proof
- 🟠 **No "qui est sur la plateforme"** — empty community = empty feeling. Even an "X enseignants en Tunisie utilisent déjà Pedagog'IA" stat on the landing post-login would help.
- 🟠 **No "Inviter un collègue"** lever anywhere.
- 🟠 **No help / FAQ / contact** link in the authenticated app.
- 🟠 **No "Bienvenue, voici comment ça marche" first-run tour.**

### AI placeholder strategy (consolidated, per owner direction)
- The owner wants a **composer-level AI** (subject → module → chapitre → format quiz/exercises/... → save or post → credits).
- Smart Scan is **uncertain** (don't scaffold).
- Zen Pro is mentioned on the landing but no in-app surface — keep it landing-only for now.
- The landing already commits to Smart Prep / **Co-création** / Zen Pro — CLAUDE.md §1 still says Smart Prep / Smart Scan / Zen Pro. Resolve to match the landing.

Visible placeholders we should add (per owner direction "yeah I want them to be soon"):
- 🔵 **Composer**: "✨ Créer avec l'IA — bientôt disponible" secondary action.
- 🔵 **Sidebar**: "✨ Smart Prep" disabled item with tooltip.
- 🔵 **Landing**: keep current AI vision but anchor it with a "voici à quoi ressemble le fil aujourd'hui" preview so the social MVP feels real.

---

### Open product decision — post visibility model

The owner (2026-05-15) flagged a Facebook-style direction: **public posts visible to logged-out visitors, but interactions (like / comment / share) gated behind a sign-up / sign-in popup.** Worth capturing as an explicit decision before we touch the post detail page:

- 🔴 **Decision needed — post visibility tiers.** Options:
  - **A. Public only (Facebook public-page style)** — every post is world-readable; interactions require login. SEO upside. Simplest model. Matches the owner's instinct.
  - **B. Public + Friends-only** — author chooses per-post. Requires the follow system (Phase 1.5.d) shipped first.
  - **C. Public + Friends-only + Private (drafts)** — adds a "save as draft / private" tier, which doubles as the destination for the AI-generated-but-not-yet-posted output you described (composer credits flow).
- 🔴 **Logged-out post detail UX.** If we pick A (or B/C with a public default), `/app/posts/[id]` must render server-side for an anonymous viewer, showing the full post + a **"Connecte-toi pour réagir et commenter" sign-up overlay** (Facebook pattern). The 500 bug above must be fixed first — it currently blocks all viewers, not just anonymous ones.
- 🟠 **Backend implications**: `GET /posts/{id}` is already marked as **optional auth** in CLAUDE.md §6, so the API supports anon read in principle — but the bug means anon reads also crash, so we never actually exercised this path.
- 🟠 **Frontend implications**: the `(shell)/posts/[id]` route currently lives under the authenticated shell. For public posts we'd either lift the route out of `(shell)` or render the shell conditionally (no sidebar for anon, sign-in CTA in place).
- 🟠 **Search-engine indexing**: if we go A or B (public posts), we should add `next-sitemap` and OG tags to make `/app/posts/{id}` shareable on social media (link previews matter — currently no OG image, no description meta).
- 🔵 **Recommended default:** **option A** for Phase 1 (simplest, ships immediately, matches owner instinct). Add option C later (drafts) when the AI composer flow needs it. Skip B unless the follow system is needed for another reason.

### Module trio decision — DEFERRED

The owner (2026-05-15) confirmed they're **still deciding** what the Phase 2 AI feature set will be. The only **confirmed** AI feature is the **composer-level AI** (subject → module → chapitre → format → save / post → credits). Smart Scan and Smart Prep are uncertain; Zen Pro is on the landing but no in-app surface.

Action for the audit:
- ⚪ **Don't force a resolution** of the Smart Prep / Smart Scan / Co-création / Zen Pro module trio in this round. Keep the landing's current three (Smart Prep / Co-création / Zen Pro) as the public-facing story.
- ⚪ **Update CLAUDE.md §1** with one line: "the only AI feature with a confirmed UX slot is the in-composer creator (deferred build)". Don't rename the trio yet.
- 🔵 **In the upgrade pass**, add ONLY the two placeholders the owner confirmed: (a) "✨ Créer avec l'IA — bientôt" secondary button in the composer; (b) sidebar "✨ IA" disabled item with tooltip. Do not stub Smart Scan or Zen Pro anywhere in the authenticated app.

---

## 10. Items requiring CLAUDE.md or ROADMAP.md updates

- **Audience age range** — NO change needed. Owner clarified "25–60" was an example, not a range. CLAUDE.md §1 stays as-is on age (drop the specific "40–60-year-old" framing if it appears verbatim, replace with "Tunisian teachers" without an age constraint).
- **Module trio** — DEFERRED. Owner is still deciding the AI feature set. Keep CLAUDE.md §1 as-is for now; add a one-line note that the only confirmed AI UX slot is the in-composer creator.
- **Post visibility model** — DECISION NEEDED (see §5). Recommended: public-by-default with sign-up overlay for anon interactions.
- **§4 stack** mentions `python-jose` — verify or remove.
- **§6 endpoint table** should be expanded with the missing endpoints listed in §8 of this doc once we plan them in NEXT_STEPS.md.
- **§9 "module README rule"** is sound — no change.

---

## 11. Items we couldn't audit (next-pass list)

- Post detail page UX (blocked by the 500 bug).
- Comments thread rendering, sort order, delete-own.
- Public profile view by *another* teacher's account.
- Share button destination.
- Mobile hamburger drawer content at app shell.
- Onboarding/profile/edit on mobile (likely same as desktop with column constraints).
- Logout flow ("Se déconnecter" click target tested? — verify on next pass).
- Network failure / offline behaviour.
- Long-content posts (truncation, "Voir plus").
- Real-world performance metrics (CLS, LCP, TTI) — we noted font load as a tell, but no Lighthouse run yet.

