import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import Lobby from "@/lib/games/cinema/sala/Lobby";

export const metadata = {
  title: "Cite um Filme — multiplayer",
};

export default function SalaLobbyPage() {
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/jogo/cinema"
        className="anel-foco -mx-1 inline-flex w-fit items-center gap-1.5 rounded px-1 py-2 font-mono text-[11px] uppercase tracking-widest text-texto-fraco transition-colors active:text-texto sm:hover:text-texto"
      >
        <IconArrowLeft className="h-3.5 w-3.5" stroke={2.5} aria-hidden={true} />
        jogar sozinho
      </Link>

      <header className="border-b border-borda pb-5">
        <h1 className="font-display text-2xl font-extrabold uppercase tracking-tighter text-texto lg:text-3xl">
          Partida com amigos
        </h1>
        <p className="mt-0.5 text-sm leading-snug text-texto-suave">
          Quem citar o filme primeiro leva o ponto.
        </p>
      </header>

      <Lobby />
    </div>
  );
}
