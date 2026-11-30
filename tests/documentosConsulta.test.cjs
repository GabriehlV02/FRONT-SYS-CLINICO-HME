const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const fuente = stripTypeScriptTypes(readFileSync(resolve(__dirname, '../src/flows/consultorio/documentosConsulta.ts'), 'utf8')).replace(/^import .*from .*;\r?$/gm, '').replace(/^export /gm, '');
const reunir = new Function(`${fuente}\nreturn reunirDocumentosConsulta;`)();

test('recupera recetas, ordenes y resultados del servidor aunque el navegador este vacio', () => {
  const guardados = {
    recetas: [{ tipo: 'Receta', detalle: 'Indicaciones', receta: { id: 'receta-1' } }],
    ordenes: [{ tipo: 'Laboratorio', detalle: 'Hemograma', estudios: [{ id: 'lab-1', nombre: 'Hemograma' }] }],
    resultados: [{ tipo: 'Resultado', detalle: 'Resultado registrado' }],
  };
  assert.deepEqual(reunir(guardados, undefined), { ...guardados, reconsultas: [] });
});

test('la copia del servidor prevalece y una receta no se duplica por su identificador', () => {
  const anterior = { tipo: 'Receta', detalle: 'Borrador local', receta: { id: 'receta-1' } };
  const guardada = { ...anterior, detalle: 'Indicaciones confirmadas' };
  assert.deepEqual(reunir({ recetas: [guardada] }, { recetas: [anterior] }).recetas, [guardada]);
});

test('mantiene ordenes de distintas especialidades sin duplicar el mismo documento', () => {
  const laboratorio = { tipo: 'Laboratorio', detalle: 'Control' };
  const imagen = { tipo: 'Imagenologia', detalle: 'Control' };
  const resultado = reunir({ ordenes: [laboratorio] }, { ordenes: [laboratorio, imagen] });
  assert.deepEqual(resultado.ordenes, [laboratorio, imagen]);
});

test('conserva dos solicitudes del mismo estudio emitidas en momentos distintos', () => {
  const primera = { tipo: 'Laboratorio', detalle: 'Control', fecha: '2026-11-23T10:00:00Z' };
  const segunda = { ...primera, fecha: '2026-11-23T11:00:00Z' };
  assert.deepEqual(reunir({ ordenes: [primera] }, { ordenes: [segunda] }).ordenes, [segunda, primera]);
});
