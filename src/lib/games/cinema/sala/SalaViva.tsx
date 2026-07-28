"use client";

import { useState } from "react";
import Link from "next/link";
import { IconCheck, IconCopy, IconPlayerPlay, IconTrophy } from "@tabler/icons-react";
import Partida from "./Partida";
import { useSala } from "./useSala";
import { MIN_JOGADORES, MAX_JOGADORES } from "./tipos";

export default function SalaViva({ codigo }: { codigo: string }) {
  const { sala, jogadores, rodada, ator, jogadorId, carregando, erro, supabase } =
    useSala(codigo);

  const [copiado, setCopiado] = useState(false);
  const [iniciando, setIniciando] = useState(false);

  if (carregando) {
    return (
      <div className="h-40 animate-pulse rounded-card border border-borda bg-superficie" />
    );
  }

  if (erro || !sala) {
    return (
      <div className="space-y-4 rounded-card border border-borda bg-superficie p-6 text-center">
        <p className="text-base text-texto-suave">{erro ?? "Sala não encontrada."}</p>
        <Link
          href="/cinema/sala"
          className="anel-foco inline-flex min-h-[48px] items-center rounded-card bg-acento px-5 font-display text-base font-bold uppercase tracking-tight text-fundo transition active:scale-95"
        >
          Voltar
        </Link>
      </div>
    );
  }

  const souDono = jogadorId !== null && jogadorId === sala.dono_id;

  async function comecar() {
    if (!jogadorId || !sala) return;

    setIniciando(true);
    await supabase.rpc("comecar_sala", {
      p_sala: sala.id,
      p_jogador: jogadorId,
    });
    setIniciando(false);
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(sala!.codigo);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1500);
    } catch {
      // Sem clipboard o jogador dita o código na voz mesmo.
    }
  }

  if (sala.status === "aguardando") {
    return (
      <div className="space-y-6 lg:mx-auto lg:max-w-md">
        <div className="rounded-card border border-borda bg-superficie p-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            código da sala
          </p>
          <button
            type="button"
            onClick={copiar}
            className="anel-foco mt-2 inline-flex items-center gap-3 rounded px-2 py-1"
          >
            <span className="font-display text-5xl font-extrabold uppercase tracking-[0.2em] text-texto">
              {sala.codigo}
            </span>
            {copiado ? (
              <IconCheck className="h-5 w-5 text-acento" stroke={2.5} aria-hidden={true} />
            ) : (
              <IconCopy className="h-5 w-5 text-texto-fraco" stroke={2} aria-hidden={true} />
            )}
          </button>
          <p className="mt-2 text-sm text-texto-suave">
            {copiado ? "Copiado!" : "Toque para copiar e mandar pros amigos."}
          </p>
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            jogadores {jogadores.length}/{MAX_JOGADORES}
          </p>
          <ul className="space-y-1.5">
            {jogadores.map((jogador) => (
              <li
                key={jogador.id}
                className={`flex min-h-[52px] items-center gap-2 rounded-card border px-4 ${
                  jogador.id === jogadorId
                    ? "border-acento bg-superficie"
                    : "border-borda bg-superficie"
                }`}
              >
                <span className="flex-1 truncate text-base text-texto">
                  {jogador.apelido}
                </span>
                {jogador.id === sala.dono_id ? (
                  <span className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
                    dono
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>

        {souDono ? (
          <button
            type="button"
            onClick={comecar}
            disabled={jogadores.length < MIN_JOGADORES || iniciando}
            className="anel-foco flex min-h-[56px] w-full items-center justify-center gap-2 rounded-card bg-acento px-4 font-display text-base font-bold uppercase tracking-tight text-fundo transition duration-150 active:scale-95 disabled:opacity-40 sm:hover:bg-acento-escuro"
          >
            <IconPlayerPlay className="h-5 w-5" stroke={2.5} aria-hidden={true} />
            {jogadores.length < MIN_JOGADORES
              ? `Aguardando ${MIN_JOGADORES - jogadores.length}…`
              : "Começar"}
          </button>
        ) : (
          <p className="text-center font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            aguardando o dono começar
          </p>
        )}
      </div>
    );
  }

  if (sala.status === "jogando") {
    return (
      <Partida
        sala={sala}
        jogadores={jogadores}
        rodada={rodada}
        ator={ator}
        jogadorId={jogadorId}
        supabase={supabase}
      />
    );
  }

  const ranking = [...jogadores].sort((a, b) => b.pontos - a.pontos);
  const campeao = ranking[0];

  return (
    <div className="space-y-6 lg:mx-auto lg:max-w-md">
      <div className="flex flex-col items-center gap-2 rounded-card border border-acento bg-superficie px-6 py-10 text-center">
        <IconTrophy className="h-8 w-8 text-acento" stroke={2} aria-hidden={true} />
        <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
          vencedor
        </p>
        <p className="font-display text-3xl font-extrabold uppercase tracking-tighter text-texto">
          {campeao?.apelido ?? "—"}
        </p>
        <p className="text-sm text-texto-suave">{campeao?.pontos ?? 0} pontos</p>
      </div>

      <ol className="space-y-1.5">
        {ranking.map((jogador, posicao) => (
          <li
            key={jogador.id}
            className="flex min-h-[52px] items-center gap-3 rounded-card border border-borda bg-superficie px-4"
          >
            <span className="font-mono text-[11px] tabular-nums text-texto-fraco">
              {posicao + 1}
            </span>
            <span className="flex-1 truncate text-base text-texto">{jogador.apelido}</span>
            <span className="font-display text-xl font-extrabold tabular-nums tracking-tighter text-acento">
              {jogador.pontos}
            </span>
          </li>
        ))}
      </ol>

      <div className="space-y-3">
        <Link
          href="/cinema/sala"
          className="anel-foco flex min-h-[56px] w-full items-center justify-center rounded-card bg-acento px-4 font-display text-base font-bold uppercase tracking-tight text-fundo transition active:scale-95 sm:hover:bg-acento-escuro"
        >
          Nova partida
        </Link>
        <Link
          href="/jogo/cinema"
          className="anel-foco flex min-h-[56px] w-full items-center justify-center rounded-card border border-borda-forte bg-superficie px-4 font-display text-base font-bold uppercase tracking-tight text-texto transition active:scale-95 sm:hover:bg-superficie-alta"
        >
          Jogar sozinho
        </Link>
      </div>
    </div>
  );
}
