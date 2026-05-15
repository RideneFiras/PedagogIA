"use client";

import { motion } from "framer-motion";
import { Check, Sparkles, Building2 } from "lucide-react";
import { useDemoModal } from "./demo-modal-context";
import { signInWithGoogle } from "@/features/auth/signin";

const freeFeatures = [
  "10 générations IA / mois",
  "Smart Prep (fiches, quiz, exercices)",
  "Smart Scan (lecture des exercices papier)",
  "Accès Co-création",
];

const proFeatures = [
  "Générations IA illimitées",
  "Différenciation automatique (3 niveaux par fiche)",
  "Suggestions IA proactives (anticipation besoins)",
  "Zen Pro complet (baromètre + assistance prioritaire)",
  "Export PDF ultra-optimisé (N&B, < 500 Ko)",
  "Support prioritaire",
];

export function Pricing() {
  const { openModal } = useDemoModal();
  return (
    <section id="pricing" className="relative py-20 md:py-28">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7 }}
          className="max-w-3xl"
        >
          <div className="inline-block rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-5">
            Tarifs
          </div>
          <h2 className="font-display font-extrabold text-primary text-3xl md:text-5xl tracking-tight leading-[1.1]">
            Gratuit pour commencer.{" "}
            <span className="text-white">Premium pour aller plus loin.</span>
          </h2>
        </motion.div>

        <div className="mt-12 md:mt-16 grid md:grid-cols-2 gap-5 md:gap-6 max-w-5xl">
          {/* Free */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6 }}
            className="rounded-3xl border border-border bg-surface p-8 md:p-10 flex flex-col"
          >
            <div className="mb-6">
              <h3 className="font-display font-bold text-white text-2xl mb-1">
                Gratuit
              </h3>
              <p className="text-text-muted text-sm">Pour démarrer.</p>
            </div>

            <div className="mb-7">
              <span className="font-display font-extrabold text-white text-5xl md:text-6xl">
                0
              </span>
              <span className="text-text-muted ml-2">TND</span>
            </div>

            <ul className="space-y-3 mb-8 flex-1">
              {freeFeatures.map((f) => (
                <li key={f} className="flex items-start gap-3 text-text">
                  <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/10 text-white shrink-0">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => signInWithGoogle("/app")}
              className="block text-center rounded-full border border-white/60 hover:border-white px-6 py-3.5 font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Commencer gratuitement
            </button>
          </motion.div>

          {/* Premium */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative rounded-3xl border-2 border-primary bg-surface-2 p-8 md:p-10 flex flex-col shadow-glow"
          >
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-bg">
                <Sparkles className="w-3.5 h-3.5" />
                Le plus populaire
              </span>
            </div>

            <div className="mb-6">
              <h3 className="font-display font-bold text-white text-2xl mb-1">
                Premium
              </h3>
              <p className="text-text-muted text-sm">
                Pour les enseignants exigeants.
              </p>
            </div>

            <div className="mb-2">
              <span className="font-display font-extrabold text-white text-5xl md:text-6xl">
                29
              </span>
              <span className="text-text-muted ml-2">TND / mois</span>
            </div>
            <p className="text-sm text-primary mb-7">
              ou 250 TND / an · <span className="text-text-muted">2 mois offerts</span>
            </p>

            <ul className="space-y-3 mb-8 flex-1">
              {proFeatures.map((f) => (
                <li key={f} className="flex items-start gap-3 text-text">
                  <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-bg shrink-0">
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>{f}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => signInWithGoogle("/app")}
              className="block text-center rounded-full bg-primary hover:bg-primary-hover px-6 py-3.5 font-semibold text-bg transition-colors cursor-pointer"
            >
              Essai gratuit 14 jours
            </button>
          </motion.div>
        </div>

        {/* B2B mention */}
        <motion.div
          id="b2b"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-10 max-w-5xl rounded-2xl border border-border bg-surface/50 p-6 md:p-7 flex flex-col md:flex-row md:items-center gap-5 md:justify-between"
        >
          <div className="flex items-start gap-4">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-primary/30 bg-primary/10 text-primary shrink-0">
              <Building2 className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <p className="text-text leading-relaxed">
              <span className="text-white font-semibold">
                Vous êtes une école ou une délégation régionale&nbsp;?
              </span>{" "}
              Découvrez notre offre B2B sur mesure avec licence
              institutionnelle.
            </p>
          </div>
          <button
            onClick={openModal}
            className="shrink-0 inline-flex items-center justify-center rounded-full border border-white/60 hover:border-white px-5 py-3 font-semibold text-white hover:bg-white/5 transition-colors whitespace-nowrap cursor-pointer"
          >
            Demander un devis personnalisé
          </button>
        </motion.div>
      </div>
    </section>
  );
}
