import { controlEstatura } from "./controlEstatura";
import { TablaBalanceDiario, TablaBalancePaginada } from "../emergencias/TablaBalanceDiario";
import { descripcionTurno, registrosDelTurno, turnoDeRegistro } from "../../utils/turnosEnfermeria";
import { useDiasInternacion } from "./diasInternacion";
import { FormularioSignosVitales } from "../emergencias/FormularioSignosVitales";
import { TablaEvolucionSignos } from "../emergencias/TablaEvolucionSignos";
import { InsumosEnfermeriaPanel } from "../emergencias/InsumosEnfermeriaPanel";
import "../emergencias/TriajeEmergenciasView.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Icon from "../../radius/componentes/Icono";
import {
  guardarEvolucionEnfermeriaInternacion,
  guardarRegistroBalanceInternacion,
  guardarSignosInternacion,
  leerBalanceInternacion,
  leerEvolucionesEnfermeriaInternacion,
  leerSignosInternacion,
  leerInternaciones,
  type EvolucionEnfermeriaInternacion,
  type RegistroBalanceInternacion,
  type RegistroInternacion,
  type TomaSignosInternacion,
} from "./registroInternaciones";
import {
  leerSolicitudesLaboratorio,
  suscribirLaboratorio,
  type SolicitudLaboratorio,
} from "../laboratorio/almacenLaboratorio";
import "./AtencionEnfermeriaInternacion.css";
import "./BalanceEmergenciasCompartido.css";
import "./AtencionEnfermeriaVisual.css";

const campos = [["temperatura", "Temperatura", "°C"], ["glicemia", "Glicemia capilar", "mg/dL"], ["frecuenciaCardiaca", "Frecuencia cardíaca", "P/min"], ["frecuenciaRespiratoria", "Frecuencia respiratoria", "Res/min"], ["presionSistolica", "Presión sistólica", "mmHg"], ["presionDiastolica", "Presión diastólica", "mmHg"], ["saturacion", "Saturación ambiente", "%"], ["oxigeno", "Oxígeno", "L"], ["saturacionOxigeno", "Saturación con oxígeno", "%"], ["peso", "Peso", "kg"], ["estatura", "Estatura", "cm"], ["imc", "IMC", "kg/m²"]] as const;
const camposRegistroSignos = campos.map(([id, etiqueta, unidad]) => ({ id, etiqueta, unidad }));

function signosParaEstatura(paciente: RegistroInternacion, signosActuales: TomaSignosInternacion[]) {
  if (!paciente.pacienteId) return signosActuales;
  const anteriores = leerInternaciones().filter((registro) =>
    registro.id !== paciente.id && registro.pacienteId === paciente.pacienteId);
  return [...anteriores.flatMap((registro) => leerSignosInternacion(registro.id)), ...signosActuales];
}

const mostrarFechaCalendario = (fecha: string) =>
  fecha.split("-").reverse().join("/");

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
  const [vistaBalance, setVistaBalance] = useState<"tabla" | "grafica">("tabla");
  const [evoluciones, setEvoluciones] = useState<EvolucionEnfermeriaInternacion[]>(() => leerEvolucionesEnfermeriaInternacion(paciente.id));
  const [textoEvolucion, setTextoEvolucion] = useState("");
  const [fechaHoraEvolucion, setFechaHoraEvolucion] = useState(fechaHoraActual);
  const [evolucionEditando, setEvolucionEditando] = useState<string | null>(null);
  const [evolucionEnVista, setEvolucionEnVista] = useState<EvolucionEnfermeriaInternacion | null>(null);
  const [errorEvolucion, setErrorEvolucion] = useState("");
  const [signos, setSignos] = useState<TomaSignosInternacion[]>(() => leerSignosInternacion(paciente.id));
  const [formSignos, setFormSignos] = useState({ temperatura: "", frecuenciaCardiaca: "", frecuenciaRespiratoria: "", saturacion: "", presionSistolica: "", presionDiastolica: "" });
  const [errorSignos, setErrorSignos] = useState("");
  const [valoresSignos, setValoresSignos] = useState<Record<string, string>>({});
  const [fechaHoraSignos, setFechaHoraSignos] = useState(fechaHoraActual);
  const [observacionSignos, setObservacionSignos] = useState("");
  const [balance, setBalance] = useState<RegistroBalanceInternacion[]>(() => leerBalanceInternacion(paciente.id));
  const [turnoSeleccionado, setTurnoSeleccionado] = useState(() => turnoDeRegistro(fechaHoraActual()));
  const turnosDisponibles = [...new Set([turnoSeleccionado, ...balance.map(turnoDeRegistro), ...evoluciones.map(turnoDeRegistro), ...signos.map(turnoDeRegistro)])].sort().reverse();
  const evolucionesTurno = registrosDelTurno(evoluciones, turnoSeleccionado);
  const signosTurno = registrosDelTurno(signos, turnoSeleccionado);
  const balanceTurno = registrosDelTurno(balance, turnoSeleccionado);
  const balanceNetoTurno = balanceTurno.reduce((suma, registro) => suma + (registro.tipo === "ingreso" ? registro.volumen : -registro.volumen), 0);
  const [formBalance, setFormBalance] = useState({ tipo: "ingreso" as "ingreso" | "egreso", volumen: "", detalle: "", detalleOtro: "", anotacion: "", ...fechaHoraActual() });
  const [errorBalance, setErrorBalance] = useState("");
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
  const datos = paciente.datosPaciente ?? {};
  const nacimiento = datos.nacimiento || datos.fechaNacimiento || "";
  const estatura = controlEstatura(nacimiento, fechaHoraSignos.fecha, signosParaEstatura(paciente, signos));
  const camposFormulario = estatura.medir ? camposRegistroSignos : camposRegistroSignos.filter(({ id }) => id !== "estatura");
  const camposEvolucion = estatura.adulto ? camposRegistroSignos.filter(({ id }) => id !== "estatura") : camposRegistroSignos;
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

  useEffect(() => {
    setSignos(leerSignosInternacion(paciente.id));
    const actualizar = (evento: StorageEvent) => {
      if (evento.key === "hme:internacion:signos-vitales:v1") {
        setSignos(leerSignosInternacion(paciente.id));
      }
    };
    window.addEventListener("storage", actualizar);
    return () => window.removeEventListener("storage", actualizar);
  }, [paciente.id]);

  useEffect(() => {
    setBalance(leerBalanceInternacion(paciente.id));
    const actualizar = (evento: StorageEvent) => {
      if (evento.key === "hme:internacion:balance-hidrico:v1") {
        setBalance(leerBalanceInternacion(paciente.id));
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

  function registrarSignos(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    try {
      const valores = { ...valoresSignos };
      const control = controlEstatura(nacimiento, fechaHoraSignos.fecha,
        signosParaEstatura(paciente, leerSignosInternacion(paciente.id)));
      if (!control.medir) delete valores.estatura;
      if (!Object.values(valores).some((valor) => valor.trim()) && !observacionSignos.trim()) {
        setErrorSignos("Ingresa al menos una medición o una observación.");
        return;
      }
      const numero = (clave: string) => valores[clave] ? Number(valores[clave]) : 0;
      guardarSignosInternacion(paciente.id, { temperatura: numero("temperatura"), frecuenciaCardiaca: numero("frecuenciaCardiaca"), frecuenciaRespiratoria: numero("frecuenciaRespiratoria"), saturacion: numero("saturacion"), presionSistolica: numero("presionSistolica"), presionDiastolica: numero("presionDiastolica"), valores, observacion: observacionSignos.trim(), ...fechaHoraSignos });
      setSignos(leerSignosInternacion(paciente.id));
      setValoresSignos({}); setObservacionSignos(""); setFechaHoraSignos(fechaHoraActual());
      setErrorSignos("");
    } catch (error) {
      setErrorSignos((error as Error).message || "No se pudieron guardar los signos vitales.");
    }
  }

  function registrarBalance(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!formBalance.detalle || ((formBalance.detalle === "Otros" || formBalance.detalle === "Otros drenajes") && !formBalance.detalleOtro.trim())) {
      setErrorBalance("Selecciona el detalle y especifica el tipo de líquido cuando corresponda.");
      return;
    }
    try {
      guardarRegistroBalanceInternacion(paciente.id, {
        tipo: formBalance.tipo,
        volumen: Number(formBalance.volumen),
        detalle: formBalance.detalle + ((formBalance.detalle === "Otros" || formBalance.detalle === "Otros drenajes") ? `: ${formBalance.detalleOtro.trim()}` : ""),
        anotacion: formBalance.anotacion.trim(),
        fecha: formBalance.fecha,
        hora: formBalance.hora,
      });
      setBalance(leerBalanceInternacion(paciente.id));
      setFormBalance((actual) => ({ ...actual, volumen: "", detalle: "", detalleOtro: "", anotacion: "", ...fechaHoraActual() }));
      setErrorBalance("");
    } catch (error) {
      setErrorBalance((error as Error).message || "No se pudo guardar el balance hídrico.");
    }
  }

  const totalIngresos = balance.filter((registro) => registro.tipo === "ingreso").reduce((total, registro) => total + registro.volumen, 0);
  const totalEgresos = balance.filter((registro) => registro.tipo === "egreso").reduce((total, registro) => total + registro.volumen, 0);
  const balanceAcumulado = totalIngresos - totalEgresos;
  let acumuladoTemporal = 0;
  const puntosBalance = balance.map((registro, indice) => {
    acumuladoTemporal += registro.tipo === "ingreso" ? registro.volumen : -registro.volumen;
    return { ...registro, acumulado: acumuladoTemporal, indice };
  });


  const panelSignos = (
    <section className="em-panel em-signos-panel">
      <header className="em-panel-titulo"><div><h3>Signos vitales</h3></div></header>
      {estatura.adulto && estatura.ultima && (
        <p className="enfermeria-estatura-registrada">
          <strong>Última estatura: {estatura.ultima.estatura} cm</strong>
          <span>Medida el {mostrarFechaCalendario(estatura.ultima.fecha)}</span>
          {estatura.siguiente && <span>Próxima medición desde el {mostrarFechaCalendario(estatura.siguiente)}</span>}
        </p>
      )}
      <FormularioSignosVitales
        campos={camposFormulario}
        fechaHora={fechaHoraSignos}
        valores={valoresSignos}
        observacion={observacionSignos}
        onFechaHora={setFechaHoraSignos}
        onValor={(id, valor) => setValoresSignos((actual) => ({ ...actual, [id]: valor }))}
        onObservacion={setObservacionSignos}
        onSubmit={registrarSignos}
        error={errorSignos}
      />
      <TablaEvolucionSignos
        nacimiento={nacimiento} campos={camposEvolucion}
        mediciones={signos.map((toma) => ({
          id: toma.id,
          fecha: toma.fecha + "T" + toma.hora,
          observacion: toma.observacion,
          valores: toma.valores ?? {
            temperatura: toma.temperatura,
            frecuenciaCardiaca: toma.frecuenciaCardiaca,
            frecuenciaRespiratoria: toma.frecuenciaRespiratoria,
            saturacion: toma.saturacion,
            presionSistolica: toma.presionSistolica,
            presionDiastolica: toma.presionDiastolica,
          },
        }))}
      />
    </section>
  );

  const panelBalance = (
                    <section className="em-panel em-balance-emergencias" aria-label="Balance hídrico">
                      <header className="em-balance-emergencias-cabecera">
                        <div>
                          <span>CONTROL DE LÍQUIDOS</span>
                          <h3>Balance hídrico</h3>
                        </div>
                        <b>{balance.length} {balance.length === 1 ? "registro" : "registros"}</b>
                      </header>
                      <div className="em-balance-emergencias-cuerpo">
                      <div className="em-balance-emergencias-visualizacion">
                      <div className="em-balance-emergencias-vistas">
                        <h4>Ingresos y egresos</h4>
                        <div role="group" aria-label="Vista del balance hídrico">
                          <button type="button" className={vistaBalance === "tabla" ? "activo" : ""} aria-pressed={vistaBalance === "tabla"} onClick={() => setVistaBalance("tabla")}>Tabla</button>
                          <button type="button" className={vistaBalance === "grafica" ? "activo" : ""} aria-pressed={vistaBalance === "grafica"} onClick={() => setVistaBalance("grafica")}>Gráfica</button>
                        </div>
                      </div>
                      <div className="em-balance-emergencias-resumen">
                        <article><small>Ingresos</small><strong>{totalIngresos.toLocaleString("es-BO")} ml</strong></article>
                        <article><small>Egresos</small><strong>{totalEgresos.toLocaleString("es-BO")} ml</strong></article>
                        <article className={balanceAcumulado < 0 ? "negativo" : "positivo"}><small>Balance acumulado</small><strong>{balanceAcumulado > 0 ? "+ " : ""}{balanceAcumulado.toLocaleString("es-BO")} ml</strong></article>
                      </div>
                      {vistaBalance === "tabla" ? <TablaBalancePaginada key={paciente.id} registros={balance} turnoSeleccionado={turnoSeleccionado} onTurnoChange={setTurnoSeleccionado} /> : <>
                      <section className="em-balance-emergencias-grafica" aria-label="Gráfica de ingresos y egresos">
                        <h4>Ingresos y egresos por movimiento</h4>
                        {puntosBalance.length ? (() => {
                          const tope = Math.max(...puntosBalance.map((punto) => punto.volumen), 100);
                          const escala = tope * 1.18;
                          const yCero = 128;
                          const alturaMaxima = 92;
                          const anchoDisponible = 742;
                          const anchoGrupo = anchoDisponible / puntosBalance.length;
                          const anchoBarra = Math.min(54, Math.max(16, anchoGrupo * 0.58));
                          const guias = [0, 0.5, 1].map((fraccion) => ({ y: yCero - fraccion * alturaMaxima, valor: escala * fraccion }));
                          return <><div className="em-balance-emergencias-leyenda"><span><i className="ingreso" /> Ingreso</span><span><i className="egreso" /> Egreso</span><small>{puntosBalance.length} movimientos · balance neto {balanceAcumulado > 0 ? "+" : ""}{balanceAcumulado.toLocaleString("es-BO")} ml</small></div><svg viewBox="0 0 800 250" role="img" aria-label="Gráfica de columnas de ingresos y egresos en mililitros; escala ajustada al mayor movimiento"><path d={guias.map((guia) => `M58 ${guia.y}H780`).join(" ")} /><path className="em-balance-emergencias-cero" d={`M58 ${yCero}H780`} />{guias.map((guia, indice) => <text className="em-balance-emergencias-eje" key={`eje-${indice}`} x="50" y={guia.y + 4}>{Math.round(guia.valor).toLocaleString("es-BO")}</text>)}{puntosBalance.map((punto, indice) => {
                            const centro = 58 + anchoGrupo * (indice + 0.5);
                            const altura = Math.max(3, (punto.volumen / escala) * alturaMaxima);
                            const ingreso = punto.tipo === "ingreso";
                            const y = ingreso ? yCero - altura : yCero;
                            const etiquetaY = ingreso ? y - 6 : y + altura + 13;
                            return <g key={punto.id} className={`em-balance-emergencias-barra ${punto.tipo}`}><rect x={centro - anchoBarra / 2} y={y} width={anchoBarra} height={altura} rx="4"><title>{`${ingreso ? "Ingreso" : "Egreso"}: ${punto.detalle} · ${punto.volumen.toLocaleString("es-BO")} ml · ${punto.fecha} · ${punto.hora}`}</title></rect><text className="em-balance-emergencias-volumen" x={centro} y={etiquetaY} textAnchor="middle">{punto.volumen.toLocaleString("es-BO")}</text><text className="em-balance-emergencias-hora" x={centro} y="215" textAnchor="middle">{punto.hora}</text><text className="em-balance-emergencias-fecha" x={centro} y="234" textAnchor="middle">{new Date(punto.fecha + "T12:00:00").toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric" })}</text></g>;
                          })}</svg></>;
                        })() : <><div className="em-balance-emergencias-leyenda"><span><i className="ingreso" /> Ingreso</span><span><i className="egreso" /> Egreso</span><small>Se actualizará con cada movimiento</small></div><svg className="em-balance-emergencias-sin-datos" viewBox="0 0 800 225" role="img" aria-label="Gráfica vacía de ingresos y egresos"><path d="M58 34H780M58 73H780M58 112H780M58 151H780" /><path className="em-balance-emergencias-cero" d="M58 112H780" /><text className="em-balance-emergencias-eje" x="50" y="38">—</text><text className="em-balance-emergencias-eje" x="50" y="77">—</text><text className="em-balance-emergencias-eje" x="50" y="116">0</text><text className="em-balance-emergencias-eje" x="50" y="155">—</text><text x="420" y="111">Registra el primer movimiento para comparar ingresos y egresos</text></svg></>}
                      </section>
                      {balance.length > 0 && <ol className="em-balance-emergencias-historial">
                        {balance.slice().reverse().map((registro) => <li key={registro.id} className={registro.tipo}>
                          <span>{registro.tipo === "ingreso" ? "Ingreso" : "Egreso"}</span>
                          <div><strong>{registro.detalle}</strong>{registro.anotacion && <small>{registro.anotacion}</small>}</div>
                          <b>{registro.tipo === "ingreso" ? "+" : "−"}{registro.volumen.toLocaleString("es-BO")} ml</b>
                          <time>{new Date(`${registro.fecha}T12:00:00`).toLocaleDateString("es-BO")} · {registro.hora}</time>
                        </li>)}
                      </ol>}
                      </>}
                      </div>
                      {<form className="em-balance-emergencias-form" onSubmit={registrarBalance}>
                        <fieldset className="em-balance-tipo-switch">
                          <legend>Tipo de registro</legend>
                          <div className="em-balance-tipo-pista" role="group" aria-label="Tipo de movimiento">
                            <button type="button" className={formBalance.tipo === "ingreso" ? "activo ingreso" : "ingreso"} aria-pressed={formBalance.tipo === "ingreso"} onClick={() => setFormBalance((actual) => ({ ...actual, tipo: "ingreso", detalle: "", detalleOtro: "" }))}><span aria-hidden="true">＋</span><span><strong>Ingreso</strong><small>Entra líquido</small></span></button>
                            <button type="button" className={formBalance.tipo === "egreso" ? "activo egreso" : "egreso"} aria-pressed={formBalance.tipo === "egreso"} onClick={() => setFormBalance((actual) => ({ ...actual, tipo: "egreso", detalle: "", detalleOtro: "" }))}><span aria-hidden="true">−</span><span><strong>Egreso</strong><small>Sale líquido</small></span></button>
                          </div>
                        </fieldset>
                        <label>Volumen (ml)<input type="number" min="1" step="1" placeholder="Ej. 250" value={formBalance.volumen} onChange={(evento) => setFormBalance((actual) => ({ ...actual, volumen: evento.target.value }))} required /></label>
                        <label className="em-balance-emergencias-detalle">Detalle
                          <select value={formBalance.detalle} onChange={(evento) => setFormBalance((actual) => ({ ...actual, detalle: evento.target.value, detalleOtro: "" }))} required>
                            <option value="">Selecciona una opción</option>
                            {(formBalance.tipo === "ingreso" ? ["Suero", "Sangre", "Plasma", "Vía oral", "Otros"] : ["Orina", "Vómito", "Deposición líquida", "Otros drenajes"]).map((opcion) => <option key={opcion} value={opcion}>{opcion}</option>)}
                          </select>
                          {(formBalance.detalle === "Otros" || formBalance.detalle === "Otros drenajes") && <input maxLength={150} placeholder="Especifica el detalle" value={formBalance.detalleOtro} onChange={(evento) => setFormBalance((actual) => ({ ...actual, detalleOtro: evento.target.value }))} required />}
                        </label>
                        <label className="em-balance-emergencias-anotacion">Anotación clínica<textarea maxLength={1000} rows={2} placeholder="Observación de enfermería relacionada con este registro" value={formBalance.anotacion} onChange={(evento) => setFormBalance((actual) => ({ ...actual, anotacion: evento.target.value }))} /></label>
                        <div className="em-balance-fecha-hora">
                          <label>Fecha<input type="date" value={formBalance.fecha} onChange={(evento) => setFormBalance((actual) => ({ ...actual, fecha: evento.target.value }))} required /></label>
                          <label>Hora<input type="time" value={formBalance.hora} onChange={(evento) => setFormBalance((actual) => ({ ...actual, hora: evento.target.value }))} required /></label>
                        </div>
                        {errorBalance && <p role="alert">{errorBalance}</p>}
                        <button type="submit"><Icon name="plus" size={16} /> Registrar balance</button>
                      </form>}

                      </div>
                    </section>
  );


  return (
    <section
      className={`enfermeria-paciente${unidad === "uci" ? " enfermeria-paciente-uci" : ""}`}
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
            <small className="enfermeria-identidad-etiqueta">ATENCIÓN DE ENFERMERÍA</small>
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
      <section className="enfermeria-paciente-flujo">
        <nav className="enfermeria-flujo-nav" aria-label="Secciones de enfermería del paciente">
          <button type="button" className={seccionPaciente === "ingreso" ? "activo" : ""} aria-current={seccionPaciente === "ingreso" ? "page" : undefined} onClick={() => setSeccionPaciente("ingreso")}><span aria-hidden="true"><Icon name="home" size={17} /></span>{unidad === "uci" ? "Ingreso del paciente" : "Evolución del paciente"}</button>
          <button type="button" className={seccionPaciente === "atencion" ? "activo" : ""} aria-current={seccionPaciente === "atencion" ? "page" : undefined} onClick={() => setSeccionPaciente("atencion")}><span aria-hidden="true"><Icon name="stethoscope" size={17} /></span>Atención del paciente</button>
          <button type="button" className={seccionPaciente === "reportes" ? "activo" : ""} aria-current={seccionPaciente === "reportes" ? "page" : undefined} onClick={() => setSeccionPaciente("reportes")}><span aria-hidden="true"><Icon name="clipboardMedical" size={17} /></span>Reportes</button>
          {unidad !== "uci" && <button type="button" className="enfermeria-resumen-trasladar"><Icon name="bed" size={16} /> Trasladar paciente</button>}
        </nav>
        {seccionPaciente === "reportes" && (
          <section className="enfermeria-reporte-panel" aria-labelledby="enfermeria-reporte-titulo">
            <header><div><span>REPORTE DEL TURNO · 12 HORAS</span><h3 id="enfermeria-reporte-titulo">Hoja de enfermería</h3><strong className="enfermeria-reporte-servicio">{paciente.paciente} · CI {paciente.ci || "Sin documento"}</strong><p>{descripcionTurno(turnoSeleccionado)}</p></div><button type="button" onClick={() => window.print()}><Icon name="fileText" size={16} /> Imprimir hoja del turno</button></header>
            <label className="enfermeria-reporte-selector-turno">Turno que se incluirá en el reporte<select value={turnoSeleccionado} onChange={evento => setTurnoSeleccionado(evento.target.value)}>{turnosDisponibles.map(turno => <option key={turno} value={turno}>{descripcionTurno(turno)}</option>)}</select></label>
            <section className="enfermeria-reporte-seccion em-balance-emergencias"><h4>Balance hídrico del turno</h4>{balanceTurno.length ? <TablaBalanceDiario fecha={turnoSeleccionado.slice(0, 10)} turno={turnoSeleccionado} registros={balanceTurno} /> : <p>Sin movimientos registrados en este turno.</p>}</section>
            <div className="enfermeria-reporte-metricas">
              <article><small>Evoluciones</small><strong>{evolucionesTurno.length}</strong></article>
              <article><small>Tomas de signos</small><strong>{signosTurno.length}</strong></article>
              <article><small>Movimientos de balance</small><strong>{balanceTurno.length}</strong></article>

              <article><small>Balance del turno</small><strong>{balanceNetoTurno.toLocaleString("es-BO")} ml</strong></article>
            </div>
            <section className="enfermeria-reporte-seccion"><h4>Últimos registros de enfermería</h4>
              {evolucionesTurno.length ? <ol>{evolucionesTurno.slice().reverse().map((item) => <li key={item.id}><time>{new Date(`${item.fecha}T12:00:00`).toLocaleDateString("es-BO")} · {item.hora}</time><p>{item.texto}</p></li>)}</ol> : <p className="enfermeria-reporte-vacio">Aún no hay evoluciones registradas para esta internación.</p>}
            </section>
            {signosTurno.length > 0 && <section className="enfermeria-reporte-seccion"><h4>Última toma de signos vitales</h4>{(() => { const toma = signosTurno.at(-1)!; return <div className="enfermeria-reporte-signos"><span>Temperatura <b>{toma.temperatura} °C</b></span><span>Frecuencia cardíaca <b>{toma.frecuenciaCardiaca} lpm</b></span><span>Frecuencia respiratoria <b>{toma.frecuenciaRespiratoria} rpm</b></span><span>Saturación <b>{toma.saturacion}%</b></span><span>Presión arterial <b>{toma.presionSistolica}/{toma.presionDiastolica} mmHg</b></span><time>{new Date(`${toma.fecha}T12:00:00`).toLocaleDateString("es-BO")} · {toma.hora}</time></div>; })()}</section>}
          </section>
        )}
        {seccionPaciente === "ingreso" && unidad !== "uci" && (
          <section className="enfermeria-paciente-subvistas">
          <section className="enfermeria-evolucion">
            <div className="enfermeria-evolucion-layout">
              <form className="enfermeria-evolucion-form" onSubmit={guardarEvolucion}>
                <header className="enfermeria-evolucion-encabezado"><span aria-hidden="true"><Icon name="fileText" size={21} /></span><div><small>SEGUIMIENTO DEL PACIENTE</small><h3>Registrar evolución</h3></div></header>
                <label className="enfermeria-evolucion-texto">
                  Evolución de enfermería
                  <textarea
                    value={textoEvolucion}
                    maxLength={5000}
                    rows={5}
                    placeholder="Escribe aquí la evolución de enfermería del paciente."
                    onChange={(evento) => setTextoEvolucion(evento.target.value)}
                    required
                  />
                </label>
                <div className="enfermeria-evolucion-fecha-hora">
                  <label>
                    Fecha de la evolución
                    <input type="date" value={fechaHoraEvolucion.fecha} required onChange={(evento) => setFechaHoraEvolucion((actual) => ({ ...actual, fecha: evento.target.value }))} />
                  </label>
                  <label>
                    Hora de la evolución
                    <input type="time" value={fechaHoraEvolucion.hora} required onChange={(evento) => setFechaHoraEvolucion((actual) => ({ ...actual, hora: evento.target.value }))} />
                  </label>
                </div>
                <div className="enfermeria-evolucion-acciones">
                  {errorEvolucion && <p role="alert">{errorEvolucion}</p>}
                  {evolucionEditando && <button type="button" onClick={() => { setEvolucionEditando(null); setTextoEvolucion(""); setFechaHoraEvolucion(fechaHoraActual()); setErrorEvolucion(""); }}>Cancelar edición</button>}
                  <button className="enfermeria-evolucion-guardar" type="submit" disabled={!textoEvolucion.trim()}>
                    {evolucionEditando ? "Actualizar evolución" : "Guardar evolución"}
                  </button>
                </div>
              </form>
              <aside className="enfermeria-evolucion-historial" aria-label="Historial de anotaciones de enfermería">
                <header>
                  <div>
                    <h3>Historial de anotaciones</h3>
                    <small>Evoluciones registradas durante esta internación</small>
                  </div>
                  <span>{evoluciones.length}</span>
                </header>
                {evoluciones.length ? (
                  <div className="enfermeria-evolucion-lista">
                    {evoluciones.slice().reverse().map((evolucion) => (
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
                  <div className="enfermeria-evolucion-vacia"><Icon name="clipboardMedical" size={30} /><strong>Sin evoluciones registradas</strong><p>Las anotaciones que guardes durante esta internación aparecerán aquí.</p></div>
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
            {panelBalance}
          </div>
          </section>
        )}
        {seccionPaciente === "atencion" && <section className="enfermeria-paciente-subvistas">
        {errorLaboratorio && <p role="alert">{errorLaboratorio}</p>}
          <div className="enfermeria-atencion-seguimiento">
            <InsumosEnfermeriaPanel onUtilizar={async (item, cantidad) => {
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
              <b>{indicacionesLaboratorio.length}</b>
            </header>
            {indicacionesLaboratorio.length ? (
              <ul>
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
