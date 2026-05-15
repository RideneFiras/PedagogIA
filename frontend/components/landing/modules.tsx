"use client";

import { motion } from "framer-motion";
import {
  FileText,
  Sparkles,
  Network,
  HeartPulse,
  ArrowUpRight,
} from "lucide-react";

const modules = [
  {
    badge: "Smart Prep",
    subBadge: "Préparation assistée",
    icon: FileText,
    accent: Sparkles,
    title: "Génère tes supports pédagogiques en 30 secondes",
    body: "Fiches de cours, quiz, exercices différenciés — toujours alignés avec le manuel officiel. Tu choisis le chapitre, l'app te rend une fiche prête à imprimer.",
    gains: ["1 h 30 → 2 min par fiche", "2 h → 5 min pour une série d'exercices"],
  },
  {
    badge: "Co-création",
    subBadge: "Communauté nationale",
    icon: Network,
    title: "Partage et récupère les meilleures ressources",
    body: "Une bibliothèque construite par les enseignants tunisiens. Une fiche réussie à Tunis est suggérée à un collègue à Sfax. Likes, étoiles, commentaires — les meilleures ressources remontent toutes seules.",
    gains: ["Zéro préparation pour les ressources validées par les pairs"],
  },
  {
    badge: "Zen Pro",
    subBadge: "Bien-être enseignant",
    icon: HeartPulse,
    title: "On suit ton temps. On te dit quand t'arrêter.",
    body: "Pedagog'IA mesure le temps que tu gagnes chaque semaine et t'avertit quand tu en fais trop. Une ligne d'écoute psychologique en accès direct. Une orientation vers des ressources juridiques quand tu en as besoin.",
    gains: ["Ton bien-être suivi et protégé proactivement"],
  },
];

export function Modules() {
  return (
    <section id="features" className="relative py-20 md:py-28">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7 }}
          className="max-w-3xl"
        >
          <div className="inline-block rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-5">
            La solution
          </div>
          <h2 className="font-display font-extrabold text-primary text-3xl md:text-5xl tracking-tight leading-[1.1]">
            Trois outils pour transformer ton quotidien.
          </h2>
        </motion.div>

        <div className="mt-12 md:mt-16 grid md:grid-cols-3 gap-5 md:gap-6">
          {modules.map((m, i) => (
            <motion.article
              key={m.badge}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.6, delay: i * 0.08 + 0.05 }}
              className="group relative rounded-2xl border border-border bg-surface p-7 md:p-8 hover:border-primary/40 hover:bg-surface-2 transition-all duration-300"
            >
              {/* Top row */}
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl border border-primary/30 bg-primary/10 text-primary">
                  <m.icon className="w-7 h-7" strokeWidth={1.6} />
                </div>
                <ArrowUpRight className="w-5 h-5 text-text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  {m.badge}
                </span>
                <span className="text-[11px] uppercase tracking-wider text-text-muted">
                  · {m.subBadge}
                </span>
              </div>

              <h3 className="font-display font-bold text-white text-xl md:text-2xl leading-snug mb-3">
                {m.title}
              </h3>

              <p className="text-text leading-relaxed mb-5">{m.body}</p>

              <div className="border-t border-border pt-4 space-y-1.5">
                {m.gains.map((g) => (
                  <div
                    key={g}
                    className="flex items-start gap-2 text-sm text-white"
                  >
                    <Sparkles className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                    <span className="font-medium">{g}</span>
                  </div>
                ))}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
