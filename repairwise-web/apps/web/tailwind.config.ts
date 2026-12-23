import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        stone: {
          ground: "var(--p-bg)",
          surface: "var(--p-surface)",
          card: "var(--p-card)",
          raised: "var(--p-raised)",
        },
        ink: {
          primary: "var(--p-ink)",
          secondary: "var(--p-secondary)",
          muted: "var(--p-muted)",
        },
        accent: {
          DEFAULT: "var(--p-accent)",
          hover: "var(--p-accent-hover)",
          ink: "var(--p-accent-ink)",
        },
      },
      fontFamily: {
        sans: ['"Mona Sans"', "system-ui", "-apple-system", "sans-serif"],
        mono: ['"Geist Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
