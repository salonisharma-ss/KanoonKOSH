import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111111",
        charcoal: "#252525",
        paper: "#ffffff",
        ivory: "#f5f3ee",
        canvas: "#f5f3ee",
        surface: "#ffffff",
        subtle: "#efede7",
        stone: "#d8d5ce",
        oxblood: "#762b3c",
        navy: "#111111",
        gold: "#762b3c",
        muted: "#4a4945",
        royal: "#1d4ed8",
        jade: "#286c66",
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
