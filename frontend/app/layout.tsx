import type { Metadata, Viewport } from "next";
import { Montserrat, Inter } from "next/font/google";
import "./globals.css";

import { InstallPrompt } from "@/features/pwa/InstallPrompt";
import { ServiceWorkerRegister } from "@/features/pwa/ServiceWorkerRegister";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["700", "800"],
  style: ["normal", "italic"],
  variable: "--font-montserrat",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Pedagog'IA — Assistant IA Enseignant Tunisien · Gagnez 3 h/jour",
  description:
    "Génère tes fiches de cours en 30 secondes grâce à l'IA. Alignée avec le programme officiel tunisien. Gratuit pour commencer.",
  keywords: [
    "enseignant tunisie",
    "IA éducation",
    "préparation cours",
    "burn-out enseignant",
    "assistant pédagogique",
    "fiches cours automatiques",
    "Pedagog'IA",
  ],
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  // Next.js auto-discovers app/manifest.ts at /manifest.webmanifest, but
  // we set it explicitly so the <link rel="manifest"> tag is wired into
  // <head> on every page (Phase 1.5.K — PWA install).
  manifest: "/manifest.webmanifest",
};

/**
 * Phase 1.5.K — viewport / theme-color. `themeColor` tints the mobile
 * status bar to match the topbar background (CLAUDE.md §5 brand bg)
 * once the user installs the PWA. `width=device-width` is the Next
 * 14 default; we re-declare so the viewport object owns the surface.
 */
export const viewport: Viewport = {
  themeColor: "#162639",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={`${montserrat.variable} ${inter.variable}`}>
      <body className="font-sans antialiased bg-bg text-text">
        {children}
        {/* Phase 1.5.K — PWA support. Both components self-gate (no SW
            registration without `serviceWorker` in navigator, no install
            banner without `beforeinstallprompt` + 2+ sessions). */}
        <ServiceWorkerRegister />
        <InstallPrompt />
      </body>
    </html>
  );
}
