"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconSearch, IconX } from "@tabler/icons-react";
import { avaliarPalpite, buscarJogadores, getPuzzleHoje, revelarAlvo } from "./engine";
import { lerProgresso, salvarProgresso } from "./storage";
import { PalpiteLinha } from "./PalpiteLinha";
import { PainelFim } from "./PainelFim";
import {
  MAX_TENTATIVAS,
  type Feedback,
  type Jogador,
  type ProgressoDia,
  type StatusPartida,
} from "./types";

export default function PoeltlGame() {
  const [data, setData] = useState<string | null>(null);
  const [puzzleId, setPuzzleId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const [palpites, setPalpites] = useState<Feedback[]>([]);
  const [status, setStatus] = useState<StatusPartida>("jogando");
  const [alvo, setAlvo] = useState<Jogador | undefined>(undefined);

  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<Jogador[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [recemRevelado, setRecemRevelado] = useState<string | null>(null);

  const idBusca = useRef(0);

  useEffect(() => {
    let ativo = true;

    getPuzzleHoje()
      .then((puzzle) => {
        if (!ativo) return;

        setPuzzleId(puzzle.puzzleId);
        setData(puzzle.data);

        const salvo = lerProgresso(puzzle.data);
        if (salvo) {
          setPalpites(salvo.palpites);
          setStatus(salvo.status);
          setAlvo(salvo.alvo);
        }
      })
      .catch(() => {
        if (ativo) setErro("Não consegui carregar o jogo de hoje.");
      });

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    const q = termo.trim();

    if (q.length < 2 || status !== "jogando") {
      setResultados([]);
      setBuscando(false);
      return;
    }

    setBuscando(true);
    const atual = ++idBusca.current;

    const timer = window.setTimeout(() => {
      buscarJogadores(q)
        .then((lista) => {
          if (atual !== idBusca.current) return;
          setResultados(lista);
        })
        .catch(() => {
          if (atual === idBusca.current) setResultados([]);
        })
        .finally(() => {
          if (atual === idBusca.current) setBuscando(false);
        });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [termo, status]);

  const persistir = useCallback((progresso: ProgressoDia) => {
    salvarProgresso(progresso);
  }, []);

  async function palpitar(jogador: Jogador) {
    if (!puzzleId || !data || status !== "jogando" || enviando) return;
    if (palpites.some((p) => p.palpite.id === jogador.id)) {
      setTermo("");
      setResultados([]);
      return;
    }

    setEnviando(true);
    setTermo("");
    setResultados([]);

    try {
      const feedback = await avaliarPalpite(puzzleId, jogador.id);
      const lista = [feedback, ...palpites];

      let proximoStatus: StatusPartida = "jogando";
      let proximoAlvo = feedback.alvo;

      if (feedback.correto) {
        proximoStatus = "ganhou";
      } else if (lista.length >= MAX_TENTATIVAS) {
        proximoStatus = "perdeu";
        proximoAlvo = await revelarAlvo(puzzleId);
      }

      setPalpites(lista);
      setStatus(proximoStatus);
      setAlvo(proximoAlvo);
      setRecemRevelado(feedback.palpite.id);
      persistir({ data, palpites: lista, status: proximoStatus, alvo: proximoAlvo });
    } catch {
      setErro("Não consegui avaliar esse palpite. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (erro && !puzzleId) {
    return (
      <p className="rounded-card border border-borda bg-superficie p-6 text-center text-base text-texto-suave">
        {erro}
      </p>
    );
  }

  if (!puzzleId || !data) {
    return (
      <div className="space-y-4" role="status" aria-label="Preparando o jogo de hoje">
        <div className="h-12 animate-pulse rounded-card border border-borda bg-superficie" />
        <ul className="grid grid-cols-6 gap-1">
          {Array.from({ length: 6 }).map((_, indice) => (
            <li
              key={indice}
              className="aspect-square animate-pulse rounded-tile border border-borda bg-vazio"
              style={{ animationDelay: `${indice * 90}ms` }}
            />
          ))}
        </ul>
        <p className="font-mono text-xs uppercase tracking-widest text-texto-fraco">
          preparando o jogo de hoje
        </p>
      </div>
    );
  }

  const encerrado = status !== "jogando";
  const restantes = MAX_TENTATIVAS - palpites.length;

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-8 2xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] 2xl:gap-12">
      <div className="space-y-5 lg:sticky lg:top-20">
        <div className="flex items-baseline justify-between gap-3 border-b border-borda pb-3">
          <span className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            tentativas
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums leading-none tracking-tighter text-texto">
            {palpites.length}
            <span className="text-texto-fraco">/{MAX_TENTATIVAS}</span>
          </span>
        </div>

        {encerrado ? (
          <PainelFim
            data={data}
            palpites={palpites}
            ganhou={status === "ganhou"}
            alvo={alvo}
          />
        ) : (
          <div className="relative">
            <label htmlFor="busca-jogador" className="sr-only">
              Buscar jogador
            </label>
            <div className="flex items-center gap-2 rounded-card border border-borda-forte bg-superficie px-3 focus-within:border-acento">
              <IconSearch
                className="h-5 w-5 shrink-0 text-texto-fraco"
                stroke={2}
                aria-hidden={true}
              />
              <input
                id="busca-jogador"
                type="text"
                value={termo}
                onChange={(evento) => setTermo(evento.target.value)}
                placeholder="Digite o nome do jogador"
                autoComplete="off"
                disabled={enviando}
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
                  <li className="px-4 py-3 text-sm text-texto-suave">
                    Nenhum jogador encontrado.
                  </li>
                ) : (
                  resultados.map((jogador) => (
                    <li key={jogador.id}>
                      <button
                        type="button"
                        onClick={() => palpitar(jogador)}
                        className="flex min-h-[56px] w-full items-center gap-3 px-3 text-left outline-none transition focus-visible:bg-superficie-alta focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-acento active:bg-superficie-alta sm:hover:bg-superficie"
                      >
                        {jogador.foto_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={jogador.foto_url}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-full border border-borda bg-superficie-alta object-cover"
                          />
                        ) : (
                          <span className="h-9 w-9 shrink-0 rounded-full border border-borda bg-superficie-alta" />
                        )}
                        <span className="min-w-0 flex-1 truncate text-base text-texto">
                          {jogador.nome}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>
        )}

        {!encerrado ? (
          <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            {restantes} {restantes === 1 ? "palpite restante" : "palpites restantes"}
          </p>
        ) : null}

        {erro ? <p className="text-sm text-perto">{erro}</p> : null}
      </div>

      {palpites.length > 0 ? (
        <ul className="mt-6 space-y-2 lg:mt-0">
          {palpites.map((feedback) => (
            <PalpiteLinha
              key={feedback.palpite.id}
              feedback={feedback}
              animar={feedback.palpite.id === recemRevelado}
            />
          ))}
        </ul>
      ) : (
        <div className="mt-6 hidden rounded-card border border-dashed border-borda p-6 lg:mt-0 lg:block">
          <ul className="grid grid-cols-6 gap-1 opacity-40">
            {Array.from({ length: 6 }).map((_, indice) => (
              <li
                key={indice}
                className="aspect-square rounded-tile border border-dashed border-borda bg-vazio"
              />
            ))}
          </ul>
          <p className="mt-4 text-center font-mono text-xs uppercase tracking-widest text-texto-fraco">
            seus palpites aparecem aqui
          </p>
        </div>
      )}
    </div>
  );
}
