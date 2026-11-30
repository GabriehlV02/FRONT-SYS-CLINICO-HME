const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const fuente = stripTypeScriptTypes(readFileSync(resolve(__dirname, '../src/flows/quirofano/camaraMaterial.ts'), 'utf8')).replace(/^export /gm, '');
const { mensajeErrorCamara, solicitarCamaraMaterial } = new Function(`${fuente}\nreturn { mensajeErrorCamara, solicitarCamaraMaterial };`)();

test('distingue permisos bloqueados, camara ausente y dispositivo ocupado', () => {
  assert.match(mensajeErrorCamara({ name: 'NotAllowedError' }, true), /permisos de este sitio/);
  assert.match(mensajeErrorCamara({ name: 'NotFoundError' }, true), /No se encontró una cámara/);
  assert.match(mensajeErrorCamara({ name: 'NotReadableError' }, true), /otras aplicaciones/);
  assert.match(mensajeErrorCamara(null, false), /certificado sea de confianza/);
});

test('solo solicita video y devuelve el flujo de la camara', async () => {
  const flujo = { id: 'camara-prueba' };
  const resultado = await solicitarCamaraMaterial({ getUserMedia: async opciones => {
    assert.equal(opciones.audio, false);
    assert.equal(opciones.video.facingMode.ideal, 'environment');
    return flujo;
  } });
  assert.equal(resultado, flujo);
});

test('usa configuracion basica si la camara rechaza las restricciones', async () => {
  let llamadas = 0;
  const flujo = { id: 'camara-basica' };
  const resultado = await solicitarCamaraMaterial({ getUserMedia: async opciones => {
    if (++llamadas === 1) throw { name: 'OverconstrainedError' };
    assert.deepEqual(opciones, { audio: false, video: true });
    return flujo;
  } });
  assert.equal(resultado, flujo);
  assert.equal(llamadas, 2);
});

test('no vuelve a solicitar acceso cuando se deniega el permiso', async () => {
  let llamadas = 0;
  const error = { name: 'NotAllowedError' };
  await assert.rejects(solicitarCamaraMaterial({ getUserMedia: async () => { llamadas++; throw error; } }), recibido => recibido === error);
  assert.equal(llamadas, 1);
});
