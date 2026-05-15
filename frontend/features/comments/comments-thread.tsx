"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { Send, Trash2, MessageSquare } from "lucide-react";

import { api, ApiError } from "@/lib/api/client";
import { avatarGradient, initials } from "@/lib/utils/avatar";
import type { Comment, Page, Profile } from "@/types/api";

type Props = {
  postId: string;
  initial: Page<Comment>;
  viewer: Profile;
  onCountChange?: (count: number) => void;
};

export function CommentsThread({ postId, initial, viewer, onCountChange }: Props) {
  const [comments, setComments] = useState<Comment[]>(initial.items);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const text = body.trim();
    if (!text) return;

    setSubmitting(true);
    setError(null);
    try {
      const created = await api<Comment>(`/posts/${postId}/comments`, {
        method: "POST",
        auth: true,
        body: { body: text },
      });
      setComments((prev) => {
        const next = [...prev, created];
        onCountChange?.(next.length);
        return next;
      });
      setBody("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur d'envoi.");
    } finally {
      setSubmitting(false);
    }
  };

  const onDelete = async (id: string) => {
    const prev = comments;
    setComments((c) => {
      const next = c.filter((x) => x.id !== id);
      onCountChange?.(next.length);
      return next;
    });
    try {
      await api<void>(`/comments/${id}`, { method: "DELETE", auth: true });
    } catch {
      // restore on failure
      setComments(prev);
      onCountChange?.(prev.length);
    }
  };

  return (
    <section className="card p-5 md:p-6">
      <h2 className="font-display font-bold text-white text-lg md:text-xl mb-5 flex items-center gap-2">
        <MessageSquare className="w-5 h-5 text-primary" strokeWidth={1.8} />
        Discussion
        <span className="text-text-muted text-sm font-medium">
          ({comments.length})
        </span>
      </h2>

      {/* Composer */}
      <form
        onSubmit={onSubmit}
        className="flex items-start gap-3 pb-5 mb-5 border-b border-white/5"
      >
        <span
          aria-hidden
          className="hidden sm:inline-flex h-9 w-9 shrink-0 rounded-full items-center justify-center font-bold text-white text-sm"
          style={{ background: avatarGradient(viewer.id) }}
        >
          {initials(viewer.full_name)}
        </span>
        <div className="flex-1">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Réponds, demande, partage…"
            rows={2}
            maxLength={2000}
            className="textarea resize-y text-sm"
          />
          {error && (
            <div
              role="alert"
              className="mt-2 text-sm text-red-300 bg-red-500/10 border border-red-500/40 rounded-lg px-3 py-2"
            >
              {error}
            </div>
          )}
          <div className="mt-2 flex justify-end">
            <button
              type="submit"
              disabled={submitting || body.trim().length === 0}
              className="btn-primary text-sm py-2 px-4"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Envoi…" : "Répondre"}
            </button>
          </div>
        </div>
      </form>

      {/* List */}
      {comments.length === 0 ? (
        <p className="text-text-muted text-sm py-6 text-center">
          Aucune réponse pour le moment.
        </p>
      ) : (
        <ul className="space-y-4">
          <AnimatePresence initial={false}>
            {comments.map((c) => (
              <motion.li
                key={c.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className="flex items-start gap-3"
              >
                <span
                  aria-hidden
                  className="h-9 w-9 shrink-0 rounded-full text-xs flex items-center justify-center font-bold text-white"
                  style={{ background: avatarGradient(c.author.id) }}
                >
                  {initials(c.author.full_name)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/app/profile/${c.author.id}`}
                        className="text-sm font-semibold text-white hover:text-primary transition-colors"
                      >
                        {c.author.full_name}
                      </Link>
                      <span className="ml-2 text-xs text-text-muted">
                        {timeAgo(c.created_at)}
                      </span>
                    </div>
                    {c.author.id === viewer.id && (
                      <button
                        type="button"
                        onClick={() => onDelete(c.id)}
                        className="text-text-muted hover:text-red-400 transition-colors p-1"
                        aria-label="Supprimer ce commentaire"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-text leading-relaxed whitespace-pre-wrap mt-0.5 text-[0.95rem]">
                    {c.body}
                  </p>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "à l’instant";
  const m = Math.floor(s / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}
