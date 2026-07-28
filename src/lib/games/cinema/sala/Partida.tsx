"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { IconMovie, IconPlayerTrackNext, IconSearch, IconX } from "@tabler/icons-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buscarFilmes } from "../engine";
import type { FilmeOpcao } from "../types";
import type { AtorDaRodada, Jogador, Rodada, Sala } from "./tipos";

interface Props {
  sala: Sala;
  jogadores: Jogador[];
  rodada: Rodada | null;
  ator: AtorDaRodada | null;
  jogadorId: string | null;
  supabase: SupabaseClient;
}

export default function Partida({
  sala,
  jogadores,
  rodada,
  ator,
  jogadorId,
  supabase,
}: Props) {
  const semMovimento = useReducedMotion();

  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<FilmeOpcao[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pontuou, setPontuou] = useState(false);

  const idBusca = useRef(0);

  // A rodada virou: todo mundo pula pro próximo ator e o input zera.
  useEffect(() => {
    setTermo("");
    setResultados([]);
    setAviso(null);
    setPontuou(false);
  }, [sala.rodada_atual]);

  useEffect(() => {
    const consulta = termo.trim();

    if (consulta.length < 2) {
      setResultados([]);
      setBuscando(false);
      return;
    }

    const meuId = ++idBusca.current;
    setBuscando(true);

    const timer = window.setTimeout(() => {
      buscarFilmes(consulta)
        .then((lista) => {
          if (idBusca.current !== meuId) return;
          setResultados(lista);
        })
        .catch(() => {
          if (idBusca.current !== meuId) return;
          setResultados([]);
        })
        .finally(() => {
          if (idBusca.current !== meuId) return;
          setBuscando(false);
        });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [termo]);

  async function palpitar(filme: FilmeOpcao) {
    if (!jogadorId || !rodada || enviando) return;

    setEnviando(true);
    setAviso(null);

    const { data, error } = await supabase.rpc("palpitar", {
      p_sala: sala.id,
      p_jogador: jogadorId,
      p_rodada_idx: sala.rodada_atual,
      p_filme_id: filme.id,
    });

    setEnviando(false);

    if (error) {
      setAviso("Não consegui enviar o palpite.");
      return;
    }

    const resposta = data?.[0];

    if (resposta?.correto) {
      setPontuou(true);
      setTermo("");
      setResultados([]);
      return;
    }

    if (resposta?.ja_resolvida) {
      setAviso("Alguém chegou primeiro!");
      setTermo("");
      setResultados([]);
      return;
    }

    setAviso("Não é esse — tente outro.");
    setTermo("");
    setResultados([]);
  }

  async function alternarPulo() {
    if (!jogadorId || !rodada) return;

    const jaPedi = rodada.pulos.includes(jogadorId);

    await supabase.rpc("pular", {
      p_sala: sala.id,
      p_jogador: jogadorId,
      p_rodada_idx: sala.rodada_atual,
      p_desfazer: jaPedi,
    });
  }

  const ativos = jogadores.filter(
    (jogador) => Date.now() - new Date(jogador.visto_em).getTime() < 15000,
  ).length;

  const pediPulo = jogadorId ? (rodada?.pulos.includes(jogadorId) ?? false) : false;
  const vencedor = rodada?.vencedor_id
    ? jogadores.find((jogador) => jogador.id === rodada.vencedor_id)
    : null;

  return (
    <div className="space-y-4">
      <ol className="flex items-center gap-2 overflow-x-auto border-b border-borda pb-3">
        {jogadores.map((jogador) => (
          <li
            key={jogador.id}
            className={`flex shrink-0 items-baseline gap-1.5 rounded-card border px-2.5 py-1.5 ${
              jogador.id === jogadorId
                ? "border-acento bg-superficie"
                : "border-borda bg-superficie"
            }`}
          >
            <span className="max-w-[80px] truncate text-sm text-texto">
              {jogador.apelido}
            </span>
            <span className="font-display text-lg font-extrabold tabular-nums leading-none tracking-tighter text-acento">
              {jogador.pontos}
            </span>
          </li>
        ))}
        <li className="ml-auto shrink-0 pl-2 font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
          {sala.rodada_atual}/{sala.rodadas_alvo}
        </li>
      </ol>

      <AnimatePresence mode="wait">
        <motion.section
          key={rodada?.ator_id ?? "sem-rodada"}
          initial={semMovimento ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={semMovimento ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={`flex items-center gap-4 overflow-hidden rounded-card border bg-superficie p-3 ${
            pontuou ? "pulso-vitoria border-acento" : "border-borda"
          }`}
        >
          {ator?.foto_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={ator.foto_url}
              alt={`Foto de ${ator.nome}`}
              className="h-28 w-24 shrink-0 rounded-tile border border-borda object-cover object-top sm:h-32 sm:w-28"
            />
          ) : (
            <div className="flex h-28 w-24 shrink-0 items-center justify-center rounded-tile border border-borda bg-vazio sm:h-32 sm:w-28">
              <IconMovie className="h-8 w-8 text-texto-fraco" stroke={1.5} aria-hidden={true} />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
              cite um filme de
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase leading-[0.95] tracking-tighter text-texto sm:text-3xl">
              {ator?.nome ?? "…"}
            </h2>
          </div>
        </motion.section>
      </AnimatePresence>

      <div className="relative">
        <label htmlFor="busca-filme-sala" className="sr-only">
          Buscar filme
        </label>
        <div className="flex items-center gap-2 rounded-card border border-borda-forte bg-superficie px-3 focus-within:border-acento">
          <IconSearch className="h-5 w-5 shrink-0 text-texto-fraco" stroke={2} aria-hidden={true} />
          <input
            id="busca-filme-sala"
            type="text"
            value={termo}
            onChange={(evento) => setTermo(evento.target.value)}
            placeholder="Digite o nome do filme"
            autoComplete="off"
            disabled={enviando || !jogadorId}
            className="min-h-[52px] w-full bg-transparent text-base text-texto placeholder:text-texto-fraco focus:outline-none disabled:opacity-60"
          />
          {termo ? (
            <button
              type="button"
              onClick={() => setTermo("")}
              aria-label="Limpar busca"
              className="anel-foco -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded text-texto-fraco transition active:scale-95"
            >
              <IconX className="h-5 w-5" stroke={2} aria-hidden={true} />
            </button>
          ) : null}
        </div>

        {termo.trim().length >= 2 ? (
          <ul className="absolute inset-x-0 top-full z-10 mt-1.5 max-h-72 overflow-y-auto rounded-card border border-borda-forte bg-fundo-alto">
            {buscando ? (
              <li className="px-4 py-3 font-mono text-xs uppercase tracking-widest text-texto-fraco">
                buscando
              </li>
            ) : resultados.length === 0 ? (
              <li className="px-4 py-3 text-sm text-texto-suave">Nenhum filme encontrado.</li>
            ) : (
              resultados.map((filme) => (
                <li key={filme.id}>
                  <button
                    type="button"
                    onClick={() => palpitar(filme)}
                    className="flex min-h-[56px] w-full items-center gap-3 p-2 text-left outline-none transition focus-visible:bg-superficie-alta focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acento active:bg-superficie-alta sm:hover:bg-superficie"
                  >
                    {filme.posterUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={filme.posterUrl}
                        alt=""
                        loading="lazy"
                        className="h-[60px] w-10 shrink-0 rounded border border-borda bg-vazio object-cover"
                      />
                    ) : (
                      <div className="flex h-[60px] w-10 shrink-0 items-center justify-center rounded border border-borda bg-vazio">
                        <IconMovie className="h-4 w-4 text-texto-fraco" stroke={2} aria-hidden={true} />
                      </div>
                    )}
                    <span className="min-w-0 flex-1 text-base text-texto">
                      {filme.titulo}
                      {filme.ano ? <span className="text-texto-fraco"> ({filme.ano})</span> : null}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div aria-live="polite" className="min-h-[20px] flex-1">
          {pontuou ? (
            <p className="font-mono text-[11px] uppercase tracking-widest text-acento">
              você marcou!
            </p>
          ) : vencedor ? (
            <p className="font-mono text-[11px] uppercase tracking-widest text-acento">
              {vencedor.apelido} marcou!
            </p>
          ) : aviso ? (
            <p className="font-mono text-[11px] uppercase tracking-widest text-perto">{aviso}</p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={alternarPulo}
          disabled={!jogadorId}
          className={`anel-foco inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded px-2 font-mono text-[11px] uppercase tracking-widest transition active:scale-95 disabled:opacity-40 ${
            pediPulo ? "text-acento" : "text-texto-fraco sm:hover:text-texto"
          }`}
        >
          pular {rodada ? `${rodada.pulos.length}/${Math.max(ativos, 1)}` : ""}
          <IconPlayerTrackNext className="h-4 w-4" stroke={2} aria-hidden={true} />
        </button>
      </div>
    </div>
  );
}
