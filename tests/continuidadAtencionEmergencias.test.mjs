import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS,
  leerContinuidadAtencionEmergencias,
} from '../src/flows/emergencias/continuidadAtencionEmergencias.ts';

test('restaura la atención activa y la pestaña guardadas al recargar', () => {
  const guardado = new Map([
    [CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS, 'cuenta-123'],
    [`${CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS}:subvista`, 'historial'],
  ]);

  assert.deepEqual(
    leerContinuidadAtencionEmergencias((clave) => guardado.get(clave) ?? null),
    { cuentaId: 'cuenta-123', subvista: 'historial' },
  );
});

test('usa la lista activa por defecto si no hay continuidad válida', () => {
  assert.deepEqual(
    leerContinuidadAtencionEmergencias(() => null),
    { cuentaId: '', subvista: 'atencion' },
  );
});

test('no falla si el almacenamiento de sesión no está disponible', () => {
  assert.deepEqual(
    leerContinuidadAtencionEmergencias(() => {
      throw new Error('Storage unavailable');
    }),
    { cuentaId: '', subvista: 'atencion' },
  );
});
