const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const fuente = stripTypeScriptTypes(readFileSync(join(__dirname, 'distribuirPagos.ts'), 'utf8')).replace(/^export /gm, '');
const { completarUltimoPago } = new Function(fuente + '; return { completarUltimoPago };')();

test('completa un metodo y reparte el saldo entre dos o tres sin cambiar los anteriores', () => {
  assert.equal(completarUltimoPago(150, [{ monto: '' }])[0].monto, '150.00');
  assert.deepEqual(completarUltimoPago(150, [{ monto: '100' }, { monto: '' }]).map(p => p.monto), ['100', '50.00']);
  assert.deepEqual(completarUltimoPago(150, [{ monto: '100' }, { monto: '30' }, { monto: '' }]).map(p => p.monto), ['100', '30', '20.00']);
});
test('recalcula al quitar metodos o aplicar descuentos y no produce saldos negativos', () => {
  assert.equal(completarUltimoPago(120, [{ monto: '100' }, { monto: '50' }])[1].monto, '20.00');
  assert.equal(completarUltimoPago(150, [{ monto: '100' }])[0].monto, '150.00');
  assert.equal(completarUltimoPago(150, [{ monto: '200' }, { monto: '' }])[1].monto, '0.00');
});
test('calcula en centavos y conserva los datos del medio de pago', () => {
  const pagos = [{ id: 1, metodo: 'Efectivo', monto: '0.10' }, { id: 2, metodo: 'QR', monto: '' }];
  assert.deepEqual(completarUltimoPago(0.30, pagos)[1], { id: 2, metodo: 'QR', monto: '0.20' });
  assert.equal(pagos[1].monto, '');
  assert.equal(completarUltimoPago(0, [{ monto: '' }])[0].monto, '0.00');
});
