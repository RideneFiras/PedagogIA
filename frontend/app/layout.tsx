import type { Metadata } from "next";
import { Montserrat, Inter } from "next/font/google";
import "./globals.css";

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
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={`${montserrat.variable} ${inter.variable}`}>
      <body className="font-sans antialiased bg-bg text-text">{children}</body>
    </html>
  );
}
