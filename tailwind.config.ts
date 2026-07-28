import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        fundo: "var(--base)",
        "fundo-alto": "var(--base-elevada)",
        superficie: "var(--superficie)",
        "superficie-alta": "var(--superficie-alta)",
        borda: "var(--borda)",
        "borda-forte": "var(--borda-forte)",
        texto: "var(--texto)",
        "texto-suave": "var(--texto-suave)",
        "texto-fraco": "var(--texto-fraco)",
        acerto: "var(--acerto)",
        "acerto-borda": "var(--acerto-borda)",
        perto: "var(--perto)",
        "perto-borda": "var(--perto-borda)",
        erro: "var(--erro)",
        "erro-borda": "var(--erro-borda)",
        vazio: "var(--vazio)",
        acento: "var(--acento)",
        "acento-escuro": "var(--acento-escuro)",
      },
      fontFamily: {
        display: ["var(--fonte-display)", "system-ui", "sans-serif"],
        sans: ["var(--fonte-corpo)", "system-ui", "sans-serif"],
        mono: ["var(--fonte-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        tile: "var(--raio-tile)",
        card: "var(--raio-card)",
      },
    },
  },
  plugins: [],
};

export default config;
