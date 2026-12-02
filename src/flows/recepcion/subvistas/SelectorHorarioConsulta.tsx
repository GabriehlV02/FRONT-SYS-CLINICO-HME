import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "../../../radius/api";
import { fechaISOEnBolivia } from "../../../utils/fechaBolivia";
import type { Profesional } from "../../../radius/profesionales";
import "./SelectorHorarioConsulta.css";

type Seleccion = { fecha: string; hora: string; medico: string; especialidad: string; sucursalId?: number; consultorioId?: number; sucursal?: string; consultorio?: string };
type Reserva = { fecha: string; hora: string; profesionalId?: string; consultorioId?: number | null; doctor: string; consultorio: string; estado: string };
type Horario = { dia_semana: number; hora_inicio: string; hora_fin: string; sucursal_id: number; sucursal: string; consultorio_id: number; consultorio: string };
type Vista = "Mes" | "Semana" | "Día" | "Agenda";
const fechaDate = (fecha: string) => new Date(`${fecha}T12:00:00`);
const iso = (fecha: Date) => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
const sumar = (fecha: string, dias: number) => { const valor = fechaDate(fecha); valor.setDate(valor.getDate() + dias); return iso(valor); };
const lunes = (fecha: string) => sumar(fecha, -((fechaDate(fecha).getDay() + 6) % 7));
const etiqueta = (fecha: string, opciones: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) => fechaDate(fecha).toLocaleDateString("es-BO", opciones);
const horas = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export function SelectorHorarioConsulta({ valor, medicos, onConfirmar, onCerrar }: {
  valor: Seleccion; medicos: Profesional[]; onConfirmar: (seleccion: Seleccion) => void; onCerrar: () => void;
}) {
  const [ahora, setAhora] = useState(Date.now);
  const hoy = fechaISOEnBolivia(new Date(ahora));
  const pasado = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-04:00`).getTime() <= ahora;
  useEffect(() => { const reloj = window.setInterval(() => setAhora(Date.now()), 1000); return () => window.clearInterval(reloj); }, []);
  const [seleccion, setSeleccion] = useState(valor);
  const [ancla, setAncla] = useState(valor.fecha || hoy);
  const [vista, setVista] = useState<Vista>(() => window.matchMedia("(max-width: 600px)").matches ? "Día" : "Semana");
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const dialogo = useRef<HTMLDialogElement>(null);
  const rejilla = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialogo.current?.showModal(); document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; anterior?.focus(); };
  }, []);
  useEffect(() => {
    if (rejilla.current) rejilla.current.scrollTop = 16 * 36;
  }, [vista]);
  useEffect(() => {
    const controller = new AbortController(); setCargando(true); setError("");
    if (!seleccion.medico) { setHorarios([]); setCargando(false); return () => controller.abort(); }
    Promise.all([apiFetch("/api/citas", { signal: controller.signal }), apiFetch(`/api/v1/profesionales/${seleccion.medico}/horarios`, { signal: controller.signal })]).then(async ([respuesta, respuestaHorarios]) => {
      if (!respuesta.ok || !respuestaHorarios.ok) throw new Error("No se pudo consultar la disponibilidad del médico. Reintenta antes de elegir el horario.");
      const datos: Reserva[] = await respuesta.json(); const agenda: { data: Horario[] } = await respuestaHorarios.json();
      if (!Array.isArray(datos) || !Array.isArray(agenda.data)) throw new Error("La agenda no está disponible.");
      if (!controller.signal.aborted) { setReservas(datos.filter(cita => cita.estado !== "cancelada")); setHorarios(agenda.data); }
    }).catch(causa => { if (!controller.signal.aborted) { setHorarios([]); setError(causa instanceof Error ? causa.message : "No se pudo consultar la agenda."); } })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [revision, seleccion.medico]);
  const medico = medicos.find(item => item.id === seleccion.medico);
  const turnoPara = (fecha: string, hora: string) => horarios.find(turno => turno.dia_semana === (fechaDate(fecha).getDay() || 7) && hora >= turno.hora_inicio && hora < turno.hora_fin);
  const lugar = (fecha: string, hora: string) => { const turno = turnoPara(fecha, hora); return turno ? { sucursalId: turno.sucursal_id, consultorioId: turno.consultorio_id, sucursal: turno.sucursal, consultorio: turno.consultorio } : {}; };
  const ocupada = (fecha: string, hora: string) => {
    const turno = turnoPara(fecha, hora);
    return reservas.some(cita => cita.fecha.slice(0, 10) === fecha && cita.hora.slice(0, 5) === hora && (cita.profesionalId === seleccion.medico || (medico && cita.doctor === medico.nombre) || (turno && (cita.consultorioId === turno.consultorio_id || (!cita.consultorioId && cita.consultorio.toLocaleLowerCase() === turno.consultorio.toLocaleLowerCase())))));
  };
  const elegir = (fecha: string, hora: string) => setSeleccion(actual => ({ ...actual, fecha, hora, ...lugar(fecha, hora) }));
  const dias = Array.from({ length: vista === "Día" ? 1 : 7 }, (_, i) => sumar(vista === "Día" ? ancla : lunes(ancla), i));
  const primero = `${ancla.slice(0, 7)}-01`;
  const mes = Array.from({ length: 42 }, (_, i) => sumar(lunes(primero), i));
  const mover = (direccion: number) => {
    if (vista !== "Mes") { setAncla(sumar(ancla, direccion * (vista === "Día" ? 1 : 7))); return; }
    const fecha = fechaDate(primero); fecha.setMonth(fecha.getMonth() + direccion); setAncla(iso(fecha));
  };
  const listaHoras = [...new Set([...horas, ...horarios.map(turno => turno.hora_inicio), ...(seleccion.hora ? [seleccion.hora] : [])])].sort();
  const disponible = Boolean(seleccion.fecha && seleccion.hora && !pasado(seleccion.fecha, seleccion.hora) && Boolean(medico) && Boolean(turnoPara(seleccion.fecha, seleccion.hora)) && !ocupada(seleccion.fecha, seleccion.hora) && !cargando && !error);
  const celda = (fecha: string, hora: string) => {
    const ocupado = ocupada(fecha, hora);
    const elegido = fecha === seleccion.fecha && hora === seleccion.hora;
    return <button key={`${fecha}-${hora}`} type="button" disabled={pasado(fecha, hora) || !turnoPara(fecha, hora) || ocupado || cargando || Boolean(error) || !medico} className={`${fecha === hoy ? "es-hoy" : ""} ${elegido ? "seleccionada" : ""} ${ocupado ? "ocupada" : ""} ${!turnoPara(fecha, hora) ? "fuera-horario" : ""}`} aria-label={`${etiqueta(fecha)} a las ${hora}${ocupado ? ", ocupado" : ""}`} aria-pressed={elegido} onClick={() => elegir(fecha, hora)}>{ocupado ? "Ocupado" : elegido ? hora : ""}</button>;
  };
  return createPortal(<dialog ref={dialogo} className="selector-horario" aria-labelledby="selector-horario-titulo" onCancel={evento => { evento.preventDefault(); onCerrar(); }}>
    <header className="selector-horario-cabecera"><div><span className="selector-horario-etiqueta">CONSULTA AMBULATORIA</span><h2 id="selector-horario-titulo">Seleccionar fecha y hora</h2><p>Consulta ambulatoria · {medico?.nombre || "Selecciona un médico"} · Hora de Bolivia</p></div><button type="button" aria-label="Cerrar calendario" onClick={onCerrar}>×</button></header>
    <div className="selector-horario-cuerpo"><section className="selector-horario-calendario" aria-label="Calendario de horarios">
      <div className="selector-horario-barra"><div role="group" aria-label="Vista del calendario">{(["Mes", "Semana", "Día", "Agenda"] as Vista[]).map(nombre => <button key={nombre} type="button" aria-pressed={vista === nombre} onClick={() => setVista(nombre)}>{nombre}</button>)}</div><strong>{vista === "Mes" ? etiqueta(primero, { month: "long", year: "numeric" }) : vista === "Día" ? etiqueta(ancla) : `${etiqueta(dias[0])} – ${etiqueta(dias[6])}`}</strong><div><button type="button" onClick={() => setAncla(hoy)}>Hoy</button><button type="button" aria-label="Período anterior" onClick={() => mover(-1)}>‹</button><button type="button" aria-label="Período siguiente" onClick={() => mover(1)}>›</button></div></div>
      <div className="selector-horario-leyenda" aria-label="Estados del calendario"><span><i className="estado-libre" />Disponible</span><span><i className="estado-elegido" />Seleccionado</span><span><i className="estado-ocupado" />Ocupado</span><span><i className="estado-inactivo" />Fuera de horario</span></div>
      {!cargando && !error && medico && !horarios.length && <p role="status">Este médico no tiene horarios de atención activos. Regístralos en Doctores → Horarios de atención antes de agendar.</p>}{seleccion.fecha && seleccion.hora && turnoPara(seleccion.fecha, seleccion.hora) && <p className="selector-horario-lugar">Lugar de atención: <strong>{lugar(seleccion.fecha, seleccion.hora).sucursal} · {lugar(seleccion.fecha, seleccion.hora).consultorio}</strong></p>}{cargando && <p role="status">Consultando citas registradas…</p>}{error && <p role="alert">{error} <button type="button" onClick={() => setRevision(actual => actual + 1)}>Reintentar</button></p>}
      {vista === "Mes" ? <div className="selector-horario-mes"><div className="selector-horario-dias">{["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(dia => <strong key={dia}>{dia}</strong>)}</div><div className="selector-horario-mes-rejilla">{mes.map(fecha => <button key={fecha} type="button" disabled={fecha < hoy || cargando || Boolean(error) || !horarios.some(turno => turno.dia_semana === (fechaDate(fecha).getDay() || 7) && !pasado(fecha, turno.hora_fin))} className={`${fecha === hoy ? "es-hoy" : ""} ${fecha === seleccion.fecha ? "seleccionada" : ""} ${fecha.slice(0, 7) !== ancla.slice(0, 7) ? "otro-mes" : ""}`} onClick={() => { setAncla(fecha); setSeleccion(actual => ({ ...actual, fecha, hora: "" })); setVista("Día"); }}><span>{fechaDate(fecha).getDate()}</span><small>Elegir hora</small></button>)}</div></div>
      : vista === "Agenda" ? <div className="selector-horario-agenda">{dias.map(fecha => <div key={fecha}><h3>{etiqueta(fecha, { weekday: "long", day: "numeric", month: "long" })}</h3><div>{listaHoras.map(hora => <button key={hora} type="button" disabled={pasado(fecha, hora) || !turnoPara(fecha, hora) || ocupada(fecha, hora) || cargando || Boolean(error) || !medico} aria-pressed={fecha === seleccion.fecha && hora === seleccion.hora} onClick={() => elegir(fecha, hora)}>{hora}{ocupada(fecha, hora) ? " · Ocupado" : ""}</button>)}</div></div>)}</div>
      : <div ref={rejilla} className="selector-horario-scroll"><table><thead><tr><th scope="col">Hora</th>{dias.map(fecha => <th scope="col" key={fecha} className={fecha === hoy ? "es-hoy" : ""}>{etiqueta(fecha, { weekday: "short", day: "numeric", month: "numeric" })}</th>)}</tr></thead><tbody>{listaHoras.map(hora => <tr key={hora}><th scope="row">{hora}</th>{dias.map(fecha => <td key={fecha}>{celda(fecha, hora)}</td>)}</tr>)}</tbody></table></div>}
    </section></div>
    {!medico && <p role="status">Selecciona un médico en el formulario de la consulta antes de elegir el horario.</p>}
    {seleccion.fecha && seleccion.hora && pasado(seleccion.fecha, seleccion.hora) && <p role="alert">El horario seleccionado ya pasó. Selecciona una fecha y hora futura.</p>}
    <footer className="selector-horario-pie"><div className="selector-horario-resumen"><small>HORARIO SELECCIONADO</small><strong>{seleccion.fecha && seleccion.hora ? `${etiqueta(seleccion.fecha)} - ${seleccion.hora}` : "Elige un horario disponible"}</strong></div><button type="button" onClick={onCerrar}>Cancelar</button><button type="button" disabled={!disponible} onClick={() => onConfirmar({ ...seleccion, ...lugar(seleccion.fecha, seleccion.hora) })}>Usar fecha y hora</button></footer>
  </dialog>, document.body);
}
