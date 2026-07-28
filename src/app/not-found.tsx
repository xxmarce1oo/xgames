import Link from "next/link";
import { IconArrowLeft, IconMoodConfuzed } from "@tabler/icons-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-tile border border-borda bg-superficie text-texto-fraco">
        <IconMoodConfuzed className="h-6 w-6" stroke={2} aria-hidden={true} />
      </span>
      <h1 className="font-display text-3xl font-extrabold uppercase tracking-tighter text-texto">
        Nada por aqui
      </h1>
      <p className="max-w-xs text-base leading-relaxed text-texto-suave">
        Esse jogo não existe ou ainda não foi liberado.
      </p>
      <Link
        href="/"
        className="anel-foco mt-2 inline-flex min-h-[48px] items-center gap-2 rounded-card bg-acento px-5 font-display text-base font-bold uppercase tracking-tight text-fundo transition duration-150 active:scale-95 sm:hover:bg-acento-escuro"
      >
        <IconArrowLeft className="h-5 w-5" stroke={2} aria-hidden={true} />
        Voltar aos jogos
      </Link>
    </div>
  );
}
