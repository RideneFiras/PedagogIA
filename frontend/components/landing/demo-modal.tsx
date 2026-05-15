"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { useDemoModal } from "./demo-modal-context";

const roles = [
  "Directeur d'école",
  "Inspecteur",
  "Responsable délégation",
  "Enseignant référent",
  "Autre",
];

const sizes = ["1–10", "11–50", "51–200", "200+"];

export function DemoModal() {
  const { open, closeModal } = useDemoModal();
  const [submitted, setSubmitted] = useState(false);
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    if (!open) {
      // reset on close after small delay
      const t = setTimeout(() => {
        setSubmitted(false);
        setConsent(false);
      }, 300);
      return () => clearTimeout(t);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, closeModal]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!consent) return;
    setSubmitted(true);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6 bg-black/70 backdrop-blur-sm"
          onClick={closeModal}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-border bg-surface shadow-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeModal}
              aria-label="Fermer"
              className="absolute top-4 right-4 p-2 rounded-full text-white/70 hover:bg-white/10 hover:text-white transition-colors z-10"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-6 md:p-10">
              {!submitted ? (
                <>
                  <h3 className="font-display font-extrabold text-primary text-2xl md:text-3xl tracking-tight mb-2">
                    Demander une démo
                  </h3>
                  <p className="text-text-muted mb-7">
                    Réponse sous 24 h. Licence institutionnelle sur mesure.
                  </p>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field
                        id="name"
                        label="Nom & Prénom"
                        required
                        placeholder="Mohamed Ben Ali"
                      />
                      <Field
                        id="email"
                        label="Email professionnel"
                        type="email"
                        required
                        placeholder="vous@etablissement.tn"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field
                        id="phone"
                        label="Téléphone"
                        type="tel"
                        required
                        placeholder="+216 ..."
                      />
                      <SelectField
                        id="role"
                        label="Fonction"
                        required
                        options={roles}
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field
                        id="institution"
                        label="Établissement / Délégation"
                        required
                        placeholder="Lycée pilote de Tunis"
                      />
                      <SelectField
                        id="size"
                        label="Nombre d'enseignants concernés"
                        required
                        options={sizes}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="message"
                        className="block text-sm font-medium text-white mb-2"
                      >
                        Message / Besoins spécifiques
                      </label>
                      <textarea
                        id="message"
                        name="message"
                        rows={3}
                        className="w-full rounded-xl border border-border bg-bg/60 px-4 py-3 text-white placeholder:text-white/30 focus:border-primary focus:outline-none"
                        placeholder="Optionnel"
                      />
                    </div>

                    <label className="flex items-start gap-3 cursor-pointer pt-2">
                      <input
                        type="checkbox"
                        required
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-1 w-4 h-4 rounded border-white/30 bg-bg/60 accent-primary cursor-pointer"
                      />
                      <span className="text-sm text-text">
                        J&apos;accepte d&apos;être contacté par
                        Pedagog&apos;IA concernant cette demande.
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={!consent}
                      className="w-full rounded-full bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed px-6 py-3.5 font-semibold text-bg transition-colors mt-3 cursor-pointer"
                    >
                      Envoyer la demande
                    </button>
                  </form>
                </>
              ) : (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4 }}
                  className="py-10 text-center"
                >
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/15 text-primary mb-5">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h3 className="font-display font-extrabold text-white text-2xl md:text-3xl mb-3">
                    Merci&nbsp;!
                  </h3>
                  <p className="text-text max-w-md mx-auto leading-relaxed">
                    Un membre de notre équipe vous contactera sous 24 h pour
                    organiser votre démo personnalisée.
                  </p>
                  <button
                    onClick={closeModal}
                    className="mt-7 inline-flex rounded-full border border-white/60 hover:border-white px-6 py-3 font-semibold text-white hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    Fermer
                  </button>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Field({
  id,
  label,
  required,
  placeholder,
  type = "text",
}: {
  id: string;
  label: string;
  required?: boolean;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-white mb-2"
      >
        {label}
        {required && <span className="text-primary"> *</span>}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        required={required}
        placeholder={placeholder}
        className="w-full rounded-xl border border-border bg-bg/60 px-4 py-3 text-white placeholder:text-white/30 focus:border-primary focus:outline-none"
      />
    </div>
  );
}

function SelectField({
  id,
  label,
  required,
  options,
}: {
  id: string;
  label: string;
  required?: boolean;
  options: string[];
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-white mb-2"
      >
        {label}
        {required && <span className="text-primary"> *</span>}
      </label>
      <select
        id={id}
        name={id}
        required={required}
        defaultValue=""
        className="w-full rounded-xl border border-border bg-bg/60 px-4 py-3 text-white focus:border-primary focus:outline-none cursor-pointer"
      >
        <option value="" disabled className="bg-surface">
          Sélectionner...
        </option>
        {options.map((o) => (
          <option key={o} value={o} className="bg-surface">
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}
