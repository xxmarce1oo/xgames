import { IconTool } from "@tabler/icons-react";
import PoeltlGame from "./poeltl/PoeltlGame";
import CinemaGame from "./cinema/CinemaGame";
import type { Jogo } from "./types";

export function EmBreve({ jogoId }: { jogoId: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-borda px-6 py-14 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-tile border border-borda bg-superficie text-texto-fraco">
        <IconTool className="h-5 w-5" stroke={2} aria-hidden={true} />
      </span>
      <p className="font-display text-lg font-bold uppercase tracking-tight text-texto">
        Em breve
      </p>
      <p className="max-w-xs text-sm leading-relaxed text-texto-suave">
        Estamos montando o <span className="text-texto">{jogoId}</span>. Volte
        logo para o primeiro palpite.
      </p>
    </div>
  );
}

export const registry: Record<string, Jogo> = {
  poeltl: {
    id: "poeltl",
    nome: "Poeltl",
    icone: "ti-user-question",
    descricao: "Adivinhe o jogador de futebol do dia.",
    Componente: PoeltlGame,
  },
  cinema: {
    id: "cinema",
    nome: "Cinema",
    icone: "ti-movie",
    descricao: "Cite um filme do ator sorteado.",
    Componente: CinemaGame,
  },
};
