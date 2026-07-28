import Link from "next/link";
import { notFound } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";
import { registry } from "@/lib/games/registry";
import { IconeJogo } from "@/components/icone-jogo";

export function generateStaticParams() {
  return Object.keys(registry).map((id) => ({ id }));
}

export default async function JogoPage({
  params,
}: {
  params: { id: string };
}) {
  const jogo = registry[params.id];

  if (!jogo) {
    notFound();
  }

  const { Componente } = jogo;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/"
        className="anel-foco -mx-1 inline-flex w-fit items-center gap-1.5 rounded px-1 py-2 font-mono text-[11px] uppercase tracking-widest text-texto-fraco transition-colors active:text-texto sm:hover:text-texto"
      >
        <IconArrowLeft className="h-3.5 w-3.5" stroke={2.5} aria-hidden={true} />
        todos os jogos
      </Link>

      <header className="flex items-center gap-3 border-b border-borda pb-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile border border-borda-forte bg-superficie text-acento">
          <IconeJogo nome={jogo.icone} className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold uppercase tracking-tighter text-texto lg:text-3xl">
            {jogo.nome}
          </h1>
          <p className="mt-0.5 text-sm leading-snug text-texto-suave">
            {jogo.descricao}
          </p>
        </div>
      </header>

      <Componente jogoId={jogo.id} />
    </div>
  );
}
