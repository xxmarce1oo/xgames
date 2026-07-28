import {
  MAX_TENTATIVAS,
  type Feedback,
  type ProgressoDia,
  type Streak,
} from "./types";

export { formatarContagem, segundosAteMeiaNoite } from "@/lib/tempo";

const CHAVE_STREAK = "poeltl:streak";

export function chaveProgresso(data: string): string {
  return `poeltl:${data}`;
}

export function lerProgresso(data: string): ProgressoDia | null {
  if (typeof window === "undefined") return null;

  try {
    const bruto = window.localStorage.getItem(chaveProgresso(data));
    if (!bruto) return null;

    const progresso = JSON.parse(bruto) as ProgressoDia;
    if (progresso?.data !== data || !Array.isArray(progresso.palpites)) {
      return null;
    }
    return progresso;
  } catch {
    return null;
  }
}

export function salvarProgresso(progresso: ProgressoDia): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(
      chaveProgresso(progresso.data),
      JSON.stringify(progresso),
    );
  } catch {
    // Armazenamento indisponível (modo privado): o jogo segue sem persistir.
  }
}

export function lerStreak(): Streak {
  const vazio: Streak = { atual: 0, melhor: 0, ultimaData: null };
  if (typeof window === "undefined") return vazio;

  try {
    const bruto = window.localStorage.getItem(CHAVE_STREAK);
    if (!bruto) return vazio;

    const streak = JSON.parse(bruto) as Streak;
    return {
      atual: Number(streak?.atual) || 0,
      melhor: Number(streak?.melhor) || 0,
      ultimaData: streak?.ultimaData ?? null,
    };
  } catch {
    return vazio;
  }
}

function diaAnterior(data: string): string {
  const [ano, mes, dia] = data.split("-").map(Number);
  const base = new Date(Date.UTC(ano, mes - 1, dia));
  base.setUTCDate(base.getUTCDate() - 1);
  return base.toISOString().slice(0, 10);
}

export function registrarResultado(ganhou: boolean, data: string): Streak {
  const atualStreak = lerStreak();

  if (atualStreak.ultimaData === data) {
    return atualStreak;
  }

  let proximo: Streak;

  if (!ganhou) {
    proximo = { ...atualStreak, atual: 0, ultimaData: data };
  } else {
    const seguiu = atualStreak.ultimaData === diaAnterior(data);
    const atual = seguiu ? atualStreak.atual + 1 : 1;
    proximo = {
      atual,
      melhor: Math.max(atual, atualStreak.melhor),
      ultimaData: data,
    };
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(CHAVE_STREAK, JSON.stringify(proximo));
    } catch {
      // Sem persistência: devolvemos o valor calculado mesmo assim.
    }
  }

  return proximo;
}

const EMOJI: Record<string, string> = {
  verde: "🟩",
  amarelo: "🟨",
  errado: "🟥",
  neutro: "⬛",
};

export function montarTextoCompartilhavel(
  data: string,
  palpites: Feedback[],
  ganhou: boolean,
): string {
  const placar = ganhou ? `${palpites.length}/${MAX_TENTATIVAS}` : `X/${MAX_TENTATIVAS}`;
  const grade = palpites
    .map((palpite) =>
      palpite.atributos
        .map((atributo) => EMOJI[atributo.estado] ?? "🟥")
        .join(""),
    )
    .join("\n");

  return `xgames • Poeltl ${data}\n${placar}\n\n${grade}`;
}

export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Cai no fallback abaixo.
  }

  try {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

