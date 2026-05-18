import { notFound } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Users as UsersIcon,
} from "lucide-react";

import { apiServer } from "@/lib/api/server";
import { ApiError } from "@/lib/api/errors";
import { Avatar } from "@/components/ui/Avatar";
import type {
  AdminUser,
  Page,
  Post,
  Profile,
  ReferenceData,
} from "@/types/api";

import { CreditTopUpForm } from "@/features/admin/CreditTopUpForm";

const MONTHS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function formatJoined(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

type RouteParams = { params: { id: string } };

/**
 * Admin user detail — Phase 2.C.
 *
 * Server-fetches:
 *   - the admin-augmented user shape (`GET /admin/users/{id}`)
 *   - the user's "public profile" shape for follower / following counts
 *   - their last 10 posts (excluding drafts — the public surface count)
 *   - the reference data to label subjects / regions
 *
 * The admin gate has already run in the parent `admin/layout.tsx`; if we
 * land here the viewer is an admin.
 */
export default async function AdminUserDetailPage({ params }: RouteParams) {
  const { id } = params;

  let user: AdminUser;
  let profile: Profile;
  let posts: Page<Post>;
  let reference: ReferenceData;

  try {
    [user, profile, posts, reference] = await Promise.all([
      apiServer<AdminUser>(`/admin/users/${id}`, { cache: "no-store" }),
      apiServer<Profile>(`/profiles/${id}`, { cache: "no-store" }),
      apiServer<Page<Post>>(
        `/posts?author_id=${encodeURIComponent(id)}&limit=10&offset=0`,
        { cache: "no-store" },
      ),
      apiServer<ReferenceData>("/reference", {
        next: { revalidate: 3600 },
      }),
    ]);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  const subjectMap = new Map(reference.subjects.map((s) => [s.id, s.label]));
  const levelMap = new Map(reference.levels.map((l) => [l.id, l.label]));
  const regionMap = new Map(reference.regions.map((r) => [r.id, r.label]));

  const regionLabel = user.region ? regionMap.get(user.region) ?? user.region : null;
  const joinedLabel = formatJoined(user.created_at);

  return (
    <div className="py-10 space-y-8">
      {/* Back link */}
      <div>
        <Link
          href="/app/admin"
          className="inline-flex items-center gap-2 text-sm text-text-muted hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.8} aria-hidden />
          Retour à la liste
        </Link>
      </div>

      {/* Header card */}
      <header className="card px-6 py-6">
        <div className="flex items-start gap-5">
          <Avatar
            profile={{
              id: user.id,
              full_name: user.full_name,
              avatar_url: user.avatar_url,
            }}
            size={88}
            priority
          />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-h1">{user.full_name}</h1>
              {user.is_admin ? (
                <span className="inline-flex items-center gap-1 chip chip-display text-primary border-primary/30">
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} aria-hidden />
                  Administrateur
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-4 flex-wrap text-caption text-text-muted">
              {user.school ? (
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
                  {user.school}
                </span>
              ) : null}
              {regionLabel ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
                  {regionLabel}
                </span>
              ) : null}
              {joinedLabel ? <span>Membre depuis {joinedLabel}</span> : null}
            </div>
            {user.subjects.length > 0 || user.levels.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {user.subjects.map((s) => (
                  <span key={`s-${s}`} className="chip chip-display">
                    {subjectMap.get(s) ?? s}
                  </span>
                ))}
                {user.levels.map((l) => (
                  <span key={`l-${l}`} className="chip chip-display">
                    {levelMap.get(l) ?? l}
                  </span>
                ))}
              </div>
            ) : null}
            {user.bio ? (
              <p className="text-body text-text pt-2 whitespace-pre-line">
                {user.bio}
              </p>
            ) : null}
            <div className="pt-3">
              <Link
                href={`/app/profile/${user.id}`}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                Voir le profil public
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Stats + top-up grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6">
        <section className="card px-5 py-5 space-y-4">
          <h2 className="text-h3">Statistiques</h2>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Stat label="Publications" value={user.post_count} />
            <Stat
              label="Abonnés"
              value={profile.followers_count ?? 0}
              icon={UsersIcon}
            />
            <Stat label="Abonnements" value={profile.following_count ?? 0} />
            <Stat
              label="Dernière activité"
              value={
                user.last_active
                  ? new Date(user.last_active).toLocaleDateString("fr-FR")
                  : "—"
              }
              isText
            />
          </dl>
        </section>

        <CreditTopUpForm
          userId={user.id}
          initialCredits={user.ai_credits_remaining}
        />
      </div>

      {/* Recent posts */}
      <section className="space-y-4">
        <h2 className="text-h3">Publications récentes</h2>
        {posts.items.length === 0 ? (
          <div className="card text-center px-6 py-10">
            <p className="text-body text-text-muted">
              Cet enseignant n&apos;a pas encore publié.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {posts.items.map((post) => (
              <li key={post.id}>
                <Link
                  href={`/app/posts/${post.id}`}
                  className="card-interactive block px-5 py-4 space-y-1"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-white">{post.title}</span>
                    {post.subject ? (
                      <span className="chip chip-display text-caption">
                        {subjectMap.get(post.subject) ?? post.subject}
                      </span>
                    ) : null}
                    {post.level ? (
                      <span className="chip chip-display text-caption">
                        {levelMap.get(post.level) ?? post.level}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-caption text-text-muted">
                    {new Date(post.created_at).toLocaleDateString("fr-FR")} ·{" "}
                    {post.likes_count} réaction
                    {post.likes_count > 1 ? "s" : ""} · {post.comments_count}{" "}
                    commentaire{post.comments_count > 1 ? "s" : ""}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  isText = false,
}: {
  label: string;
  value: number | string;
  icon?: typeof UsersIcon;
  isText?: boolean;
}) {
  return (
    <div>
      <dt className="text-caption text-text-muted flex items-center gap-1.5">
        {Icon ? <Icon className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden /> : null}
        {label}
      </dt>
      <dd
        className={
          isText
            ? "text-body text-white mt-1"
            : "text-h2 text-white mt-1 tabular-nums"
        }
      >
        {value}
      </dd>
    </div>
  );
}
