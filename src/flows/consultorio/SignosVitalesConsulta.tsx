import { useId, useRef } from 'react';
import { compararReferencia, type camposParaServicio } from '../triaje/camposSignosVitales';
import './SignosVitalesConsulta.css';
type Campo = ReturnType<typeof camposParaServicio>[number];

export function validarMedicionesConsulta(campos:Campo[], valores:Record<string,string>):string {
  for(const campo of campos){const valor=String(valores[campo.id]??'').trim();if(!valor||campo.tipo==='Texto')continue;const numero=Number(valor);if(!Number.isFinite(numero))return `${campo.etiqueta}: ingresa un número válido.`;if(campo.tipo==='Número entero'&&!Number.isInteger(numero))return `${campo.etiqueta}: ingresa un número entero.`;}
  return '';
}
export function SignosVitalesConsulta({campos,valores,edad,editar=false,ocupado=false,bloqueado=false,cambios=false,onCambiar,onGuardar,onCancelar}:{
  campos:Campo[];valores:Record<string,string>;edad:number|null;editar?:boolean;ocupado?:boolean;bloqueado?:boolean;cambios?:boolean;
  onCambiar?:(id:string,valor:string)=>void;onGuardar?:()=>void;onCancelar?:()=>void;
}){
  const id=useId(),formulario=useRef<HTMLFormElement>(null);
  const registrados=campos.filter(c=>String(valores[c.id]??'').trim());
  const avisos=registrados.filter(c=>compararReferencia(String(valores[c.id]),c.rango,edad));
  const tarjetas=<div className="sv-consulta-campos">{(editar?campos:registrados).map((campo,i)=>{
    const valor=String(valores[campo.id]??''),estado=compararReferencia(valor,campo.rango,edad),referencia=`${id}-referencia-${i}`,entrada=`${id}-entrada-${i}`,unidad=`${id}-unidad-${i}`;
    const fuenteSegura=campo.rango?.fuente&&/^https?:\/\//i.test(campo.rango.fuente)?campo.rango.fuente:undefined;
    return <div className={`sv-consulta-campo${estado?' sv-consulta-fuera':''}${valor.trim()?' sv-consulta-completo':''}`} key={campo.id}>
      <label htmlFor={editar?entrada:undefined}>{campo.etiqueta}</label>
      {editar?<div className="sv-consulta-entrada"><input id={entrada} type={campo.tipo==='Texto'?'text':'number'} inputMode={campo.tipo==='Texto'?undefined:campo.tipo==='Número entero'?'numeric':'decimal'} step={campo.tipo==='Número entero'?1:'any'} value={valor} disabled={ocupado||bloqueado} placeholder="Sin registrar" aria-describedby={`${unidad}${campo.rango?' '+referencia:''}`} onChange={e=>onCambiar?.(campo.id,e.target.value)} onKeyDown={e=>{if(e.key!=='Enter')return;e.preventDefault();const entradas=formulario.current?.querySelectorAll<HTMLInputElement>('input:not(:disabled)');const posicion=entradas?Array.from(entradas).indexOf(e.currentTarget):-1;if(entradas&&posicion>=0&&posicion<entradas.length-1)entradas[posicion+1].focus();else formulario.current?.querySelector<HTMLButtonElement>('button[type=submit]')?.focus();}}/>{campo.unidad&&<span id={unidad}>{campo.unidad}</span>}</div>:<div className="sv-consulta-valor"><strong>{valor.trim()||'—'}</strong><span id={unidad}>{campo.unidad}</span></div>}
      {estado&&<span className="sv-consulta-alerta">{estado==='alto'?'Sobre la referencia':'Bajo la referencia'}</span>}
      {campo.rango&&<details className="sv-consulta-referencia" id={referencia}><summary>Ref. {campo.rango.minimo}–{campo.rango.maximo} {campo.unidad}</summary><div><strong>{campo.rango.nombre||'Referencia configurada'}</strong>{campo.rango.contexto&&<p>{campo.rango.contexto}</p>}{fuenteSegura&&<a href={fuenteSegura} target="_blank" rel="noreferrer">Consultar fuente ↗</a>}</div></details>}
    </div>;
  })}</div>;
  const contenido=<><div className="sv-consulta-resumen"><span><b>{registrados.length}</b> de {campos.length} mediciones registradas</span>{avisos.length>0&&<span className="sv-consulta-avisos">{avisos.length} fuera de referencia</span>}{editar&&<small>Enter para ir al siguiente campo</small>}</div>{tarjetas}{editar&&<footer className="sv-consulta-acciones"><p>{cambios?'Cambios pendientes de guardar.':'Completa únicamente las mediciones tomadas.'}</p><button type="button" disabled={ocupado} onClick={onCancelar}>Cancelar</button><button type="submit" disabled={ocupado||bloqueado||!cambios||!registrados.length}>{ocupado?'Guardando…':'Guardar signos vitales'}</button></footer>}</>;
  return editar?<form ref={formulario} className="sv-consulta sv-consulta-edicion" onSubmit={e=>{e.preventDefault();if(!ocupado&&!bloqueado&&cambios&&registrados.length)onGuardar?.();}}>{contenido}</form>:<div className="sv-consulta">{contenido}</div>;
}
