// node src/lib/games/cinema/fatiar.test.mjs
import assert from "node:assert/strict";

// Cópias de engine.ts (o módulo é "use server", não dá pra importar aqui).
// Formato da tag: `id::titulo::votos::popularidade::ano::posterPath`.
const CAMPOS = 6;
const BASE_POSTER = "https://image.tmdb.org/t/p/w92";

function fatiar(valor) {
  const partes = valor.split("::");
  if (partes.length < CAMPOS) return null;
  const id = Number(partes[0]);
  const titulo = partes[1].trim();
  if (!Number.isInteger(id) || !titulo) return null;
  const ano = partes[4].trim();
  const poster = partes[5].trim();
  return {
    id,
    titulo,
    ano: ano || null,
    posterUrl: poster ? `${BASE_POSTER}${poster}` : null,
  };
}

function votosDe(valor) {
  const votos = Number(valor.split("::")[2]);
  return Number.isFinite(votos) ? votos : 0;
}

function comAno(filme) {
  return filme.ano ? `${filme.titulo} (${filme.ano})` : filme.titulo;
}

function semAcento(texto) {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

// --- parse dos 6 campos ---
assert.deepEqual(fatiar("557::Homem-Aranha::12345::21::2002::/abc.jpg"), {
  id: 557,
  titulo: "Homem-Aranha",
  ano: "2002",
  posterUrl: "https://image.tmdb.org/t/p/w92/abc.jpg",
});
// Ano e poster vazios viram null (não "" nem URL quebrada).
assert.deepEqual(fatiar("854::O Máskara::11406::15::::"), {
  id: 854,
  titulo: "O Máskara",
  ano: null,
  posterUrl: null,
});
// Título puramente numérico ("300") não pode ser confundido com o id.
assert.deepEqual(fatiar("1271::300::14884::15::2006::/z.jpg").titulo, "300");
// Lixo é descartado.
assert.equal(fatiar("sem separador"), null);
assert.equal(fatiar("557::Homem-Aranha::123::21::2002"), null, "5 campos");
assert.equal(fatiar("557::::123::21::2002::/z.jpg"), null, "titulo vazio");
assert.equal(fatiar("abc::Filme::123::21::2002::/z.jpg"), null, "id nao numerico");

// --- rótulo com ano (usado no acerto e no revelado) ---
assert.equal(comAno(fatiar("557::Homem-Aranha::1::1::2002::/a.jpg")), "Homem-Aranha (2002)");
assert.equal(comAno(fatiar("557::Homem-Aranha::1::1::::")), "Homem-Aranha");

// --- ordenação por votos desc ---
const linhas = [
  "1::Pouco Votado::10::1::2001::/a.jpg",
  "2::Muito Votado::9000::1::2002::/b.jpg",
  "3::Medio::500::1::2003::/c.jpg",
];
const ordenado = linhas
  .map((v) => ({ filme: fatiar(v), votos: votosDe(v) }))
  .sort((a, b) => b.votos - a.votos)
  .slice(0, 2)
  .map((x) => comAno(x.filme));
assert.deepEqual(ordenado, ["Muito Votado (2002)", "Medio (2003)"]);

// --- busca sem acento ---
const titulo = fatiar("4381::A Máscara do Zorro::1::1::1998::/z.jpg").titulo;
for (const consulta of ["mascara", "máscara", "MASCARA", "MÁSCARA"]) {
  assert.ok(semAcento(titulo).includes(semAcento(consulta)), `falhou para ${consulta}`);
}
assert.ok(!semAcento(titulo).includes(semAcento("batman")));

// --- dedup por id, limite 8 ---
const repetidas = [
  "5::Barbie::11288::21::2023::/b.jpg",
  "5::Barbie::11289::21::2023::/b.jpg",
  "6::Oppenheimer::900::20::2023::/o.jpg",
];
const unicos = new Map();
for (const v of repetidas) {
  const f = fatiar(v);
  if (!f || unicos.has(f.id)) continue;
  unicos.set(f.id, f);
}
assert.equal(unicos.size, 2, "mesma id em linhas diferentes deve deduplicar");

console.log("ok");
