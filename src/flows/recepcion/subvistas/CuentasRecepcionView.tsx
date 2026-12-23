import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { SelectorMetodoPago } from "./SelectorMetodoPago";
import Icon from "../../../radius/componentes/Icono";
import { TriajeEmergenciasView } from "../../emergencias/TriajeEmergenciasView";
import type { SignoVitalConfig } from "../../triaje/ConfiguracionSignosVitalesView";
import {
  esPacienteUci,
  leerInternaciones,
  suscribirInternaciones,
} from "../../internacion/registroInternaciones";
import {
  apiEmergencias,
  cantidadFacturableEmergencia,
  importeConsumoEmergencia,
  itemSeCobraPorHora,
  type ItemEmergencia,
  nombrePaciente,
  type CuentaEmergencia,
} from "../../emergencias/emergenciasApi";
import "./PreinternacionesRecepcion.css";
import "./CuentasTodasView.css";

type EstadoCuenta = "Pendiente" | "Parcial" | "Al día";

type CuentaPaciente = {
  codigo: string;
  uci?: boolean;
  alta?: boolean;
  fechaAlta?: string;
  ci?: string;
  id: string;
  paciente: string;
  historia: string;
  ubicacion: string;
  ingreso: string;
  responsable: string;
  total: number;
  pagado: number;
  emergencia?: { id: string; activa: boolean; descuento: number; pagos: NonNullable<CuentaEmergencia["pagos"]> };
  estado: EstadoCuenta;
  consumos: { concepto: string; fecha: string; cantidad: number; importe: number }[];
};

// Fuente temporal: será reemplazada por los consumos de internación expuestos por la API clínica.
const cuentasIniciales: CuentaPaciente[] = [];

function codigoCuenta(prefijo: "EMG" | "INT" | "UCI", id: string) {
  const base = id.startsWith("PRE-") ? id.slice(-8) : id.slice(0, 8);
  return `${prefijo}-${base.toUpperCase()}`;
}

const idPrueba = "d5dbd64f-7e90-40b8-93f3-9fbf1d05e6b3";
function esPrueba(id: string) {
  return id === idPrueba
    && ["localhost", "127.0.0.1"].includes(window.location.hostname);
}
const catalogoPrueba = [
    { concepto: "Sala compartida · estancia diaria", fecha: "18/12/2026", cantidad: 2, precio: 180 },
    { concepto: "Valoración médica", fecha: "18/12/2026", cantidad: 1, precio: 120 },
    { concepto: "Hemograma", fecha: "18/12/2026", cantidad: 1, precio: 65 },
    { concepto: "Guantes de examen (par)", fecha: "19/12/2026", cantidad: 4, precio: 3.5 },
    { concepto: "Gasas estériles", fecha: "19/12/2026", cantidad: 3, precio: 4.5 },
    { concepto: "Servicio de alimentación", fecha: "19/12/2026", cantidad: 2, precio: 25 },
  ];
// Solo en memoria para la cuenta de demostración local.
const cargosPrueba: CuentaPaciente["consumos"] = [];
const pagosPrueba: { fecha: string; importe: number; metodo: string }[] = [];
const nuevoPago = () => ({ metodo: "Efectivo", monto: "" });
function centavos(monto: string) {
  return /^\d+([.,]\d{1,2})?$/.test(monto) ? Math.round(Number(monto.replace(",", ".")) * 100) : 0;
}
function consumosInternacion(id: string) {
  const consumos = esPrueba(id)
    ? [...catalogoPrueba.map(item => ({ ...item, importe: item.cantidad * item.precio })), ...cargosPrueba]
    : [];
  const total = consumos.reduce((suma, item) => suma + item.importe, 0);
  const pagado = esPrueba(id) ? pagosPrueba.reduce((suma, pago) => suma + Math.round(pago.importe * 100), 0) / 100 : 0;
  const estado: EstadoCuenta = !pagado ? "Pendiente" : pagado === total ? "Al día" : "Parcial";
  return { consumos, total, pagado, estado };
}

const dinero = (valor: number) =>
  `Bs ${valor.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

type OrigenCuenta = "todas" | "emergencias" | "internacion" | "tratamientos";

export function CuentasRecepcionView({
  origenInicial = "todas",
  pacienteInicial = "",
  camposConfigurados,
}: {
  origenInicial?: OrigenCuenta;
  pacienteInicial?: string;
  camposConfigurados?: SignoVitalConfig[];
}) {
  const origen = origenInicial;
  return (
    <>
      {origen === "todas" ? (
        <CuentasTodasView camposConfigurados={camposConfigurados} />
      ) : origen === "emergencias" ? (
        <TriajeEmergenciasView
          recepcion
          camposConfigurados={camposConfigurados}
        />
      ) : origen === "internacion" ? (
        <CuentasInternacionView />
      ) : (
        <CuentasTratamientosView />
      )}
    </>
  );
}

const calendarioBolivia = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/La_Paz", year: "numeric", month: "2-digit", day: "2-digit",
});
function diaCierre(valor?: string | null) {
  if (!valor) return "";
  const local = valor.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (local) return `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}`;
  if (/(Z|[+-]\d\d:?\d\d)$/.test(valor)) {
    const instante = new Date(valor);
    return Number.isNaN(instante.getTime()) ? "" : calendarioBolivia.format(instante);
  }
  return valor.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? "";
}

function CuentasTodasView({
  camposConfigurados,
}: {
  camposConfigurados?: SignoVitalConfig[];
}) {
  const [gestion, setGestion] = useState(false);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const internaciones = useSyncExternalStore(
    suscribirInternaciones,
    leerInternaciones,
    leerInternaciones,
  );
  const [emergencias, setEmergencias] = useState<CuentaEmergencia[]>([]);
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [revisionDetalle, setRevisionDetalle] = useState(0);
  const [errorEmergencias, setErrorEmergencias] = useState("");
  const [cargandoEmergencias, setCargandoEmergencias] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<
    "Todas" | "Emergencias" | "Internaciones" | "UCI" | "Deudas" | "Cerradas"
  >("Todas");
  useEffect(() => {
    let cancelado = false;
    let temporizador = 0;
    const cargar = async () => {
      try {
        const datos = await apiEmergencias<{ cuentas: CuentaEmergencia[] }>();
        if (!cancelado) {
          setEmergencias(datos.cuentas);
          setErrorEmergencias("");
        }
      } catch (causa) {
        if (!cancelado) setErrorEmergencias((causa as Error).message);
      } finally {
        if (!cancelado) {
          setCargandoEmergencias(false);
          temporizador = window.setTimeout(() => void cargar(), 5000);
        }
      }
    };
    void cargar();
    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
    };
  }, []);
  const cuentas = useMemo(() => {
    const deEmergencias = emergencias.map((cuenta) => {
      const ahora = Date.now();
      const consumos = cuenta.consumos.map(c => ({
        concepto: c.nombre + (c.porHora ? " (horas)" : ""),
        fecha: new Date(c.inicio || cuenta.inicio).toLocaleDateString("es-BO"),
        cantidad: cantidadFacturableEmergencia(c, ahora),
        importe: importeConsumoEmergencia(c, ahora),
      }));
      const total = consumos.reduce((s, c) => s + Math.round(c.importe * 100), 0) / 100;
      const pagos = cuenta.pagos ?? [];
      const pagado = cuenta.resumenCobro?.pagado ?? pagos.reduce((s, p) => s + Number(p.importe), 0);
      const descuento = cuenta.resumenCobro?.descuento ?? pagos.reduce((s, p) => s + Number(p.descuento || 0), 0);
      const saldo = Math.max(0, Math.round((total - pagado - descuento) * 100) / 100);
      const id = codigoCuenta("EMG", cuenta.id);
      const paciente = nombrePaciente(cuenta);
      const documento = cuenta.identidad?.documento || "Sin documento";
      const estado: EstadoCuenta = (total || pagado) && !saldo ? "Al día" : pagado ? "Parcial" : "Pendiente";
      const detalle: CuentaPaciente = {
        id: cuenta.id, codigo: id, paciente, historia: "Cuenta de emergencias",
        ubicacion: [cuenta.cubiculo, documento === "Sin documento" ? documento : "CI " + documento,
          cuenta.fin ? "Atención finalizada" : "En atención"].filter(Boolean).join(" · "),
        ingreso: cuenta.inicio, responsable: "", total, pagado, estado, consumos,
        emergencia: { id: cuenta.id, activa: !cuenta.fin, descuento, pagos },
      };
      return {
        id, paciente, documento, detalle, clave: cuenta.id,
        origen: "Emergencias",
        fecha: cuenta.inicio,
        cierre: diaCierre(cuenta.fin),
        saldo,
        total,
        estado: cuenta.fin ? "Cerrada" : estado,
        emergenciaActiva: !cuenta.fin,
        destino: "emergencias" as const,
      };
    });
    const deInternacion = [
      ...cuentasIniciales,
      ...internaciones
        .filter(item => item.estado === "confirmada" || item.estado === "alta")
        .map((item): CuentaPaciente => ({
          alta: item.estado === "alta",
          uci: esPacienteUci(item),
          fechaAlta: item.fechaAlta,
          ci: item.ci,
          id: `CTA-${item.id}`,
          codigo: codigoCuenta(esPacienteUci(item) ? "UCI" : "INT", item.id),
          paciente: item.paciente,
          historia: esPacienteUci(item) ? "Cuenta de UCI" : "Cuenta de internación",
          ubicacion: [item.sala && `Sala ${item.sala}`, item.cama && `Cama ${item.cama}`, item.tipoSala].filter(Boolean).join(" · "),
          ingreso: item.fecha,
          responsable: "Por registrar",
          ...consumosInternacion(item.id),
        })),
    ].map((cuenta) => ({
      id: cuenta.codigo,
      paciente: cuenta.paciente,
      documento: cuenta.ci || cuenta.historia,
      origen: cuenta.uci ? "UCI" : "Internación",
      fecha: cuenta.ingreso,
      cierre: diaCierre(cuenta.fechaAlta),
      saldo: cuenta.total - cuenta.pagado,
      total: cuenta.total,
      estado: cuenta.alta ? "Cerrada" : cuenta.estado,
      destino: "internacion" as const,
      clave: cuenta.id,
      detalle: cuenta,
    }));
    return [...deEmergencias, ...deInternacion];
  }, [emergencias, internaciones, revisionDetalle]);
  const seleccion = cuentas.find(c => c.clave === detalleId);
  if (gestion && seleccion?.destino === "emergencias") {
    return <section className="cuenta-contable-detalle">
      <header><button type="button" onClick={() => setGestion(false)}><Icon name="chevronLeft" size={16} /> Volver al detalle</button></header>
      <TriajeEmergenciasView recepcion cuentaInicial={seleccion.clave} camposConfigurados={camposConfigurados} />
    </section>;
  }
  if (seleccion) {
    return (
      <DetalleCuentaContable
        cuenta={seleccion.detalle}
        key={seleccion.clave}
        guardarEmergencia={actual => setEmergencias(prev => prev.map(c => c.id === actual.id ? actual : c))}
        onGestionar={() => setGestion(true)}
        actualizar={() => setRevisionDetalle(v => v + 1)}
        onVolver={() => setDetalleId(null)}
      />
    );
  }
  const historial = filtro === "Cerradas";
  const periodoInvalido = !!desde && !!hasta && desde > hasta;
  const base = cuentas.filter(c => historial ? c.estado === "Cerrada" : filtro === "Deudas" || c.estado !== "Cerrada");
  const visibles = base.filter((cuenta) => {
    const texto =
      `${cuenta.id} ${cuenta.clave} ${cuenta.paciente} ${cuenta.documento} ${cuenta.origen}`.toLocaleLowerCase();
    const coincide =
      !busqueda.trim() || texto.includes(busqueda.trim().toLocaleLowerCase());
    const filtroActivo =
      filtro === "Todas" ||
      (filtro === "Emergencias" && cuenta.origen === "Emergencias" && "emergenciaActiva" in cuenta && cuenta.emergenciaActiva) ||
      (filtro === "Internaciones" && cuenta.origen === "Internación") ||
      (filtro === "UCI" && cuenta.origen === "UCI") ||
      (filtro === "Deudas" && cuenta.saldo > 0) ||
      (historial && ((!desde && !hasta) || (!!cuenta.cierre &&
        (!desde || cuenta.cierre >= desde) && (!hasta || cuenta.cierre <= hasta))));
    return coincide && filtroActivo;
  });
  if (historial) visibles.sort((a, b) => b.cierre.localeCompare(a.cierre));
  const gruposPorServicio =
    filtro === "Todas"
      ? Array.from(
          visibles.reduce((grupos, cuenta) => {
            const grupo = grupos.get(cuenta.origen) || [];
            grupo.push(cuenta);
            grupos.set(cuenta.origen, grupo);
            return grupos;
          }, new Map<string, typeof visibles>()),
        )
      : [];
  const filaCuenta = (cuenta: (typeof visibles)[number]) => (
    <article key={cuenta.clave}>
      <strong>{cuenta.id}</strong>
      <strong>{cuenta.paciente}</strong>
      <span>{cuenta.documento}</span>
      <span>{cuenta.origen}</span>
      <span>{historial ? cuenta.cierre.split("-").reverse().join("/") || "Sin fecha"
        : cuenta.destino === "internacion" ? cuenta.fecha : new Date(cuenta.fecha).toLocaleDateString("es-BO")}</span>
      <b>{cuenta.detalle.emergencia && cuenta.detalle.pagado + cuenta.detalle.emergencia.descuento > cuenta.total
        ? `A favor: ${dinero(cuenta.detalle.pagado + cuenta.detalle.emergencia.descuento - cuenta.total)}`
        : dinero(cuenta.saldo)}</b>
      <em className={cuenta.estado.toLocaleLowerCase().replace(" ", "-")}>
        {cuenta.estado}
      </em>
      <span>{dinero(cuenta.total)}</span>
      <button type="button" onClick={() => { setGestion(false); setDetalleId(cuenta.clave); }}>
        <Icon name="eye" size={15} /> Ver
      </button>
    </article>
  );
  return (
    <section className="cuentas-todas" aria-label="Todas las cuentas">
      <div className="cuentas-todas-herramientas">
        <label>
          <Icon name="search" size={17} />
          <input
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por paciente, CI o número de cuenta"
          />
        </label>
      </div>
      <div className="cuentas-todas-control">
        <nav>
          {(
            [
              "Todas",
              "Emergencias",
              "Internaciones",
              "UCI",
              "Deudas",
              "Cerradas",
            ] as const
          ).map((item) => (
            <button
              type="button"
              key={item}
              title={item === "UCI" ? "Unidad de Cuidados Intensivos" : undefined}
              aria-pressed={filtro === item}
              className={filtro === item ? "activo" : ""}
              onClick={() => setFiltro(item)}
            >
              {item}
            </button>
          ))}
        </nav>
        <small>
          {visibles.length} de {base.length} cuentas
        </small>
      </div>
      {historial && <section className="cuentas-periodo" aria-label="Historial de cuentas cerradas">
        <h3><Icon name="calendar" size={18} /> Historial de cuentas cerradas</h3>
        <label>Desde<input type="date" value={desde} max={hasta || undefined} onChange={e => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} min={desde || undefined} onChange={e => setHasta(e.target.value)} /></label>
        <button type="button" disabled={!desde && !hasta} onClick={() => { setDesde(""); setHasta(""); }}>Limpiar fechas</button>
        {periodoInvalido && <span role="alert">La fecha inicial debe ser anterior o igual a la final.</span>}
      </section>}
      <div className="cuentas-todas-tabla">
        <div className="cuentas-todas-cabecera">
          <span>Cuenta</span>
          <span>Paciente</span>
          <span>CI / H.C.</span>
          <span>Origen</span>
          <span>{historial ? "Fecha de cierre" : "Fecha"}</span>
          <span>Saldo pendiente</span>
          <span>Estado</span>
          <span>Total</span>
          <span>Acciones</span>
        </div>
        {gruposPorServicio.length
          ? gruposPorServicio.map(([servicio, cuentasServicio]) => (
              <section className="cuentas-todas-grupo" key={servicio}>
                <header>
                  <strong>{servicio}</strong>
                  <span>
                    {cuentasServicio.length}{" "}
                    {cuentasServicio.length === 1 ? "cuenta" : "cuentas"}
                  </span>
                </header>
                {cuentasServicio.map(filaCuenta)}
              </section>
            ))
          : visibles.map(filaCuenta)}
        {errorEmergencias && (historial || filtro === "Emergencias") && (
          <p role="alert">{errorEmergencias}</p>
        )}
        {!visibles.length && !errorEmergencias && cargandoEmergencias && (historial || filtro === "Emergencias") && (
          <p>Cargando cuentas…</p>
        )}
        {!visibles.length && !errorEmergencias && !cargandoEmergencias && !periodoInvalido && (
          <p>{historial ? "No se encontraron cuentas cerradas con esos criterios." : "No se encontraron cuentas con esos criterios."}</p>
        )}
      </div>
    </section>
  );
}

function CuentasTratamientosView() {
  return (
    <section
      className="cuentas-tratamientos"
      aria-label="Cuentas de procedimientos y tratamientos"
    >
      <span>RECEPCIÓN · CUENTAS</span>
      <h2>Procedimientos y tratamientos</h2>
    </section>
  );
}

function CuentasInternacionView() {
  const [revision, setRevision] = useState(0);
  const [cuentaModal, setCuentaModal] = useState<CuentaPaciente | null>(null);
  const internaciones = useSyncExternalStore(
    suscribirInternaciones,
    leerInternaciones,
    leerInternaciones,
  );
  const preinternaciones = internaciones.filter(
    (internacion) => internacion.estado === "preinternacion",
  );
  const cuentasConInternacion = useMemo(
    () => [
      ...cuentasIniciales,
      ...internaciones
        .filter((internacion) => internacion.estado === "confirmada")
        .map((internacion): CuentaPaciente => ({
          id: `CTA-${internacion.id}`,
          codigo: codigoCuenta(esPacienteUci(internacion) ? "UCI" : "INT", internacion.id),
          paciente: internacion.paciente,
          historia: esPacienteUci(internacion) ? "Cuenta de UCI" : "Cuenta de internación",
          ubicacion: `Sala ${internacion.sala} · Cama ${internacion.cama} · ${internacion.tipoSala}`,
          ingreso: internacion.fecha,
          responsable: "Por registrar",
          ...consumosInternacion(internacion.id),
        })),
    ],
    [internaciones, revision],
  );
  const cuentas = cuentasConInternacion;
  const pendiente = cuentasConInternacion.reduce(
    (total, cuenta) => total + cuenta.total - cuenta.pagado,
    0,
  );
  const parcial = cuentasConInternacion.filter(
    (cuenta) => cuenta.estado === "Parcial",
  ).length;

  if (Boolean(cuentaModal))
    return (
      <DetalleCuentaContable
        cuenta={cuentas.find(c => c.id === cuentaModal!.id) ?? cuentaModal!}
        actualizar={() => setRevision(v => v + 1)}
        onVolver={() => setCuentaModal(null)}
      />
    );

  return (
    <section
      className="cuentas-recepcion"
      aria-label="Cuentas de pacientes internados"
    >
      <div className="cuentas-superficie">
        <div className="cuentas-kpis-clinica">
          <article>
            <span className="cuenta-icono azul">
              <Icon name="fileText" size={18} />
            </span>
            <div>
              <small>Cuentas activas</small>
              <strong>{cuentasConInternacion.length}</strong>
            </div>
          </article>
          <article>
            <span className="cuenta-icono naranja">
              <Icon name="audit" size={18} />
            </span>
            <div>
              <small>Saldo pendiente</small>
              <strong>{dinero(pendiente)}</strong>
            </div>
          </article>
          <article>
            <span className="cuenta-icono verde">
              <Icon name="check" size={18} />
            </span>
            <div>
              <small>Al día</small>
              <strong>
                {
                  cuentasConInternacion.filter(
                    (cuenta) => cuenta.estado === "Al día",
                  ).length
                }
              </strong>
            </div>
          </article>
          <article>
            <span className="cuenta-icono violeta">
              <Icon name="patient" size={18} />
            </span>
            <div>
              <small>Pagos parciales</small>
              <strong>{parcial}</strong>
            </div>
          </article>
        </div>

        {preinternaciones.length > 0 && (
          <section
            className="cuentas-preinternaciones"
            aria-label="Preinternaciones pendientes"
          >
            <div>
              <strong>Preinternaciones pendientes</strong>
              <small>
                Estas órdenes médicas aún no generan cuenta. La cuenta se abrirá
                cuando Enfermería asigne sala y cama.
              </small>
            </div>
            {preinternaciones.map((internacion) => (
              <article key={internacion.id}>
                <Icon name="patient" size={16} />
                <span>
                  <b>{internacion.paciente}</b>
                  <small>
                    CI {internacion.ci} · Orden de {internacion.medico}
                  </small>
                </span>
                <em>Sin cuenta</em>
              </article>
            ))}
          </section>
        )}

        <div className="cuentas-contenido">
          <section className="panel cuentas-listado">
            <div className="cuentas-tabla-wrap">
              <table className="cuentas-tabla">
                <caption className="cuentas-tabla-descripcion">
                  Cuentas de pacientes internados
                </caption>
                <colgroup>
                  <col className="col-paciente" />
                  <col className="col-ubicacion" />
                  <col className="col-ingreso" />
                  <col className="col-monto" />
                  <col className="col-monto" />
                  <col className="col-acciones" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Paciente</th>
                    <th scope="col">Ubicación</th>
                    <th scope="col">Ingreso</th>
                    <th scope="col" className="cuentas-monto">
                      Total
                    </th>
                    <th scope="col" className="cuentas-monto">
                      Saldo
                    </th>
                    <th scope="col" className="cuentas-acciones">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cuentas.map((cuenta) => (
                    <tr key={cuenta.id}>
                      <td className="cuenta-paciente">
                        <strong>{cuenta.paciente}</strong>
                        <small>
                          {cuenta.historia} · {cuenta.codigo}
                        </small>
                      </td>
                      <td className="cuenta-ubicacion">{cuenta.ubicacion}</td>
                      <td className="cuenta-ingreso">{cuenta.ingreso}</td>
                      <td className="cuentas-monto">{dinero(cuenta.total)}</td>
                      <td className="cuentas-monto cuenta-saldo">
                        <b>{dinero(cuenta.total - cuenta.pagado)}</b>
                      </td>
                      <td className="cuentas-acciones">
                        <button
                          type="button"
                          onClick={() => setCuentaModal(cuenta)}
                          aria-label={`Ver detalle de la cuenta de ${cuenta.paciente}`}
                        >
                          <Icon name="eye" size={14} />
                          Ver detalle
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {cuentas.length === 0 && (
                <div className="cuentas-vacio">
                  <Icon name="search" size={20} />
                  <strong>No encontramos cuentas</strong>
                  <small>Aún no hay cuentas de internación.</small>
                </div>
              )}
            </div>
          </section>

          {cuentaModal && (
            <div
              className="cuenta-modal-fondo"
              role="presentation"
              onMouseDown={() => setCuentaModal(null)}
            >
              <aside
                className="panel cuenta-detalle-clinica"
                role="dialog"
                aria-modal="true"
                aria-label="Detalle de cuenta"
                onMouseDown={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="cuenta-modal-cerrar"
                  onClick={() => setCuentaModal(null)}
                  aria-label="Cerrar detalle de cuenta"
                >
                  <Icon name="close" size={18} />
                </button>
                {cuentaModal ? (
                  <>
                    <div className="panel-cabecera">
                      <div>
                        <span>DETALLE DE CUENTA</span>
                        <h3>{cuentaModal.codigo}</h3>
                      </div>
                      <em
                        className={`estado-cuenta ${cuentaModal.estado.toLocaleLowerCase().replace(" ", "-")}`}
                      >
                        {cuentaModal.estado}
                      </em>
                    </div>
                    <div className="cuenta-paciente-resumen">
                      <span>
                        <Icon name="patient" size={17} />
                      </span>
                      <div>
                        <strong>{cuentaModal.paciente}</strong>
                        <small>
                          {cuentaModal.historia} · Responsable:{" "}
                          {cuentaModal.responsable}
                        </small>
                        <small>{cuentaModal.ubicacion}</small>
                      </div>
                    </div>
                    <div className="cuenta-consumos">
                      <header>
                        <strong>Consumos registrados</strong>
                        <small>Origen: internación</small>
                      </header>
                      {cuentaModal.consumos.map((consumo) => (
                        <article key={consumo.concepto}>
                          <div>
                            <strong>{consumo.concepto}</strong>
                            <small>{consumo.fecha}</small>
                          </div>
                          <b>{dinero(consumo.importe)}</b>
                        </article>
                      ))}
                    </div>
                    <div className="cuenta-totales">
                      <div>
                        <span>Total consumido</span>
                        <strong>{dinero(cuentaModal.total)}</strong>
                      </div>
                      <div>
                        <span>Adelantos aplicados</span>
                        <strong className="pagado">
                          − {dinero(cuentaModal.pagado)}
                        </strong>
                      </div>
                      <div className="saldo">
                        <span>Saldo pendiente</span>
                        <strong>
                          {dinero(cuentaModal.total - cuentaModal.pagado)}
                        </strong>
                      </div>
                    </div>
                    <div className="cuenta-adelantos">
                      <span>Adelantos de pago registrados</span>
                      <strong>
                        {cuentaModal.pagado > 0
                          ? dinero(cuentaModal.pagado)
                          : "Sin adelantos"}
                      </strong>
                    </div>
                    <small className="cuenta-pie">
                      La sincronización con Contabilidad se habilitará desde la
                      API de consumos.
                    </small>
                  </>
                ) : (
                  <div className="cuentas-vacio">
                    <Icon name="fileText" size={24} />
                    <strong>Selecciona una cuenta</strong>
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function DetalleCuentaContable({
  cuenta,
  guardarEmergencia,
  onGestionar,
  onVolver,
  actualizar,
}: {
  cuenta: CuentaPaciente;
  guardarEmergencia?: (actual: CuentaEmergencia) => void;
  onGestionar?: () => void;
  onVolver: () => void;
  actualizar: () => void;
}) {
  const emergencia = cuenta.emergencia;
  const neto = Math.round((cuenta.total - cuenta.pagado - (emergencia?.descuento ?? 0)) * 100);
  const favor = Math.max(0, -neto) / 100;
  const [anticipo, setAnticipo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [operacion, setOperacion] = useState({ firma: "", id: "" });
  const [items, setItems] = useState<ItemEmergencia[]>([]);
  const [errorCatalogo, setErrorCatalogo] = useState("");
  useEffect(() => {
    if (!emergencia?.activa) return;
    let activo = true;
    apiEmergencias<ItemEmergencia[]>("/catalogo").then(datos => {
      if (activo) setItems(datos.filter(i => !itemSeCobraPorHora(i) && i.tipoServicio?.trim().toUpperCase() !== "PROCEDIMIENTOS"));
    }).catch(e => { if (activo) setErrorCatalogo(e.message); });
    return () => { activo = false; };
  }, [emergencia?.activa, emergencia?.id]);
  const catalogo = useMemo(() => emergencia
    ? items.map(i => ({ itemId: String(i.id), concepto: `${i.nombre} · ${i.codigo || i.id}`, precio: Number(i.precio) }))
    : catalogoPrueba.map(i => ({ ...i, itemId: i.concepto })), [items, emergencia?.id]);
  const saldo = Math.max(0, Math.round((cuenta.total - cuenta.pagado - (emergencia?.descuento ?? 0)) * 100) / 100);
  const demo = cuenta.id === "CTA-" + idPrueba && esPrueba(idPrueba);
  const [cobrar, setCobrar] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const [indice, setIndice] = useState(-1);
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const termino = normalizar(busqueda.trim());
  const sugerencias = termino ? catalogo.filter(item => normalizar(item.concepto).includes(termino)).slice(0, 8) : [];
  function cambiarCantidad(itemId: string, cantidad: number) {
    if (!Number.isInteger(cantidad) || cantidad < 0 || cantidad > 100000) return;
    setCantidades(prev => ({ ...prev, [itemId]: cantidad }));
    setAviso("");
  }
  function agregar(itemId: string) {
    cambiarCantidad(itemId, (cantidades[itemId] || 0) + 1);
    setBusqueda("");
    setIndice(-1);
    setAviso("");
  }
  const [pagos, setPagos] = useState([nuevoPago()]);
  const [aviso, setAviso] = useState("");
  const suma = pagos.reduce((s, p) => s + centavos(p.monto), 0);
  const limite = Math.round(saldo * 100);
  const valido = pagos.every(p => centavos(p.monto) > 0 && centavos(p.monto) <= 9999999900) && (anticipo || suma <= limite);
  const restante = limite - suma + centavos(pagos[pagos.length - 1].monto);
  function editarPago(indice: number, cambio: Partial<ReturnType<typeof nuevoPago>>) {
    setPagos(prev => prev.map((p, i) => i === indice ? { ...p, ...cambio } : p));
    setAviso("");
  }
  const seleccion = catalogo.map(item => ({ ...item, cantidad: cantidades[item.itemId] || 0 }))
    .filter(item => item.cantidad > 0);
  const total = seleccion.reduce((s, item) => s + item.cantidad * item.precio, 0);
  async function confirmar() {
    if (emergencia) {
      if (guardando || !emergencia.activa || !guardarEmergencia || (cobrar ? !valido : !seleccion.length)) return;
      const datos = cobrar
        ? { anticipo, pagos: pagos.map(p => ({ metodo: p.metodo, monto: centavos(p.monto) / 100 })) }
        : { items: seleccion.map(({ itemId, cantidad, precio }) => ({ itemId, cantidad, precio })) };
      const firma = JSON.stringify(datos);
      const id = operacion.firma === firma ? operacion.id : crypto.randomUUID();
      setOperacion({ firma, id });
      setGuardando(true);
      setAviso("");
      try {
        const actual = await apiEmergencias<CuentaEmergencia>(`/${emergencia.id}/${cobrar ? "pagos" : "cargos-recepcion"}`, { id, ...datos });
        guardarEmergencia(actual);
        setOperacion({ firma: "", id: "" });
        if (cobrar) { setPagos([nuevoPago()]); setAnticipo(false); }
        else { setCantidades({}); setBusqueda(""); }
        setAviso(cobrar ? anticipo ? "Anticipo registrado." : "Pago registrado." : "Consumos registrados.");
      } catch (error) {
        setAviso(error instanceof Error ? error.message : "Verifica la cuenta antes de reintentar.");
      } finally { setGuardando(false); }
      return;
    }
    if (!demo) return;
    const fecha = new Date().toLocaleDateString("es-BO");
    if (cobrar) {
      const actual = consumosInternacion(idPrueba);
      if (!valido || suma > Math.round((actual.total - actual.pagado) * 100)) return;
      pagosPrueba.push(...pagos.map(p => ({ fecha, metodo: p.metodo, importe: centavos(p.monto) / 100 })));
      setPagos([nuevoPago()]);
    } else {
      if (!total) return;
      cargosPrueba.push(...seleccion.map(({ concepto, cantidad, precio }) =>
        ({ concepto, cantidad, fecha, importe: precio * cantidad })));
      setCantidades({});
      setBusqueda("");
    }
    setAviso(cobrar ? "Pago simulado registrado." : "Consumos de prueba agregados.");
    actualizar();
  }
  return (
    <section
      className="cuenta-contable-detalle"
      aria-label={`Detalle de la cuenta ${cuenta.codigo}`}
    >
      <header>
        <button type="button" onClick={onVolver}>
          <Icon name="chevronLeft" size={16} /> Volver a cuentas
        </button>
        <div className="cuenta-resumen">
          <span className="cuenta-resumen-icono" aria-hidden="true"><Icon name="patient" size={30} /></span>
          <div className="cuenta-identidad">
            <div className="cuenta-referencia">
              <strong>{cuenta.historia}</strong>
              <span>{cuenta.codigo}</span>
            </div>
            <h2>{cuenta.paciente}</h2>
            <div className="cuenta-resumen-ubicacion">
              <Icon name={emergencia ? "monitorVitals" : "bed"} size={17} />
              {cuenta.ubicacion}
            </div>
          </div>
          <div className="cuenta-resumen-saldo">
            <span><Icon name="cash" size={16} /> {favor ? "Saldo a favor" : "Saldo pendiente"}</span>
            <strong>{dinero(favor || saldo)}</strong>
          </div>
        </div>
      </header>
      <div className="cuenta-contable-cuerpo">
        <section className="cuenta-contable-consumos">
          <header>
            <div>
              <span>CONSUMOS REGISTRADOS</span>
              <h3>Detalle de la cuenta</h3>
            </div>
            <b>
              {cuenta.consumos.length}{" "}
              {cuenta.consumos.length === 1 ? "ítem" : "ítems"}
            </b>
          </header>
          <div className="cuenta-contable-tabla">
            <div>
              <span>Concepto</span>
              <span>Fecha</span>
              <span>Cant.</span>
              <span>Importe</span>
            </div>
            {cuenta.consumos.length ? (
              cuenta.consumos.map((consumo, indice) => (
                <article key={`${consumo.concepto}-${indice}`}>
                  <strong>{consumo.concepto}</strong>
                  <span>{consumo.fecha}</span>
                  <span>{consumo.cantidad}</span>
                  <b>{dinero(consumo.importe)}</b>
                </article>
              ))
            ) : (
              <p>Esta cuenta todavía no tiene consumos registrados.</p>
            )}
            <footer>
              <strong>Total registrado</strong>
              <b>{dinero(cuenta.total)}</b>
            </footer>
          </div>
        </section>
        <aside className="cuenta-contable-operacion" aria-busy={guardando} inert={guardando || undefined}>
          {emergencia && <button type="button" disabled={guardando} className="cuenta-completar" onClick={onGestionar}>Ver atención de emergencias</button>}
          {cuenta.alta || (emergencia && !emergencia.activa) ? <p>Atención finalizada.</p> : <>
          <nav aria-label="Operación de cuenta">
            <button type="button" aria-pressed={!cobrar} className={!cobrar ? "activo" : ""}
              onClick={() => { setCobrar(false); setAviso(""); }}>
              <Icon name="plus" size={15} /> Cargar
            </button>
            <button type="button" aria-pressed={cobrar} className={cobrar ? "activo" : ""}
              onClick={() => { setCobrar(true); if (emergencia && !saldo) setAnticipo(true); setAviso(""); }}>
              <Icon name="audit" size={15} /> {emergencia ? "Pagos y anticipos" : "Cobrar"}
            </button>
          </nav>
          {!demo && !emergencia ? <small>{cobrar ? "Cobros" : "Cargos"} de internación pendientes de integración con caja.</small> : <>
            {cobrar ? <>
              <section className="cuenta-cobro-balance" aria-label="Estado de la cuenta">
                <p className="cuenta-cobro-pendiente"><Icon name="cash" size={19} /> {favor ? "Saldo a favor" : "Saldo pendiente"} <strong>{dinero(favor || saldo)}</strong></p>
                <progress aria-label="Proporción pagada" value={cuenta.pagado} max={cuenta.total || 1} />
                <div><span>Pagado {dinero(cuenta.pagado)}</span><span>Total {dinero(cuenta.total)}</span></div>
              </section>
              {emergencia && <label>Tipo de registro
                <select value={anticipo ? "anticipo" : "pago"} onChange={e => { setAnticipo(e.target.value === "anticipo"); setAviso(""); }}>
                    <option value="pago" disabled={!saldo}>Pago de la deuda</option>
                  <option value="anticipo">Anticipo / saldo a favor</option>
                </select>
              </label>}
              {anticipo && <small>El anticipo cubre primero la deuda. El excedente queda disponible para próximos consumos de esta cuenta.</small>}
              <fieldset className="cuenta-metodos" aria-label="Métodos de pago" disabled={(!saldo && !anticipo) || guardando}>
                <div className="cuenta-pago-fila"><strong>Método de pago</strong><strong>Monto (Bs)</strong></div>
                {pagos.map((p, i) => (
                  <div className="cuenta-pago-fila" key={i}>
                    <SelectorMetodoPago valor={p.metodo} onChange={metodo => editarPago(i, { metodo })} />
                    <input inputMode="decimal" placeholder="0,00" value={p.monto}
                      aria-label={`Monto en bolivianos: ${p.metodo}`}
                      onChange={e => editarPago(i, { monto: e.target.value })} />
                    {pagos.length > 1 && <button type="button" aria-label={`Eliminar pago por ${p.metodo}`}
                      onClick={() => { setPagos(prev => prev.filter((_, j) => j !== i)); setAviso(""); }}>×</button>}
                  </div>
                ))}
                <div className="cuenta-cobro-atajos">
                  <button type="button" className="cuenta-completar" disabled={pagos.length >= 10}
                    onClick={() => { setPagos(prev => [...prev, nuevoPago()]); setAviso(""); }}>
                    <Icon name="plus" size={15} /> Agregar método
                  </button>
                  <button type="button" className="cuenta-completar" disabled={restante <= 0}
                    onClick={() => editarPago(pagos.length - 1, { monto: (restante / 100).toFixed(2) })}>
                    <Icon name="check" size={15} /> {pagos.length === 1 ? "Usar saldo completo" : "Completar último monto"}
                  </button>
                </div>
              </fieldset>
              {suma > limite && !anticipo ? <small role="alert">La suma supera el saldo pendiente.</small>
                : pagos.some(p => p.monto && !centavos(p.monto)) && <small role="alert">Usa montos positivos con máximo dos decimales.</small>}
              <dl className="cuenta-cobro-totales" aria-live="polite">
                <div><dt>{anticipo ? "Anticipo" : "Total a cobrar"}</dt><dd>{dinero(suma / 100)}</dd></div>
                <div><dt>{neto < (valido ? suma : 0) ? "Saldo a favor" : "Saldo después del pago"}</dt><dd>{dinero(Math.abs(neto - (valido ? suma : 0)) / 100)}</dd></div>
              </dl>
            </> : <>
              {errorCatalogo && <small role="alert">{errorCatalogo}</small>}
              <div className="buscador-consumo">
                <Icon name="search" size={18} />
                <input id="buscar-consumo" type="search" aria-label="Buscar producto, insumo o servicio" placeholder="Escribe para buscar…" value={busqueda}
                  autoComplete="off" role="combobox" aria-autocomplete="list"
                  aria-controls="opciones-consumo" aria-expanded={indice >= 0 && !!termino}
                  aria-activedescendant={sugerencias[indice] ? `consumo-${indice}` : undefined}
                  onChange={e => { setBusqueda(e.target.value); setIndice(0); }}
                  onFocus={() => setIndice(0)} onBlur={() => setIndice(-1)}
                  onKeyDown={e => {
                    if (e.key === "Escape") { e.preventDefault(); setIndice(-1); }
                    if (!sugerencias.length) return;
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      const n = sugerencias.length;
                      setIndice(e.key === "ArrowDown" ? (indice + 1) % n : indice <= 0 ? n - 1 : indice - 1);
                    }
                    if (e.key === "Enter" && sugerencias[indice]) {
                      e.preventDefault();
                      agregar(sugerencias[indice].itemId);
                    }
                  }} />
                <ul id="opciones-consumo" role="listbox" aria-label="Sugerencias" hidden={indice < 0 || !termino}>
                  {sugerencias.map((item, i) => (
                    <li key={item.itemId} id={`consumo-${i}`} role="option" aria-selected={indice === i}
                      onMouseDown={e => e.preventDefault()} onClick={() => agregar(item.itemId)}>
                      <span>{item.concepto}</span><strong>{dinero(item.precio)}</strong>
                    </li>
                  ))}
                  {!sugerencias.length && <li role="option" aria-disabled="true">Sin coincidencias</li>}
                </ul>
              </div>
              <section className="consumos-seleccionados">
                <header><strong>Consumos por cargar</strong><small>{seleccion.length} {seleccion.length === 1 ? "ítem" : "ítems"}</small></header>
                {!seleccion.length && <p>Busca y selecciona un concepto.</p>}
                {seleccion.length > 0 && <div className="consumos-pendientes consumos-lista" role="list" aria-label="Consumos por cargar">
                    {seleccion.map(({ itemId, concepto, cantidad, precio }) => (
                      <article className="consumo-seleccionado" key={itemId} role="listitem">
                        <div className="consumo-identidad"><span><Icon name="fileText" size={18} /></span><div><strong>{concepto}</strong><small>{dinero(precio)} por unidad</small></div></div>
                        <button className="consumo-quitar" type="button" aria-label={`Quitar ${concepto}`} title="Quitar consumo"
                          onClick={() => cambiarCantidad(itemId, 0)}><Icon name="trash" size={16} /></button>
                        <div className="consumo-unidades"><span>Cantidad</span><div className="consumo-cantidad">
                          <button type="button" aria-label={`Reducir cantidad de ${concepto}`} disabled={cantidad === 1}
                            onClick={() => cambiarCantidad(itemId, cantidad - 1)}>−</button>
                          <input type="text" inputMode="numeric" pattern="[0-9]*" value={cantidad}
                            aria-label={`Cantidad de ${concepto}`} onFocus={e => e.currentTarget.select()}
                            onChange={e => {
                              const valor = e.target.value;
                              if (/^\d+$/.test(valor) && Number(valor) > 0) cambiarCantidad(itemId, Number(valor));
                            }} />
                          <button type="button" aria-label={`Aumentar cantidad de ${concepto}`} disabled={cantidad >= 100000}
                            onClick={() => cambiarCantidad(itemId, cantidad + 1)}>+</button>
                        </div></div>
                        <div className="consumo-importe"><span>Importe</span><strong>{dinero(cantidad * precio)}</strong></div>
                      </article>
                    ))}
                </div>}
              </section>
              <b>Total por cargar <strong>{dinero(total)}</strong></b>
            </>}
            <div className={cobrar ? "cuenta-cobro-acciones" : undefined}>
              <button disabled={guardando || (cobrar ? !valido : !seleccion.length)} type="button" onClick={confirmar}>
                {cobrar && <Icon name="audit" size={17} />}
                {guardando ? "Guardando…" : !cobrar ? "Cargar" : demo ? "Simular cobro" : anticipo ? "Registrar anticipo" : "Registrar pago"}
              </button>
              <button type="button" onClick={() => {
                setAviso("");
                if (cobrar) setPagos([nuevoPago()]);
                else { setCantidades({}); setBusqueda(""); }
              }}>Cancelar</button>
            </div>
            <small role="status">{aviso}</small>
          </>}
          </>}
          {emergencia ? <footer>
            <h4><Icon name="fileText" size={16} /> Historial de pagos <span>{emergencia.pagos.length}</span></h4>
            {emergencia.descuento > 0 && <p>Descuentos: {dinero(emergencia.descuento)}</p>}
            {!emergencia.pagos.length && <p>Sin pagos registrados en esta cuenta.</p>}
            {emergencia.pagos.map(p => <p className="cuenta-cobro-movimiento" key={p.id}>
              <span>{p.anticipo ? "Anticipo" : "Pago"} · {p.metodos?.map(m => m.metodo).join(" + ")} <small>{new Date(p.fecha).toLocaleDateString("es-BO")}</small></span>
              <strong>{dinero(p.importe)}</strong>
            </p>)}
          </footer> : demo && (
            <footer>
              <h4><Icon name="fileText" size={16} /> Historial de pagos <span>{pagosPrueba.length}</span></h4>
              {!pagosPrueba.length && <p>Sin pagos registrados en esta cuenta.</p>}
              {pagosPrueba.map((pago, i) => <p className="cuenta-cobro-movimiento" key={i}><span>{pago.metodo} <small>{pago.fecha}</small></span><strong>{dinero(pago.importe)}</strong></p>)}
            </footer>
          )}
        </aside>
      </div>
    </section>
  );
}
