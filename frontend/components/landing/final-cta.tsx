"use client";

import { motion } from "framer-motion";
import { ArrowRight, GraduationCap, Building2 } from "lucide-react";
import { useDemoModal } from "./demo-modal-context";
import { signInWithGoogle } from "@/features/auth/signin";

export function FinalCta() {
  const { openModal } = useDemoModal();
  return (
    <section className="relative py-20 md:py-28">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7 }}
          className="font-display font-extrabold text-primary text-3xl md:text-5xl tracking-tight leading-[1.1] max-w-4xl"
        >
          Rejoignez les enseignants qui ont repris le contrôle de leur temps.
        </motion.h2>

        <div className="mt-12 md:mt-16 grid md:grid-cols-2 gap-5 md:gap-6">
          {/* B2C */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6 }}
            className="relative rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/15 to-surface p-8 md:p-10 overflow-hidden"
          >
            <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
            <div className="relative">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-bg mb-5">
                <GraduationCap className="w-6 h-6" strokeWidth={1.7} />
              </div>
              <h3 className="font-display font-bold text-white text-2xl md:text-3xl leading-snug mb-6">
                Tu es enseignant&nbsp;? Commence gratuitement dès maintenant.
              </h3>
              <button
                type="button"
                onClick={() => signInWithGoogle("/app")}
                className="group inline-flex items-center gap-2 rounded-full bg-primary hover:bg-primary-hover px-6 py-3.5 text-base font-semibold text-bg transition-colors cursor-pointer"
              >
                Créer mon compte gratuit
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>
              <p className="mt-4 text-sm text-white/60">
                Aucune carte bancaire requise · 10 générations IA offertes
              </p>
            </div>
          </motion.div>

          {/* B2B */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative rounded-3xl border border-border bg-surface p-8 md:p-10"
          >
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-white/30 bg-white/5 text-white mb-5">
              <Building2 className="w-6 h-6" strokeWidth={1.7} />
            </div>
            <h3 className="font-display font-bold text-white text-2xl md:text-3xl leading-snug mb-6">
              Vous êtes directeur, inspecteur ou responsable
              d&apos;établissement&nbsp;?
            </h3>
            <button
              onClick={openModal}
              className="inline-flex items-center gap-2 rounded-full border border-white/60 hover:border-white px-6 py-3.5 text-base font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
            >
              Demander une démo personnalisée
              <ArrowRight className="w-4 h-4" />
            </button>
            <p className="mt-4 text-sm text-white/60">
              Réponse sous 24 h · Licence institutionnelle sur mesure
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
