// node src/lib/games/cinema/fatiar.test.mjs
import assert from "node:assert/strict";

// Cópia de `fatiar` em engine.ts (o módulo é "use server", não importável aqui).
function fatiar(valor) {
  const partes = valor.split("::");
  if (partes.length < 2) return null;
  const id = Number(partes[partes.length - 2]);
  const titulo = partes.slice(0, -2).join("::").trim();
  if (!Number.isInteger(id) || !titulo) return null;
  return { id, titulo };
}

assert.deepEqual(fatiar("O Máskara::11406::15"), { id: 11406, titulo: "O Máskara" });
assert.deepEqual(fatiar("A Máscara do Zorro::4381::7"), { id: 4381, titulo: "A Máscara do Zorro" });
// Título com "::" no meio não pode quebrar o parse.
assert.deepEqual(fatiar("Nome:: Subtítulo::99::3"), { id: 99, titulo: "Nome:: Subtítulo" });
// Lixo é descartado.
assert.equal(fatiar("sem separador"), null);
assert.equal(fatiar("::12::4"), null);
assert.equal(fatiar("Titulo::abc::4"), null);

console.log("ok");
