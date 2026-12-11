import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../radius/componentes/Icono";
import { crearEpicrisisEmergenciaPdf } from "../emergencias/epicrisisEmergenciaPdf";
import { ordenesTratamiento, estudiosInternacion, textoSignos, fuentesEpicrisisInternacion, type OrdenEpicrisisInternacion } from "./epicrisisFuentesInternacion";
import { leerSesion } from "../../radius/types/sesion";
import { fechaISOEnBolivia } from "../../utils/fechaBolivia";
import { calcularDiasInternacion } from "./diasInternacion";
import { numerarHistoriasPorServicio } from "../../utils/numeroHistoriaClinica";
import { esPacienteUci, leerInternaciones, leerSignosInternacion, type RegistroInternacion } from "./registroInternaciones";
import { cargarEpicrisis, guardarEpicrisis, seccionesEpicrisis, type EpicrisisInternacion } from "./epicrisisInternacion";
import "./EpicrisisInternacionPanel.css";
import { CompletarEpicrisis } from './CompletarEpicrisis';
import { textoExamenFisicoRevision } from '../emergencias/examenFisicoEpicrisis';
import { EncabezadoEpicrisis } from './EncabezadoEpicrisis';
import { edadEncabezado, fechaHoraEncabezado } from './datosEncabezadoEpicrisis';

function fechaIso(valor = "") {
  if (/^\d{4}-\d{2}-\d{2}/.test(valor)) return valor.slice(0, 10);
  const partes = valor.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return partes ? `${partes[3]}-${partes[2].padStart(2, "0")}-${partes[1].padStart(2, "0")}` : "";
}
function hoy() {
  return fechaISOEnBolivia();
}
function horaActual() { return new Date().toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); }
function fechaVisible(valor: string) {
  return valor ? new Date(`${valor}T12:00:00`).toLocaleDateString("es-BO") : "Sin registrar";
}

export function EpicrisisInternacionPanel({ paciente, ordenes = [], activa = true }: { paciente: RegistroInternacion; ordenes?: OrdenEpicrisisInternacion[]; activa?: boolean }) {
  const [modal,setModal] = useState<'signos'|'examen'|null>(null);
  if(!activa) return null;
  const claveExamen = `hme:internacion:examen-ingreso:${paciente.id}`;
  let examenGuardado = '';
  try { examenGuardado = localStorage.getItem(claveExamen) || ''; } catch { /* Almacenamiento no disponible. */ }
  const ficha=paciente.datosPaciente||{};
  const ingreso=fechaHoraEncabezado(paciente.fechaIngreso||paciente.fecha,paciente.horaIngreso);
  const episodios=leerInternaciones().filter(p=>p.ci===paciente.ci);
  if(!episodios.some(p=>p.id===paciente.id)) episodios.push(paciente);
  const numeroHistoria=numerarHistoriasPorServicio(paciente.ci,episodios.map(p=>({id:p.id,tipo:esPacienteUci(p)?'UCI':'Internación',fecha:p.fechaIngreso||p.fecha,hora:p.horaIngreso}))).get(paciente.id)||'';
  const tomas = leerSignosInternacion(paciente.id);
  return <><EncabezadoEpicrisis medico={paciente.medico} tratamiento={ordenesTratamiento(paciente.id,ordenes).map(o=>[o.fecha,o.detalle].filter(Boolean).join(' · '))} estudios={estudiosInternacion(paciente.id,ordenes)} completarSignos={paciente.fechaAlta?undefined:()=>setModal('signos')} completarExamen={paciente.fechaAlta?undefined:()=>setModal('examen')} examenIngreso={ficha.examenGeneral || ficha.examenFisico || examenGuardado} signosIngreso={textoSignos(tomas[0])} signosEgreso={textoSignos(tomas.at(-1))} key={paciente.id} episodio={`internacion:${paciente.id}`} pacienteId={paciente.pacienteId} documento={paciente.ci} datos={{
    paciente:paciente.paciente,edad:edadEncabezado(ficha.nacimiento||ficha.fechaNacimiento,ingreso),historiaClinica:numeroHistoria,
    departamento:ficha.departamento||'',localidad:ficha.localidad||ficha.ciudad||'',
    fechaIngreso:ingreso,fechaEgreso:fechaHoraEncabezado(paciente.fechaAlta),servicio:paciente.servicio||(esPacienteUci(paciente)?'UCI':'Internación'),
  }}/>
    {modal && <CompletarEpicrisis key={paciente.id} tipo={modal} episodio={paciente.id} cerrar={()=>setModal(null)}
      guardarExamen={async revision=>{localStorage.setItem(claveExamen,textoExamenFisicoRevision(revision));}}/>}
  </>;
}

export function EditorEpicrisisInternacionPanel({ paciente, ordenes = [], activa = true }: { paciente: RegistroInternacion; ordenes?: OrdenEpicrisisInternacion[]; activa?: boolean }) {
  const ficha = paciente.datosPaciente || {};
  const usuario = leerSesion()?.usuario;
  const esMedico = usuario?.perfilAtencion === "medico" || /medic/.test((usuario?.rol || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  const medicoSesion = esMedico ? [usuario?.nombre, usuario?.apellidos].filter(Boolean).join(" ").trim() : "";
  const [inicial] = useState(() => {
    const base = {
      ...Object.fromEntries(seccionesEpicrisis.map(seccion => [seccion.id, ""])),
      signosIngreso: "", signosEgreso: "", controles: "", signosAlarma: "", observacionesImagenologia: "",
      diagnosticosIngreso: paciente.motivo || "", horaIngreso: paciente.horaIngreso || "", horaEgreso: "",
      localidad: ficha.ciudad || ficha.localidad || "", provincia: ficha.provincia || "", departamento: ficha.departamento || "",
      fechaIngreso: fechaIso(paciente.fechaIngreso || paciente.fecha), fechaEgreso: fechaIso(paciente.fechaAlta),
      servicioEgreso: paciente.servicio || "", fechaDocumento: hoy(), horaDocumento: horaActual(), medico: medicoSesion || paciente.medico || "", matricula: "",
    } as EpicrisisInternacion;
    let avisoFuentes = "";
    try { Object.assign(base, fuentesEpicrisisInternacion(paciente, ordenes)); }
    catch { avisoFuentes = "No se pudieron cargar todos los datos del sistema. Revisa los apartados clínicos o vuelve a actualizarlos."; }
    try {
      const guardada = cargarEpicrisis(paciente.id, paciente.ci);
      return { datos: { ...base, ...guardada?.datos, medico: medicoSesion || guardada?.datos.medico || base.medico }, guardadaEn: guardada?.guardadaEn || "", error: "", avisoFuentes };
    } catch {
      return { datos: base, guardadaEn: "", avisoFuentes, error: "No se pudo leer la epicrisis guardada. No se sobrescribirá hasta que se resuelva el problema de lectura." };
    }
  });
  const [datos, setDatos] = useState<EpicrisisInternacion>(inicial.datos);
  const [avisoFuentes,setAvisoFuentes]=useState(inicial.avisoFuentes);
  const [guardadaEn, setGuardadaEn] = useState(inicial.guardadaEn);
  const [error, setError] = useState(inicial.error);
  const [cambios, setCambios] = useState(false);
  const [vistaPrevia, setVistaPrevia] = useState(false);
  const [urlPdf, setUrlPdf] = useState("");
  const [preparandoPdf, setPreparandoPdf] = useState(false);
  useEffect(()=>{
    if(!activa) return;
    try {
      const fuentes=fuentesEpicrisisInternacion(paciente,ordenes);
      setDatos(actual=>({...actual,...Object.fromEntries(Object.entries(fuentes).filter(([k,v])=>v&&(!actual[k as keyof EpicrisisInternacion]||k==='signosIngreso'||k==='signosEgreso')))}));
      setAvisoFuentes('');
    } catch {setAvisoFuentes('No se pudieron actualizar todos los registros del sistema. Revisa el contenido antes de imprimir.');}
  },[activa,paciente.id,ordenes]);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const botonVistaRef = useRef<HTMLButtonElement>(null);
  useEffect(() => () => { if (urlPdf) URL.revokeObjectURL(urlPdf); }, [urlPdf]);
  const episodios = leerInternaciones().filter(item => item.ci === paciente.ci);
  if (!episodios.some(item => item.id === paciente.id)) episodios.push(paciente);
  const numeroHistoria = numerarHistoriasPorServicio(paciente.ci, episodios.map(item => ({
    id: item.id, tipo: esPacienteUci(item) ? "UCI" : "Internación", fecha: item.fechaIngreso || item.fecha, hora: item.horaIngreso,
  }))).get(paciente.id) || "Sin número de historia";
  const nacimiento = fechaIso(ficha.nacimiento || ficha.fechaNacimiento);
  const referenciaEdad = datos.fechaIngreso || hoy();
  const cantidadDias = calcularDiasInternacion(datos.fechaIngreso, datos.fechaEgreso ? new Date(`${datos.fechaEgreso}T12:00:00-04:00`) : new Date());
  const diasInternado = cantidadDias === null ? "Sin registrar" : `${cantidadDias} ${cantidadDias === 1 ? "día" : "días"}`;
  const edad = nacimiento ? (() => {
    const n = new Date(`${nacimiento}T12:00:00`), r = new Date(`${referenciaEdad}T12:00:00`);
    const valor = r.getFullYear() - n.getFullYear() - (r.getMonth() < n.getMonth() || (r.getMonth() === n.getMonth() && r.getDate() < n.getDate()) ? 1 : 0);
    return valor >= 0 ? `${valor} años` : "Sin registrar";
  })() : "Sin registrar";
  const cambiar = (campo: keyof EpicrisisInternacion, valor: string) => { setDatos(actual => ({ ...actual, [campo]: valor })); setCambios(true); setError(""); };

  useEffect(() => {
    if (!cambios) return;
    const alSalir = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = ""; };
    window.addEventListener("beforeunload", alSalir);
    return () => window.removeEventListener("beforeunload", alSalir);
  }, [cambios]);
  useEffect(() => {
    if (!vistaPrevia) return;
    cerrarRef.current?.focus();
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; botonVistaRef.current?.focus(); };
  }, [vistaPrevia]);

  const metadatos: { campo: keyof EpicrisisInternacion; etiqueta: string; tipo?: string }[] = [
    { campo: "localidad", etiqueta: "Localidad" },
    { campo: "departamento", etiqueta: "Departamento" }, { campo: "fechaIngreso", etiqueta: "Fecha de ingreso", tipo: "date" },
    { campo: "horaIngreso", etiqueta: "Hora de ingreso", tipo: "time" }, { campo: "fechaEgreso", etiqueta: "Fecha de egreso", tipo: "date" }, { campo: "horaEgreso", etiqueta: "Hora de egreso", tipo: "time" }, { campo: "servicioEgreso", etiqueta: "Servicio de egreso" },
  ];
  async function abrirVistaPrevia() {
    setPreparandoPdf(true);
    setError("");
    try {
      const { blob: archivo } = await crearEpicrisisEmergenciaPdf({
        ...datos, paciente: paciente.paciente, edad, historiaClinica: numeroHistoria,
        servicioEgreso: datos.servicioEgreso || (esPacienteUci(paciente) ? 'UCI' : 'Internación'),
        fechaIngreso: datos.fechaIngreso ? `${datos.fechaIngreso}T${datos.horaIngreso || ''}` : '',
        fechaEgreso: datos.fechaEgreso ? `${datos.fechaEgreso}T${datos.horaEgreso || ''}` : '',
        medico: medicoSesion || datos.medico,
      });
      setUrlPdf(URL.createObjectURL(archivo));
      setVistaPrevia(true);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo generar el PDF de la epicrisis. Vuelve a intentarlo.");
    } finally { setPreparandoPdf(false); }
  }
  return <article className="epicrisis-panel" aria-labelledby="epicrisis-titulo">
    <header className="epicrisis-cabecera"><span className="epicrisis-icono"><Icon name="clipboardMedical" size={25} /></span><div><small>DOCUMENTO DE LA INTERNACIÓN</small><h3 id="epicrisis-titulo">Epicrisis</h3><p>Completa el resumen clínico, el tratamiento y las indicaciones de egreso.</p></div><span className="epicrisis-estado">{cambios ? "Cambios sin guardar" : guardadaEn ? "Borrador guardado" : "Nuevo borrador"}</span></header>
    <div className="epicrisis-identidad"><div><small>Paciente</small><strong>{paciente.paciente}</strong></div><div><small>CI</small><strong>{paciente.ci || "Sin documento"}</strong></div><div><small>Historia clínica</small><strong>{numeroHistoria}</strong></div><div><small>Edad al ingreso</small><strong>{edad}</strong></div><div><small>Días internado</small><strong>{diasInternado}</strong></div></div>
    {avisoFuentes&&<p role="status">{avisoFuentes}</p>}
    <button className="epicrisis-actualizar" type="button" onClick={()=>{
      if(!window.confirm('¿Actualizar exámenes, signos, estudios, diagnósticos y tratamiento desde los registros del episodio? Se sustituirá el texto de esos apartados.')) return;
      try { const fuentes=fuentesEpicrisisInternacion(paciente,ordenes); setDatos(d=>({...d,...fuentes}));setCambios(true);setError('');setAvisoFuentes(''); }
      catch {setError('No se pudieron leer los registros clínicos. Se conserva el borrador actual.');}
    }}>Actualizar datos del sistema</button>
    <form onSubmit={evento => {
      evento.preventDefault();
      if (inicial.error) { setError(inicial.error); return; }
      if (datos.fechaEgreso && datos.fechaIngreso && datos.fechaEgreso < datos.fechaIngreso) { setError("La fecha de egreso no puede ser anterior al ingreso."); return; }
      try { const guardada = guardarEpicrisis(paciente.id, paciente.ci, datos); setGuardadaEn(guardada.guardadaEn); setCambios(false); setError(""); }
      catch { setError("No se pudo guardar la epicrisis. Conserva esta vista abierta y vuelve a intentarlo."); }
    }}>
      <fieldset className="epicrisis-grupo"><legend>Datos de ingreso y egreso</legend><div className="epicrisis-campos">{metadatos.map(({ campo, etiqueta, tipo }) => <label key={campo}>{etiqueta}<input type={tipo || "text"} value={datos[campo]} maxLength={250} min={campo === "fechaEgreso" ? datos.fechaIngreso || undefined : undefined} onChange={evento => cambiar(campo, evento.target.value)} /></label>)}</div></fieldset>
      <section className="epicrisis-secciones" aria-label="Contenido clínico de la epicrisis">{seccionesEpicrisis.map((seccion, indice) => <div className="epicrisis-seccion" key={seccion.id}><label><span><b>{String(indice + 1).padStart(2, "0")}</b>{seccion.titulo}</span><small>{seccion.ayuda}</small><textarea rows={seccion.id==='evolucion'?12:5} maxLength={20000} value={datos[seccion.id]} placeholder="Redacta y revisa la información de este episodio…" onChange={evento => cambiar(seccion.id, evento.target.value)} /></label>{(seccion.id==='examenIngreso'||seccion.id==='examenEgreso')&&<label>{seccion.id==='examenIngreso'?'Primera toma de signos vitales':'Última toma de signos vitales'}<textarea rows={3} readOnly value={datos[seccion.id==='examenIngreso'?'signosIngreso':'signosEgreso']||''} placeholder="No hay una toma registrada en este episodio."/></label>}{seccion.id==='estudios'&&<label>Observaciones de imagenología<textarea rows={4} maxLength={12000} value={datos.observacionesImagenologia||''} onChange={e=>cambiar('observacionesImagenologia',e.target.value)} /></label>}{seccion.id==='tratamientoAlta'&&(['controles','signosAlarma'] as const).filter(k=>datos[k]).map(k=><label key={k}>{k==='controles'?'Controles y recomendaciones del borrador anterior':'Signos de alarma del borrador anterior'}<textarea rows={3} value={datos[k]} onChange={e=>cambiar(k,e.target.value)} /></label>)}</div>)}</section>
      <fieldset className="epicrisis-grupo"><legend>Médico responsable</legend><div className="epicrisis-campos"><label>Fecha del documento<input type="date" value={datos.fechaDocumento} onChange={evento => cambiar("fechaDocumento", evento.target.value)} /></label><label>Hora del documento<input type="time" value={datos.horaDocumento} onChange={evento => cambiar("horaDocumento", evento.target.value)} /></label><label>Nombre del médico<input value={medicoSesion || datos.medico} readOnly={Boolean(medicoSesion)} maxLength={250} onChange={evento => cambiar("medico", evento.target.value)} /></label><label>Matrícula profesional<input value={datos.matricula} maxLength={100} onChange={evento => cambiar("matricula", evento.target.value)} /></label></div></fieldset>
      <footer className="epicrisis-acciones"><div role="status"><strong>{error || (guardadaEn ? `Guardado: ${new Date(guardadaEn).toLocaleString("es-BO")}` : "Puedes guardar un borrador y completarlo después.")}</strong><small>El borrador se guarda para esta internación en este navegador.</small></div><button type="button" ref={botonVistaRef} disabled={preparandoPdf} onClick={() => void abrirVistaPrevia()}><Icon name="eye" size={17} /> {preparandoPdf ? "Generando PDF..." : "Vista previa / imprimir"}</button><button className="epicrisis-guardar" type="submit"><Icon name="check" size={17} /> Guardar epicrisis</button></footer>
      {error && <p className="epicrisis-error" role="alert">{error}</p>}
    </form>
    {vistaPrevia && createPortal(<div className="epicrisis-preview-fondo" onKeyDown={evento => {
      if (evento.key === "Escape") setVistaPrevia(false);
      if (evento.key === "Tab") {
        const botones = evento.currentTarget.querySelectorAll<HTMLElement>("button, a[href], iframe");
        if (evento.shiftKey && document.activeElement === botones[0]) { evento.preventDefault(); botones[botones.length - 1]?.focus(); }
        else if (!evento.shiftKey && document.activeElement === botones[botones.length - 1]) { evento.preventDefault(); botones[0]?.focus(); }
      }
    }}><section className="epicrisis-preview" role="dialog" aria-modal="true" aria-label="Vista previa de la epicrisis"><nav><strong>Vista previa{cambios ? " · Cambios sin guardar" : ""}</strong><button ref={cerrarRef} type="button" onClick={() => setVistaPrevia(false)}>Volver a editar</button><a className="epicrisis-descargar-pdf" href={urlPdf} download={`epicrisis-${numeroHistoria}.pdf`}>Descargar PDF</a></nav><iframe className="epicrisis-visor-pdf" src={urlPdf} title="Epicrisis en formato institucional" /></section></div>, document.body)}
  </article>;
}
