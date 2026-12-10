import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tratamientoEpicrisisEmergencia } from './tratamientoEpicrisisEmergencia.ts';

const crearOrden = (cambios) => ({
  id: 'orden-1',
  revision: 1,
  fecha: '2026-12-10T09:00:00-04:00',
  usuario: 'Médico',
  tipo: 'medicamento',
  titulo: 'Paracetamol',
  indicaciones: '',
  dosis: '500 mg',
  via: 'Oral',
  frecuencia: 'Cada 8 horas',
  duracion: '3 días',
  itemId: 'item-1',
  porHora: false,
  estado: 'pendiente',
  aplicaciones: [],
  historial: [],
  ...cambios,
});

test('incluye medicamentos, órdenes y cuidados, y deja estudios en su apartado', () => {
  const ordenes = [
    crearOrden({ id: 'imagen', tipo: 'imagenologia', titulo: 'Radiografía' }),
    crearOrden({ id: 'cuidado', tipo: 'cuidado', fecha: '2026-12-09T09:00:00-04:00', titulo: 'Hidratación', indicaciones: 'Controlar ingesta de líquidos' }),
    crearOrden({ id: 'laboratorio', tipo: 'laboratorio', titulo: 'Hemograma' }),
    crearOrden({ id: 'medicamento' }),
    crearOrden({ id: 'suspendida', tipo: 'servicio', titulo: 'Curación', estado: 'cancelada' }),
  ];
  const copia = structuredClone(ordenes);

  const resultado = tratamientoEpicrisisEmergencia(ordenes);

  assert.equal(resultado.length, 3);
  assert.match(resultado[0], /Controlar ingesta de líquidos/);
  assert.match(resultado[0], /Cuidado \/ indicación general/);
  assert.match(resultado[1], /Paracetamol.*Dosis: 500 mg.*Vía: Oral.*Frecuencia: Cada 8 horas.*Duración: 3 días/);
  assert.match(resultado[2], /Curación.*Estado: Suspendida/);
  assert.ok(resultado.every(texto => !/Radiografía|Hemograma/.test(texto)));
  assert.deepEqual(ordenes, copia);
});
