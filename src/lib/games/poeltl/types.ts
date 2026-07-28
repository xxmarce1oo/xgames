export const MAX_TENTATIVAS = 8;

export type ChaveAtributo =
  | "nacao"
  | "posicao"
  | "pe"
  | "idade"
  | "numero"
  | "clube";

export type EstadoTile = "verde" | "amarelo" | "errado" | "neutro";

export type Seta = "up" | "down";

export interface AtributoFeedback {
  chave: ChaveAtributo;
  rotulo: string;
  valorPalpite: string;
  estado: EstadoTile;
  seta?: Seta;
}

export interface Jogador {
  id: string;
  nome: string;
  foto_url: string | null;
}

export interface Feedback {
  correto: boolean;
  palpite: Jogador;
  atributos: AtributoFeedback[];
  alvo?: Jogador;
}

export interface PuzzleHoje {
  puzzleId: string;
  data: string;
}

export const ORDEM_ATRIBUTOS: { chave: ChaveAtributo; rotulo: string }[] = [
  { chave: "nacao", rotulo: "Nacionalidade" },
  { chave: "posicao", rotulo: "Posição" },
  { chave: "pe", rotulo: "Pé" },
  { chave: "idade", rotulo: "Idade" },
  { chave: "numero", rotulo: "Número" },
  { chave: "clube", rotulo: "Clube" },
];

export type StatusPartida = "jogando" | "ganhou" | "perdeu";

export interface ProgressoDia {
  data: string;
  palpites: Feedback[];
  status: StatusPartida;
  alvo?: Jogador;
}

export interface Streak {
  atual: number;
  melhor: number;
  ultimaData: string | null;
}
