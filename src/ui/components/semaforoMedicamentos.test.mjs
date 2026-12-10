import assert from "node:assert/strict";
import test from "node:test";
import { evaluarVencimiento } from "./semaforoMedicamentos.ts";

const hoy = "2026-01-01";
const fechaEnDias = (dias) => new Date(Date.parse(`${hoy}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

test("clasifica los límites de vencimiento en el tramo de mayor urgencia", () => {
  assert.equal(evaluarVencimiento(fechaEnDias(401), hoy).color, "verde");
  assert.equal(evaluarVencimiento(fechaEnDias(400), hoy).color, "amarillo");
  assert.equal(evaluarVencimiento(fechaEnDias(151), hoy).color, "amarillo");
  assert.equal(evaluarVencimiento(fechaEnDias(150), hoy).color, "rojo");
  assert.equal(evaluarVencimiento(fechaEnDias(11), hoy).color, "rojo");
  assert.equal(evaluarVencimiento(fechaEnDias(10), hoy).color, "azul");
  assert.equal(evaluarVencimiento(fechaEnDias(0), hoy).color, "azul");
});

test("marca como azul los lotes vencidos y conserva el indicador de vencido", () => {
  const estado = evaluarVencimiento(fechaEnDias(-1), hoy);
  assert.equal(estado.color, "azul");
  assert.equal(estado.vencido, true);
  assert.match(estado.texto, /vencido hace 1 día/);
});

test("muestra sin fecha cuando el vencimiento falta o no es válido", () => {
  assert.equal(evaluarVencimiento(null, hoy).color, "sin-fecha");
  assert.equal(evaluarVencimiento("2026-02-31", hoy).color, "sin-fecha");
});
