"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useId, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, Info, Lock } from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import { Select, type SelectOption } from "@/components/ui/Select";
import { FieldError, FormSummary } from "@/components/ui/FieldError";
import { useFieldErrors } from "@/hooks/useFieldErrors";
import type { Profile, ReferenceData } from "@/types/api";

type Props = { reference: ReferenceData };

type FormErrors = {
  full_name?: string;
  subjects?: string;
  submit?: string;
};

export function OnboardingForm({ reference }: Props) {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [school, setSchool] = useState("");
  const [region, setRegion] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Set<string>>(new Set());
  const [levels, setLevels] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [rationaleOpen, setRationaleOpen] = useState(false);

  const fe = useFieldErrors<FormErrors>();

  // One entry per subject id; show stages as a tooltip on hover.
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
      // Live-clear the "choose at least one" error when the user picks something.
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
    // Live-clear the name error the moment it becomes valid.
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

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitAttempted(true);

    if (!validate()) return;

    setSubmitting(true);
    try {
      await api<Profile>("/profiles", {
        method: "POST",
        auth: true,
        body: {
          full_name: fullName.trim(),
          school: school.trim() || null,
          region: region || null,
          subjects: Array.from(subjects),
          levels: Array.from(levels),
        },
      });
      router.push("/app");
      router.refresh();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Une erreur est survenue. Réessaie.";
      fe.setError("submit", message);
      setSubmitting(false);
    }
  };

  // Summary only fires after a submit attempt — typing while never having
  // pressed "Continuer" keeps the form clean. Once submitted, the summary
  // recomputes from `fe.summary` and disappears as fields become valid.
  const showSummary = submitAttempted && fe.summary.length > 0;

  return (
    <main className="min-h-screen glow-bg bg-grain text-white">
      {/* Minimal brand header — gives the page an anchor outside the AppShell.
          Centered, narrow, low-noise. Logo carries the brand; no nav, no CTAs. */}
      <header className="w-full border-b border-white/[0.06]">
        <div className="max-w-2xl mx-auto px-4 md:px-6 py-4 flex items-center justify-center">
          <Image
            src="/logo.png"
            alt="Pedagog'IA"
            width={1600}
            height={522}
            className="h-7 w-auto"
            priority
          />
        </div>
      </header>

      <div className="max-w-[520px] mx-auto px-4 md:px-6 pt-10 md:pt-14 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="text-center"
        >
          {/* Progress pill — replaces the vestigial "Bienvenue" pill.
              Single step today, but communicates structure and brevity. */}
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-caption font-medium text-primary mb-6">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-primary" />
            Étape 1 sur 1
          </div>

          <h1 className="text-h2 md:text-h1 text-primary mb-3">
            Présente-toi en 30&nbsp;secondes.
          </h1>
          <p className="text-body text-text leading-relaxed">
            Quelques infos rapides pour que tes collègues te trouvent et que
            ton fil te montre les ressources qui te parlent.
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-caption text-text-muted">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Tu pourras tout modifier après.
          </p>
        </motion.div>

        <motion.form
          onSubmit={onSubmit}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut", delay: 0.08 }}
          className="mt-10 space-y-6"
          noValidate
        >
          {showSummary && <FormSummary errors={fe.summary} />}

          <NameField
            value={fullName}
            onChange={onFullNameChange}
            error={fe.errors.full_name}
          />

          <SchoolField
            value={school}
            onChange={setSchool}
          />

          <div>
            <label
              htmlFor="onb-region"
              className="block text-caption font-semibold text-white mb-1.5"
            >
              Ton gouvernorat{" "}
              <span className="text-text-muted font-normal">(facultatif)</span>
            </label>
            <Select
              id="onb-region"
              value={region}
              onChange={(v) => setRegion(v)}
              options={regionOptions}
              placeholder="Choisis ton gouvernorat"
              searchable
            />
          </div>

          {/* "Pourquoi ces infos ?" inline disclosure — sits under the
              identity-ish fields (école/région) for context. */}
          <RationaleDisclosure
            open={rationaleOpen}
            onToggle={() => setRationaleOpen((v) => !v)}
          />

          <ChipGroupField
            id="onb-subjects"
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

          <ChipGroupField
            id="onb-levels"
            label="Tes niveaux"
            hint="Tu peux en sélectionner plusieurs."
            options={reference.levels.map((l) => ({ id: l.id, label: l.label }))}
            selected={levels}
            onToggle={toggleLevel}
            optional
          />

          {fe.errors.submit && (
            <FieldError>{fe.errors.submit}</FieldError>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-full"
            style={{ minHeight: 48 }}
          >
            {submitting ? "Enregistrement…" : "Continuer"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </motion.form>
      </div>
    </main>
  );
}

/* ─── Field subcomponents ─────────────────────────────────────────────────── */

function NameField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const id = "onb-full-name";
  const errId = `${id}-error`;
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-caption font-semibold text-white mb-1.5"
      >
        Ton nom complet <span className="text-primary ml-0.5">*</span>
      </label>
      <p className="text-caption text-text-muted mb-2">
        C&apos;est ce que tes collègues verront.
      </p>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={120}
        autoComplete="name"
        placeholder="ex. Khadija Ben Salah"
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errId : undefined}
        aria-required="true"
      />
      <FieldError id={errId}>{error}</FieldError>
    </div>
  );
}

function SchoolField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const id = "onb-school";
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-caption font-semibold text-white mb-1.5"
      >
        Ton école{" "}
        <span className="text-text-muted font-normal">(facultatif)</span>
      </label>
      <p className="text-caption text-text-muted mb-2">
        Le nom complet de ton école, comme dans les documents officiels.
      </p>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={160}
        placeholder="ex. École primaire El Manar 1"
        className="input"
      />
    </div>
  );
}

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

function RationaleDisclosure({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  const panelId = useId();
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="inline-flex items-center gap-1.5 text-caption text-text-muted hover:text-white transition-colors"
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
        Pourquoi ces infos&nbsp;?
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <motion.div
          id={panelId}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-3 text-caption text-text leading-relaxed"
        >
          On utilise ton école et ton gouvernorat pour te connecter aux
          collègues de ta région et te suggérer les ressources les plus utiles.
          Tes données restent confidentielles&nbsp;: rien n&apos;est partagé
          au-delà de ton profil public.
        </motion.div>
      )}
    </div>
  );
}
