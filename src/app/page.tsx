import Link from "next/link";
import { IconChevronRight } from "@tabler/icons-react";
import { createClient } from "@/lib/supabase/server";
import { registry } from "@/lib/games/registry";
import { IconeJogo } from "@/components/icone-jogo";

type JogoDb = {
  id: string;
  nome: string;
  icone: string;
};

async function buscarJogos(): Promise<JogoDb[]> {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("jogos")
      .select("id,nome,icone")
      .eq("ativo", true)
      .order("nome");

    if (error) throw error;
    if (!data || data.length === 0) throw new Error("Nenhum jogo ativo");
    return data;
  } catch {
    return Object.values(registry);
  }
}

export default async function Home() {
  const jogos = await buscarJogos();

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      <section className="space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-widest text-acento">
          novo desafio hoje
        </span>
        <h1 className="font-display text-4xl font-extrabold uppercase leading-[0.95] tracking-tighter text-texto sm:text-5xl lg:text-6xl 2xl:text-7xl">
          Um jogo novo
          <br />
          por dia
        </h1>
        <p className="max-w-prose pt-1 text-base leading-relaxed text-texto-suave 2xl:text-lg">
          Escolha um minijogo de adivinhação e teste seu palpite. Tudo recomeça
          amanhã.
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4 border-b border-borda pb-2">
          <h2 className="font-mono text-[11px] uppercase tracking-widest text-texto-fraco">
            jogos
          </h2>
          <span className="font-mono text-[11px] tabular-nums text-texto-fraco">
            {String(jogos.length).padStart(2, "0")}
          </span>
        </div>

        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-4 2xl:gap-6">
          {jogos.map((jogo) => {
            const descricao =
              registry[jogo.id]?.descricao ?? "Minijogo diário de adivinhação.";

            return (
              <li key={jogo.id} className="flex max-w-2xl">
                <Link
                  href={`/jogo/${jogo.id}`}
                  aria-label={`Jogar ${jogo.nome}. ${descricao}`}
                  className="anel-foco flex min-h-[88px] w-full items-center gap-4 rounded-card border border-borda bg-superficie p-4 transition duration-150 active:scale-[0.98] active:border-borda-forte sm:hover:border-borda-forte lg:min-h-[104px] lg:gap-5 lg:p-5 2xl:min-h-[128px] 2xl:gap-6 2xl:p-7"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile border border-borda-forte bg-superficie-alta text-acento lg:h-12 lg:w-12 2xl:h-16 2xl:w-16">
                    <IconeJogo nome={jogo.icone} className="h-5 w-5 2xl:h-7 2xl:w-7" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-lg font-bold tracking-tight text-texto lg:text-xl 2xl:text-2xl">
                      {jogo.nome}
                    </span>
                    <span className="mt-0.5 block text-sm leading-snug text-texto-suave 2xl:text-base">
                      {descricao}
                    </span>
                  </span>

                  <IconChevronRight
                    className="h-4 w-4 shrink-0 text-texto-fraco 2xl:h-5 2xl:w-5"
                    stroke={2.5}
                    aria-hidden={true}
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
