import { useSignosInternacion } from "./SignosInternacion";
import { AlergiasInternacionPanel } from './AlergiasInternacionPanel';
import { ReportesEnfermeriaInternacion } from "./ReportesEnfermeriaInternacion";
import { BalanceInternacion, useBalanceInternacion } from "./BalanceInternacion";
import { descripcionTurno, registrosDelTurno, turnoDeRegistro } from "../../utils/turnosEnfermeria";
import { useDiasInternacion } from "./diasInternacion";
import { InsumosEnfermeriaPanel } from "../emergencias/InsumosEnfermeriaPanel";
import "../emergencias/TriajeEmergenciasView.css";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Icon from "../../radius/componentes/Icono";
import {
  guardarEvolucionEnfermeriaInternacion,
  leerInternaciones,
  suscribirInternaciones,
  leerEvolucionesEnfermeriaInternacion,
  type EvolucionEnfermeriaInternacion,
  type RegistroInternacion,
} from "./registroInternaciones";
import {
  leerSolicitudesLaboratorio,
  suscribirLaboratorio,
  type SolicitudLaboratorio,
} from "../laboratorio/almacenLaboratorio";
import "./AtencionEnfermeriaInternacion.css";
import "./AtencionEnfermeriaVisual.css";
import "./EnfermeriaEvolucionDiseno.css";


export function AtencionEnfermeriaInternacion({
  paciente,
  onVolver,
  unidad,
}: {
  paciente: RegistroInternacion;
  onVolver: () => void;
  unidad?: "internacion" | "uci";
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const fechaHoraActual = () => {
    const ahora = new Date();
    return {
      fecha: `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`,
      hora: `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`,
    };
  };

  const [seccionPaciente, setSeccionPaciente] = useState<"ingreso" | "atencion" | "reportes">("ingreso");
  const [evoluciones, setEvoluciones] = useState<EvolucionEnfermeriaInternacion[]>(() => leerEvolucionesEnfermeriaInternacion(paciente.id));
  const [textoEvolucion, setTextoEvolucion] = useState("");
  const [fechaHoraEvolucion, setFechaHoraEvolucion] = useState(fechaHoraActual);
  const [evolucionEditando, setEvolucionEditando] = useState<string | null>(null);
  const [evolucionEnVista, setEvolucionEnVista] = useState<EvolucionEnfermeriaInternacion | null>(null);
  const [errorEvolucion, setErrorEvolucion] = useState("");
  const { signos, camposHistorial, panelSignos } = useSignosInternacion(paciente, unidad);
  const { balance, refrescar } = useBalanceInternacion(paciente.id);
  const [turnoSeleccionado, setTurnoSeleccionado] = useState(() => turnoDeRegistro(fechaHoraActual()));
  const turnosDisponibles = [...new Set([turnoSeleccionado, ...balance.map(turnoDeRegistro), ...evoluciones.map(turnoDeRegistro), ...signos.map(turnoDeRegistro)])].sort().reverse();
  const evolucionesTurno = registrosDelTurno(evoluciones, turnoSeleccionado);
  const signosTurno = registrosDelTurno(signos, turnoSeleccionado);
  const balanceTurno = registrosDelTurno(balance, turnoSeleccionado);
  const balanceNetoTurno = balanceTurno.reduce((suma, registro) => suma + (registro.tipo === "ingreso" ? registro.volumen : -registro.volumen), 0);
  const [solicitudesLaboratorio, setSolicitudesLaboratorio] = useState<
    SolicitudLaboratorio[]
  >([]);
  const [errorLaboratorio, setErrorLaboratorio] = useState("");
  useEffect(() => {
    const cargar = () => {
      try {
        setSolicitudesLaboratorio(leerSolicitudesLaboratorio());
        setErrorLaboratorio("");
      } catch {
        setErrorLaboratorio("No se pudieron cargar las indicaciones de laboratorio.");
      }
    };
    const cancelar = suscribirLaboratorio(cargar);
    cargar();
    return cancelar;
  }, []);
  const internaciones = useSyncExternalStore(suscribirInternaciones, leerInternaciones, leerInternaciones);
  const registroActual = internaciones.find(item => item.id === paciente.id) ?? paciente;
  const ordenesActuales = registroActual.ordenesMedicas ?? [];
  const ordenesVigentes = ordenesActuales.filter(orden => orden.activa && !solicitudesLaboratorio.some(s => s.id === orden.solicitudLaboratorioId));
  const datos = paciente.datosPaciente ?? {};
  const responsable =
    datos.responsableNombre || datos.responsable || "Sin registro";
  const telefonoResponsable = datos.responsableTelefono || "Sin teléfono";
  const fechaIngreso = paciente.fechaIngreso || paciente.fecha;
  const diasInternacion = useDiasInternacion(fechaIngreso);
  const fechaVisible = (() => {
    if (!fechaIngreso) return "Sin registro";
    if (/^\d{4}-\d{2}-\d{2}/.test(fechaIngreso))
      return new Date(
        `${fechaIngreso.slice(0, 10)}T00:00:00`,
      ).toLocaleDateString("es-BO");
    const partes = fechaIngreso.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (partes)
      return new Date(
        Number(partes[3]),
        Number(partes[2]) - 1,
        Number(partes[1]),
      ).toLocaleDateString("es-BO");
    const valor = new Date(fechaIngreso);
    return Number.isNaN(valor.getTime())
      ? fechaIngreso
      : valor.toLocaleDateString("es-BO");
  })();
  const indicacionesLaboratorio = solicitudesLaboratorio.filter(
    (solicitud) =>
      solicitud.origen === "internacion" &&
      solicitud.estado !== 'anulado' &&
      !ordenesActuales.some(orden => orden.solicitudLaboratorioId === solicitud.id && !orden.activa) &&
      Boolean(paciente.ci?.trim()) && solicitud.ci?.trim() === paciente.ci.trim(),
  );
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  useEffect(() => {
    setEvoluciones(leerEvolucionesEnfermeriaInternacion(paciente.id));
    const actualizar = (evento: StorageEvent) => {
      if (evento.key === "hme:internacion:evoluciones-enfermeria:v1") {
        setEvoluciones(leerEvolucionesEnfermeriaInternacion(paciente.id));
      }
    };
    window.addEventListener("storage", actualizar);

  return () => window.removeEventListener("storage", actualizar);
  }, [paciente.id]);


  function guardarEvolucion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const texto = textoEvolucion.trim();
    if (!texto) return;
    try {
      guardarEvolucionEnfermeriaInternacion(
        paciente.id,
        { texto, ...fechaHoraEvolucion },
        evolucionEditando ?? undefined,
      );
      setEvoluciones(leerEvolucionesEnfermeriaInternacion(paciente.id));
      setTextoEvolucion("");
      setFechaHoraEvolucion(fechaHoraActual());
      setEvolucionEditando(null);
      setErrorEvolucion("");
    } catch (error) {
      setErrorEvolucion((error as Error).message || "No se pudo guardar la evolución.");
    }
  }

  return (
    <section
      className={`enfermeria-paciente enfermeria-vista-serena${unidad === "uci" ? " enfermeria-paciente-uci" : ""}`}
      aria-labelledby="enfermeria-paciente-titulo"
    >
      <button
        type="button"
        className="enfermeria-paciente-volver"
        onClick={onVolver}
      >
        <Icon name="chevronLeft" size={17} />
        {unidad === "uci" ? "Volver a pacientes UCI" : "Volver a pacientes internados"}
      </button>
      <section
        className="enfermeria-paciente-resumen"
        aria-label="Información de atención del paciente"
      >
        <header>
          <div className="enfermeria-resumen-identidad">
            <span className="enfermeria-identidad-icono" aria-hidden="true"><Icon name="patient" size={27} /></span>
            <small className="enfermeria-identidad-etiqueta">Atención de enfermería</small>
            <h2 id="enfermeria-paciente-titulo" ref={titulo} tabIndex={-1}>
              {paciente.paciente}
            </h2>
            <span className="enfermeria-resumen-ci">HC-{paciente.ci || "S/R"} · {unidad === "uci" ? "UCI" : "Internado"}</span>
            <span className="enfermeria-resumen-diagnostico">Diagnóstico: {paciente.motivo || "Sin registro"}</span>
          </div>
          <div className="enfermeria-resumen-contexto">
            <div>
              <span>Fecha de ingreso</span>
              <strong>{fechaVisible}</strong>
            </div>
            <div>
              <span>Días de internación</span>
              <strong>{diasInternacion}</strong>
            </div>
            <div>
              <span>Ubicación actual</span>
              <strong>
                Sala {paciente.sala || "—"} · Cama {paciente.cama || "—"}
              </strong>
            </div>
          </div>
          {unidad !== "uci" && <button type="button" className="enfermeria-resumen-trasladar"><Icon name="bed" size={16} /> Trasladar paciente</button>}
        </header>
        <div className="enfermeria-resumen-datos">
          <article>
            <span>
              <Icon name="patient" size={16} />
            </span>
            <div>
              <small>Familiar responsable</small>
              <strong>
                {responsable} · {telefonoResponsable}
              </strong>
            </div>
          </article>
          <article>
            <span>
              <Icon name="userCheck" size={16} />
            </span>
            <div>
              <small>Médico responsable</small>
              <strong>{paciente.medico || "Sin asignar"}</strong>
            </div>
          </article>
        </div>
      </section>
      <AlergiasInternacionPanel registro={registroActual} soloLectura />
      <section className="enfermeria-paciente-flujo">
        <nav className="enfermeria-flujo-nav" aria-label="Secciones de enfermería del paciente">
          <button type="button" className={seccionPaciente === "ingreso" ? "activo" : ""} aria-current={seccionPaciente === "ingreso" ? "page" : undefined} onClick={() => setSeccionPaciente("ingreso")}><span aria-hidden="true"><Icon name="home" size={17} /></span>Evolución del paciente</button>
          <button type="button" className={seccionPaciente === "atencion" ? "activo" : ""} aria-current={seccionPaciente === "atencion" ? "page" : undefined} onClick={() => setSeccionPaciente("atencion")}><span aria-hidden="true"><Icon name="stethoscope" size={17} /></span>Atención del paciente</button>
          <button type="button" className={seccionPaciente === "reportes" ? "activo" : ""} aria-current={seccionPaciente === "reportes" ? "page" : undefined} onClick={() => setSeccionPaciente("reportes")}><span aria-hidden="true"><Icon name="clipboardMedical" size={17} /></span>Reportes</button>

        </nav>
        {seccionPaciente === "reportes" && <ReportesEnfermeriaInternacion key={paciente.id} paciente={paciente} evoluciones={evoluciones} signos={signos} balance={balance} campos={camposHistorial} servicio={unidad === "uci" ? "UCI" : "Internación"} turno={turnoSeleccionado} />}
        {seccionPaciente === "ingreso" && (
          <section className="enfermeria-paciente-subvistas">
          <section className="enfermeria-evolucion">
            <div className="enfermeria-evolucion-layout">
              <form className="enfermeria-evolucion-form" onSubmit={guardarEvolucion}>
                <header className="enfermeria-evolucion-encabezado"><span aria-hidden="true"><Icon name="fileText" size={21} /></span><div><h3>{evolucionEditando ? "Editar evolución" : "Nueva evolución"}</h3></div></header>
                <label className="enfermeria-evolucion-texto">
                  Anotación de enfermería
                  <textarea
                    value={textoEvolucion}
                    maxLength={5000}
                    rows={5}
                    placeholder="Describe la evolución y los cuidados realizados…"
                    onChange={(evento) => setTextoEvolucion(evento.target.value)}
                    required
                  />
                </label>
                <div className="enfermeria-evolucion-fecha-hora">
                  <label>
                    Fecha
                    <input type="date" value={fechaHoraEvolucion.fecha} required onChange={(evento) => setFechaHoraEvolucion((actual) => ({ ...actual, fecha: evento.target.value }))} />
                  </label>
                  <label>
                    Hora
                    <input type="time" value={fechaHoraEvolucion.hora} required onChange={(evento) => setFechaHoraEvolucion((actual) => ({ ...actual, hora: evento.target.value }))} />
                  </label>
                </div>
                <div className="enfermeria-evolucion-acciones">
                  {errorEvolucion && <p role="alert">{errorEvolucion}</p>}
                  {evolucionEditando && <button type="button" onClick={() => { setEvolucionEditando(null); setTextoEvolucion(""); setFechaHoraEvolucion(fechaHoraActual()); setErrorEvolucion(""); }}>Cancelar edición</button>}
                  <small className="enfermeria-evolucion-contador">{textoEvolucion.length}/5000</small>
                  <button className="enfermeria-evolucion-guardar" type="submit" disabled={!textoEvolucion.trim()}>
                    {evolucionEditando ? "Actualizar evolución" : "Guardar evolución"}
                  </button>
                </div>
              </form>
              <aside className="enfermeria-evolucion-historial" aria-label="Historial de anotaciones de enfermería">
                <header>
                  <div>
                    <h3>Evoluciones</h3>
                    <small>Más recientes primero</small>
                  </div>
                  <span>{evoluciones.length}</span>
                </header>
                {evoluciones.length ? (
                  <div className="enfermeria-evolucion-lista">
                    {evoluciones.slice().sort((a, b) => `${b.fecha}T${b.hora}`.localeCompare(`${a.fecha}T${a.hora}`)).map((evolucion) => (
                      <article key={evolucion.id}>
                        <small>{new Date(`${evolucion.fecha}T12:00:00`).toLocaleDateString("es-BO")} · {evolucion.hora}</small>
                        <p>{evolucion.texto}</p>
                        <div className="enfermeria-evolucion-item-acciones">
                          <button type="button" onClick={() => setEvolucionEnVista(evolucion)}>Ver</button>
                          <button type="button" onClick={() => {
                            setEvolucionEditando(evolucion.id);
                            setTextoEvolucion(evolucion.texto);
                            setFechaHoraEvolucion({ fecha: evolucion.fecha, hora: evolucion.hora });
                            document.querySelector(".enfermeria-evolucion-texto textarea")?.scrollIntoView({ behavior: "smooth", block: "center" });
                          }}>Editar</button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="enfermeria-evolucion-vacia"><Icon name="clipboardMedical" size={30} /><strong>Aún no hay evoluciones</strong><p>La primera anotación aparecerá aquí.</p></div>
                )}
              </aside>
            </div>
            {evolucionEnVista && (
              <div className="enfermeria-evolucion-modal-fondo" role="presentation" onMouseDown={(evento) => { if (evento.target === evento.currentTarget) setEvolucionEnVista(null); }}>
                <section className="enfermeria-evolucion-modal" role="dialog" aria-modal="true" aria-labelledby="enfermeria-evolucion-modal-titulo">
                  <header><div><small>REGISTRO DE ENFERMERÍA</small><h3 id="enfermeria-evolucion-modal-titulo">Detalle de la evolución</h3></div><button type="button" aria-label="Cerrar" onClick={() => setEvolucionEnVista(null)}>×</button></header>
                  <p>{evolucionEnVista.texto}</p>
                  <small>{new Date(`${evolucionEnVista.fecha}T12:00:00`).toLocaleDateString("es-BO")} · {evolucionEnVista.hora}</small>
                </section>
              </div>
            )}
          </section>
          <div className="enfermeria-registros-vitales" aria-label="Signos vitales y balance hídrico">
            {panelSignos}
            <BalanceInternacion key={paciente.id} pacienteId={paciente.id}
              balance={balance} refrescar={refrescar}
              turnoSeleccionado={turnoSeleccionado} onTurnoChange={setTurnoSeleccionado} />
          </div>
          </section>
        )}
        {seccionPaciente === "atencion" && <section className="enfermeria-paciente-subvistas">
        {errorLaboratorio && <p role="alert">{errorLaboratorio}</p>}
          <div className="enfermeria-atencion-seguimiento">
            <InsumosEnfermeriaPanel pacienteSolicitud={paciente.paciente} contexto={unidad === "uci" ? "uci" : "internacion"} onUtilizar={async (item, cantidad) => {
              try {
                guardarEvolucionEnfermeriaInternacion(paciente.id, {
                  texto: `Insumo utilizado: ${item.nombre}. Cantidad: ${cantidad} ${item.unidad}.`,
                  ...fechaHoraActual(),
                });
                setEvoluciones(leerEvolucionesEnfermeriaInternacion(paciente.id));
                setErrorEvolucion("");
                return true;
              } catch {
                setErrorEvolucion("No se pudo registrar el insumo. Intenta nuevamente.");
                return false;
              }
            }} />

          <section className="enfermeria-indicaciones">
            <header>
              <div>
                <span>ÓRDENES ACTIVAS</span>
                <h3>Indicaciones médicas del paciente</h3>
              </div>
              <b>{indicacionesLaboratorio.length + ordenesVigentes.length}</b>
            </header>
            {indicacionesLaboratorio.length || ordenesVigentes.length ? (
              <ul>
                {ordenesVigentes.map(orden => <li key={orden.id}><span><Icon name={orden.tipo === 'laboratorio' ? 'lab' : orden.tipo === 'dieta' ? 'utensils' : 'fileText'} size={17} /></span><div><strong>{orden.tipo === 'medicamentos' ? 'Medicamento' : orden.tipo === 'dieta' ? 'Dieta' : orden.tipo === 'laboratorio' ? 'Orden de laboratorio' : 'Imagenología'}</strong><small>{orden.detalle}</small><em>Indicada por {orden.medico}</em></div><time>{orden.fecha}</time><b>Activa</b></li>)}
                {indicacionesLaboratorio.map((solicitud) => (
                  <li key={solicitud.id}>
                    <span>
                      <Icon name="lab" size={17} />
                    </span>
                    <div>
                      <strong>Orden de laboratorio</strong>
                      <small>
                        {solicitud.estudios
                          .map((estudio) => estudio.nombre)
                          .join(" · ")}
                      </small>
                      <em>
                        Solicitada por{" "}
                        {solicitud.solicitadoPor ||
                          solicitud.medico ||
                          "Médico de internación"}
                      </em>
                    </div>
                    <time>
                      {new Date(solicitud.fecha).toLocaleDateString("es-BO")}
                    </time>
                    <b className={`estado-${solicitud.estado}`}>
                      {solicitud.estado === "en_proceso"
                        ? "En proceso"
                        : solicitud.estado === "completado"
                          ? "Completada"
                          : solicitud.estado === "anulado"
                            ? "Anulada"
                            : "Pendiente"}
                    </b>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="enfermeria-indicaciones-vacio">
                <Icon name="fileText" size={25} />
                <strong>Sin indicaciones médicas</strong>
                <small>
                  Las órdenes emitidas por el médico aparecerán aquí.
                </small>
              </div>
            )}
          </section>
          </div>
      </section>}
      </section>
    </section>
  );
}
