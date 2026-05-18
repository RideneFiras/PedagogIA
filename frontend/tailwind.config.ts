import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#162639",
        primary: {
          DEFAULT: "#26bc9e",
          hover: "#2DD0AE",
          dark: "#21A88D",
        },
        secondary: "#FFFFFF",
        surface: "#1C3148",
        "surface-2": "#1F3954",
        text: "rgba(255,255,255,0.82)",
        "text-muted": "rgba(255,255,255,0.55)",
        border: "rgba(255,255,255,0.10)",
      },
      fontFamily: {
        display: ["var(--font-montserrat)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      fontSize: {
        // Semantic scale — mirrors CSS custom properties in globals.css.
        // Extends Tailwind defaults; text-xl/text-2xl/etc. remain available.
        display: ["3.5rem", { lineHeight: "1.05" }],
        h1: ["1.875rem", { lineHeight: "1.2" }],
        h2: ["1.375rem", { lineHeight: "1.3" }],
        h3: ["1.125rem", { lineHeight: "1.35" }],
        body: ["1rem", { lineHeight: "1.55" }],
        "body-lg": ["1.25rem", { lineHeight: "1.55" }],
        caption: ["0.875rem", { lineHeight: "1.4" }],
      },
      boxShadow: {
        glow: "0 0 60px -10px rgba(38,188,158,0.35)",
        card: "0 10px 40px -10px rgba(0,0,0,0.4)",
      },
    },
  },
  plugins: [],
};

export default config;
