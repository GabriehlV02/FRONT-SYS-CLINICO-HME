import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { evaluarFormula, validarFormula } from '../src/flows/laboratorio/formulasLaboratorio.ts';
const fuente = stripTypeScriptTypes(readFileSync(new URL('../src/flows/laboratorio/almacenLaboratorio.ts', import.meta.url), 'utf8')).replace(/^import[\s\S]*?;\r?\n/gm, '').replace(/^export /gm, '');
function entorno(tipo = {}, responder = async()=>({id:'servidor',estudios:[],revision:1})) {
 const catalogo={tipos:[{id:'e1',nombre:'Examen',activo:true,parametros:[],...tipo}]};
 let solicitudes=[];const peticiones=[];
 const remoto={leer:()=>structuredClone(solicitudes),asignar:nuevo=>{solicitudes=structuredClone(nuevo)},suscribir:()=>()=>{},actualizar:async()=>{}};
 const api=new Function('evaluarFormula','validarFormula','leerCatalogoLaboratorio','crearAlmacenRemoto','laboratorioApi',fuente+'\nreturn { calcularResultadosLaboratorio, crearSolicitudLaboratorio, prepararCargaLaboratorio, guardarResultadosLaboratorio, registrarTomaMuestraLaboratorio, fechaLocalLaboratorio, leerSolicitudesLaboratorio };')(evaluarFormula,validarFormula,()=>catalogo,()=>remoto,async(...args)=>{peticiones.push(args);return responder(...args)});
 return {...api,catalogo,peticiones};
}
const origen=(variable,estudioId,parametroId)=>({variable,estudioId,parametroId,unidad:'u'});
const resultado=(id,valor,formula)=>({id,parametroId:id,parametro:id,valor,unidad:'u',referencia:'',tipo:'numero',...(formula?{formula}:{})});
const formula=(expresion,fuentes)=>({expresion,fuentes,decimales:2});
test('combina varios estudios, respeta parentesis y divide por constantes', () => {
 const {calcularResultadosLaboratorio} = entorno();
 const calculo = formula('(A + B + C) / 2',[origen('A','e1','a'),origen('B','e2','b'),origen('C','e2','c')]);
 const solicitud = { estudios:[{id:'e1',resultados:[resultado('a','10'),resultado('total','',calculo)]},{id:'e2',resultados:[resultado('b','4'),resultado('c','2')]}] };
 const salida=calcularResultadosLaboratorio(solicitud);
 assert.deepEqual(salida.errores,{}); assert.equal(salida.estudios[0].resultados[1].valor,'8.00'); assert.equal(solicitud.estudios[0].resultados[1].valor,'');
 assert.equal(evaluarFormula('A * B + C / 2',{A:3,B:4,C:6}).valor,15);
});
test('no muestra valores anteriores si falta un origen o hay division por cero', () => {
 for (const [expresion, valor, error] of [['A / 0','3',/divisi/],['A / 2','',/num/]]) {
  const solicitud={estudios:[{id:'e1',resultados:[resultado('a',valor),resultado('total','999',formula(expresion,[origen('A','e1','a')]))]}]};
  const salida=entorno().calcularResultadosLaboratorio(solicitud);
  assert.match(salida.errores.total,error); assert.equal(salida.estudios[0].resultados[1].valor,'');
 }
 const salida=entorno().calcularResultadosLaboratorio({estudios:[{id:'e1',resultados:[resultado('total','99',formula('A/2',[origen('A','otro','a')]))]}]});
 assert.match(salida.errores.total,/origen/);
});
test('detecta ciclos y cambios de unidad', () => {
 const ciclo=entorno().calcularResultadosLaboratorio({estudios:[{id:'e1',resultados:[resultado('a','',formula('B',[origen('B','e1','b')])),resultado('b','',formula('A',[origen('A','e1','a')]))]}]});
 assert.match(ciclo.errores.a,/circular/);
 const salida=entorno().calcularResultadosLaboratorio({estudios:[{id:'e1',resultados:[{...resultado('a','4'),unidad:'otra'},resultado('b','',formula('A/2',[origen('A','e1','a')]))]}]});
 assert.match(salida.errores.b,/unidad/);
});
test('rechaza instrucciones y exige un origen para cada variable', () => {
 assert.throws(()=>evaluarFormula('globalThis.process.exit()'));
 assert.throws(()=>validarFormula(formula('A+B',[origen('A','e1','a')])));
 assert.throws(()=>evaluarFormula('(A + B'));
});
test('las solicitudes anteriores habilitan campos segun su configuracion sin modificarse', () => {
 const local=entorno({mostrarNotas:true,mostrarMetodologia:false});
 const original={estado:'pendiente',estudios:[{id:'e1',resultados:[]}]};
 const copia=local.prepararCargaLaboratorio(original);
 assert.equal(copia.estudios[0].mostrarNotas,true);
 assert.equal(copia.estudios[0].mostrarMetodologia,false);
 assert.equal(original.estudios[0].mostrarNotas,undefined);
 const finalizada={...original,estado:'completado'};
 assert.deepEqual(local.prepararCargaLaboratorio(finalizada),finalizada);
});

test('envia solicitudes a la API y solo incorpora la respuesta confirmada por el servidor',async()=>{
 const e=entorno({},async()=>({id:'orden-remota',revision:1,estudios:[],paciente:'Confirmado'}));
 const s=await e.crearSolicitudLaboratorio({paciente:'Paciente',ci:'QA',consultaId:'c1',medico:'Medico'},[{id:'e1',nombre:'Examen'}]);
 assert.equal(s.id,'orden-remota');assert.equal(e.leerSolicitudesLaboratorio()[0].paciente,'Confirmado');
 assert.equal(e.peticiones[0][0],'/solicitudes');assert.deepEqual(e.peticiones[0][1].estudios,[{id:'e1',nombre:'Examen'}]);
});
test('guarda solo valores y notas con la revision sin reescribir referencias ni responsables',async()=>{
 const e=entorno();const s={id:'orden',revision:7,fechaResultado:'2026-12-22',observacion:'Obs',estudios:[{id:'e1',notas:'Nota',metodologia:'Metodo',resultados:[{id:'r1',valor:'20',referencia:'ALTERADA',formula:{expresion:'ALTERADA'}}]}]};
 await e.guardarResultadosLaboratorio(s,true,'Nombre enviado');
 const [ruta,datos,metodo]=e.peticiones[0];assert.equal(ruta,'/solicitudes/orden/resultados');assert.equal(metodo,'PUT');
 assert.equal(datos.revision,7);assert.equal(datos.fechaResultado,'2026-12-22');assert.deepEqual(datos.estudios[0].resultados,[{id:'r1',valor:'20'}]);assert.equal(datos.registradoPor,undefined);
});
test('una falla o conflicto del servidor conserva el formulario y no confirma datos localmente',async()=>{
 const e=entorno({},async()=>{throw Error('La orden cambio en otra PC')});
 const s={id:'orden',revision:1,estudios:[],observacion:'',fechaResultado:'2026-12-22'};
 await assert.rejects(()=>e.guardarResultadosLaboratorio(s,false,'QA'),/otra PC/);assert.deepEqual(e.leerSolicitudesLaboratorio(),[]);assert.equal(s.revision,1);
});
test('registra muestras mediante la API con revision y no acepta autorias del navegador',async()=>{
 const e=entorno();await e.registrarTomaMuestraLaboratorio({id:'orden',revision:2},{tomadaEn:'2026-12-22T12:00:00Z',observaciones:'',muestras:[{estudioId:'e1',tipoMuestra:'Sangre'}]},'Autor del navegador');
 assert.equal(e.peticiones[0][0],'/solicitudes/orden/muestra');assert.equal(e.peticiones[0][1].revision,2);assert.equal(e.peticiones[0][1].registradoPor,undefined);
});
