import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { crearEpicrisisEmergenciaPdf, camposEpicrisisEmergencia } from './epicrisisEmergenciaPdf.ts';

const datos = (repeticiones) => Object.fromEntries(camposEpicrisisEmergencia.map(([id]) => [
  id, 'Texto de prueba para verificar el orden, la legibilidad y los saltos de página del documento clínico. '.repeat(repeticiones),
]));

test('la epicrisis breve ocupa dos páginas A4 y la extensa tres', async () => {
  for (const [repeticiones, esperadas] of [[1, 2], [8, 3]]) {
    const resultado = await crearEpicrisisEmergenciaPdf(datos(repeticiones));
    const documento = await PDFDocument.load(await resultado.blob.arrayBuffer());
    assert.equal(resultado.paginas, esperadas);
    assert.equal(documento.getPageCount(), esperadas);
    for (const pagina of documento.getPages()) {
      assert.ok(Math.abs(pagina.getWidth() - 595.28) < 1);
      assert.ok(Math.abs(pagina.getHeight() - 841.89) < 1);
    }
  }
});

test('avisa si se exceden tres páginas sin truncar ni alterar el borrador', async () => {
  const entrada = datos(30);
  const copia = structuredClone(entrada);
  await assert.rejects(crearEpicrisisEmergenciaPdf(entrada), /supera las 3 hojas/);
  assert.deepEqual(entrada, copia);
});
