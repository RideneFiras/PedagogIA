"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Image from "next/image";

import { GoogleButton } from "@/features/auth/google-button";

const links = [
  { href: "#features", label: "Fonctionnalités" },
  { href: "#tech", label: "Technologie IA" },
  { href: "#pricing", label: "Tarifs" },
  { href: "#b2b", label: "Pour les écoles" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "backdrop-blur-md bg-[rgba(22,38,57,0.85)] border-b border-border"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 md:h-20 flex items-center justify-between">
        {/* Mobile: hamburger left */}
        <button
          aria-label="Ouvrir le menu"
          onClick={() => setMenuOpen(true)}
          className="md:hidden text-white p-2 -ml-2"
        >
          <Menu className="w-6 h-6" />
        </button>

        {/* Logo */}
        <a
          href="#top"
          className="flex items-center group"
          aria-label="Pedagog'IA — accueil"
        >
          <Image
            src="/logo.png"
            alt="Pedagog'IA"
            width={1600}
            height={522}
            className="h-8 md:h-10 w-auto"
            priority
          />
        </a>

        {/* Desktop links */}
        <nav className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm text-text hover:text-white transition-colors"
            >
              {l.label}
            </a>
          ))}
        </nav>

        {/* Se connecter */}
        <GoogleButton
          variant="pill"
          size="md"
          label="Se connecter"
          withIcon={false}
        />
      </div>

      {/* Mobile menu overlay */}
      {menuOpen && (
        <div className="fixed inset-0 bg-bg z-50 md:hidden flex flex-col">
          <div className="h-16 px-4 flex items-center justify-between border-b border-border">
            <span className="font-display font-extrabold text-white text-xl">
              Pedagog<span className="text-primary">&apos;IA</span>
            </span>
            <button
              aria-label="Fermer le menu"
              onClick={() => setMenuOpen(false)}
              className="text-white inline-flex items-center justify-center w-11 h-11 -mr-2 rounded-full hover:bg-white/5 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <nav className="flex-1 flex flex-col gap-2 p-6">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMenuOpen(false)}
                className="block py-4 text-2xl font-display font-bold text-white border-b border-border"
              >
                {l.label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
