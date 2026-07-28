import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Archivo, Inter, JetBrains_Mono } from "next/font/google";
import { ContagemRegressiva } from "@/components/contagem-regressiva";
import "./globals.css";

const display = Archivo({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--fonte-display",
  display: "swap",
});

const corpo = Inter({
  subsets: ["latin"],
  variable: "--fonte-corpo",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--fonte-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "xgames",
  description: "Minijogos diários de adivinhação",
};

export const viewport: Viewport = {
  themeColor: "#0e0d0c",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${display.variable} ${corpo.variable} ${mono.variable}`}
    >
      <body className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 border-b border-borda bg-fundo">
          <div className="mx-auto flex h-12 w-full max-w-md items-center gap-3 px-4 sm:max-w-2xl sm:px-6 md:max-w-3xl lg:h-14 lg:max-w-5xl lg:px-8 xl:max-w-6xl 2xl:h-16 2xl:max-w-[88rem] 2xl:px-10">
            <Link
              href="/"
              aria-label="Ir para a página inicial do xgames"
              className="anel-foco -mx-1 flex items-center gap-2 rounded px-1 py-2 active:opacity-80"
            >
              <span
                className="h-4 w-1 rounded-sm bg-acento 2xl:h-5"
                aria-hidden={true}
              />
              <span className="font-display text-lg font-extrabold uppercase tracking-tighter text-texto 2xl:text-xl">
                xgames
              </span>
            </Link>
            <span className="linha-campo h-px flex-1" aria-hidden={true} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-md flex-1 px-4 pb-14 pt-5 sm:max-w-2xl sm:px-6 md:max-w-3xl lg:max-w-5xl lg:px-8 lg:pt-8 xl:max-w-6xl 2xl:max-w-[88rem] 2xl:px-10 2xl:pt-12">
          {children}
        </main>

        <footer className="border-t border-borda">
          <div className="mx-auto flex w-full max-w-md flex-col items-center gap-1 px-4 py-5 sm:max-w-2xl sm:flex-row sm:justify-between sm:px-6 md:max-w-3xl lg:max-w-5xl lg:px-8 xl:max-w-6xl 2xl:max-w-[88rem] 2xl:px-10">
            <p className="font-mono text-xs uppercase tracking-widest text-texto-fraco">
              xgames
            </p>
            <ContagemRegressiva />
          </div>
        </footer>
      </body>
    </html>
  );
}
