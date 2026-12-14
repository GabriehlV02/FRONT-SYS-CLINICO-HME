const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const fuente = stripTypeScriptTypes(readFileSync(resolve(__dirname, '../src/flows/internacion/registroDescargos.ts'), 'utf8')).replace(/^import .*;$/gm, '').replace(/^export /gm, '');
function preparar(estados, episodios) {
  const original = JSON.stringify(estados);
  const window = { localStorage: { getItem: () => original, setItem: () => assert.fail('No debe escribir ni borrar el historial local') } };
  return new Function('window', fuente + '\nreturn prepararDescargosHistoricos;')(window)(episodios);
}
const episodio = (id = 'receta-uno') => ({ episodioId: 'episodio-uno', paciente: { paciente: 'Paciente', ci: '123' }, medico: 'Medico', fecha: '2026-12-01', recetas: [{ receta: { id, medicamentos: [{ id: 'medicamento', nombre: 'Gasa', cantidad: '2' }] } }] });

test('conserva codigo, recepcion y responsable original sin modificar el navegador', () => {
  const resultado = preparar({ 'receta-uno': { estado: 'recibido', codigo: 'DESC-ORIGINAL', recibidoPor: 'Original', recibidoEn: '2026-12-01T12:00:00-04:00' } }, [episodio()]);
  assert.equal(resultado.registros[0].codigo, 'DESC-ORIGINAL');
  assert.equal(resultado.registros[0].estado, 'recibido');
  assert.equal(resultado.registros[0].responsable, 'Original');
  assert.equal(resultado.registros[0].medicamentos[0].nombre, 'Gasa');
});

test('conserva la anulacion y evita convertirla en una recepcion', () => {
  const resultado = preparar({ 'receta-uno': { estado: 'anulado', anuladoPor: 'Responsable' } }, [episodio()]);
  assert.equal(resultado.registros[0].estado, 'anulado');
  assert.equal(resultado.registros[0].responsable, 'Responsable');
  assert.equal(resultado.registros[0].fechaEstado, null);
});

test('conserva codigos al reintentar y no inventa responsables o fechas ausentes', () => {
  const estados = { 'receta-uno': { estado: 'recibido' } };
  const primera = preparar(estados, [episodio()]);
  assert.deepEqual(preparar(estados, [episodio()]), primera);
  assert.equal(primera.registros[0].codigo, 'DESC-receta-uno');
  assert.equal(primera.registros[0].responsable, null);
  assert.equal(primera.registros[0].fechaEstado, null);
});

test('avisa sobre registros sin receta y no importa pendientes', () => {
  const resultado = preparar({ ausente: { estado: 'recibido' }, 'receta-uno': { estado: 'pendiente' } }, [episodio()]);
  assert.deepEqual(resultado.registros, []);
  assert.deepEqual(resultado.sinReceta, ['ausente']);
});

test('rechaza identificadores repetidos con datos diferentes', () => {
  const otro = episodio(); otro.paciente.paciente = 'Otro paciente';
  assert.throws(() => preparar({ 'receta-uno': { estado: 'recibido' } }, [episodio(), otro]), /mismo identificador/);
});

test('rechaza un historial malformado y conserva los datos para su revision', () => {
  assert.throws(() => preparar([], []), /formato/);
});
