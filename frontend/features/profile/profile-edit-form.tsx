"use client";

import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, CheckCircle2, ExternalLink, Save } from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import { AvatarUpload } from "@/components/ui/AvatarUpload";
import { Select, type SelectOption } from "@/components/ui/Select";
import { FieldError, FormSummary } from "@/components/ui/FieldError";
import { useFieldErrors } from "@/hooks/useFieldErrors";
import type { Profile, ReferenceData } from "@/types/api";

type Props = {
  profile: Profile;
  reference: ReferenceData;
};

type EditFieldErrors = {
  full_name?: string;
  subjects?: string;
  submit?: string;
};

export function ProfileEditForm({ profile, reference }: Props) {
  const router = useRouter();

  const [fullName, setFullName] = useState(profile.full_name);
  const [school, setSchool] = useState(profile.school ?? "");
  const [region, setRegion] = useState<string | null>(profile.region ?? null);
  const [subjects, setSubjects] = useState<Set<string>>(
    new Set(profile.subjects),
  );
  const [levels, setLevels] = useState<Set<string>>(new Set(profile.levels));
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile.avatar_url ?? null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const fe = useFieldErrors<EditFieldErrors>();

  const subjectsFlat = useMemo(() => {
    const stageLabel: Record<string, string> = {
      primaire: "Primaire",
      college: "Collège",
      lycee: "Lycée",
    };
    return reference.subjects.map((s) => ({
      id: s.id,
      label: s.label,
      stages: s.stages.map((st) => stageLabel[st] ?? st).join(" · "),
    }));
  }, [reference.subjects]);

  const regionOptions = useMemo<SelectOption[]>(
    () => reference.regions.map((r) => ({ value: r.id, label: r.label })),
    [reference.regions],
  );

  const toggleSubject = (id: string) => {
    setSubjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      if (next.size > 0) fe.clear("subjects");
      return next;
    });
  };

  const toggleLevel = (id: string) => {
    setLevels((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onFullNameChange = (v: string) => {
    setFullName(v);
    if (v.trim().length >= 2) fe.clear("full_name");
  };

  const validate = (): boolean => {
    let ok = true;
    if (fullName.trim().length < 2) {
      fe.setError("full_name", "Ton nom doit faire au moins 2 caractères.");
      ok = false;
    } else {
      fe.clear("full_name");
    }
    if (subjects.size === 0) {
      fe.setError("subjects", "Choisis au moins une matière.");
      ok = false;
    } else {
      fe.clear("subjects");
    }
    fe.clear("submit");
    return ok;
  };

  /* Auto-hide success banner after 2.4s. Doesn't redirect — owner stays
     on the edit form so they can keep tweaking. */
  useEffect(() => {
    if (savedAt === null) return;
    const t = window.setTimeout(() => setSavedAt(null), 2400);
    return () => window.clearTimeout(t);
  }, [savedAt]);

  /* Avatar upload — PATCH immediately on success so the new photo persists
     even if the user navigates away without clicking "Enregistrer". Mirrors
     the Facebook pattern (photo update is its own commit). */
  const onAvatarUploaded = async (url: string) => {
    setAvatarUrl(url);
    try {
      await api<Profile>("/profiles/me", {
        method: "PATCH",
        auth: true,
        body: { avatar_url: url },
      });
      setSavedAt(Date.now());
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "La photo a été téléversée mais n'a pas pu être enregistrée. Réessaie.";
      fe.setError("submit", message);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitAttempted(true);

    if (!validate()) return;

    setSubmitting(true);
    try {
      await api<Profile>("/profiles/me", {
        method: "PATCH",
        auth: true,
        body: {
          full_name: fullName.trim(),
          school: school.trim() || null,
          region: region || null,
          subjects: Array.from(subjects),
          levels: Array.from(levels),
          bio: bio.trim() || null,
          avatar_url: avatarUrl,
        },
      });
      setSavedAt(Date.now());
      // Soft refresh of server data so the profile view shows the new values
      // when the user navigates back — no replace, no push.
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Une erreur est survenue. Réessaie.";
      fe.setError("submit", message);
    } finally {
      setSubmitting(false);
    }
  };

  const showSummary = submitAttempted && fe.summary.length > 0;

  return (
    <div className="glow-bg">
      <div className="max-w-[520px] mx-auto px-4 md:px-6 pt-8 md:pt-12 pb-24 md:pb-20">
        {/* Back link — small, low-noise. The shell sidebar shows context;
            this is just an escape hatch back to the profile view. */}
        <Link
          href="/app/profile"
          className="inline-flex items-center gap-1.5 text-caption text-text-muted hover:text-white transition-colors mb-6"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Retour à mon profil
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <h1 className="text-h2 md:text-h1 text-white mb-2">
            Modifier mon profil
          </h1>
          <p className="text-body text-text-muted">
            Tu peux modifier ce que tu veux et enregistrer.
          </p>
        </motion.div>

        {/* Success banner — inline, dismisses after 2.4s. No redirect. */}
        <AnimatePresence>
          {savedAt !== null && (
            <motion.div
              key={savedAt}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              role="status"
              aria-live="polite"
              className="mt-6 flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3.5 py-3 text-body text-primary"
            >
              <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
              <span>Profil mis à jour.</span>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.form
          onSubmit={onSubmit}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08 }}
          className="mt-8 space-y-6"
          noValidate
        >
          {showSummary && <FormSummary errors={fe.summary} />}

          {/* Photo de profil — direct-to-Supabase upload, auto-saved on success.
              Recognition by face matters more than by name for the 40–60 yo
              Tunisian teacher audience (CLAUDE.md §1). */}
          <div>
            <span className="block text-caption font-semibold text-white mb-1.5">
              Ta photo de profil{" "}
              <span className="text-text-muted font-normal">(facultatif)</span>
            </span>
            <p className="text-caption text-text-muted mb-3">
              Tes collègues te reconnaîtront plus vite. JPG, PNG ou WebP, 5 Mo max.
            </p>
            <AvatarUpload
              currentUrl={avatarUrl}
              fullName={fullName || profile.full_name}
              userId={profile.id}
              onUploaded={onAvatarUploaded}
              size={96}
            />
          </div>

          {/* Full name */}
          <div>
            <label
              htmlFor="full_name"
              className="block text-caption font-semibold text-white mb-1.5"
            >
              Ton nom complet
              <span className="text-primary ml-0.5">*</span>
            </label>
            <p className="text-caption text-text-muted mb-2">
              C&apos;est ce que tes collègues verront.
            </p>
            <input
              id="full_name"
              type="text"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              maxLength={120}
              autoComplete="name"
              className="input"
              aria-invalid={fe.errors.full_name ? true : undefined}
              aria-describedby={
                fe.errors.full_name ? "full_name-error" : undefined
              }
              aria-required="true"
            />
            <FieldError id="full_name-error">
              {fe.errors.full_name}
            </FieldError>
          </div>

          {/* School */}
          <div>
            <label
              htmlFor="school"
              className="block text-caption font-semibold text-white mb-1.5"
            >
              Ton école{" "}
              <span className="text-text-muted font-normal">(facultatif)</span>
            </label>
            <p className="text-caption text-text-muted mb-2">
              Le nom complet de ton école, comme dans les documents officiels.
            </p>
            <input
              id="school"
              type="text"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              maxLength={160}
              placeholder="ex. École primaire El Manar 1"
              className="input"
            />
          </div>

          {/* Region — custom <Select>, same as onboarding */}
          <div>
            <label
              htmlFor="edit-region"
              className="block text-caption font-semibold text-white mb-1.5"
            >
              Ton gouvernorat{" "}
              <span className="text-text-muted font-normal">(facultatif)</span>
            </label>
            <Select
              id="edit-region"
              value={region}
              onChange={(v) => setRegion(v)}
              options={regionOptions}
              placeholder="Choisis ton gouvernorat"
              searchable
            />
          </div>

          {/* Subjects — chip-select + chip-active */}
          <ChipGroupField
            id="edit-subjects"
            label="Tes matières"
            required
            hint="Sélectionne tout ce que tu enseignes."
            error={fe.errors.subjects}
            options={subjectsFlat.map((s) => ({
              id: s.id,
              label: s.label,
              title: s.stages,
            }))}
            selected={subjects}
            onToggle={toggleSubject}
          />

          {/* Levels — same chip pattern as subjects, optional */}
          <ChipGroupField
            id="edit-levels"
            label="Tes niveaux"
            optional
            hint="Tu peux en sélectionner plusieurs."
            options={reference.levels.map((l) => ({ id: l.id, label: l.label }))}
            selected={levels}
            onToggle={toggleLevel}
          />

          {/* Bio */}
          <div>
            <label
              htmlFor="bio"
              className="block text-caption font-semibold text-white mb-1.5"
            >
              Ta bio{" "}
              <span className="text-text-muted font-normal">(facultatif)</span>
            </label>
            <p className="text-caption text-text-muted mb-2">
              Quelques mots pour te présenter à tes collègues.
            </p>
            <textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={2000}
              rows={5}
              placeholder="Ce que tu enseignes, ce qui t'anime, comment te contacter…"
              className="textarea resize-y"
            />
            <p className="text-caption text-text-muted mt-1.5 text-right tabular-nums">
              {bio.length} / 2000
            </p>
          </div>

          {fe.errors.submit && !showSummary && (
            <FieldError>{fe.errors.submit}</FieldError>
          )}

          {/* Action row — equal-weight on desktop, full-width stacked on mobile.
              Submit row sits well above the mobile bottom tab bar thanks to pb-24. */}
          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
            <Link
              href="/app/profile"
              className="btn-outline w-full sm:w-auto justify-center"
              style={{ minHeight: 48 }}
            >
              Annuler
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full sm:w-auto"
              style={{ minHeight: 48 }}
            >
              <Save className="w-4 h-4" />
              {submitting ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>

          {/* "Voir mon profil public" — subtle text link below the buttons.
              Opens in a new tab so the editor doesn't lose its draft state. */}
          <div className="flex justify-end">
            <Link
              href={`/app/profile/${profile.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-caption text-text-muted hover:text-white transition-colors"
            >
              <ExternalLink size={13} aria-hidden="true" />
              Voir mon profil public
            </Link>
          </div>
        </motion.form>
      </div>
    </div>
  );
}

/* ─── Field subcomponents ─────────────────────────────────────────────────── */

function ChipGroupField({
  id,
  label,
  hint,
  required,
  optional,
  error,
  options,
  selected,
  onToggle,
}: {
  id: string;
  label: string;
  hint?: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  options: { id: string; label: string; title?: string }[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  const errId = `${id}-error`;
  const groupId = `${id}-group`;
  return (
    <div>
      <label
        htmlFor={groupId}
        className="block text-caption font-semibold text-white mb-1.5"
      >
        {label}
        {required && <span className="text-primary ml-0.5">*</span>}
        {optional && (
          <span className="text-text-muted font-normal ml-1">(facultatif)</span>
        )}
      </label>
      {hint && <p className="text-caption text-text-muted mb-2">{hint}</p>}
      <div
        id={groupId}
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={error ? errId : undefined}
        className="flex flex-wrap gap-2"
      >
        {options.map((o) => {
          const active = selected.has(o.id);
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onToggle(o.id)}
              title={o.title}
              aria-pressed={active}
              className={`chip chip-select ${active ? "chip-active" : ""}`}
              style={{ minHeight: 36 }}
            >
              {active && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              {o.label}
            </button>
          );
        })}
      </div>
      <FieldError id={errId}>{error}</FieldError>
    </div>
  );
}
