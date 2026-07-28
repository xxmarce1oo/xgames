"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  IconArrowRight,
  IconCheck,
  IconChevronRight,
  IconFlag,
  IconMovie,
  IconUsers,
  IconPlayerTrackNext,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import {
  buscarFilmes,
  reportarAusente,
  reportarFilme,
  revelarFilmes,
  sortearAtor,
  validarFilme,
} from "./engine";
import {
  CHAVE_RECORDE,
  TENTATIVAS_POR_ATOR,
  type Ator,
  type FilmeOpcao,
  type StatusRodada,
} from "./types";

function lerRecorde(): number {
  if (typeof window === "undefined") return 0;

  try {
    const bruto = window.localStorage.getItem(CHAVE_RECORDE);
    const valor = Number(bruto);
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  } catch {
    return 0;
  }
}

function salvarRecorde(valor: number) {
  try {
    window.localStorage.setItem(CHAVE_RECORDE, String(valor));
  } catch {
    // Sem persistência: a sessão continua normalmente.
  }
}

export default function CinemaGame() {
  const semMovimento = useReducedMotion();

  const [ator, setAtor] = useState<Ator | null>(null);
  const [jogados, setJogados] = useState<string[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [acabou, setAcabou] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [status, setStatus] = useState<StatusRodada>("jogando");
  const [tentativas, setTentativas] = useState(0);
  const [acertoTitulo, setAcertoTitulo] = useState<string | null>(null);
  const [revelados, setRevelados] = useState<string[]>([]);
  const [errou, setErrou] = useState(false);

  const [acertos, setAcertos] = useState(0);
  const [rodadas, setRodadas] = useState(0);
  const [sequencia, setSequencia] = useState(0);
  const [recorde, setRecorde] = useState(0);

  const [recusado, setRecusado] = useState<FilmeOpcao | null>(null);
  const [reportado, setReportado] = useState(false);
  const [reportando, setReportando] = useState(false);
  const [ausenteEnviado, setAusenteEnviado] = useState(false);

  const [termo, setTermo] = useState("");
  const [resultados, setResultados] = useState<FilmeOpcao[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [enviando, setEnviando] = useState(false);

  const idBusca = useRef(0);

  const proximoAtor = useCallback(async (excluir: string[]) => {
    setCarregando(true);
    setErro(null);

    try {
      const sorteado = await sortearAtor(excluir);

      if (!sorteado) {
        setAcabou(true);
        setAtor(null);
        return;
      }

      setAtor(sorteado);
      setStatus("jogando");
      setTentativas(0);
      setAcertoTitulo(null);
      setRevelados([]);
      setErrou(false);
      setRecusado(null);
      setReportado(false);
      setTermo("");
      setResultados([]);
    } catch {
      setErro("Não consegui sortear um ator. Tente de novo.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    setRecorde(lerRecorde());
    proximoAtor([]);
  }, [proximoAtor]);

  useEffect(() => {
    const consulta = termo.trim();

    // Cada busca nova pode ter outra falta pra reportar.
    setAusenteEnviado(false);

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
    if (!ator || enviando || status !== "jogando") return;

    setEnviando(true);
    setErro(null);
    setErrou(false);

    try {
      const { correto, titulo } = await validarFilme(ator.atorId, filme.id);

      if (correto) {
        const novaSequencia = sequencia + 1;

        setStatus("acertou");
        setAcertoTitulo(titulo || filme.titulo);
        setAcertos((valor) => valor + 1);
        setRodadas((valor) => valor + 1);
        setSequencia(novaSequencia);
        setTermo("");
        setResultados([]);

        if (novaSequencia > recorde) {
          setRecorde(novaSequencia);
          salvarRecorde(novaSequencia);
        }

        return;
      }

      const usadas = tentativas + 1;
      setTentativas(usadas);
      setErrou(true);
      setRecusado(filme);
      setReportado(false);
      setTermo("");
      setResultados([]);

      if (usadas >= TENTATIVAS_POR_ATOR) {
        setStatus("estourou");
        setRodadas((valor) => valor + 1);
        setSequencia(0);
        setRevelados(await revelarFilmes(ator.atorId));
      }
    } catch {
      setErro("Não consegui validar esse palpite. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  function avancar() {
    if (!ator) return;
    const lista = [...jogados, ator.atorId];
    setJogados(lista);
    proximoAtor(lista);
  }

  async function reportarFalta() {
    if (!ator || reportando) return;

    const texto = termo.trim();
    if (texto.length < 2) return;

    setReportando(true);

    try {
      await reportarAusente(ator.atorId, texto);
    } finally {
      setAusenteEnviado(true);
      setReportando(false);
    }
  }

  async function reportar() {
    if (!ator || !recusado || reportando) return;

    setReportando(true);

    try {
      await reportarFilme(ator.atorId, recusado);
    } finally {
      // Some o botão de qualquer jeito: insistir no report não ajuda o jogador.
      setReportado(true);
      setReportando(false);
    }
  }

  // Pular conta como rodada perdida: senão dava pra rolar o dado até vir um ator fácil.
  function pular() {
    if (!ator || enviando || carregando) return;
    setRodadas((valor) => valor + 1);
    setSequencia(0);
    avancar();
  }

  if (erro && !ator) {
    return (
      <p className="rounded-card border border-borda bg-superficie p-6 text-center text-base text-texto-suave">
        {erro}
      </p>
    );
  }

  if (acabou) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-borda bg-superficie px-6 py-14 text-center">
        <p className="font-display text-2xl font-extrabold uppercase tracking-tighter text-texto">
          Fim do elenco
        </p>
        <p className="max-w-xs text-sm leading-relaxed text-texto-suave">
          Você passou por todos os atores disponíveis: {acertos} de {rodadas}.
        </p>
        <button
          type="button"
          onClick={() => {
            setJogados([]);
            setAcertos(0);
            setRodadas(0);
            setSequencia(0);
            setAcabou(false);
            proximoAtor([]);
          }}
          className="anel-foco mt-2 inline-flex min-h-[48px] items-center gap-2 rounded-card bg-acento px-5 font-display text-base font-bold uppercase tracking-tight text-fundo transition duration-150 active:scale-95 sm:hover:bg-acento-escuro"
        >
          Recomeçar
        </button>
        <Link
          href="/cinema/sala"
          className="anel-foco inline-flex min-h-[48px] items-center gap-2 rounded-card border border-borda-forte px-5 font-display text-base font-bold uppercase tracking-tight text-texto transition duration-150 active:scale-95 sm:hover:bg-superficie-alta"
        >
          <IconUsers className="h-5 w-5" stroke={2} aria-hidden={true} />
          Jogar com amigos
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 lg:mx-auto lg:max-w-2xl">
      <Link
        href="/cinema/sala"
        className="anel-foco flex min-h-[52px] items-center gap-3 rounded-card border border-borda-forte bg-superficie px-4 transition active:scale-[0.99] sm:hover:bg-superficie-alta"
      >
        <IconUsers className="h-5 w-5 shrink-0 text-acento" stroke={2} aria-hidden={true} />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-base font-bold uppercase tracking-tight text-texto">
            Jogar com amigos
          </span>
          <span className="block text-sm leading-snug text-texto-suave">
            Quem citar o filme primeiro leva o ponto.
          </span>
        </span>
        <IconChevronRight
          className="h-5 w-5 shrink-0 text-texto-fraco"
          stroke={2}
          aria-hidden={true}
        />
      </Link>

      <div className="flex items-center justify-between gap-4 border-b border-borda pb-3">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            acertos
          </span>
          <span className="font-display text-2xl font-extrabold tabular-nums leading-none tracking-tighter text-texto">
            {acertos}
            <span className="text-texto-fraco">/{rodadas}</span>
          </span>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            racha
          </span>
          <span
            className={`font-display text-2xl font-extrabold tabular-nums leading-none tracking-tighter ${
              sequencia > 0 ? "text-acento" : "text-texto-fraco"
            }`}
          >
            {sequencia}
          </span>
          {recorde > 0 ? (
            <span className="font-mono text-[11px] tabular-nums text-texto-fraco">
              rec {recorde}
            </span>
          ) : null}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.section
          key={ator?.atorId ?? "carregando"}
          initial={semMovimento ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={semMovimento ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={`flex items-center gap-4 overflow-hidden rounded-card border bg-superficie p-3 ${
            status === "acertou" ? "pulso-vitoria border-acento" : "border-borda"
          }`}
        >
          {carregando || !ator ? (
            <>
              <div
                className="h-28 w-24 shrink-0 animate-pulse rounded-tile bg-vazio sm:h-32 sm:w-28"
                role="status"
                aria-label="Sorteando um ator"
              />
              <div className="h-7 w-40 animate-pulse rounded bg-vazio" />
            </>
          ) : (
            <>
              {ator.foto_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={ator.foto_url}
                  alt={`Foto de ${ator.nome}`}
                  className="h-28 w-24 shrink-0 rounded-tile border border-borda object-cover object-top sm:h-32 sm:w-28"
                />
              ) : (
                <div className="flex h-28 w-24 shrink-0 items-center justify-center rounded-tile border border-borda bg-vazio sm:h-32 sm:w-28">
                  <IconMovie
                    className="h-8 w-8 text-texto-fraco"
                    stroke={1.5}
                    aria-hidden={true}
                  />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
                  cite um filme de
                </p>
                <h2 className="mt-1 font-display text-2xl font-extrabold uppercase leading-[0.95] tracking-tighter text-texto sm:text-3xl">
                  {ator.nome}
                </h2>
              </div>
            </>
          )}
        </motion.section>
      </AnimatePresence>

      {status === "jogando" ? (
        <div className="space-y-3">
          <div className="relative">
            <label htmlFor="busca-filme" className="sr-only">
              Buscar filme
            </label>
            <div className="flex items-center gap-2 rounded-card border border-borda-forte bg-superficie px-3 focus-within:border-acento">
              <IconSearch
                className="h-5 w-5 shrink-0 text-texto-fraco"
                stroke={2}
                aria-hidden={true}
              />
              <input
                id="busca-filme"
                type="text"
                value={termo}
                onChange={(evento) => setTermo(evento.target.value)}
                placeholder="Digite o nome do filme"
                autoComplete="off"
                disabled={enviando || carregando}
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
                  <li className="px-4 py-3">
                    <p className="text-sm text-texto-suave">Nenhum filme encontrado.</p>
                    {ator ? (
                      ausenteEnviado ? (
                        <p className="mt-2 font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
                          obrigado — vamos verificar
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={reportarFalta}
                          disabled={reportando}
                          className="anel-foco mt-1 inline-flex min-h-[44px] items-center gap-1.5 rounded text-left font-mono text-[11px] uppercase tracking-widest text-texto-fraco underline decoration-borda-forte underline-offset-4 transition active:scale-95 disabled:opacity-40 sm:hover:text-texto"
                        >
                          <IconFlag className="h-4 w-4 shrink-0" stroke={2} aria-hidden={true} />
                          faltou &ldquo;{termo.trim()}&rdquo;?
                        </button>
                      )
                    ) : null}
                  </li>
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
                            <IconMovie
                              className="h-4 w-4 text-texto-fraco"
                              stroke={2}
                              aria-hidden={true}
                            />
                          </div>
                        )}
                        <span className="min-w-0 flex-1 text-base text-texto">
                          {filme.titulo}
                          {filme.ano ? (
                            <span className="text-texto-fraco"> ({filme.ano})</span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div aria-live="polite" className="min-h-[20px]">
              {errou ? (
                <p className="font-mono text-[11px] uppercase tracking-widest text-perto">
                  não é esse — restam {TENTATIVAS_POR_ATOR - tentativas}
                </p>
              ) : (
                <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
                  {TENTATIVAS_POR_ATOR - tentativas} tentativas
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={pular}
              disabled={enviando || carregando}
              className="anel-foco -mr-1 inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded px-2 font-mono text-[11px] uppercase tracking-widest text-texto-fraco transition active:scale-95 disabled:opacity-40 sm:hover:text-texto"
            >
              pular
              <IconPlayerTrackNext className="h-4 w-4" stroke={2} aria-hidden={true} />
            </button>
          </div>

          {recusado && ator ? (
            <div aria-live="polite">
              {reportado ? (
                <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
                  obrigado — vamos verificar
                </p>
              ) : (
                <button
                  type="button"
                  onClick={reportar}
                  disabled={reportando}
                  className="anel-foco inline-flex min-h-[44px] items-center gap-1.5 rounded text-left font-mono text-[11px] uppercase tracking-widest text-texto-fraco underline decoration-borda-forte underline-offset-4 transition active:scale-95 disabled:opacity-40 sm:hover:text-texto"
                >
                  <IconFlag className="h-4 w-4 shrink-0" stroke={2} aria-hidden={true} />
                  {recusado.titulo} é de {ator.nome}?
                </button>
              )}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3" aria-live="polite">
          {status === "acertou" ? (
            <div className="flex items-center gap-2 rounded-card border border-acento bg-superficie p-4">
              <IconCheck className="h-5 w-5 shrink-0 text-acento" stroke={2.5} aria-hidden={true} />
              <p className="min-w-0 flex-1 text-base text-texto">
                <span className="font-mono text-[11px] uppercase tracking-widest text-acento">
                  acertou
                </span>
                <br />
                {acertoTitulo}
              </p>
            </div>
          ) : (
            <div className="rounded-card border border-borda bg-superficie p-4">
              <p className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
                {revelados.length > 1 ? "poderiam ser" : "poderia ser"}
              </p>
              <ul className="mt-1 space-y-0.5">
                {revelados.map((titulo) => (
                  <li key={titulo} className="text-base text-texto">
                    {titulo}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={avancar}
            className="anel-foco flex min-h-[52px] w-full items-center justify-center gap-2 rounded-card bg-acento px-4 font-display text-base font-bold uppercase tracking-tight text-fundo transition duration-150 active:scale-95 sm:hover:bg-acento-escuro"
          >
            Próximo ator
            <IconArrowRight className="h-5 w-5" stroke={2.5} aria-hidden={true} />
          </button>
        </div>
      )}

      {erro ? <p className="text-sm text-perto">{erro}</p> : null}
    </div>
  );
}
