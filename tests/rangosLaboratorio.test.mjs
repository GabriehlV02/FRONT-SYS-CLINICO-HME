import {test} from 'node:test';
import assert from 'node:assert/strict';
import {leerRangoReferencia, compararReferencia, describirReferencia, leerCategoriasReferencia} from '../src/flows/laboratorio/rangosLaboratorio.ts';

for (const [referencia, casos] of [
 ['Menor a 140', [['139.9','en-rango'],['140','alto'],['141','alto']]],
 ['80-100', [['79','bajo'],['80','en-rango'],['100','en-rango'],['101','alto']]],
 ['hasta 125', [['125','en-rango'],['126','alto']]],
 ['<= 2.0', [['2.0','en-rango'],['2.01','alto']]],
 ['Hasta 1', [['1','en-rango'],['1.01','alto']]],
 ['Mayor que 3,5', [['3,5','bajo'],['3,6','en-rango']]],
 ['desde 2', [['1','bajo'],['2','en-rango']]],
 ['-2 - 3', [['-3','bajo'],['-2','en-rango'],['3','en-rango'],['4','alto']]],
 ['entre 80 y 100', [['80','en-rango'],['101','alto']]],
]) {
 test('compara limites: '+referencia,()=>{
   assert.ok(leerRangoReferencia(referencia));
   for(const [valor, esperado] of casos) assert.equal(compararReferencia(valor,referencia).estado,esperado,valor);
 });
}
test('acepta simbolos, espacios, mayusculas y coma decimal',()=>{
 assert.deepEqual(leerRangoReferencia('  MENOR   A  140 '),{maximo:140,maximoInclusivo:false});
 assert.deepEqual(leerRangoReferencia('< = 2,0'),{maximo:2});
 assert.deepEqual(leerRangoReferencia('80\u2013100'),{minimo:80,maximo:100});
 assert.deepEqual(leerRangoReferencia('\u2265 2'),{minimo:2});
});
test('no interpreta textos ambiguos o rangos condicionados',()=>{
 for(const ref of ['Segun edad','Menor a 140 en adultos','Mujeres 1-2; hombres 2-3','Negativo']) {
  assert.equal(leerRangoReferencia(ref),undefined); assert.equal(compararReferencia('10',ref).estado,'sin-rango');
 }
});
test('valida rango invertido, resultado vacio o no numerico',()=>{
 assert.equal(compararReferencia('10','100-80').estado,'sin-rango');
 assert.equal(compararReferencia('','hasta 125').estado,'pendiente');
 assert.equal(compararReferencia('abc','hasta 125').estado,'pendiente');
 assert.equal(compararReferencia('10','hasta 125',undefined,false).estado,'sin-rango');
});
test('respeta los limites estructurados de la solicitud',()=>{
 assert.equal(compararReferencia('150','hasta 125',{maximo:200}).estado,'en-rango');
 assert.equal(compararReferencia('2','',{maximo:2,maximoInclusivo:false}).estado,'alto');
});

test('muestra el rango real utilizado en la comparacion con su unidad',()=>{
 assert.equal(describirReferencia('Texto anterior',{minimo:80,maximo:100},'%'),'80 – 100 %');
 assert.equal(describirReferencia('',{minimo:0,maximo:2,maximoInclusivo:false},'u'),'≥ 0 y < 2 u');
 assert.equal(describirReferencia('',{maximo:0},'u'),'≤ 0 u');
});
test('conserva las referencias descriptivas y no repite su unidad',()=>{
 assert.equal(describirReferencia('Menor a 140',undefined,'mg/dL'),'Menor a 140 mg/dL');
 assert.equal(describirReferencia('0.7 - 1.3 mg/dL',undefined,'mg/dL'),'0.7 - 1.3 mg/dL');
 assert.equal(describirReferencia('Negativo',undefined,''),'Negativo');
});
test('informa cuando la referencia falta o es invalida',()=>{
 assert.equal(describirReferencia('',undefined,'mg/dL'),'Sin referencia configurada');
 assert.match(describirReferencia('',{minimo:100,maximo:80}),/inv/);
});

test('clasifica exactamente las categorias y limites de la referencia configurada',()=>{
 const referencia='Negativo < 0.9 Dudoso 0.9-1.1 Positivo> 1.1';
 for(const [valor, texto] of [['0.8','Negativo'],['0.9','Dudoso'],['1','Dudoso'],['1.1','Dudoso'],['1.1001','Positivo'],['0,8','Negativo']]) {
   assert.deepEqual(compararReferencia(valor,referencia),{estado:'clasificado',texto});
 }
});
test('acepta categorias con separadores, dos puntos, coma decimal y simbolos',()=>{
 const referencia='No reactivo: <0,9; Indeterminado: 0,9–1,1; Reactivo: >1,1';
 assert.equal(leerCategoriasReferencia(referencia).length,3);
 assert.equal(compararReferencia('0.8',referencia).texto,'No reactivo');
 assert.equal(compararReferencia('1.2',referencia).texto,'Reactivo');
 assert.equal(compararReferencia('0.9','Negativo: <=0.9 | Positivo: >0.9').texto,'Negativo');
});
test('no elige una categoria cuando los limites se superponen',()=>{
 const resultado=compararReferencia('0.8','Negativo <=0.9 Dudoso 0.9-1.1 Positivo >1.1');
 assert.equal(resultado.estado,'referencia-ambigua');
});
test('avisa si el valor no tiene categoria y no inventa limites',()=>{
 assert.equal(compararReferencia('0.9','Negativo <0.9 Positivo >1.1').estado,'sin-categoria');
 assert.equal(compararReferencia('','Negativo <0.9 Positivo >=0.9').estado,'pendiente');
 assert.equal(compararReferencia('abc','Negativo <0.9 Positivo >=0.9').estado,'pendiente');
 for(const referencia of ['Mujeres 1-2; Hombres 2-3','Negativo <0.9 Dudoso ??? Positivo >1.1','Negativo <0.9 segun edad','Negativo <0.9 mg/dL Positivo >1.1']) {
  assert.equal(leerCategoriasReferencia(referencia),undefined);
  assert.equal(compararReferencia('0.8',referencia).estado,'sin-rango');
 }
});
test('respeta el tipo cualitativo y los rangos numericos estructurados',()=>{
 const referencia='Negativo <0.9 Dudoso 0.9-1.1 Positivo >1.1';
 assert.equal(compararReferencia('0.8',referencia,undefined,false).estado,'sin-rango');
 assert.equal(compararReferencia('0.8',referencia,{minimo:1,maximo:2}).estado,'bajo');
});
