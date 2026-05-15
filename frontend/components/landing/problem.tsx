"use client";

import { motion } from "framer-motion";
import { Clock, HeartCrack, BookX } from "lucide-react";

const pains = [
  {
    icon: Clock,
    title: "15–20 h/semaine",
    body: "Préparation manuelle de fiches, quiz et exercices différenciés — chaque semaine, sans répit.",
  },
  {
    icon: HeartCrack,
    title: "Burn-out >40 %",
    body: "Taux documenté chez les enseignants tunisiens. La charge mentale s'accumule, la motivation s'érode.",
  },
  {
    icon: BookX,
    title: "Aucun outil pensé pour toi",
    body: "Les outils existants sont en anglais, ne connaissent pas le programme tunisien, et ne te rendent pas ton temps.",
  },
];

export function Problem() {
  return (
    <section className="relative py-20 md:py-28">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7 }}
        >
          <h2 className="font-display font-extrabold text-primary text-3xl md:text-5xl tracking-tight max-w-4xl">
            L&apos;enseignant tunisien croule sous les tâches de préparation.
          </h2>
        </motion.div>

        <div className="mt-12 md:mt-16 grid md:grid-cols-3 gap-5">
          {pains.map((p, i) => (
            <motion.article
              key={p.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.6, delay: i * 0.1 }}
              className="relative rounded-2xl border border-border bg-surface/60 p-7 hover:bg-surface-2 transition-colors"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-primary/30 bg-primary/10 text-primary mb-5">
                <p.icon className="w-6 h-6" strokeWidth={1.6} />
              </div>
              <h3 className="font-display font-bold text-white text-2xl mb-2">
                {p.title}
              </h3>
              <p className="text-text leading-relaxed">{p.body}</p>
            </motion.article>
          ))}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mt-14 md:mt-20 text-center font-display font-bold text-white text-2xl md:text-3xl italic max-w-3xl mx-auto leading-snug"
        >
          Et si l&apos;IA changeait la donne&nbsp;?
        </motion.p>
      </div>
    </section>
  );
}
