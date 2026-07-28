export const TENTATIVAS_POR_ATOR = 3;

export const CHAVE_RECORDE = "cinema:recorde";

export interface Ator {
  atorId: string;
  nome: string;
  foto_url: string | null;
}

export interface FilmeOpcao {
  id: number;
  titulo: string;
  ano: string | null;
  posterUrl: string | null;
}

export interface ResultadoPalpite {
  correto: boolean;
  titulo: string;
}

export type StatusRodada = "jogando" | "acertou" | "estourou";

export interface Placar {
  acertos: number;
  rodadas: number;
  sequencia: number;
  recorde: number;
}
