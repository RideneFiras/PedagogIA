"use client";

import { motion } from "framer-motion";
import { Sparkles, FileText, CheckCircle2 } from "lucide-react";
import { useDemoModal } from "./demo-modal-context";
import { signInWithGoogle } from "@/features/auth/signin";

const stats = [
  { value: "250 000", label: "enseignants" },
  { value: ">40 %", label: "burn-out" },
  { value: "15–20 h", label: "perdues/semaine" },
  { value: "3–4 h", label: "gagnées/jour" },
];

export function Hero() {
  const { openModal } = useDemoModal();
  return (
    <section
      id="top"
      className="relative pt-28 md:pt-36 pb-20 md:pb-32 min-h-[85vh] flex items-center overflow-hidden bg-grain"
    >
      {/* Background ambient glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />
        <div className="absolute top-40 -right-40 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-7xl mx-auto px-4 md:px-8 grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Left column - text */}
        <div className="lg:col-span-7">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-6"
          >
            <Sparkles className="w-3.5 h-3.5" />
            L&apos;assistant IA de l&apos;enseignant tunisien
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.05 }}
            className="font-display font-extrabold text-primary leading-[1.05] tracking-tight text-4xl sm:text-5xl lg:text-6xl xl:text-7xl"
          >
            Gagne 3 h par jour
            <br />
            <span className="text-white">grâce à l&apos;IA.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.15 }}
            className="mt-8 max-w-2xl text-lg md:text-xl text-text leading-relaxed"
          >
            Pedagog&apos;IA, l&apos;assistant IA qui génère vos fiches
            pédagogiques en <span className="text-white font-semibold">30 secondes</span>{" "}
            et prévient le burn-out.
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-5 text-sm md:text-base text-text-muted"
          >
            <span className="text-white/80">Vous êtes une école ou une institution ?</span>{" "}
            Libérez vos enseignants. Boostez vos résultats.
          </motion.p>

          {/* Stats bandeau — equal-width 4-up with tabular-nums for rhythm */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-5 max-w-2xl"
          >
            {stats.map((s) => (
              <div
                key={s.label}
                className="flex flex-col min-w-[6rem] border-l border-white/15 pl-4"
              >
                <span className="font-display font-extrabold text-white text-2xl md:text-[1.75rem] leading-none tabular-nums">
                  {s.value}
                </span>
                <span className="text-text-muted text-xs md:text-sm mt-2 leading-tight">
                  {s.label}
                </span>
              </div>
            ))}
          </motion.div>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.35 }}
            className="mt-4 text-xs text-white/40 max-w-2xl"
          >
            Sources sur demande.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="mt-12 flex flex-wrap gap-3"
          >
            <button
              type="button"
              onClick={() => signInWithGoogle("/app")}
              className="group inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-base font-semibold text-bg shadow-glow hover:bg-primary-hover transition-colors cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path fill="#fff" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" opacity=".2" />
                <path fill="#162639" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" />
                <path fill="#162639" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
                <path fill="#162639" d="M3.964 10.706A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.706V4.962H.957A8.997 8.997 0 0 0 0 9c0 1.452.348 2.827.957 4.038l3.007-2.332z" />
                <path fill="#162639" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.962L3.964 7.294C4.672 5.167 6.656 3.58 9 3.58z" />
              </svg>
              Commencer gratuitement
            </button>
            <button
              onClick={openModal}
              className="inline-flex items-center gap-2 rounded-full border border-white/60 hover:border-white px-6 py-3.5 text-base font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Demander une démo
            </button>
          </motion.div>
        </div>

        {/* Right column - mockup */}
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="lg:col-span-5"
        >
          {/* TODO: remplacer par screenshot réel de l'app */}
          <div className="relative">
            <div className="absolute inset-0 -m-4 rounded-3xl bg-gradient-to-br from-primary/30 to-transparent blur-2xl" />
            <div className="relative rounded-2xl border border-primary/30 bg-surface/80 backdrop-blur-sm shadow-card overflow-hidden">
              {/* Mock browser chrome */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-bg/60">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                </div>
                <div className="ml-3 px-3 py-1 rounded-md bg-bg/80 text-[11px] text-text-muted font-mono">
                  pedagogia.tn / smart-prep
                </div>
              </div>

              {/* Module title */}
              <div className="p-5 md:p-6">
                <div className="flex items-center gap-2 text-xs text-primary font-semibold mb-3">
                  <FileText className="w-4 h-4" />
                  Smart Prep · Génération IA
                </div>
                <h3 className="font-display font-bold text-white text-lg md:text-xl mb-4">
                  Fiche de cours — Théorème de Pythagore
                </h3>

                <div className="space-y-3">
                  <Skeleton width="w-full" />
                  <Skeleton width="w-11/12" />
                  <Skeleton width="w-10/12" />
                </div>

                <div className="mt-5 rounded-xl border border-border bg-bg/40 p-4">
                  <div className="text-[11px] uppercase tracking-wider text-text-muted mb-2">
                    Objectifs pédagogiques
                  </div>
                  <ul className="space-y-2 text-sm">
                    {[
                      "Énoncer le théorème dans un triangle rectangle",
                      "Calculer une longueur manquante",
                      "Vérifier la nature d'un triangle",
                    ].map((t) => (
                      <li key={t} className="flex items-start gap-2 text-text">
                        <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                        <span>{t}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs">
                  <span className="text-text-muted">Conforme au programme officiel</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 text-primary px-2 py-1 font-semibold">
                    <Sparkles className="w-3 h-3" /> Généré en 28 s
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function Skeleton({ width }: { width: string }) {
  return (
    <div
      className={`h-3 rounded-full bg-gradient-to-r from-white/10 to-white/5 ${width}`}
    />
  );
}
