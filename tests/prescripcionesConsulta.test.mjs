import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agruparPrescripcionesConsulta } from '../src/flows/recepcion/subvistas/prescripcionesConsulta.ts';

const orden = (id, cambios = {}) => ({ id, cita_id: 1, paciente_id: 'paciente-qa', tipo: 'Laboratorio', nombre: id, item_ref: `servicio-${id}`, cantidad: 1, doctor: 'Medico QA', estado: 'No pagado', created_at: '2026-12-28T10:00:00Z', ...cambios });

test('cinco laboratorios de la consulta forman una tarjeta conservando sus identificadores de cobro', () => {
  const ordenes = ['1', '2', '3', '4', '5'].map(id => orden(id));
  const grupos = agruparPrescripcionesConsulta(ordenes);
  assert.equal(grupos.length, 1);
  assert.deepEqual(grupos[0].ordenes, ordenes);
  assert.equal(ordenes.length, 5);
});

test('imagenologia forma su propio grupo y los medicamentos conservan sus tarjetas', () => {
  const grupos = agruparPrescripcionesConsulta([
    orden('lab'), orden('rx1', { tipo: 'Imagenología' }), orden('rx2', { tipo: 'Imagenología' }),
    orden('med1', { tipo: 'Medicamento' }), orden('med2', { tipo: 'Medicamento' }),
  ]);
  assert.deepEqual(grupos.map(grupo => grupo.ordenes.map(orden => orden.id)), [['lab'], ['rx1', 'rx2'], ['med1'], ['med2']]);
});

test('no mezcla consultas, pacientes ni pagos distintos en el mismo grupo', () => {
  const grupos = agruparPrescripcionesConsulta([
    orden('1'), orden('2', { cita_id: 2 }), orden('3', { paciente_id: 'otro' }),
    orden('4', { estado: 'Pagado', venta: 'V1' }), orden('5', { estado: 'Pagado', venta: 'V2' }),
  ]);
  assert.equal(grupos.length, 5);
});

test('las prescripciones antiguas sin cita usan fecha y medico y una lista vacia no crea tarjetas', () => {
  assert.deepEqual(agruparPrescripcionesConsulta([]), []);
  const grupos = agruparPrescripcionesConsulta([
    orden('1', { cita_id: undefined }), orden('2', { cita_id: undefined }),
    orden('3', { cita_id: undefined, created_at: '2026-12-29T10:00:00Z' }),
  ]);
  assert.deepEqual(grupos.map(grupo => grupo.ordenes.length), [2, 1]);
});
