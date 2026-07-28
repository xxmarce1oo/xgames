const FUSO = "America/Sao_Paulo";

export function segundosAteMeiaNoite(): number {
  const [hora, minuto, segundo] = new Intl.DateTimeFormat("en-GB", {
    timeZone: FUSO,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .split(":")
    .map(Number);

  return 86400 - (hora * 3600 + minuto * 60 + segundo);
}

export function formatarContagem(totalSegundos: number): string {
  const seguro = Math.max(0, totalSegundos);

  return [
    Math.floor(seguro / 3600),
    Math.floor((seguro % 3600) / 60),
    seguro % 60,
  ]
    .map((parte) => String(parte).padStart(2, "0"))
    .join(":");
}
