import { ChevronDown, Mail } from "lucide-react";

/**
 * Centre d'aide — short FAQ + contact panel. Authenticated, French/tutoiement.
 *
 * Implementation: native `<details>` for disclosure (built-in keyboard +
 * screen-reader behaviour, no JS). The chevron lives in `<summary>` and
 * rotates via the `[open]:` Tailwind variant. Touch targets ≥ 44 px.
 */
export default function HelpPage() {
  return (
    <div className="py-6 lg:py-8 space-y-8">
      <header>
        <h1 className="text-h1 text-white">Centre d&apos;aide</h1>
        <p className="mt-2 text-body text-text-muted max-w-prose">
          On t&apos;aide à démarrer. Les questions les plus fréquentes, et
          comment nous écrire si tu coinces.
        </p>
      </header>

      <section aria-labelledby="faq-title" className="space-y-3">
        <h2 id="faq-title" className="sr-only">
          Questions fréquentes
        </h2>

        {FAQ.map((item, i) => (
          <FaqItem key={i} question={item.q} answer={item.a} />
        ))}
      </section>

      <section
        aria-labelledby="contact-title"
        className="card p-5 md:p-6 border-primary/25"
      >
        <div className="flex items-start gap-3">
          <span
            className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-xl border border-primary/30 bg-primary/10 text-primary"
            aria-hidden="true"
          >
            <Mail className="w-5 h-5" strokeWidth={1.8} />
          </span>
          <div className="min-w-0">
            <h2 id="contact-title" className="text-h3 text-white">
              Tu veux nous écrire&nbsp;?
            </h2>
            <p className="text-body text-text-muted mt-1 mb-3">
              On lit chaque message.
            </p>
            <a
              href="mailto:aide@pedagogia.tn"
              className="btn-primary text-sm min-h-[44px] inline-flex"
            >
              <Mail className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              aide@pedagogia.tn
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────── */

const FAQ: Array<{ q: string; a: React.ReactNode }> = [
  {
    q: "Comment publier une fiche ?",
    a: (
      <>
        Va sur ton Fil. En haut, le bloc &laquo;&nbsp;Quoi de neuf&nbsp;?&nbsp;&raquo;
        ouvre l&apos;éditeur. Écris ton contenu, choisis la matière et le
        niveau, puis clique sur <em>Publier</em>. Ta fiche apparaît
        immédiatement en haut du fil.
      </>
    ),
  },
  {
    q: "Comment trouver des fiches partagées par d'autres enseignants ?",
    a: (
      <>
        Le Fil affiche toutes les publications, des plus récentes aux plus
        anciennes. Utilise la barre de recherche pour un mot-clé, ou les
        filtres (matière, niveau, région) pour affiner. Les filtres restent
        actifs jusqu&apos;à ce que tu les effaces.
      </>
    ),
  },
  {
    q: "Mes données restent-elles privées ?",
    a: (
      <>
        Ton e-mail et tes informations de connexion ne sont jamais affichés.
        Ton nom, ton école, ta région, ta bio et tes publications sont visibles
        par les autres enseignants connectés. Tu peux modifier ce que tu
        partages depuis ton profil à tout moment.
      </>
    ),
  },
  {
    q: "Puis-je modifier ou supprimer une publication ?",
    a: (
      <>
        Oui, sur tes propres publications. Ouvre la fiche, clique sur le menu
        (les trois points) en haut à droite de la carte, puis choisis
        <em> Modifier</em> ou <em>Supprimer</em>. La suppression est
        définitive&nbsp;: pense à copier ton contenu ailleurs si tu hésites.
      </>
    ),
  },
  {
    q: "Comment changer ma photo, mon école ou ma bio ?",
    a: (
      <>
        Va sur <em>Profil</em> dans la barre latérale, puis clique sur
        <em> Modifier mon profil</em>. Tu peux y mettre à jour ton nom, ton
        école, ta région, les matières et niveaux que tu enseignes, et ta
        bio. Les changements sont visibles aussitôt enregistrés.
      </>
    ),
  },
  {
    q: "Quand pourrai-je suivre d'autres enseignants ?",
    a: (
      <>
        Bientôt disponible. Pour l&apos;instant, tu retrouves toutes les
        publications dans le Fil&nbsp;; tu peux ouvrir le profil d&apos;un
        enseignant en cliquant sur son nom au-dessus d&apos;une fiche.
      </>
    ),
  },
  {
    q: "À qui m'adresser si j'ai une question ou un bug ?",
    a: (
      <>
        Écris-nous à{" "}
        <a
          href="mailto:aide@pedagogia.tn"
          className="text-primary hover:underline underline-offset-4"
        >
          aide@pedagogia.tn
        </a>
        . Décris ce que tu faisais quand le problème est arrivé&nbsp;: on
        revient vers toi vite.
      </>
    ),
  },
];

function FaqItem({
  question,
  answer,
}: {
  question: string;
  answer: React.ReactNode;
}) {
  return (
    <details className="card group p-0 overflow-hidden">
      <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer flex items-center gap-3 px-5 py-4 min-h-[56px] text-white hover:bg-white/[0.03] transition-colors">
        <span className="flex-1 text-body font-medium">{question}</span>
        <ChevronDown
          className="w-5 h-5 text-text-muted shrink-0 transition-transform group-open:rotate-180"
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </summary>
      <div className="px-5 pb-5 pt-1 text-body text-text-muted max-w-prose">
        {answer}
      </div>
    </details>
  );
}
