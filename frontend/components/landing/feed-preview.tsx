"use client";

import { motion } from "framer-motion";
import {
  Heart,
  MessageCircle,
  Share2,
  Search,
  PlusCircle,
} from "lucide-react";

/**
 * Static, stylised preview of the in-app feed. No real users, no real photos.
 * Pure JSX — same brand palette as the hero fiche mock.
 */
export function FeedPreview() {
  return (
    <section className="relative py-20 md:py-28">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.7 }}
          className="max-w-3xl"
        >
          <div className="inline-block rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-medium text-white mb-5">
            Disponible aujourd&apos;hui
          </div>
          <h2 className="font-display font-extrabold text-primary text-3xl md:text-5xl tracking-tight leading-[1.1]">
            Voici à quoi ressemble le fil aujourd&apos;hui.
          </h2>
          <p className="mt-5 text-lg text-text leading-relaxed">
            Une vraie plateforme sociale pensée pour les enseignants tunisiens.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="mt-12 md:mt-16 relative"
        >
          {/* ambient teal accent — reuse of hero glow as section accent */}
          <div className="pointer-events-none absolute inset-0 -m-6">
            <div className="absolute -top-10 left-1/4 h-72 w-72 rounded-full bg-primary/15 blur-[120px]" />
          </div>

          <div className="relative rounded-3xl border border-primary/30 bg-surface/80 backdrop-blur-sm shadow-card overflow-hidden">
            {/* Mock browser chrome */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-border bg-bg/60">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              </div>
              <div className="ml-3 px-3 py-1 rounded-md bg-bg/80 text-[11px] text-text-muted font-mono">
                pedagogia.tn / fil
              </div>
            </div>

            <div className="grid md:grid-cols-[220px_1fr] gap-0">
              {/* Sidebar mock */}
              <aside className="hidden md:block border-r border-border bg-bg/40 p-5">
                <div className="text-[11px] uppercase tracking-wider text-text-muted mb-3">
                  Navigation
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="px-3 py-2 rounded-lg bg-primary/15 text-primary font-semibold">
                    Fil
                  </div>
                  <div className="px-3 py-2 rounded-lg text-text-muted">
                    Profil
                  </div>
                </div>
                <div className="mt-6 text-[11px] uppercase tracking-wider text-text-muted mb-3">
                  Filtres
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {["Maths", "CE2", "Sfax"].map((t) => (
                    <span
                      key={t}
                      className="text-[11px] rounded-full border border-border bg-surface/60 px-2 py-1 text-text-muted"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </aside>

              {/* Feed column */}
              <div className="p-5 md:p-7 space-y-4">
                {/* Search + compose row */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 flex items-center gap-2 rounded-full border border-border bg-bg/60 px-3.5 py-2 text-sm text-text-muted">
                    <Search className="w-4 h-4 shrink-0" />
                    <span className="truncate">Chercher une fiche, un mot-clé…</span>
                  </div>
                  <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-bg">
                    <PlusCircle className="w-4 h-4" />
                    Publier
                  </div>
                </div>

                {/* Post card 1 */}
                <PostCard
                  initials="KB"
                  gradientFrom="from-primary/60"
                  gradientTo="to-primary/20"
                  name="Khadija B."
                  school="École primaire El Manar 1 · Tunis"
                  time="il y a 2 h"
                  tags={["Mathématiques", "CE2"]}
                  title="Fiche : addition posée avec retenue"
                  body="J'ai testé ce support avec ma classe — les élèves accrochent vite. Trois exercices différenciés à la fin pour les plus rapides."
                  likes={24}
                  comments={6}
                />

                {/* Post card 2 */}
                <PostCard
                  initials="ML"
                  gradientFrom="from-[#26bc9e]/40"
                  gradientTo="to-white/10"
                  name="Mehdi L."
                  school="École primaire Ibn Khaldoun · Sfax"
                  time="hier"
                  tags={["Éveil scientifique", "CM1"]}
                  title="Quiz sur le cycle de l'eau"
                  body="Astuce : je demande aux élèves de dessiner le cycle avant de lancer le quiz. Ça aide énormément à l'ancrage."
                  likes={18}
                  comments={3}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

function PostCard({
  initials,
  gradientFrom,
  gradientTo,
  name,
  school,
  time,
  tags,
  title,
  body,
  likes,
  comments,
}: {
  initials: string;
  gradientFrom: string;
  gradientTo: string;
  name: string;
  school: string;
  time: string;
  tags: string[];
  title: string;
  body: string;
  likes: number;
  comments: number;
}) {
  return (
    <article className="rounded-2xl border border-border bg-bg/50 p-4 md:p-5">
      <header className="flex items-center gap-3 mb-3">
        <div
          className={`shrink-0 w-10 h-10 rounded-full bg-gradient-to-br ${gradientFrom} ${gradientTo} flex items-center justify-center text-xs font-bold text-white`}
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-white truncate">
            {name}
          </div>
          <div className="text-xs text-text-muted truncate">
            {school} · {time}
          </div>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {tags.map((t) => (
          <span
            key={t}
            className="text-[11px] rounded-full bg-primary/10 border border-primary/30 text-primary px-2 py-0.5 font-medium"
          >
            {t}
          </span>
        ))}
      </div>

      <h3 className="font-display font-bold text-white text-base md:text-lg leading-snug mb-2">
        {title}
      </h3>
      <p className="text-sm text-text leading-relaxed mb-4">{body}</p>

      <footer className="flex items-center gap-5 text-xs text-text-muted border-t border-border pt-3">
        <span className="inline-flex items-center gap-1.5">
          <Heart className="w-4 h-4" /> {likes}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="w-4 h-4" /> {comments}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Share2 className="w-4 h-4" />
          Partager
        </span>
      </footer>
    </article>
  );
}
