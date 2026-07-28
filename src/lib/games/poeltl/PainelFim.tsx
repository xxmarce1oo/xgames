"use client";

import { useEffect, useMemo, useState } from "react";
import {
  IconCheck,
  IconClock,
  IconFlame,
  IconShare2,
  IconTrophy,
} from "@tabler/icons-react";
import {
  copiarTexto,
  formatarContagem,
  montarTextoCompartilhavel,
  registrarResultado,
  segundosAteMeiaNoite,
} from "./storage";
import { MAX_TENTATIVAS, type Feedback, type Jogador, type Streak } from "./types";

export function PainelFim({
  data,
  palpites,
  ganhou,
  alvo,
}: {
  data: string;
  palpites: Feedback[];
  ganhou: boolean;
  alvo?: Jogador;
}) {
  const [streak, setStreak] = useState<Streak | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [erroCopia, setErroCopia] = useState(false);
  const [restante, setRestante] = useState(segundosAteMeiaNoite);

  useEffect(() => {
    setStreak(registrarResultado(ganhou, data));
  }, [ganhou, data]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRestante(segundosAteMeiaNoite());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!copiado) return;
    const timer = window.setTimeout(() => setCopiado(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiado]);

  const texto = useMemo(
    () => montarTextoCompartilhavel(data, palpites, ganhou),
    [data, palpites, ganhou],
  );

  async function compartilhar() {
    const ok = await copiarTexto(texto);
    setCopiado(ok);
    setErroCopia(!ok);
  }

  return (
    <section
      className={`space-y-4 rounded-card border p-4 ${
        ganhou
          ? "pulso-vitoria border-acento bg-superficie"
          : "border-borda bg-superficie"
      }`}
    >
      <div className="space-y-1 text-center">
        <p
          className={`font-display text-xl font-extrabold uppercase tracking-tight ${
            ganhou ? "text-acento" : "text-texto"
          }`}
        >
          {ganhou ? "Você acertou" : "Não foi dessa vez"}
        </p>
        <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
          {ganhou
            ? `${palpites.length} de ${MAX_TENTATIVAS} tentativas`
            : "o jogador de hoje era"}
        </p>
      </div>

      {alvo ? (
        <div className="flex items-center justify-center gap-3 rounded-card border border-borda bg-superficie-alta p-3">
          {alvo.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={alvo.foto_url}
              alt=""
              className="h-12 w-12 rounded-full border border-borda object-cover"
            />
          ) : null}
          <p className="font-display text-lg font-bold tracking-tight text-texto">
            {alvo.nome}
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-card border border-borda bg-superficie-alta p-3 text-center">
          <p className="flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-texto-fraco">
            <IconFlame className="h-3.5 w-3.5 text-perto" stroke={2} aria-hidden={true} />
            sequência
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold tabular-nums leading-none tracking-tighter text-texto">
            {streak?.atual ?? 0}
          </p>
        </div>
        <div className="rounded-card border border-borda bg-superficie-alta p-3 text-center">
          <p className="flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-texto-fraco">
            <IconTrophy className="h-3.5 w-3.5 text-texto-suave" stroke={2} aria-hidden={true} />
            recorde
          </p>
          <p className="mt-1 font-display text-3xl font-extrabold tabular-nums leading-none tracking-tighter text-texto">
            {streak?.melhor ?? 0}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={compartilhar}
        aria-label="Copiar resultado para compartilhar"
        className="anel-foco flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-acento px-4 font-display text-base font-bold uppercase tracking-tight text-fundo transition duration-150 active:scale-95 sm:hover:bg-acento-escuro"
      >
        {copiado ? (
          <IconCheck className="h-5 w-5" stroke={2.25} aria-hidden={true} />
        ) : (
          <IconShare2 className="h-5 w-5" stroke={2.25} aria-hidden={true} />
        )}
        {copiado ? "Copiado!" : "Compartilhar"}
      </button>

      {erroCopia ? (
        <div className="space-y-2">
          <p className="text-sm text-texto-suave">
            Não consegui copiar. Selecione o texto abaixo:
          </p>
          <pre className="overflow-x-auto whitespace-pre-wrap rounded-card border border-borda bg-fundo p-3 font-mono text-xs text-texto-suave">
            {texto}
          </pre>
        </div>
      ) : null}

      <p className="flex items-center justify-center gap-1.5 font-mono text-xs text-texto-fraco">
        <IconClock className="h-3.5 w-3.5" stroke={2} aria-hidden={true} />
        próximo em{" "}
        <span className="tabular-nums text-texto-suave">
          {formatarContagem(restante)}
        </span>
      </p>
    </section>
  );
}
