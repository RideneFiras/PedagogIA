import Image from "next/image";

const columns = [
  {
    title: "Produit",
    items: ["Fonctionnalités", "Tarifs"],
  },
  {
    title: "Ressources",
    items: ["FAQ", "Documentation", "Support"],
  },
  {
    title: "Entreprise",
    items: ["À propos", "Nous contacter", "CGU", "Politique de confidentialité"],
  },
  {
    title: "Social",
    items: ["LinkedIn", "Facebook"],
  },
];

export function Footer() {
  return (
    <footer className="relative pt-16 pb-10 border-t border-border bg-bg">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-10">
          <div className="sm:col-span-2 md:col-span-1">
            <div className="mb-4">
              <Image
                src="/logo.png"
                alt="Pedagog'IA"
                width={1600}
                height={522}
                className="h-9 w-auto"
              />
            </div>
            <p className="text-sm text-white/70 leading-relaxed">
              L&apos;assistant IA de l&apos;enseignant tunisien.
            </p>
          </div>

          {columns.map((c) => (
            <div key={c.title}>
              <h4 className="font-display font-bold text-white/85 text-sm uppercase tracking-wider mb-3 md:mb-4">
                {c.title}
              </h4>
              <ul className="space-y-0.5">
                {c.items.map((i) => (
                  <li key={i}>
                    <a
                      href="#"
                      className="block py-2 text-sm text-white/75 hover:text-primary transition-colors"
                    >
                      {i}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 pt-8 border-t border-border text-center">
          <p className="text-xs text-white/50">
            Pedagog&apos;IA — L&apos;assistant IA de l&apos;enseignant tunisien · ©
            2026
          </p>
        </div>
      </div>
    </footer>
  );
}
