import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

const fuente = stripTypeScriptTypes(readFileSync(new URL('../src/flows/laboratorio/laboratorioApi.ts', import.meta.url), 'utf8')).replace(/^import[^\n]+\n/gm, '').replace(/^export /gm, '');
const respuesta = (data, status=200, extra={})=>new Response(JSON.stringify({data,...extra}),{status,headers:{'Content-Type':'application/json'}});
function entorno(fetch) {
  let token='qa-uno'; const intervalos=new Set();
  const api=new Function('apiFetch','leerSesion','window',fuente+'\nreturn {crearAlmacenRemoto,laboratorioApi};')(fetch,()=>({token}),{setInterval:fn=>{intervalos.add(fn);return fn},clearInterval:fn=>intervalos.delete(fn),addEventListener(){},removeEventListener(){}});
  return {...api,cambiarSesion:nuevo=>{token=nuevo},intervalos};
}

test('recupera todas las paginas de ordenes y evita consultas simultaneas repetidas',async()=>{
  const rutas=[];const e=entorno(async ruta=>{rutas.push(ruta);return respuesta([{id:ruta.endsWith('1')?'primera':'segunda'}],200,{ultimaPagina:2});});
  const almacen=e.crearAlmacenRemoto('/solicitudes',[]);
  await Promise.all([almacen.actualizar(),almacen.actualizar()]);
  assert.deepEqual(almacen.leer(),[{id:'primera'},{id:'segunda'}]);assert.equal(rutas.length,2);
});
test('un error del servidor se muestra y una recuperacion posterior vuelve a habilitar la lectura',async()=>{
  let falla=true;const e=entorno(async()=>falla?respuesta(null,503,{message:'Servidor no disponible'}):respuesta({revision:2}));
  const almacen=e.crearAlmacenRemoto('/catalogo',{});
  await assert.rejects(()=>almacen.actualizar(),/Servidor no disponible/);assert.throws(()=>almacen.leer(),/Servidor no disponible/);
  falla=false;await almacen.actualizar();assert.equal(almacen.leer().revision,2);
});
test('una lectura pendiente no sobrescribe la respuesta de una escritura confirmada',async()=>{
  let resolver;const e=entorno(()=>new Promise(r=>{resolver=r}));const almacen=e.crearAlmacenRemoto('/catalogo',{});
  const pendiente=almacen.actualizar();almacen.asignar({revision:3});resolver(respuesta({revision:1}));await pendiente;
  assert.equal(almacen.leer().revision,3);
});
test('cambiar de cuenta descarta datos en memoria y respuestas pendientes de la cuenta anterior',async()=>{
  let resolver;const e=entorno(()=>new Promise(r=>{resolver=r}));const almacen=e.crearAlmacenRemoto('/catalogo',{});
  const pendiente=almacen.actualizar();e.cambiarSesion('qa-dos');assert.deepEqual(almacen.leer(),{});
  resolver(respuesta({dato:'privado anterior'}));await pendiente;assert.deepEqual(almacen.leer(),{});
});
test('las vistas comparten un solo sondeo y dejan de consultar al desmontarse',async()=>{
  const e=entorno(async()=>respuesta({revision:1}));const almacen=e.crearAlmacenRemoto('/catalogo',{});
  const cancelarUno=almacen.suscribir(()=>{});const cancelarDos=almacen.suscribir(()=>{});
  assert.equal(e.intervalos.size,1);await almacen.actualizar();cancelarUno();assert.equal(e.intervalos.size,1);cancelarDos();assert.equal(e.intervalos.size,0);
});
test('propaga los errores de validacion y no los interpreta como un guardado exitoso',async()=>{
  const e=entorno(async()=>respuesta(null,422,{errors:{fechaResultado:['Fecha incorrecta']}}));
  await assert.rejects(()=>e.laboratorioApi('/solicitudes/qa/resultados',{},'PUT'),/Fecha incorrecta/);
});

test('el sondeo solicita solo cambios y conserva las órdenes anteriores', async () => {
  const rutas = [];
  const e = entorno(async ruta => {
    rutas.push(ruta);
    const data = rutas.length === 1 ? [{id:'a',revision:1},{id:'b',revision:1}] : [{id:'a',revision:2}];
    return respuesta(data,200,{ultimaPagina:1,corte:'2026-12-29 12:00:00'});
  });
  const almacen = e.crearAlmacenRemoto('/solicitudes',[]);
  await almacen.actualizar();
  await almacen.actualizar();
  assert.match(rutas[1], /desde=2026-12-29/);
  assert.deepEqual(almacen.leer(),[{id:'a',revision:2},{id:'b',revision:1}]);
});
