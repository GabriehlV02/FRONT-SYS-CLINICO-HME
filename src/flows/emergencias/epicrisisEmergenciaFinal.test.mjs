import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  construirDatosEpicrisisFinal,
  claveFinalEpicrisis,
  leerRegistroEpicrisisFinal,
} from './epicrisisEmergenciaFinal.ts';

function crearAlmacen(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    getItem: clave => datos.get(clave) ?? null,
    setItem: (clave, valor) => datos.set(clave, valor),
  };
}

test('finaliza una epicrisis con borradores, encabezado editado y observaciones', () => {
  const episodio = 'emergencias:cuenta-1';
  const almacen = crearAlmacen({
    [`hme:epicrisis:encabezado:v1:${episodio}`]: JSON.stringify({
      episodio,
      pacienteId: 'paciente-1',
      documento: '123',
      datos: { paciente: 'Nombre corregido', servicio: 'Emergencias' },
      editados: ['paciente'],
    }),
    [`hme:epicrisis:resumen:v1:${episodio}`]: 'Resumen clínico',
    [`hme:epicrisis:examen-egreso:v1:${episodio}`]: 'Estable al egreso',
    [`hme:epicrisis:redaccion:v1:${episodio}:evolucion`]: 'Evolución',
    [`hme:epicrisis:redaccion:v1:${episodio}:tratamientoAlta`]: 'Control en 7 días',
    [`hme:epicrisis:imagen:v1:${episodio}:img-1`]: 'Hallazgo relevante',
  });
  const base = { paciente: 'Nombre original', servicio: 'Emergencias', estudios: 'Radiografía: sin hallazgos' };
  const copiaBase = { ...base };

  const datos = construirDatosEpicrisisFinal({
    almacen,
    episodio,
    pacienteId: 'paciente-1',
    documento: '123',
    datosBase: base,
    diagnosticosIngreso: 'Dolor abdominal',
    diagnosticosEgreso: 'Gastritis',
    examenIngreso: 'Examen de ingreso',
    signosIngreso: 'Primera toma',
    signosEgreso: 'Última toma',
    tratamiento: ['Paracetamol · 500 mg'],
    estudiosImagen: [{ id: 'img-1', fecha: '10/12/2026', nombre: 'Radiografía' }],
  });

  assert.equal(datos.paciente, 'Nombre corregido');
  assert.equal(datos.resumenClinico, 'Resumen clínico');
  assert.equal(datos.examenIngreso, 'Examen de ingreso');
  assert.equal(datos.examenEgreso, 'Estable al egreso');
  assert.equal(datos.diagnosticosEgreso, 'Gastritis');
  assert.equal(datos.tratamiento, 'Paracetamol · 500 mg');
  assert.equal(datos.tratamientoAlta, 'Control en 7 días');
  assert.match(datos.estudios, /Hallazgo relevante/);
  assert.deepEqual(base, copiaBase);
});

test('lee solo la finalización que corresponde a la cuenta y episodio', () => {
  const episodio = 'emergencias:cuenta-1';
  const almacen = crearAlmacen();
  const registro = {
    version: 1,
    cuentaId: 'cuenta-1',
    episodio,
    finalizadaEn: '2026-12-10T12:00:00.000Z',
    datos: { paciente: 'Nombre' },
  };
  almacen.setItem(claveFinalEpicrisis(episodio), JSON.stringify(registro));

  assert.deepEqual(leerRegistroEpicrisisFinal(almacen, 'cuenta-1', episodio), registro);
  assert.throws(() => leerRegistroEpicrisisFinal(almacen, 'cuenta-2', episodio), /no corresponde/);
});

test('no permite finalizar con encabezado guardado para otro paciente', () => {
  const episodio = 'emergencias:cuenta-1';
  const almacen = crearAlmacen({
    [`hme:epicrisis:encabezado:v1:${episodio}`]: JSON.stringify({
      episodio,
      pacienteId: 'otro-paciente',
      documento: '123',
      datos: { paciente: 'Otro' },
      editados: ['paciente'],
    }),
  });

  assert.throws(() => construirDatosEpicrisisFinal({
    almacen,
    episodio,
    pacienteId: 'paciente-1',
    documento: '123',
    datosBase: { paciente: 'Nombre' },
    diagnosticosIngreso: '',
    diagnosticosEgreso: '',
    examenIngreso: '',
    signosIngreso: '',
    signosEgreso: '',
    tratamiento: [],
    estudiosImagen: [],
  }), /no corresponde/);
});