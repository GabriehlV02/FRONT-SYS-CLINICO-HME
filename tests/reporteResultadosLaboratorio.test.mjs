import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';
import {compararReferencia,describirReferencia} from '../src/flows/laboratorio/rangosLaboratorio.ts';
const fuente=stripTypeScriptTypes(await readFile(new URL('../src/flows/laboratorio/reporteResultadosLaboratorio.ts',import.meta.url),'utf8')).replace(/^import[\s\S]*?;\r?\n/gm,'').replace(/^export /gm,'');
const generar=new Function('compararReferencia','describirReferencia',fuente+'\nreturn crearPdfResultadosLaboratorio;')(compararReferencia,describirReferencia);
const solicitud={id:'qa-reporte',paciente:'Paciente QA',ci:'QA-001',medico:'Medico QA',estado:'completado',fechaResultado:'2026-12-23',observacion:'Observacion de toda la orden',registradoPor:'Responsable resultados QA',tomaMuestra:{tomadaEn:'2026-12-23T12:00:00Z',registradoPor:'Responsable toma QA',muestras:[{estudioId:'e1',tipoMuestra:'Muestra QA'}]},estudios:[{id:'e1',nombre:'Estudio QA',notas:'Nota propia',metodologia:'Metodo propio',resultados:[{parametro:'Analisis QA',valor:'0.8',unidad:'u',referencia:'Menor a 140',tipo:'numero'}]}]};
function logo(t){t.mock.method(globalThis,'fetch',async()=>new Response(await readFile(new URL('../public/logo-hospital-reportes.png',import.meta.url))));}
test('el PDF incluye la fecha guardada, muestra y datos de cada estudio',async t=>{
 logo(t);const blob=await generar(solicitud);const pdf=Buffer.from(await blob.arrayBuffer()).toString('latin1');
 assert.ok(pdf.startsWith('%PDF-'));assert.ok(pdf.trimEnd().endsWith('%%EOF'));
 for(const texto of ['23/12/2026','Paciente QA','Muestra QA','Nota propia','Metodo propio','Responsable resultados QA','Responsable toma QA'])assert.ok(pdf.includes(texto),texto);
});
test('distingue borradores y genera varias paginas sin perder fecha',async t=>{
 logo(t);const datos={...solicitud,estado:'en_proceso',estudios:Array.from({length:15},(_,i)=>({...solicitud.estudios[0],id:'estudio-'+i,metodologia:'Texto de metodologia '.repeat(60)}))};
 const pdf=Buffer.from(await (await generar(datos)).arrayBuffer()).toString('latin1');
 assert.ok(pdf.includes('BORRADOR'));assert.ok(pdf.split('/Type /Page\n').length>2);assert.ok(pdf.includes('23/12/2026'));
});
test('no imprime una fecha de resultado inventada si falta el registro',async()=>{
 await assert.rejects(()=>generar({...solicitud,fechaResultado:undefined}),/fecha/);
});
