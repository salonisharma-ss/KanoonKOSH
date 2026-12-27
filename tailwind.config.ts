import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#0f2342",
        blue: "#1d4ed8",
        gold: "#b45309",
        ink: "#111827",
        canvas: "#faf9f6",
        surface: "#ffffff",
        subtle: "#f2f4f8",
        muted: "#475569",
        success: "#0f766e",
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