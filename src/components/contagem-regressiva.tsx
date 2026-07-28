"use client";

import { useEffect, useState } from "react";
import { formatarContagem, segundosAteMeiaNoite } from "@/lib/tempo";

export function ContagemRegressiva({ prefixo = "Próximo em" }: { prefixo?: string }) {
  const [restante, setRestante] = useState<number | null>(null);

  useEffect(() => {
    setRestante(segundosAteMeiaNoite());

    const timer = window.setInterval(() => {
      setRestante(segundosAteMeiaNoite());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className="font-mono text-xs tracking-tight text-texto-fraco">
      {prefixo}{" "}
      <span className="tabular-nums text-texto-suave">
        {restante === null ? "--:--:--" : formatarContagem(restante)}
      </span>
    </span>
  );
}
