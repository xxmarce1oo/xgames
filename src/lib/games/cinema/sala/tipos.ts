export const MAX_JOGADORES = 4;
export const MIN_JOGADORES = 2;
export const RODADAS_ALVO = 9;
export const INTERVALO_PING = 8000;

export const CHAVE_APELIDO = "xgames:apelido";

export function chaveJogador(salaId: string): string {
  return `xgames:jogador:${salaId}`;
}

export type StatusSala = "aguardando" | "jogando" | "encerrada";
export type StatusRodada = "ativa" | "vencida" | "pulada";

export interface Sala {
  id: string;
  codigo: string;
  status: StatusSala;
  rodada_atual: number;
  rodadas_alvo: number;
  dono_id: string | null;
}

export interface Jogador {
  id: string;
  apelido: string;
  pontos: number;
  visto_em: string;
}

export interface Rodada {
  id: string;
  indice: number;
  ator_id: string;
  status: StatusRodada;
  vencedor_id: string | null;
  pulos: string[];
}

export interface AtorDaRodada {
  nome: string;
  foto_url: string | null;
}
