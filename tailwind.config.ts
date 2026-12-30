import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#101d32",
        midnight: "#0a1322",
        ivory: "#f3eee5",
        canvas: "#faf7f2",
        surface: "#ffffff",
        subtle: "#f2f4f8",
        gold: "#b99a62",
        steel: "#315c82",
        jade: "#286c66",
        royal: "#1d4ed8",
        ink: "#111827",
        muted: "#475569",
        success: "#286c66",
      },
      fontFamily: {
        sans: [
          "var(--font-ui)",
          '"Plus Jakarta Sans"',
          '"Inter"',
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          "Roboto",
          '"Noto Sans"',
          '"Noto Sans Devanagari"',
          "sans-serif",
        ],
        serif: [
          "var(--font-editorial)",
          '"Newsreader"',
          "Georgia",
          '"Times New Roman"',
          "serif",
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
