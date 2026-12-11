import { EstudiosEpicrisis, type EstudioEpicrisis } from './EstudiosEpicrisis';
import { RedaccionEpicrisis, type DiagnosticosEpicrisis } from './RedaccionEpicrisis';
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../radius/api';
import { edadEncabezado, type DatosEncabezadoEpicrisis } from './datosEncabezadoEpicrisis';
import type { PacienteRegistrado } from '../../radius/vistas/pacientes/ModalRegistroPaciente';
import './EncabezadoEpicrisis.css';
import { confirmar } from '../../radius/componentes/Notificaciones';
import { crearEpicrisisEmergenciaPdf } from '../emergencias/epicrisisEmergenciaPdf';
import { claveFinalEpicrisis, construirDatosEpicrisisFinal, leerRegistroEpicrisisFinal, type RegistroEpicrisisFinal } from '../emergencias/epicrisisEmergenciaFinal';
import { ordenarPorFecha } from './epicrisisEstructura';

const campos: {id:keyof DatosEncabezadoEpicrisis;titulo:string;tipo?:string}[] = [
  {id:'servicio',titulo:'Servicio de atención'}, {id:'paciente',titulo:'Nombre completo del paciente'},
  {id:'edad',titulo:'Edad'}, {id:'historiaClinica',titulo:'N.º de historia clínica'},
  {id:'departamento',titulo:'Departamento'}, {id:'localidad',titulo:'Localidad'},
  {id:'fechaIngreso',titulo:'Fecha y hora de ingreso',tipo:'datetime-local'},
  {id:'fechaEgreso',titulo:'Fecha y hora de egreso',tipo:'datetime-local'},
];
const sinDato = (valor:string) => !valor.trim() || /^(paciente sin identificar|sin registrar|sin número de historia|no registrada)$/i.test(valor.trim());

export function EncabezadoEpicrisis({medico,tratamiento,diagnosticos,estudios,datos:iniciales,episodio,pacienteId,documento='',examenIngreso,signosIngreso,signosEgreso,completarExamen,completarSignos,onEdicionChange}:{medico?:string;tratamiento:string[];diagnosticos?:DiagnosticosEpicrisis;estudios:EstudioEpicrisis[];completarExamen?:()=>void;completarSignos?:()=>void;onEdicionChange?:(editando:boolean)=>void;examenIngreso:string;signosIngreso:string;signosEgreso:string;datos:DatosEncabezadoEpicrisis;episodio:string;pacienteId?:string|null;documento?:string}) {
  const clave=`hme:epicrisis:encabezado:v1:${episodio}`;
  const claveEgreso = `hme:epicrisis:examen-egreso:v1:${episodio}`;
  const [egreso, setEgreso] = useState(() => {
    try { return localStorage.getItem(claveEgreso) ?? ''; } catch { return ''; }
  });
  const [errorEgreso, setErrorEgreso] = useState(false);
  const dialogoEgreso = useRef<HTMLDialogElement>(null);
  const [textoEgreso,setTextoEgreso] = useState(egreso);
  const claveResumen = `hme:epicrisis:resumen:v1:${episodio}`;
  const [resumen, setResumen] = useState(() => {
    try { return localStorage.getItem(claveResumen) ?? ''; }
    catch { return ''; }
  });
  const [errorResumen, setErrorResumen] = useState(false);
  const [inicial] = useState(()=>{
    try {
      const texto=localStorage.getItem(clave);
      if(!texto) return {datos:iniciales,editados:[] as string[],error:''};
      const registro=JSON.parse(texto);
      if(registro.episodio!==episodio||registro.pacienteId!==(pacienteId||'')||registro.documento!==documento||!registro.datos) throw Error();
      const valores={...iniciales};
      const editados=Array.isArray(registro.editados)?registro.editados.filter((k:unknown):k is string=>typeof k==='string'):campos.map(c=>c.id);
      for(const campo of campos) if(editados.includes(campo.id)&&typeof registro.datos[campo.id]==='string') valores[campo.id]=registro.datos[campo.id];
      return {datos:valores,editados:editados as string[],error:''};
    } catch {return {datos:iniciales,editados:[] as string[],error:'No se pudo recuperar el encabezado guardado. Se conservó sin sobrescribir.'};}
  });
  const [datos,setDatos]=useState(inicial.datos);
  const camposEditados=useRef(new Set(inicial.editados));
  const [borrador,setBorrador]=useState(inicial.datos);
  const [editando,setEditando]=useState(false);
  const [error,setError]=useState(inicial.error);
  const [mensaje,setMensaje]=useState('');
  const [cargando,setCargando]=useState(false);
  useEffect(()=>{
    if(!pacienteId&&!documento) return;
    const controller=new AbortController();setCargando(true);
    const ruta=pacienteId?`/api/v1/pacientes/${encodeURIComponent(pacienteId)}`:`/api/v1/pacientes/buscar?ci=${encodeURIComponent(documento)}`;
    apiFetch(ruta,{signal:controller.signal}).then(async r=>{
      if(!r.ok) throw Error('No se pudieron actualizar los datos del paciente. Puedes completar el encabezado.');
      const respuesta=await r.json() as {data:PacienteRegistrado|null};
      const p=respuesta.data;if(!p||controller.signal.aborted) return;
      const fuente:Partial<DatosEncabezadoEpicrisis>={paciente:[p.nombres,p.apellido_paterno,p.apellido_materno].filter(Boolean).join(' '),edad:edadEncabezado(p.fecha_nacimiento,iniciales.fechaIngreso),departamento:p.departamento||'',localidad:p.ciudad||''};
      setDatos(actual=>({...actual,...Object.fromEntries(Object.entries(fuente).filter(([k,v])=>v&&!inicial.editados.includes(k)))}));
    }).catch(causa=>{if(!controller.signal.aborted)setMensaje(causa instanceof Error?causa.message:'No se pudieron cargar los datos del paciente.');})
      .finally(()=>{if(!controller.signal.aborted)setCargando(false);});
    return()=>controller.abort();
  },[pacienteId,documento,iniciales.fechaIngreso]);
  const mostrar=(id:keyof DatosEncabezadoEpicrisis)=>{
    const valor=datos[id];
    if(sinDato(valor)) return '';
    if(id==='fechaIngreso'||id==='fechaEgreso') {const [dia,hora]=valor.split('T');return `${dia.split('-').reverse().join('/')} · ${hora||'Hora sin registrar'}`;}
    return valor;
  };
  const esInternacion = episodio.startsWith('internacion:');
  const cuentaId = episodio.slice('internacion:'.length);
  const panel = useRef<HTMLElement>(null);
  const [final, setFinal] = useState<RegistroEpicrisisFinal | null>(null);
  const [errorFinal, setErrorFinal] = useState('');
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!esInternacion) return;
    const leer = () => {
      try { setFinal(leerRegistroEpicrisisFinal(localStorage, cuentaId, episodio)); }
      catch { setErrorFinal('No se pudo recuperar la copia final guardada.'); }
    };
    leer();
    const actualizar = (e: StorageEvent) => { if (e.key === claveFinalEpicrisis(episodio)) leer(); };
    window.addEventListener('storage', actualizar);
    return () => window.removeEventListener('storage', actualizar);
  }, [cuentaId, episodio, esInternacion]);

  async function emitir() {
    if (ocupado) return;
    setOcupado(true);
    setErrorFinal('');
    try {
      let registro = leerRegistroEpicrisisFinal(localStorage, cuentaId, episodio);
      if (!registro) {
        if (panel.current?.querySelector('[role="alert"]:not(.epicrisis-error-final)')) throw new Error('Revisa los errores de guardado antes de finalizar.');
        if (!await confirmar({ variante:'epicrisis', titulo:'Finalizar epicrisis', mensaje:'Se guardará una copia final en este navegador y se bloqueará su edición.', detalle:'La internación seguirá abierta.', textoConfirmar:'Finalizar epicrisis', peligrosa:true })) return;
        const redaccion = (campo: string) => localStorage.getItem(`hme:epicrisis:redaccion:v1:${episodio}:${campo}`) || '';
        const signos = (momento: string, fuente: string) => {
          const ajuste = JSON.parse(localStorage.getItem(`hme:epicrisis:signos-${momento}:v1:${episodio}`) || 'null');
          return ajuste?.fuente === fuente && typeof ajuste.texto === 'string' ? ajuste.texto : fuente;
        };
        const complementarios = ordenarPorFecha(estudios.filter(e => ['laboratorio','imagenologia'].includes(e.tipo)));
        const copia = construirDatosEpicrisisFinal({
          almacen:localStorage, episodio, pacienteId:pacienteId || '', documento,
          datosBase:{...datos, medico:medico || '', estudios:complementarios.map(e => [e.fecha,e.nombre,e.resultado].filter(Boolean).join(' · ')).join('\n')},
          diagnosticosIngreso:redaccion('diagnosticosIngreso'), diagnosticosEgreso:redaccion('diagnosticosEgreso'), examenIngreso,
          signosIngreso:signos('ingreso',signosIngreso), signosEgreso:signos('egreso',signosEgreso),
          tratamiento:[...tratamiento,redaccion('notaTratamiento')].filter(Boolean), estudiosImagen:complementarios.filter(e => e.tipo === 'imagenologia'),
        });
        copia.servicioEgreso = copia.servicio;
        registro = { version:1, cuentaId, episodio, finalizadaEn:new Date().toISOString(), datos:copia };
      }
      const { blob } = await crearEpicrisisEmergenciaPdf(registro.datos);
      const existente = leerRegistroEpicrisisFinal(localStorage, cuentaId, episodio);
      if (existente && existente.finalizadaEn !== registro.finalizadaEn) {
        setFinal(existente);
        throw new Error('Otra pestaña ya finalizó la epicrisis. Descarga la copia guardada.');
      }
      if (!existente) localStorage.setItem(claveFinalEpicrisis(episodio), JSON.stringify(registro));
      setFinal(registro);
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(blob);
      enlace.download = `Epicrisis-${registro.datos.historiaClinica || cuentaId}.pdf`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
    } catch (causa) { setErrorFinal(causa instanceof Error ? causa.message : 'No se pudo emitir la epicrisis.'); }
    finally { setOcupado(false); }
  }
  const acciones = esInternacion && <footer className="epicrisis-acciones">
    <div role="status">{final ? `Epicrisis finalizada · ${final.datos.paciente}` : 'La copia final se guarda en este navegador.'}</div>
    <button className="epicrisis-guardar" type="button" disabled={ocupado || (!final && (editando || cargando || Boolean(error)))} onClick={() => void emitir()}>
      {ocupado ? 'Preparando documento…' : final ? 'Descargar PDF final' : 'Finalizar epicrisis'}
    </button>
    {errorFinal && <p role="alert" className="epicrisis-error-final">{errorFinal}</p>}
  </footer>;
  if (esInternacion && final) return <section className="epicrisis-encabezado">{acciones}</section>;
  return <section ref={panel} className={esInternacion ? 'epicrisis-encabezado epicrisis-internacion' : 'epicrisis-encabezado'} aria-label="Encabezado de la epicrisis">
    <div className="epicrisis-encabezado-barra"><span>{cargando?'Cargando datos del paciente…':'Datos del encabezado'}</span>{!editando && <button type="button" disabled={cargando} onClick={()=>{setBorrador({...datos});setEditando(true);onEdicionChange?.(true);setMensaje('');}}>{campos.some(c=>sinDato(datos[c.id]))?'Completar / editar datos':'Editar datos'}</button>}</div>
    {!editando && (iniciales.fechaEgreso ? <div className="epicrisis-encabezado-hoja">
      <h2>EPICRISIS</h2><h3>SERVICIO DE ATENCIÓN: {mostrar('servicio')}</h3>
      <div className="epicrisis-encabezado-fila epicrisis-encabezado-identidad">{(['paciente','edad','historiaClinica'] as const).map(id=><div key={id}><span>{campos.find(c=>c.id===id)!.titulo}</span><strong>{mostrar(id) || 'Sin datos'}</strong></div>)}</div>
      <div className="epicrisis-encabezado-fila epicrisis-encabezado-procedencia">{(['departamento','localidad','fechaIngreso','fechaEgreso'] as const).map(id=><div key={id}><span>{campos.find(c=>c.id===id)!.titulo}</span><strong>{mostrar(id) || 'Sin datos'}</strong></div>)}</div>
    </div> : <fieldset disabled className="epicrisis-encabezado-edicion epicrisis-encabezado-ficha">
      <legend>Datos del paciente y de la atención</legend>
      <div>{campos.map(c => <label key={c.id}>{c.titulo}
        <input type="text" readOnly value={mostrar(c.id)} placeholder="Sin registrar" />
      </label>)}</div>
    </fieldset>)}
    {editando&&<div className="epicrisis-encabezado-edicion" role="group" aria-label="Editar datos del encabezado"><h4>Editar datos del encabezado</h4><div>{campos.map(c=><label key={c.id}>{c.titulo}{c.tipo==='datetime-local'?<span className="epicrisis-encabezado-fecha"><input aria-label={`${c.titulo}: fecha`} type="date" value={borrador[c.id].split('T')[0]} onChange={e=>setBorrador(d=>({...d,[c.id]:e.target.value?`${e.target.value}${d[c.id].split('T')[1]?`T${d[c.id].split('T')[1]}`:''}`:''}))}/><input aria-label={`${c.titulo}: hora`} type="time" disabled={!borrador[c.id]} value={borrador[c.id].split('T')[1]||''} onChange={e=>setBorrador(d=>({...d,[c.id]:`${d[c.id].split('T')[0]}${e.target.value?`T${e.target.value}`:''}`}))}/></span>:<input type="text" maxLength={200} value={borrador[c.id]} onChange={e=>setBorrador(d=>({...d,[c.id]:e.target.value}))}/>}</label>)}</div><p>Los cambios se guardan para el encabezado de esta epicrisis.</p><footer><button type="button" onClick={()=>{setEditando(false);onEdicionChange?.(false);}}>Cancelar</button><button type="button" disabled={!!inicial.error} onClick={()=>{
      try {const editados=[...new Set([...camposEditados.current,...campos.filter(c=>borrador[c.id]!==datos[c.id]).map(c=>c.id)])];localStorage.setItem(clave,JSON.stringify({episodio,pacienteId:pacienteId||'',documento,datos:borrador,editados}));camposEditados.current=new Set(editados);setDatos({...borrador});setEditando(false);onEdicionChange?.(false);setError('');setMensaje('Datos del encabezado guardados.');}
      catch {setError('No se pudieron guardar los datos. Mantén abierta la edición e intenta nuevamente.');}
    }}>Guardar datos</button></footer></div>}
    {error&&<p role="alert">{error}</p>}{mensaje&&<p role="status">{mensaje}</p>}
    <label className="epicrisis-resumen">
      <span className="epicrisis-titulo"><b>1</b>Resumen del examen clínico</span>
      <textarea rows={10} value={resumen} onChange={event => {
        const texto = event.target.value;
        setResumen(texto);
        try {
          localStorage.setItem(claveResumen, texto);
          setErrorResumen(false);
        } catch { setErrorResumen(true); }
      }} />
    </label>
    {errorResumen && <p role="alert">No se pudo guardar el resumen en este navegador. Copia el texto antes de salir.</p>}
    <section className="epicrisis-apartado" aria-label="Examen físico de ingreso">
      <h3 className="epicrisis-titulo"><b>2</b>Examen físico de ingreso</h3>
      <p className="epicrisis-hallazgos">{examenIngreso || 'Sin examen físico de ingreso registrado.'}</p>
      {!examenIngreso && completarExamen && <button type="button" onClick={completarExamen}>Completar examen físico</button>}
      <strong>Primera toma de signos vitales</strong>
      <SignosEpicrisis momento="ingreso" episodio={episodio} fuente={signosIngreso} completarSignos={completarSignos} />
    </section>
    <section className="epicrisis-apartado" aria-label="Examen físico de egreso">
      <h3 className="epicrisis-titulo"><b>3</b>Examen físico de egreso</h3>
      <p className="epicrisis-hallazgos">{egreso || 'Sin examen físico de egreso registrado.'}</p>
      <button type="button" onClick={()=>{
        setTextoEgreso(egreso);
        setErrorEgreso(false);
        dialogoEgreso.current?.showModal();
      }}>{egreso ? 'Editar examen físico de egreso' : 'Registrar examen físico de egreso'}</button>
      <dialog ref={dialogoEgreso} className="epicrisis-completar" aria-label="Examen físico de egreso">
        <header><h2>Examen físico de egreso</h2></header>
        <div style={{padding:16}}>
          <label className="epicrisis-resumen">Estado físico al egreso
            <textarea rows={8} value={textoEgreso} onChange={e=>setTextoEgreso(e.target.value)} />
          </label>
          {errorEgreso && <p role="alert">No se pudo guardar el examen de egreso en este navegador.</p>}
        </div>
        <footer><button type="button" onClick={()=>dialogoEgreso.current?.close()}>Cancelar</button>
          <button type="button" disabled={!textoEgreso.trim()} onClick={()=>{
            try {
              localStorage.setItem(claveEgreso,textoEgreso);
              setEgreso(textoEgreso);
              dialogoEgreso.current?.close();
            } catch { setErrorEgreso(true); }
          }}>Guardar examen</button></footer>
      </dialog>
      <strong>Última toma de signos vitales</strong>
      <SignosEpicrisis momento="egreso" episodio={episodio} fuente={signosEgreso} completarSignos={completarSignos} />    </section>
    <EstudiosEpicrisis episodio={episodio} estudios={estudios}/>
    <RedaccionEpicrisis tratamiento={tratamiento} diagnosticos={diagnosticos} episodio={episodio}/>
    {acciones}
  </section>;
}

function SignosEpicrisis({momento, episodio, fuente, completarSignos}: {
  momento: 'ingreso' | 'egreso'; episodio: string; fuente: string; completarSignos?: () => void;
}) {
  const claveSignos = `hme:epicrisis:signos-${momento}:v1:${episodio}`;
  const dialogoSignos = useRef<HTMLDialogElement>(null);
  const [ajusteSignos, setAjusteSignos] = useState(() => {
    try {
      const ajuste = JSON.parse(localStorage.getItem(claveSignos) || 'null');
      if (typeof ajuste?.fuente === 'string' && typeof ajuste.texto === 'string')
        return { fuente: String(ajuste.fuente), texto: String(ajuste.texto) };
    } catch { /* Se muestra la toma registrada. */ }
    return null;
  });
  const signosVisibles = ajusteSignos?.fuente === fuente ? ajusteSignos.texto : fuente;
  const [textoSignos, setTextoSignos] = useState('');
  const [errorSignos, setErrorSignos] = useState('');
  return <>
      <p className="epicrisis-hallazgos">{signosVisibles || 'Sin toma registrada.'}</p>
      {completarSignos && <button type="button" onClick={() => {
        if (!fuente) return completarSignos();
        setTextoSignos(signosVisibles);
        setErrorSignos('');
        dialogoSignos.current?.showModal();
      }}>{momento === 'egreso' ? 'Registrar o editar signos vitales' : fuente ? 'Completar / editar signos vitales' : 'Completar signos vitales'}</button>}
      <dialog ref={dialogoSignos} className="epicrisis-completar" aria-label={`Editar signos vitales de ${momento}`}>
        <header><h2>Signos vitales de {momento}</h2></header>
        <div style={{ padding: 16 }}>
          <label className="epicrisis-resumen">Mediciones para esta epicrisis
            <textarea rows={6} value={textoSignos} onChange={e=>setTextoSignos(e.target.value)} />
          </label>
          <p>Los cambios se guardan en este navegador para esta epicrisis. La toma clínica original se conserva.</p>
          {errorSignos && <p role="alert">{errorSignos}</p>}
        </div>
        <footer>{momento === 'egreso' && completarSignos && <button type="button" onClick={()=>{dialogoSignos.current?.close(); completarSignos();}}>Registrar nueva toma</button>}<button type="button" onClick={()=>dialogoSignos.current?.close()}>Cancelar</button>
          <button type="button" disabled={!textoSignos.trim()} onClick={()=>{
            const ajuste = {fuente: fuente, texto: textoSignos.trim()};
            try {
              localStorage.setItem(claveSignos, JSON.stringify(ajuste));
              setAjusteSignos(ajuste);
              dialogoSignos.current?.close();
            } catch { setErrorSignos('No se pudieron guardar las mediciones.'); }
          }}>Guardar cambios</button></footer>
      </dialog>
  </>;
}
