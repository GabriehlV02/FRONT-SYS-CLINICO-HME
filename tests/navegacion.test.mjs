import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizarUbicacion } from '../src/radius/navegacion.ts'

const modulos = ['recepcion', 'cocina-internacion', 'imagenologia']

test('descarta módulos y subvistas guardados que ya no son válidos', () => {
  const ubicacion = normalizarUbicacion({
    modulo: 'modulo-eliminado',
    subvistaCocinaInternacion: 'desconocida',
    subvistaImagenologia: 'desconocida',
    subvistaModalidad: 'desconocida',
    subvistaRecepcion: 'desconocida',
    subvistaTerapia: 'desconocida',
  }, modulos)

  assert.equal(ubicacion.modulo, '')
  assert.equal(ubicacion.subvistaCocinaInternacion, 'pacientes')
  assert.equal(ubicacion.subvistaImagenologia, 'pacientes')
  assert.equal(ubicacion.subvistaModalidad, 'pacientes')
  assert.equal(ubicacion.subvistaRecepcion, 'caja')
  assert.equal(ubicacion.subvistaTerapia, 'registro-enfermeria')
})

test('mantiene compatibilidad con los nombres anteriores de módulos', () => {
  assert.equal(normalizarUbicacion({ modulo: 'nutricion' }, modulos).modulo, 'cocina-internacion')
  assert.equal(normalizarUbicacion({ modulo: 'nutricion' }, modulos).subvistaCocinaInternacion, 'dietas')
  assert.equal(normalizarUbicacion({ modulo: 'pruebas-camara-quirofano' }, modulos).modulo, 'recepcion')
})

test('restaura valores por defecto ante un estado de historial malformado', () => {
  const ubicacion = normalizarUbicacion(['recepcion'], modulos)

  assert.equal(ubicacion.modulo, '')
  assert.equal(ubicacion.subvistaImagenologia, 'pacientes')
  assert.equal(ubicacion.visorModalidad, null)
})
