import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coincideBusquedaFarmacia, estadoVentaFarmacia } from './estadoVentaFarmacia.ts';

const completa = { caja: true, almacen: true, productos: 2, cliente: true, pendiente: 0, procesando: false };
test('guía los requisitos que faltan antes de confirmar el cobro', () => {
  assert.equal(estadoVentaFarmacia({ ...completa, caja: false }).paso, 'caja');
  assert.equal(estadoVentaFarmacia({ ...completa, almacen: false }).paso, 'almacen');
  assert.equal(estadoVentaFarmacia({ ...completa, productos: 0 }).paso, 'productos');
  assert.equal(estadoVentaFarmacia({ ...completa, cliente: false }).paso, 'paciente');
  assert.equal(estadoVentaFarmacia({ ...completa, pendiente: 0.01 }).paso, 'pago');
  assert.equal(estadoVentaFarmacia(completa).paso, 'listo');
});
test('evita presentar como lista una venta con stock, lotes o procesos pendientes', () => {
  assert.equal(estadoVentaFarmacia({ ...completa, stockExcedido: 'Producto A' }).paso, 'stock');
  assert.equal(estadoVentaFarmacia({ ...completa, lotePendiente: 'Producto A' }).paso, 'lote');
  assert.equal(estadoVentaFarmacia({ ...completa, procesando: true }).paso, 'procesando');
});
test('encuentra productos por varias palabras, código y nombre sin exigir acentos', () => {
  const texto = 'Alcohol antiséptico 70% PRO-003 Laboratorio Uno';
  assert.equal(coincideBusquedaFarmacia(texto, '  antiseptico   ALCOHOL '), true);
  assert.equal(coincideBusquedaFarmacia(texto, 'pro-003'), true);
  assert.equal(coincideBusquedaFarmacia(texto, 'laboratorio 70%'), true);
  assert.equal(coincideBusquedaFarmacia(texto, ''), true);
  assert.equal(coincideBusquedaFarmacia(texto, 'alcohol jeringa'), false);
});
