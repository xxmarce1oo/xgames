"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Ator, FilmeOpcao, ResultadoPalpite } from "./types";

const CATEGORIA = "filme";
const LIMITE_SUGESTOES = 8;
const JANELA_BUSCA = 200;

// Formato da tag: `id::titulo::votos::popularidade::ano::posterPath`.
// Campos são posicionais; ano e posterPath podem vir vazios.
const CAMPOS = 6;
const BASE_POSTER = "https://image.tmdb.org/t/p/w92";

function fatiar(valor: string): FilmeOpcao | null {
  const partes = valor.split("::");

  if (partes.length < CAMPOS) return null;

  const id = Number(partes[0]);
  const titulo = partes[1].trim();

  if (!Number.isInteger(id) || !titulo) return null;

  const ano = partes[4].trim();
  const poster = partes[5].trim();

  return {
    id,
    titulo,
    ano: ano || null,
    posterUrl: poster ? `${BASE_POSTER}${poster}` : null,
  };
}

// Votos ficam fora de FilmeOpcao: só `revelarFilmes` precisa deles pra ordenar.
function votosDe(valor: string): number {
  const votos = Number(valor.split("::")[2]);
  return Number.isFinite(votos) ? votos : 0;
}

function comAno(filme: FilmeOpcao): string {
  return filme.ano ? `${filme.titulo} (${filme.ano})` : filme.titulo;
}

function escaparLike(termo: string): string {
  return termo.replace(/[%_\\]/g, (caractere) => `\\${caractere}`);
}

// ponytail: heurística de artigo, não tradução. Cobre o caso comum
// ("The Batman" → "Batman"); título realmente traduzido ("Die Hard" →
// "Duro de Matar") só sai guardando original_title no ETL.
const ARTIGOS = ["the ", "a ", "an ", "o ", "os ", "as ", "um ", "uma "];

function semArtigo(termo: string): string[] {
  const alvo = termo.toLocaleLowerCase();
  const artigo = ARTIGOS.find((a) => alvo.startsWith(a));

  if (!artigo) return [];

  const resto = termo.slice(artigo.length).trim();
  return resto.length >= 2 ? [resto] : [];
}

// Espelha o unaccent() do banco para o filtro que roda aqui no JS.
function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

export async function sortearAtor(excluir: string[] = []): Promise<Ator | null> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from("entidades")
    .select("id,nome,foto_url")
    .eq("tipo", "ator")
    .eq("no_pool", true);

  if (error || !data || data.length === 0) {
    throw new Error("Pool de atores vazio.");
  }

  const jogados = new Set(excluir);
  const disponiveis = data.filter((linha) => !jogados.has(linha.id as string));

  if (disponiveis.length === 0) {
    return null;
  }

  const sorteado = disponiveis[Math.floor(Math.random() * disponiveis.length)];

  return {
    atorId: sorteado.id as string,
    nome: sorteado.nome as string,
    foto_url: (sorteado.foto_url as string | null) ?? null,
  };
}

export async function buscarFilmes(q: string): Promise<FilmeOpcao[]> {
  const termo = q.trim();

  if (termo.length < 2) {
    return [];
  }

  const supabase = createAdminClient();

  // As tags guardam só o título em pt-BR: "The Batman" está gravado como
  // "Batman". Quem digita o título original não acha nada, então tentamos
  // também sem o artigo inicial.
  const consultas = [termo, ...semArtigo(termo)];
  const unicos = new Map<number, FilmeOpcao>();

  for (const consulta of consultas) {
    // A RPC compara com unaccent() nos dois lados (ver migrations/0003busca_filmes.sql).
    // Se ela ainda não existir, cai no ilike simples — que erra em acento.
    const { data: viaRpc, error: erroRpc } = await supabase.rpc("buscar_filmes", {
      q: consulta,
    });

    const data = erroRpc
      ? (
          await supabase
            .from("tags")
            .select("valor")
            .eq("categoria", CATEGORIA)
            .ilike("valor", `%${escaparLike(consulta)}%`)
            .limit(JANELA_BUSCA)
        ).data
      : (viaRpc as { valor: string }[] | null);

    const alvo = semAcento(consulta);

    for (const linha of data ?? []) {
      const filme = fatiar(linha.valor as string);

      if (!filme) continue;
      // A RPC casa contra a linha inteira, então números de votos/ano também batem.
      if (!semAcento(filme.titulo).includes(alvo)) continue;
      if (unicos.has(filme.id)) continue;

      unicos.set(filme.id, filme);

      if (unicos.size >= LIMITE_SUGESTOES) break;
    }

    if (unicos.size >= LIMITE_SUGESTOES) break;
  }

  return [...unicos.values()];
}

export async function validarFilme(
  atorId: string,
  filmeId: number,
): Promise<ResultadoPalpite> {
  if (!Number.isInteger(filmeId)) {
    return { correto: false, titulo: "" };
  }

  const supabase = createAdminClient();

  const { data } = await supabase
    .from("tags")
    .select("valor")
    .eq("entidade_id", atorId)
    .eq("categoria", CATEGORIA)
    .like("valor", `${filmeId}::%`)
    .limit(1);

  const encontrado = data?.[0]?.valor as string | undefined;

  if (encontrado) {
    const filme = fatiar(encontrado);
    return { correto: true, titulo: filme ? comAno(filme) : "" };
  }

  const { data: canonico } = await supabase
    .from("tags")
    .select("valor")
    .eq("categoria", CATEGORIA)
    .like("valor", `${filmeId}::%`)
    .limit(1);

  return {
    correto: false,
    titulo: canonico?.[0]
      ? (fatiar(canonico[0].valor as string)?.titulo ?? "")
      : "",
  };
}

// O jogador avisa que o filme recusado é sim do ator (buraco no ETL).
// Só aceita se o palpite realmente não bate hoje: senão o relatório enche de ruído.
export async function reportarFilme(
  atorId: string,
  filme: FilmeOpcao,
): Promise<boolean> {
  if (!Number.isInteger(filme.id)) return false;

  const supabase = createAdminClient();

  const { data: jaExiste } = await supabase
    .from("tags")
    .select("valor")
    .eq("entidade_id", atorId)
    .eq("categoria", CATEGORIA)
    .like("valor", `${filme.id}::%`)
    .limit(1);

  if (jaExiste?.length) return false;

  const { error } = await supabase.from("reports").insert({
    jogo_id: "cinema",
    entidade_id: atorId,
    motivo: "recusado",
    filme_id: filme.id,
    filme_titulo: comAno(filme),
  });

  return !error;
}

// O filme nem aparece na busca: não há id, só o texto que o jogador digitou.
export async function reportarAusente(
  atorId: string,
  texto: string,
): Promise<boolean> {
  const titulo = texto.trim().slice(0, 120);

  if (titulo.length < 2) return false;

  const supabase = createAdminClient();

  const { error } = await supabase.from("reports").insert({
    jogo_id: "cinema",
    entidade_id: atorId,
    motivo: "ausente",
    filme_id: null,
    filme_titulo: titulo,
  });

  return !error;
}

export async function revelarFilmes(
  atorId: string,
  quantidade = 2,
): Promise<string[]> {
  const supabase = createAdminClient();

  const { data } = await supabase
    .from("tags")
    .select("valor")
    .eq("entidade_id", atorId)
    .eq("categoria", CATEGORIA);

  // Os votos já vêm na própria tag do ator: não precisa de segunda consulta.
  return (data ?? [])
    .map((linha) => ({
      filme: fatiar(linha.valor as string),
      votos: votosDe(linha.valor as string),
    }))
    .filter(
      (item): item is { filme: FilmeOpcao; votos: number } => item.filme !== null,
    )
    .sort((a, b) => b.votos - a.votos)
    .slice(0, quantidade)
    .map((item) => comAno(item.filme));
}
