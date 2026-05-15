"use client";

import { motion } from "framer-motion";
import { BookOpenCheck, Languages, ShieldCheck, ScanLine, Sparkles } from "lucide-react";

const pillars = [
  {
    n: "01",
    icon: BookOpenCheck,
    title: "Elle reste dans le programme officiel",
    body: "L'IA lit les manuels du Ministère et ne sort jamais de leur contenu. Tes élèves restent dans le cadre, tu gardes la main.",
  },
  {
    n: "02",
    icon: Languages,
    title: "Elle comprend l'arabe et le français",
    body: "Génère tes fiches dans la langue de ton manuel. L'arabe avec diacritiques est géré nativement, le français aussi.",
  },
  {
    n: "03",
    icon: ShieldCheck,
    title: "Elle veille sur ton temps",
    body: "L'app remarque quand tu travailles tard ou trop, et te suggère de t'arrêter. Le temps gagné est ton temps — pas du surplus à remplir.",
  },
  {
    n: "04",
    icon: ScanLine,
    title: "Elle lit les exercices papier",
    body: "Photographie un vieil exercice dans un manuel papier. L'app extrait le texte, en arabe ou français, et te le rend modifiable.",
  },
];

export function Tech() {
  return (
    <section id="tech" className="relative py-20 md:py-28 bg-grain">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7 }}
          className="max-w-3xl"
        >
          <div className="inline-block rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-medium text-white mb-5">
            Technologie
          </div>
          <div className="flex items-start gap-4 md:gap-5">
            <h2 className="font-display font-extrabold text-primary text-3xl md:text-5xl tracking-tight leading-[1.1]">
              Une IA pensée pour l'école tunisienne.
            </h2>
            {/* Tunisia silhouette — single, focused country cue (per CLAUDE.md §5 palette only) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 60 110"
              className="hidden md:block shrink-0 mt-1 w-10 lg:w-12 h-auto text-primary/70"
              fill="currentColor"
            >
              {/* simplified Tunisia outline */}
              <path d="M30 2 L38 6 L42 12 L40 18 L44 24 L46 32 L42 38 L46 46 L50 54 L48 62 L44 70 L46 78 L42 86 L36 94 L30 102 L24 96 L20 88 L16 80 L14 70 L18 60 L16 50 L20 42 L18 34 L22 26 L20 18 L24 10 Z" />
            </svg>
          </div>
        </motion.div>

        <div className="mt-12 md:mt-16 grid md:grid-cols-2 gap-5 md:gap-6">
          {pillars.map((p, i) => (
            <motion.div
              key={p.n}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.6, delay: (i % 2) * 0.1 }}
              className="relative flex gap-5 rounded-2xl border border-border bg-surface/70 p-6 md:p-7 hover:border-primary/30 transition-colors"
            >
              <div className="shrink-0">
                <div className="font-display font-extrabold text-primary text-2xl mb-3">
                  {p.n}
                </div>
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-primary/30 bg-primary/10 text-primary">
                  <p.icon className="w-6 h-6" strokeWidth={1.6} />
                </div>
              </div>
              <div>
                <h3 className="font-display font-bold text-white text-lg md:text-xl mb-2">
                  {p.title}
                </h3>
                <p className="text-text leading-relaxed">{p.body}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Call-out */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="mt-12 relative rounded-3xl border border-primary/40 bg-gradient-to-br from-primary/10 to-surface-2 p-8 md:p-10 overflow-hidden"
        >
          <div className="absolute top-0 right-0 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-col md:flex-row items-start md:items-center gap-5">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-bg shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <p className="font-display font-bold text-white text-xl md:text-2xl leading-snug">
              La première IA construite avec et pour les enseignants tunisiens.
            </p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
