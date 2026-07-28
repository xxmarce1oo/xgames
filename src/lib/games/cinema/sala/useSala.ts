"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  INTERVALO_PING,
  chaveJogador,
  type AtorDaRodada,
  type Jogador,
  type Rodada,
  type Sala,
} from "./tipos";

interface Estado {
  sala: Sala | null;
  jogadores: Jogador[];
  rodada: Rodada | null;
  ator: AtorDaRodada | null;
  jogadorId: string | null;
  carregando: boolean;
  erro: string | null;
}

const INICIAL: Estado = {
  sala: null,
  jogadores: [],
  rodada: null,
  ator: null,
  jogadorId: null,
  carregando: true,
  erro: null,
};

export function useSala(codigo: string) {
  const supabase = useRef(createClient()).current;
  const [estado, setEstado] = useState<Estado>(INICIAL);

  // O id da sala guia as inscrições do Realtime; guardo em ref pra não
  // recriar o canal a cada recarga de estado.
  const salaIdRef = useRef<string | null>(null);

  const recarregar = useCallback(async () => {
    const { data: sala, error } = await supabase
      .from("salas")
      .select("id,codigo,status,rodada_atual,rodadas_alvo,dono_id")
      .eq("codigo", codigo.toUpperCase())
      .maybeSingle();

    if (error || !sala) {
      setEstado((atual) => ({
        ...atual,
        carregando: false,
        erro: "Sala não encontrada.",
      }));
      return;
    }

    salaIdRef.current = sala.id;

    const jogadorId =
      typeof window === "undefined"
        ? null
        : window.localStorage.getItem(chaveJogador(sala.id));

    const { data: jogadores } = await supabase
      .from("sala_jogadores")
      .select("id,apelido,pontos,visto_em")
      .eq("sala_id", sala.id)
      .order("pontos", { ascending: false });

    // Só busca rodada quando há uma ativa: em 'aguardando' rodada_atual é 0.
    let rodada: Rodada | null = null;
    let ator: AtorDaRodada | null = null;

    if (sala.rodada_atual > 0) {
      const { data: linha } = await supabase
        .from("sala_rodadas")
        .select("id,indice,ator_id,status,vencedor_id,pulos")
        .eq("sala_id", sala.id)
        .eq("indice", sala.rodada_atual)
        .maybeSingle();

      rodada = (linha as Rodada | null) ?? null;

      if (rodada) {
        // Só nome e foto: a lista de filmes do ator jamais vai pro cliente.
        const { data: entidade } = await supabase
          .from("entidades")
          .select("nome,foto_url")
          .eq("id", rodada.ator_id)
          .maybeSingle();

        ator = (entidade as AtorDaRodada | null) ?? null;
      }
    }

    setEstado({
      sala: sala as Sala,
      jogadores: (jogadores as Jogador[] | null) ?? [],
      rodada,
      ator,
      jogadorId,
      carregando: false,
      erro: null,
    });
  }, [codigo, supabase]);

  useEffect(() => {
    recarregar();
  }, [recarregar]);

  // Realtime: qualquer evento nas 3 tabelas relê o estado do banco.
  // ponytail: recarga inteira em vez de patch incremental — é 1 query barata
  // e elimina divergência entre cliente e servidor.
  useEffect(() => {
    const salaId = salaIdRef.current;
    if (!salaId) return;

    const canal = supabase
      .channel(`sala:${salaId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "salas", filter: `id=eq.${salaId}` },
        recarregar,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sala_jogadores",
          filter: `sala_id=eq.${salaId}`,
        },
        recarregar,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sala_rodadas",
          filter: `sala_id=eq.${salaId}`,
        },
        recarregar,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [estado.sala?.id, recarregar, supabase]);

  // Heartbeat: o servidor considera inativo após 15s.
  useEffect(() => {
    const jogadorId = estado.jogadorId;
    if (!jogadorId) return;

    const bater = () => supabase.rpc("ping_sala", { p_jogador: jogadorId });

    bater();
    const timer = window.setInterval(bater, INTERVALO_PING);

    return () => window.clearInterval(timer);
  }, [estado.jogadorId, supabase]);

  // Voltar do background: o Realtime pode ter perdido eventos, então o banco
  // reassume como fonte da verdade.
  useEffect(() => {
    function aoVoltar() {
      if (document.visibilityState === "visible") recarregar();
    }

    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("online", recarregar);

    return () => {
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("online", recarregar);
    };
  }, [recarregar]);

  return { ...estado, recarregar, supabase };
}
