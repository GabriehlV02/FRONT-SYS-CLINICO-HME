import { useEffect, useRef, useState } from 'react';

import { apiEmergencias, nombrePaciente, type CuentaEmergencia } from './emergenciasApi';
import { seccionesEpicrisis } from '../internacion/epicrisisInternacion';
import { camposEpicrisisEmergencia, crearEpicrisisEmergenciaPdf } from './epicrisisEmergenciaPdf';
import { ordenarPorFecha, textoEstudios } from '../internacion/epicrisisEstructura';
import { leerSesion } from '../../radius/types/sesion';
import { textoExamenFisicoRevision } from './examenFisicoEpicrisis';
import { EncabezadoEpicrisis } from '../internacion/EncabezadoEpicrisis';
import { edadEncabezado, fechaHoraEncabezado } from '../internacion/datosEncabezadoEpicrisis';
import { CompletarEpicrisis } from '../internacion/CompletarEpicrisis';
import './EpicrisisEmergenciaModal.css';
const secciones=camposEpicrisisEmergencia.map(([id,titulo])=>({id,titulo,ayuda:seccionesEpicrisis.find(s=>s.id===id)!.ayuda.replace('internación','atención de emergencia')}));
export function EpicrisisEmergenciaModal({cuenta,onCerrar,abrirSignos}:{cuenta:CuentaEmergencia;onCerrar:()=>void;abrirSignos:()=>void}){
  const identidad=cuenta.identidad||{};
  const [diagnosticosIngreso,setDiagnosticosIngreso] = useState('Cargando diagnóstico de ingreso…');
  const [diagnosticosEgreso,setDiagnosticosEgreso] = useState('Cargando diagnósticos finales…');
  const [editando,setEditando] = useState(false);
  const [examen,setExamen] = useState('Cargando revisión por sistemas…');
  useEffect(() => {
    let activo = true;
    apiEmergencias<{revision:Record<string,string>|null; anamnesis?:{impresion?:string}|null}>(`/${cuenta.id}/documentacion`)
      .then(doc => { if (activo) {
          setExamen(textoExamenFisicoRevision(doc.revision));
          setDiagnosticosIngreso(doc.anamnesis?.impresion || 'Sin diagnóstico de ingreso registrado.');
        } })
      .catch(() => { if (activo) {
          setExamen('No se pudo cargar la revisión por sistemas.');
          setDiagnosticosIngreso('No se pudo cargar la anamnesis.');
        } });
    apiEmergencias<{codigo:string; nombre:string}[]>(`/${cuenta.id}/diagnosticos`)
      .then(lista => {
        if (activo) setDiagnosticosEgreso(lista.map(d=>`${d.codigo} · ${d.nombre}`).join('\n') || 'Sin diagnósticos finales seleccionados.');
      })
      .catch(() => { if (activo) setDiagnosticosEgreso('No se pudieron cargar los diagnósticos finales.'); });
    return () => { activo = false; };
  }, [cuenta.id]);
  const tomas = ordenarPorFecha(cuenta.signos);
  function signos(toma?: CuentaEmergencia['signos'][number]) {
    if (!toma) return '';
    const valores = toma.mediciones?.length
      ? toma.mediciones.map(m => `${m.nombre}: ${m.valor} ${m.unidad || ''}`.trim())
      : Object.entries(toma.valores || {}).map(([nombre, valor]) => `${nombre}: ${valor}`);
    return [toma.fecha, ...valores].join('\n');
  }
  const ingreso=fechaHoraEncabezado(cuenta.inicio);
  return <section className="em-epicrisis-modal em-epicrisis-editor" aria-label="Epicrisis">
    <header><button type="button" onClick={onCerrar}>← Volver a la atención</button></header>
    <EncabezadoEpicrisis diagnosticos={{diagnosticosIngreso,diagnosticosEgreso}} estudios={(cuenta.ordenes || []).filter(o=>o.estado !== 'cancelada').map(o=>({id:o.id,tipo:o.areaDestino || o.tipo,fecha:o.fecha,nombre:o.titulo,resultado:o.aplicaciones?.at(-1)?.observacion}))} completarExamen={cuenta.fin?undefined:()=>setEditando(true)} completarSignos={cuenta.fin?undefined:abrirSignos} examenIngreso={examen} signosIngreso={signos(tomas[0])} signosEgreso={signos(tomas.at(-1))} episodio={`emergencias:${cuenta.id}`} pacienteId={cuenta.pacienteId} documento={identidad.ci||identidad.documento||identidad.numeroDocumento||''} datos={{
      paciente:nombrePaciente(cuenta),edad:edadEncabezado(identidad.nacimiento,ingreso),historiaClinica:identidad.historiaClinica||'',
      departamento:identidad.departamento||'',localidad:identidad.localidad||identidad.ciudad||'',
      fechaIngreso:ingreso,fechaEgreso:fechaHoraEncabezado(cuenta.fin||''),servicio:'Emergencias',
    }}/>
    {editando && <CompletarEpicrisis tipo="examen" episodio={cuenta.id} cerrar={()=>setEditando(false)} guardarExamen={async revision=>{
      await apiEmergencias(`/${cuenta.id}/documentacion`,{seccion:'revision',datos:revision});
      setExamen(textoExamenFisicoRevision(revision));
    }}/>}
    <div style={{flex:1}} />
  </section>;
}

export function EditorEpicrisisEmergencia({cuenta,onCerrar}:{cuenta:CuentaEmergencia;onCerrar:()=>void}){
  const identidad=cuenta.identidad||{},ci=identidad.ci||identidad.documento||identidad.numeroDocumento||'';
  const clave=`hme:emergencias:epicrisis:v1:${cuenta.id}`;
  const [inicial]=useState(()=>{
    const evaluaciones=ordenarPorFecha(cuenta.evaluaciones||[]); const primera=evaluaciones[0]?.campos||{},ultima=evaluaciones.at(-1)?.campos||{}; const tomas=ordenarPorFecha(cuenta.signos);
    const valoresSignos=(registro:CuentaEmergencia['signos'][number]|undefined)=>registro?.mediciones?.length?registro.mediciones.map(m=>`${m.nombre}: ${m.valor} ${m.unidad}`).join('\n'):Object.entries(registro?.valores||{}).map(([k,v])=>`${k}: ${v}`).join('\n');
    const signos=(registro:CuentaEmergencia['signos'][number]|undefined)=>registro?`${registro.fecha}\n${valoresSignos(registro)}`:'';
    const sesion=leerSesion()?.usuario;const usuario=sesion?.perfilAtencion==='medico'||/medic/i.test(sesion?.rol||'')?sesion:undefined;
    const nacimiento=identidad.nacimiento ? new Date(`${identidad.nacimiento}T00:00:00`) : null; const hoy=new Date(); let edad=nacimiento ? hoy.getFullYear()-nacimiento.getFullYear() : null; if(nacimiento && edad!==null && (hoy.getMonth()<nacimiento.getMonth() || (hoy.getMonth()===nacimiento.getMonth() && hoy.getDate()<nacimiento.getDate()))) edad--;
    const datos:Record<string,string>={paciente:nombrePaciente(cuenta),apellidoPaterno:identidad.apellidoPaterno||identidad.apellidos||"",apellidoMaterno:identidad.apellidoMaterno||"",nombres:identidad.nombres||"",edad:edad!==null&&Number.isFinite(edad)?`${edad} años`:"",historiaClinica:identidad.historiaClinica||"",documento:ci,localidad:identidad.localidad||"",provincia:identidad.provincia||"",departamento:identidad.departamento||"",...Object.fromEntries(secciones.map(s=>[s.id,''])),fechaIngreso:cuenta.inicio?.slice(0,16)||'',fechaEgreso:cuenta.fin?.slice(0,16)||'',servicioEgreso:'Emergencias',medico:[usuario?.nombre,usuario?.apellidos].filter(Boolean).join(' ')||cuenta.evaluaciones?.at(-1)?.usuario||'',matricula:'',resumenClinico:[primera.motivoConsulta,primera.enfermedadActual].filter(Boolean).join('\n'),examenIngreso:primera.examenGeneral||'',examenEgreso:'',diagnosticosIngreso:primera.diagnostico||'',diagnosticosEgreso:ultima.diagnostico||'',signosIngreso:signos(tomas[0]),signosEgreso:signos(tomas.at(-1)),estudios:textoEstudios(cuenta.ordenes||[]),observacionesImagenologia:'',controles:'',signosAlarma:'',tratamiento:ordenarPorFecha(cuenta.ordenes||[]).filter(o=>o.estado!=='cancelada').map(o=>[o.fecha,o.titulo,o.indicaciones,o.dosis,o.via,o.frecuencia,o.duracion].filter(Boolean).join(' · ')).join('\n')};
    try{const texto=localStorage.getItem(clave);if(!texto)return {datos,error:'',guardada:''};const r=JSON.parse(texto);if(r.cuentaId!==cuenta.id||r.ci!==ci||!r.datos)throw Error();return {datos:{...datos,...r.datos,signosIngreso:datos.signosIngreso||r.datos.signosIngreso||'',signosEgreso:datos.signosEgreso||r.datos.signosEgreso||''} as Record<string,string>,error:'',guardada:String(r.guardada||'')};}catch{return {datos,error:'No se pudo recuperar el borrador. No se sobrescribirá.',guardada:''};}
  });
  const [datos,setDatos]=useState(inicial.datos),[error,setError]=useState(inicial.error),[guardada,setGuardada]=useState(inicial.guardada),[cambios,setCambios]=useState(false),[pdf,setPdf]=useState(''),[ocupado,setOcupado]=useState(false);
  const [paso,setPaso]=useState(-1);
  const [avisoFuente,setAvisoFuente]=useState('');
  const editados=useRef(new Set<string>());
  const [cargandoExamen,setCargandoExamen]=useState(true);
  const [errorExamen,setErrorExamen]=useState('');
  const [examenRegistrado,setExamenRegistrado]=useState('');
  useEffect(()=>{
    let activo=true;
    setCargandoExamen(true);
    apiEmergencias<{revision:Record<string,string>|null}>(`/${cuenta.id}/documentacion`).then(documentacion=>{
      if(!activo) return;
      const texto=textoExamenFisicoRevision(documentacion.revision);
      setExamenRegistrado(texto);
      setDatos(actual=>{
        const anterior=ordenarPorFecha(cuenta.evaluaciones||[])[0]?.campos.examenGeneral||'';
        if(!texto||editados.current.has('examenIngreso')||(inicial.guardada&&actual.examenIngreso?.trim()&&actual.examenIngreso!==anterior)) return actual;
        return {...actual,examenIngreso:texto};
      });
      setErrorExamen(texto?'':'No hay un examen físico guardado en Revisión por sistemas para esta atención. Guarda esa revisión para incorporarla a la epicrisis.');
    }).catch(()=>{if(activo)setErrorExamen('No se pudo cargar el examen físico guardado. Vuelve a abrir la epicrisis para reintentar.');})
      .finally(()=>{if(activo)setCargandoExamen(false);});
    return()=>{activo=false;};
  },[cuenta.id,inicial.guardada]);
  useEffect(()=>{
    let activo=true;
    apiEmergencias<{codigo:string;nombre:string}[]>(`/${cuenta.id}/diagnosticos`).then(items=>{
      if(activo&&items.length&&!inicial.guardada&&!editados.current.has('diagnosticosEgreso')) setDatos(d=>({...d,diagnosticosEgreso:items.map(item=>`${item.codigo} · ${item.nombre}`).join('\n')}));
    }).catch(()=>{if(activo)setAvisoFuente('No se pudo consultar el listado de diagnósticos finales. Revisa el apartado 7 antes de imprimir.');});
    return()=>{activo=false;};
  },[cuenta.id,inicial.guardada]);
  const editor=useRef<HTMLElement>(null);
  useEffect(()=>{editor.current?.focus();},[]);
  useEffect(()=>()=>{if(pdf)URL.revokeObjectURL(pdf);},[pdf]);
  useEffect(()=>{if(!cambios)return;const salir=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',salir);return()=>window.removeEventListener('beforeunload',salir);},[cambios]);
  const cambiar=(k:string,v:string)=>{editados.current.add(k);setDatos(d=>({...d,[k]:v}));setCambios(true);setPdf('');};
  const cerrar=()=>{if(ocupado)return;if(cambios&&!window.confirm('Hay cambios sin guardar en la epicrisis. ¿Descartarlos y cerrar?'))return;onCerrar();};
  const guardar=()=>{if(inicial.error)return;try{const fecha=new Date().toISOString();localStorage.setItem(clave,JSON.stringify({cuentaId:cuenta.id,ci,datos,guardada:fecha}));setGuardada(fecha);setCambios(false);setError('');}catch{setError('No se pudo guardar el borrador en este navegador. Conserva el formulario abierto e intenta nuevamente.');}};
  const [paginas,setPaginas]=useState(0);
  const generar=async()=>{
    setOcupado(true);setError('');
    try {
      const resultado=await crearEpicrisisEmergenciaPdf(datos);
      setPdf(URL.createObjectURL(resultado.blob));setPaginas(resultado.paginas);
      window.setTimeout(()=>document.querySelector('.em-epicrisis-preview')?.scrollIntoView({behavior:'smooth',block:'start'}),0);
    } catch(causa) {setError(causa instanceof Error?causa.message:'No se pudo generar el PDF. Vuelve a intentarlo.');}
    finally {setOcupado(false);}
  };
  const grupos=[['Resumen, examen y estudios',['resumenClinico','examenIngreso','examenEgreso','estudios']],['Diagnósticos, evolución y tratamiento',['diagnosticosIngreso','evolucion','diagnosticosEgreso','tratamiento']],['Alta y seguimiento',['tratamientoAlta']]] as const;
  return <section ref={editor} tabIndex={-1} className="em-epicrisis-modal em-epicrisis-editor" aria-labelledby="em-epicrisis-titulo"><header><div><small>DOCUMENTO CLÍNICO · EMERGENCIAS</small><h2 id="em-epicrisis-titulo">Realizar epicrisis</h2><p>{nombrePaciente(cuenta)} · {ci?`CI ${ci}`:'Documento sin registrar'}</p></div><button onClick={cerrar} disabled={ocupado} aria-label="Volver a la atención">← Volver a la atención</button></header><div className="em-epicrisis-cuerpo"><nav aria-label="Secciones de la epicrisis"><p className="em-epicrisis-nav-titulo">Redactar documento</p><button type="button" aria-current={paso===-1?"step":undefined} onClick={()=>setPaso(-1)}><span>00</span>Datos del documento</button>{grupos.map(([titulo],i)=><button key={titulo} aria-current={paso===i?"step":undefined} onClick={()=>setPaso(i)}><span>0{i+1}</span>{titulo}</button>)}</nav><form onSubmit={e=>{e.preventDefault();guardar();}} id="em-epicrisis-form"><section className="em-epicrisis-ficha" hidden={paso!==-1}><h3>Identificación, procedencia e ingreso / egreso</h3><p className="em-epicrisis-nota-impresion">Revisa estos datos antes de emitir el documento. Los campos no registrados se indicarán en la impresión.</p><div>{[['paciente','Nombre completo del paciente','text'],['edad','Edad','text'],['historiaClinica','N.º de historia clínica','text'],['documento','CI / Documento','text'],['localidad','Localidad','text'],['departamento','Departamento','text'],['fechaIngreso','Fecha y hora de ingreso','datetime-local'],['fechaEgreso','Fecha y hora de egreso','datetime-local'],['servicioEgreso','Servicio de egreso','text'],['medico','Médico responsable','text'],['matricula','Matrícula profesional','text']].map(([k,t,tipo])=><label key={k}>{t}<input type={tipo} maxLength={250} value={datos[k]} onChange={e=>cambiar(k,e.target.value)} disabled={ocupado}/></label>)}</div></section>{grupos.map(([titulo,ids],i)=><section className="em-epicrisis-grupo" id={`em-epicrisis-${i}`} key={titulo} hidden={paso!==i}><h3><span>0{i+1}</span>{titulo}</h3><div>{ids.map(id=>{const campo=secciones.find(s=>s.id===id)!;const signo=id==='examenIngreso'?'signosIngreso':id==='examenEgreso'?'signosEgreso':null;return <div key={id} className="em-epicrisis-campo-clinico"><label>{secciones.findIndex(s=>s.id===id)+1}. {campo.titulo}<small>{campo.ayuda}</small><textarea rows={id==='evolucion'?12:7} maxLength={20000} disabled={ocupado||(id==='examenIngreso'&&cargandoExamen)} value={datos[id]} onChange={e=>cambiar(id,e.target.value)} placeholder={campo.ayuda}/></label>{id==='examenIngreso'&&<><small role="status">{cargandoExamen?'Cargando el examen físico guardado…':errorExamen||'Examen físico tomado de Revisión por sistemas.'}</small>{examenRegistrado&&datos.examenIngreso!==examenRegistrado&&<button type="button" disabled={ocupado} onClick={()=>cambiar('examenIngreso',examenRegistrado)}>Usar examen físico guardado en revisión por sistemas</button>}</>}{signo&&<label>{id==='examenIngreso'?'Primera toma de signos vitales':'Última toma de signos vitales'}<textarea rows={3} value={datos[signo]||''} readOnly placeholder="No hay una toma registrada en este episodio."/></label>}{id==='estudios'&&<label>Observaciones de imagenología<textarea rows={4} maxLength={12000} value={datos.observacionesImagenologia||''} disabled={ocupado} onChange={e=>cambiar('observacionesImagenologia',e.target.value)} placeholder="Describe los hallazgos y observaciones de los estudios de imagenología."/></label>}{id==='tratamientoAlta'&&(['controles','signosAlarma'] as const).filter(k=>datos[k]).map(k=><label key={k}>{k==='controles'?'Controles y recomendaciones del borrador anterior':'Signos de alarma del borrador anterior'}<textarea rows={3} value={datos[k]} onChange={e=>cambiar(k,e.target.value)}/></label>)}</div>;})}</div></section>)}<div className="em-epicrisis-pasos"><button type="button" disabled={paso===-1} onClick={()=>setPaso(p=>p-1)}>Anterior</button><span>{paso+2} de 4</span><button type="button" disabled={paso===2} onClick={()=>setPaso(p=>p+1)}>Siguiente</button></div>{avisoFuente&&<p role="status">{avisoFuente}</p>}{error&&<p className="em-epicrisis-error" role="alert">{error}</p>}{pdf&&<section className="em-epicrisis-preview"><h3>Epicrisis lista para imprimir · {paginas} hojas A4</h3><p className="em-epicrisis-nota-impresion">Formato institucional con ficha de identificación, secciones clínicas y firma médica. Imprime desde el visor PDF.</p><a href={pdf} download={`Epicrisis-emergencia-${ci||cuenta.id}.pdf`}>Descargar PDF</a><iframe src={pdf} title="Vista previa de epicrisis de emergencia"/></section>}</form></div><footer><span role="status">{cambios?'Cambios sin guardar':guardada?'Borrador guardado en este navegador':'Borrador nuevo'}<small>La epicrisis no finaliza la atención.</small></span><button onClick={cerrar} disabled={ocupado}>Volver a la atención</button><button type="submit" form="em-epicrisis-form" disabled={ocupado||cargandoExamen||!!inicial.error}>Guardar borrador</button><button className="em-epicrisis-generar" onClick={()=>void generar()} disabled={ocupado||cargandoExamen}>{ocupado?'Preparando…':'Ver PDF de epicrisis'}</button></footer></section>;
}
