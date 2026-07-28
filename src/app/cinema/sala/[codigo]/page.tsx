import Link from "next/link";
import { IconArrowLeft } from "@tabler/icons-react";
import SalaViva from "@/lib/games/cinema/sala/SalaViva";

export const metadata = {
  title: "Sala — Cite um Filme",
};

export default function SalaPage({ params }: { params: { codigo: string } }) {
  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/cinema/sala"
        className="anel-foco -mx-1 inline-flex w-fit items-center gap-1.5 rounded px-1 py-2 font-mono text-[11px] uppercase tracking-widest text-texto-fraco transition-colors active:text-texto sm:hover:text-texto"
      >
        <IconArrowLeft className="h-3.5 w-3.5" stroke={2.5} aria-hidden={true} />
        sair da sala
      </Link>

      <SalaViva codigo={params.codigo} />
    </div>
  );
}
