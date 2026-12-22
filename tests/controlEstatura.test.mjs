import { test } from "node:test";
import assert from "node:assert/strict";
import { controlEstatura } from "../src/flows/internacion/controlEstatura.ts";

const toma = (pacienteId, fecha, estatura = "165") => ({ pacienteId, fecha, valores: { estatura } });
const anterior = toma("anterior", "2025-12-21");
const hoy = "2026-12-21";

test("de 18 a 60 años inclusive usa la última estatura válida entre visitas", () => {
  for (const nacimiento of ["2008-12-21", "1990-06-01", "1965-12-22", "1966-12-21"]) {
    const datos = [toma("actual", hoy, "0"), anterior, toma("anterior", "2024-01-01")];
    const control = controlEstatura(nacimiento, hoy, datos, "actual");
    assert.equal(control.medir, false);
    assert.equal(control.siguiente, "2027-12-21");
  }
});

test("se habilita el día en que se cumplen dos años", () => {
  const medir = dia => controlEstatura("1990-06-01", dia, [anterior], "actual").medir;
  assert.equal(medir("2027-12-20"), false);
  assert.equal(medir("2027-12-21"), true);
  assert.equal(controlEstatura("1990-06-01", hoy, [], "actual").medir, true);
  assert.equal(controlEstatura("1990-06-01", "2026-02-28", [toma("otra", "2024-02-29")], "actual").medir, true);
});

test("antes de los 18 y desde los 61 se mide una vez por visita", () => {
  for (const nacimiento of ["2008-12-22", "1965-12-21", "1950-01-01"]) {
    assert.equal(controlEstatura(nacimiento, hoy, [anterior], "actual").medir, true);
    const registros = [anterior, toma("actual", hoy, "162,5")];
    assert.equal(controlEstatura(nacimiento, hoy, registros, "actual").medir, false);
    assert.equal(controlEstatura(nacimiento, hoy, registros, "nueva").medir, true);
  }
});
