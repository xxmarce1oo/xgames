"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconPlus, IconLogin2 } from "@tabler/icons-react";
import { createClient } from "@/lib/supabase/client";
import { CHAVE_APELIDO, chaveJogador, MAX_JOGADORES } from "./tipos";

const TAM_CODIGO = 4;

export default function Lobby() {
  const router = useRouter();
  const supabase = useRef(createClient()).current;

  const [apelido, setApelido] = useState("");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<"criar" | "entrar" | null>(null);

  useEffect(() => {
    setApelido(window.localStorage.getItem(CHAVE_APELIDO) ?? "");

    // Identidade anônima: só cria sessão se ainda não houver uma.
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) supabase.auth.signInAnonymously();
    });
  }, [supabase]);

  function guardar(salaId: string, jogadorId: string, nome: string) {
    try {
      window.localStorage.setItem(CHAVE_APELIDO, nome);
      window.localStorage.setItem(chaveJogador(salaId), jogadorId);
    } catch {
      // Sem localStorage o jogador perde a identidade ao recarregar, mas joga.
    }
  }

  async function criar() {
    const nome = apelido.trim();

    if (nome.length < 2) {
      setErro("Escolha um apelido com pelo menos 2 letras.");
      return;
    }

    setOcupado("criar");
    setErro(null);

    const { data, error } = await supabase.rpc("criar_sala", {
      p_apelido: nome,
    });

    const sala = data?.[0];

    if (error || !sala) {
      setErro(error?.message ?? "Não consegui criar a sala.");
      setOcupado(null);
      return;
    }

    guardar(sala.sala_id, sala.jogador_id, nome);
    router.push(`/cinema/sala/${sala.codigo}`);
  }

  async function entrar() {
    const nome = apelido.trim();
    const cod = codigo.trim().toUpperCase();

    if (nome.length < 2) {
      setErro("Escolha um apelido com pelo menos 2 letras.");
      return;
    }

    if (cod.length !== TAM_CODIGO) {
      setErro(`O código tem ${TAM_CODIGO} letras.`);
      return;
    }

    setOcupado("entrar");
    setErro(null);

    const { data, error } = await supabase.rpc("entrar_sala", {
      p_codigo: cod,
      p_apelido: nome,
    });

    const sala = data?.[0];

    if (error || !sala) {
      // As RPCs levantam exceção com texto pronto pro jogador.
      setErro(error?.message ?? "Não consegui entrar na sala.");
      setOcupado(null);
      return;
    }

    guardar(sala.sala_id, sala.jogador_id, nome);
    router.push(`/cinema/sala/${cod}`);
  }

  return (
    <div className="space-y-6 lg:mx-auto lg:max-w-md">
      <div className="space-y-2">
        <label
          htmlFor="apelido"
          className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco"
        >
          seu apelido
        </label>
        <input
          id="apelido"
          type="text"
          value={apelido}
          onChange={(evento) => setApelido(evento.target.value)}
          maxLength={16}
          autoComplete="nickname"
          placeholder="Como te chamam"
          className="anel-foco min-h-[52px] w-full rounded-card border border-borda-forte bg-superficie px-4 text-base text-texto placeholder:text-texto-fraco focus:border-acento focus:outline-none"
        />
      </div>

      <button
        type="button"
        onClick={criar}
        disabled={ocupado !== null}
        className="anel-foco flex min-h-[56px] w-full items-center justify-center gap-2 rounded-card bg-acento px-4 font-display text-base font-bold uppercase tracking-tight text-fundo transition duration-150 active:scale-95 disabled:opacity-50 sm:hover:bg-acento-escuro"
      >
        <IconPlus className="h-5 w-5" stroke={2.5} aria-hidden={true} />
        {ocupado === "criar" ? "Criando…" : "Criar sala"}
      </button>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-borda" />
        <span className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
          ou entre com um código
        </span>
        <span className="h-px flex-1 bg-borda" />
      </div>

      <div className="space-y-3">
        <label htmlFor="codigo" className="sr-only">
          Código da sala
        </label>
        <input
          id="codigo"
          type="text"
          inputMode="text"
          value={codigo}
          onChange={(evento) =>
            setCodigo(
              evento.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, TAM_CODIGO),
            )
          }
          maxLength={TAM_CODIGO}
          autoComplete="off"
          placeholder="XXXX"
          className="anel-foco min-h-[52px] w-full rounded-card border border-borda-forte bg-superficie px-4 text-center font-display text-3xl font-extrabold uppercase tracking-[0.3em] text-texto placeholder:tracking-[0.3em] placeholder:text-texto-fraco focus:border-acento focus:outline-none"
        />

        <button
          type="button"
          onClick={entrar}
          disabled={ocupado !== null}
          className="anel-foco flex min-h-[56px] w-full items-center justify-center gap-2 rounded-card border border-borda-forte bg-superficie px-4 font-display text-base font-bold uppercase tracking-tight text-texto transition duration-150 active:scale-95 disabled:opacity-50 sm:hover:bg-superficie-alta"
        >
          <IconLogin2 className="h-5 w-5" stroke={2.5} aria-hidden={true} />
          {ocupado === "entrar" ? "Entrando…" : "Entrar"}
        </button>
      </div>

      <div aria-live="polite" className="min-h-[20px]">
        {erro ? (
          <p className="rounded-card border border-erro-borda bg-erro/10 px-4 py-3 text-sm text-texto">
            {erro}
          </p>
        ) : null}
      </div>

      <p className="text-center font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
        até {MAX_JOGADORES} jogadores · 9 rodadas
      </p>
    </div>
  );
}
