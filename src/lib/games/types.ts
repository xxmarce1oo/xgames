import type { ComponentType } from "react";

export interface Jogo {
  id: string;
  nome: string;
  icone: string;
  descricao: string;
  Componente: ComponentType<{ jogoId: string }>;
}
