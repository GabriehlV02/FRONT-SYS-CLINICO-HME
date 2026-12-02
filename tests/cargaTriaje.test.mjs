import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('triaje carga sin leer ni modificar los antiguos pacientes locales', async () => {
  const almacenamientoAnterior = globalThis.localStorage;
  let lecturas = 0;
  let escrituras = 0;
  globalThis.localStorage = {
    getItem: () => { lecturas++; return '{}'; },
    setItem: () => { escrituras++; },
  };
  const servidor = await createServer({
    configFile: 'vite.config.ts',
    server: { middlewareMode: true },
    appType: 'custom',
  });
  try {
    const modulo = await servidor.ssrLoadModule('/src/flows/triaje/SignosVitalesView.tsx');
    assert.equal(typeof modulo.SignosVitalesView, 'function');
    assert.equal(lecturas, 0);
    assert.equal(escrituras, 0);
  } finally {
    await servidor.close();
    if (almacenamientoAnterior === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = almacenamientoAnterior;
  }
});
