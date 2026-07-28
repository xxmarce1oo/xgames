"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Ator, FilmeOpcao, ResultadoPalpite } from "./types";

const CATEGORIA = "filme";
const LIMITE_SUGESTOES = 8;
const JANELA_BUSCA = 200;

// Formato da tag: `titulo::id::popularidade` (o título pode conter "::").
function fatiar(valor: string): FilmeOpcao | null {
  const partes = valor.split("::");

  if (partes.length < 2) return null;

  // ponytail: popularidade é ignorada, só o id importa pra validar o palpite.
  const id = Number(partes[partes.length - 2]);
  const titulo = partes.slice(0, -2).join("::").trim();

  if (!Number.isInteger(id) || !titulo) return null;

  return { id, titulo };
}

function escaparLike(termo: string): string {
  return termo.replace(/[%_\\]/g, (caractere) => `\\${caractere}`);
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

  const { data } = await supabase
    .from("tags")
    .select("valor")
    .eq("categoria", CATEGORIA)
    .ilike("valor", `%${escaparLike(termo)}%`)
    .limit(JANELA_BUSCA);

  const alvo = termo.toLocaleLowerCase();
  const unicos = new Map<number, string>();

  for (const linha of data ?? []) {
    const filme = fatiar(linha.valor as string);

    if (!filme) continue;
    if (!filme.titulo.toLocaleLowerCase().includes(alvo)) continue;
    if (unicos.has(filme.id)) continue;

    unicos.set(filme.id, filme.titulo);

    if (unicos.size >= LIMITE_SUGESTOES) break;
  }

  return [...unicos].map(([id, titulo]) => ({ id, titulo }));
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
    .like("valor", `%::${filmeId}::%`)
    .limit(1);

  const encontrado = data?.[0]?.valor as string | undefined;

  if (encontrado) {
    return { correto: true, titulo: fatiar(encontrado)?.titulo ?? "" };
  }

  const { data: canonico } = await supabase
    .from("tags")
    .select("valor")
    .eq("categoria", CATEGORIA)
    .like("valor", `%::${filmeId}::%`)
    .limit(1);

  return {
    correto: false,
    titulo: canonico?.[0]
      ? (fatiar(canonico[0].valor as string)?.titulo ?? "")
      : "",
  };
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

  const filmes = (data ?? [])
    .map((linha) => fatiar(linha.valor as string))
    .filter((filme): filme is FilmeOpcao => filme !== null);

  if (filmes.length === 0) {
    return [];
  }

  // O sufixo `::popularidade` impede casar por igualdade, então filtramos por id.
  const ids = new Set(filmes.map((filme) => filme.id));

  const { data: elenco } = await supabase
    .from("tags")
    .select("valor")
    .eq("categoria", CATEGORIA)
    .or(filmes.map((filme) => `valor.like.%::${filme.id}::%`).join(","));

  const frequencia = new Map<number, number>();

  for (const linha of elenco ?? []) {
    const filme = fatiar(linha.valor as string);
    if (!filme || !ids.has(filme.id)) continue;
    frequencia.set(filme.id, (frequencia.get(filme.id) ?? 0) + 1);
  }

  return filmes
    .sort((a, b) => (frequencia.get(b.id) ?? 0) - (frequencia.get(a.id) ?? 0))
    .slice(0, quantidade)
    .map((filme) => filme.titulo);
}
