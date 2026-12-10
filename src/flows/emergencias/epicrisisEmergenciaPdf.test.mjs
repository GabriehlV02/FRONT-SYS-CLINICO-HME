import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { estructuraEpicrisis, contenidoEpicrisis, textoEstudios } from '../internacion/epicrisisEstructura.ts';
import { textoExamenFisicoRevision } from './examenFisicoEpicrisis.ts';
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

test('imprime nueve apartados y conserva signos y campos de borradores anteriores', async () => {
  assert.deepEqual(estructuraEpicrisis.map(s=>s.id), ['resumenClinico','examenIngreso','examenEgreso','estudios','diagnosticosIngreso','evolucion','diagnosticosEgreso','tratamiento','tratamientoAlta']);
  const entrada = {...datos(1), signosIngreso:'INGRESO123',signosEgreso:'EGRESO456',controles:'CONTROL789',signosAlarma:'ALARMA321',observacionesImagenologia:'IMAGEN654',servicioEgreso:'INTERNACION'};
  assert.match(contenidoEpicrisis(entrada,'examenIngreso'), /INGRESO123/);
  assert.match(contenidoEpicrisis(entrada,'examenEgreso'), /EGRESO456/);
  const resultado=await crearEpicrisisEmergenciaPdf(entrada);
  const pdf=await PDFDocument.load(await resultado.blob.arrayBuffer());
  const texto=pdf.getPages().map(p=>{
    const contenido=p.node.Contents();
    assert.ok(contenido instanceof PDFRawStream);
    return Buffer.from(decodePDFRawStream(contenido).decode()).toString('latin1');
  }).join('\n');
  for(const marcador of ['INGRESO123','EGRESO456','CONTROL789','ALARMA321','IMAGEN654','INTERNACION']) assert.ok(texto.includes(marcador),marcador);
  assert.ok(texto.includes('1.  RESUMEN'));
  assert.ok(texto.includes('9.  TRATAMIENTO'));
  assert.ok(!texto.includes('10.  '));
});

test('agrupa laboratorio antes de imagenología y ordena las fechas sin mutar las órdenes', () => {
  const ordenes=[{tipo:'imagenologia',fecha:'2026-12-01',titulo:'ImagenInicial'},{tipo:'laboratorio',fecha:'12/12/2026',titulo:'LabFinal'},{tipo:'laboratorio',fecha:'10/12/2026',titulo:'LabInicial'},{tipo:'laboratorio',fecha:'2026-12-09',titulo:'Anulado',estado:'cancelada'}];
  const copia=structuredClone(ordenes);
  const texto=textoEstudios(ordenes);
  assert.ok(texto.indexOf('LabInicial')<texto.indexOf('LabFinal'));
  assert.ok(texto.indexOf('LabFinal')<texto.indexOf('ImagenInicial'));
  assert.ok(!texto.includes('Anulado'));
  assert.deepEqual(ordenes,copia);
});

test('incorpora el examen por sistemas guardado y la primera toma sin inventar hallazgos normales', () => {
  const texto=textoExamenFisicoRevision({
    respiratorio:JSON.stringify({estados:[],detalle:'Descripción respiratoria registrada'}),
    general:JSON.stringify({estados:['Estable'],detalle:'Descripción general registrada'}),
    cabeza:'Negativo', cardiovascular:JSON.stringify({estados:[],detalle:''}),
    piel:'Descripción anterior en texto simple',
  });
  assert.equal(texto,'Estado general: Normal. Descripción general registrada\nSistema respiratorio: Descripción respiratoria registrada\nPiel y tejidos blandos: Descripción anterior en texto simple');
  const combinado=contenidoEpicrisis({examenIngreso:texto,signosIngreso:'PRIMERA_TOMA'},'examenIngreso');
  assert.match(combinado,/Estado general: Normal/);
  assert.ok(combinado.endsWith('Signos vitales: PRIMERA_TOMA'));
  assert.equal(textoExamenFisicoRevision(null),'');
});
