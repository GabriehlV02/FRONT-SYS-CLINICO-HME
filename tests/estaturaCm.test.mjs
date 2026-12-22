import { test } from "node:test";
import assert from "node:assert/strict";
import { estaturaCm } from "../src/flows/triaje/estaturaCm.ts";

test("convierte metros a centímetros con punto o coma", () => {
  for (const [entrada, cm] of [["1.5", "150"], ["1,5", "150"], ["1,75", "175"],
    ["1.90", "190"], ["0,85", "85"], ["1.725", "172.5"], ["2", "200"]]) {
    assert.equal(estaturaCm(entrada), cm);
  }
});

test("conserva los centímetros y descarta entradas inválidas", () => {
  assert.equal(estaturaCm("170"), "170");
  assert.equal(estaturaCm("170,5"), "170.5");
  for (const entrada of ["", "0", "1,", "-1", "1.2.3", "1e2"]) assert.equal(estaturaCm(entrada), "");
});
