"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import {
  ORDEM_ATRIBUTOS,
  type AtributoFeedback,
  type ChaveAtributo,
  type EstadoTile,
  type Feedback,
  type Jogador,
  type PuzzleHoje,
} from "./types";

const JOGO_ID = "poeltl";
const FUSO = "America/Sao_Paulo";
const DIAS_SEM_REPETIR = 30;

const SETORES: Record<string, string> = {
  Goleiro: "GOL",
  "Lateral direito": "DEF",
  "Lateral esquerdo": "DEF",
  Zagueiro: "DEF",
  Volante: "MEI",
  "Meio-campista": "MEI",
  "Meia-atacante": "MEI",
  "Ponta direita": "ATA",
  "Ponta esquerda": "ATA",
  "Segundo atacante": "ATA",
  Centroavante: "ATA",
};

function dataEmSaoPaulo(base = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(base);
}

function diasAtras(dias: number): string {
  const base = new Date();
  base.setUTCDate(base.getUTCDate() - dias);
  return dataEmSaoPaulo(base);
}

type MapaTags = Map<string, string>;

function montarMapaTags(
  tags: { categoria: string; valor: string }[] | null,
): MapaTags {
  const mapa: MapaTags = new Map();
  for (const tag of tags ?? []) {
    if (!mapa.has(tag.categoria)) {
      mapa.set(tag.categoria, tag.valor);
    }
  }
  return mapa;
}

function compararNumerico(
  valorPalpite: string | undefined,
  valorAlvo: string | undefined,
): { estado: EstadoTile; seta?: "up" | "down"; texto: string } {
  const palpite = Number(valorPalpite);
  const alvo = Number(valorAlvo);

  if (!valorPalpite || Number.isNaN(palpite)) {
    return { estado: "neutro", texto: "—" };
  }

  const texto = String(palpite);

  if (Number.isNaN(alvo)) {
    return { estado: "neutro", texto };
  }

  if (palpite === alvo) {
    return { estado: "verde", texto };
  }

  return { estado: "errado", seta: alvo > palpite ? "up" : "down", texto };
}

async function carregarTags(entidadeId: string): Promise<MapaTags> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("tags")
    .select("categoria,valor")
    .eq("entidade_id", entidadeId);

  return montarMapaTags(data);
}

async function carregarJogador(entidadeId: string): Promise<Jogador> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("entidades")
    .select("id,nome,foto_url")
    .eq("id", entidadeId)
    .single();

  if (error || !data) {
    throw new Error("Jogador não encontrado.");
  }

  return data as Jogador;
}

async function alvoDoPuzzle(puzzleId: string): Promise<string> {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("puzzles")
    .select("config")
    .eq("id", puzzleId)
    .eq("jogo_id", JOGO_ID)
    .single();

  const alvo = (data?.config as { alvo?: string } | null)?.alvo;

  if (error || !alvo) {
    throw new Error("Puzzle inválido.");
  }

  return alvo;
}

export async function getPuzzleHoje(): Promise<PuzzleHoje> {
  const supabase = createAdminClient();
  const hoje = dataEmSaoPaulo();

  const { data: existente } = await supabase
    .from("puzzles")
    .select("id,data")
    .eq("jogo_id", JOGO_ID)
    .eq("data", hoje)
    .maybeSingle();

  if (existente) {
    return { puzzleId: existente.id as string, data: hoje };
  }

  const { data: recentes } = await supabase
    .from("puzzles")
    .select("config")
    .eq("jogo_id", JOGO_ID)
    .gte("data", diasAtras(DIAS_SEM_REPETIR));

  const usados = new Set(
    (recentes ?? [])
      .map((linha) => (linha.config as { alvo?: string } | null)?.alvo)
      .filter((id): id is string => Boolean(id)),
  );

  const { data: pool, error: erroPool } = await supabase
    .from("entidades")
    .select("id")
    .eq("tipo", "jogador")
    .eq("no_pool", true);

  if (erroPool || !pool || pool.length === 0) {
    throw new Error("Pool de jogadores vazio.");
  }

  const candidatos = pool.filter((linha) => !usados.has(linha.id as string));
  const disponiveis = candidatos.length > 0 ? candidatos : pool;
  const sorteado = disponiveis[Math.floor(Math.random() * disponiveis.length)];

  const { data: criado, error: erroInsert } = await supabase
    .from("puzzles")
    .insert({
      jogo_id: JOGO_ID,
      data: hoje,
      config: { alvo: sorteado.id },
    })
    .select("id")
    .single();

  if (erroInsert || !criado) {
    const { data: concorrente } = await supabase
      .from("puzzles")
      .select("id")
      .eq("jogo_id", JOGO_ID)
      .eq("data", hoje)
      .single();

    if (!concorrente) {
      throw new Error("Não foi possível preparar o puzzle de hoje.");
    }

    return { puzzleId: concorrente.id as string, data: hoje };
  }

  return { puzzleId: criado.id as string, data: hoje };
}

export async function buscarJogadores(q: string): Promise<Jogador[]> {
  const termo = q.trim();

  if (termo.length < 2) {
    return [];
  }

  const seguro = termo.replace(/[%_]/g, (caractere) => `\\${caractere}`);
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("entidades")
    .select("id,nome,foto_url")
    .eq("tipo", "jogador")
    .ilike("nome", `%${seguro}%`)
    .order("relevancia", { ascending: false })
    .limit(8);

  return (data ?? []) as Jogador[];
}

export async function avaliarPalpite(
  puzzleId: string,
  palpiteId: string,
): Promise<Feedback> {
  const alvoId = await alvoDoPuzzle(puzzleId);

  const [tagsAlvo, tagsPalpite, palpite] = await Promise.all([
    carregarTags(alvoId),
    carregarTags(palpiteId),
    carregarJogador(palpiteId),
  ]);

  const atributos: AtributoFeedback[] = ORDEM_ATRIBUTOS.map(
    ({ chave, rotulo }) => {
      const valorPalpite = tagsPalpite.get(chave);
      const valorAlvo = tagsAlvo.get(chave);

      if (chave === "idade" || chave === "numero") {
        const { estado, seta, texto } = compararNumerico(valorPalpite, valorAlvo);
        return { chave, rotulo, valorPalpite: texto, estado, seta };
      }

      const texto = valorPalpite ?? "—";

      if (!valorPalpite) {
        return { chave, rotulo, valorPalpite: texto, estado: "neutro" as const };
      }

      if (valorPalpite === valorAlvo) {
        return { chave, rotulo, valorPalpite: texto, estado: "verde" as const };
      }

      if (chave === "nacao") {
        const confPalpite = tagsPalpite.get("confederacao");
        const confAlvo = tagsAlvo.get("confederacao");
        const estado: EstadoTile =
          confPalpite && confAlvo && confPalpite === confAlvo
            ? "amarelo"
            : "errado";
        return { chave, rotulo, valorPalpite: texto, estado };
      }

      if (chave === "posicao") {
        const setorPalpite = SETORES[valorPalpite];
        const setorAlvo = valorAlvo ? SETORES[valorAlvo] : undefined;
        const estado: EstadoTile =
          setorPalpite && setorAlvo && setorPalpite === setorAlvo
            ? "amarelo"
            : "errado";
        return { chave, rotulo, valorPalpite: texto, estado };
      }

      return { chave, rotulo, valorPalpite: texto, estado: "errado" as const };
    },
  );

  const correto = palpiteId === alvoId;

  return {
    correto,
    palpite,
    atributos,
    alvo: correto ? await carregarJogador(alvoId) : undefined,
  };
}

export async function revelarAlvo(puzzleId: string): Promise<Jogador> {
  // TODO: endurecer contra chamada antecipada (validar tentativas no servidor).
  const alvoId = await alvoDoPuzzle(puzzleId);
  return carregarJogador(alvoId);
}
