import { crearReporteVentasHospital } from "../../utils/crearReporteVentasHospital";
import {
  useRef, useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import "./ReportesFarmaciaView.css";

type DetalleVenta = {
  id: string;
  codigo_item: string | null;
  nombre_item: string;
  cantidad: string | number;
  total: string | number;
};
type Venta = {
  id: string;
  codigo: string;
  cobrada_en: string;
  descuento: string | number;
  cobros: { efectivo: number; qr: number; otros: number } | null;
  total: string | number;
  observaciones: string | null;
  cliente: { nombre_razon_social: string } | null;
  detalles: DetalleVenta[];
};
type TipoReporte = "todos" | "ventas" | "descargos";
type FilaDescargo = { id: string; fecha: string; nombre: string; codigo: string; cantidad: string; paciente: string; responsable: string; origen: "solicitud" | "historico" };
type Periodo = "hoy" | "semana" | "mes" | "personalizado";

const fechaLocal = (fecha: Date) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;
const fechaDeRegistro = (valor: string) => {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? "" : fechaLocal(fecha);
};
const moneda = (valor: number) =>
  `Bs ${valor.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const mostrarFecha = (valor: string) => {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? "Sin fecha"
    : fecha.toLocaleString("es-BO", { dateStyle: "short", timeStyle: "short" });
};
const moverFecha = (valor: string, dias: number) => {
  const fecha = new Date(`${valor}T12:00:00`);
  fecha.setDate(fecha.getDate() + dias);
  return fechaLocal(fecha);
};
const rango = (periodo: Exclude<Periodo, "personalizado">) => {
  const hoy = new Date();
  const inicio = new Date(hoy);
  if (periodo === "semana")
    inicio.setDate(hoy.getDate() - ((hoy.getDay() + 6) % 7));
  if (periodo === "mes") inicio.setDate(1);
  return { desde: fechaLocal(inicio), hasta: fechaLocal(hoy) };
};

type FechasVenta = ReturnType<typeof rango>;

async function consultarVentas(fechas: FechasVenta, signal: AbortSignal) {
  // La venta se guarda en UTC; consultar días vecinos cubre los límites del día local.
  const parametros = new URLSearchParams({
    fecha_desde: moverFecha(fechas.desde, -1),
    fecha_hasta: moverFecha(fechas.hasta, 1),
  });
  const respuesta = await apiFetch(
    `/api/v1/farmacia/reportes/ventas?${parametros}`,
    { signal },
  );
  const resultado = (await respuesta.json()) as {
    data?: Venta[];
    message?: string;
  };
  if (!respuesta.ok)
    throw new Error(
      resultado.message || "No se pudieron consultar las ventas.",
    );

  if (!Array.isArray(resultado.data)) throw new Error("Respuesta de ventas incompleta.");
  return resultado.data.filter(venta => {
    const dia = fechaDeRegistro(venta.cobrada_en);
    return venta.observaciones === "Origen: farmacia" && dia >= fechas.desde && dia <= fechas.hasta;
  });
}

function resumenVentas(ventas: Venta[]) {
  const total = ventas.reduce((suma, venta) => suma + (Number(venta.total) || 0), 0);
  const unidades = ventas.flatMap(venta => venta.detalles)
    .reduce((suma, item) => suma + (Number(item.cantidad) || 0), 0);
  return { total, unidades };
}

function cierreFarmacia(ventas: Venta[]) {
  const suma = { efectivo: 0, qr: 0, otros: 0, sinDetalle: 0, total: 0, descuentos: 0 };
  for (const venta of ventas) {
    const neto = Math.round(Number(venta.total) * 100);
    suma.total += neto;
    suma.descuentos += Math.round(Number(venta.descuento) * 100);
    if (!venta.cobros) {
      suma.sinDetalle += neto;
      continue;
    }
    suma.efectivo += venta.cobros.efectivo;
    suma.qr += venta.cobros.qr;
    suma.otros += venta.cobros.otros;
  }
  const importe = (centavos: number) => moneda(centavos / 100);
  return [
    ["Efectivo neto", importe(suma.efectivo), "Ventas", String(ventas.length)],
    ["QR", importe(suma.qr), "Descuentos", importe(suma.descuentos)],
    ["Otros (tarjeta, transferencia y demás)", importe(suma.otros), "Promedio por venta", importe(ventas.length ? suma.total / ventas.length : 0)],
    ...(suma.sinDetalle ? [["Sin desglose verificable", importe(suma.sinDetalle), "", ""]] : []),
    ["TOTAL COBRADO", importe(suma.total), "", ""],
  ];
}

function ExportarVentas({ fechas }: { fechas: FechasVenta }) {
  const modal = useRef<HTMLDialogElement>(null);
  const solicitud = useRef<AbortController | null>(null);
  const [periodo, cambiar] = useState(fechas);
  const [ocupado, procesar] = useState(false);
  const [error, avisar] = useState("");
  useEffect(() => () => solicitud.current?.abort(), []);

  async function descargar() {
    if (ocupado) return;
    if (!periodo.desde || !periodo.hasta || periodo.desde > periodo.hasta) {
      avisar("La fecha inicial debe ser anterior o igual a la fecha final.");
      return;
    }
    const control = new AbortController();
    solicitud.current = control;
    procesar(true);
    avisar("");
    try {
      const ventas = await consultarVentas(periodo, control.signal);
      if (control.signal.aborted) return;
      const { total, unidades } = resumenVentas(ventas);
      const pdf = await crearReporteVentasHospital({
        area: "Farmacia",
        cierre: cierreFarmacia(ventas),
        titulo: "Historial de ventas de farmacia",
        ...periodo,
        resumen: `Ventas: ${ventas.length} · Cantidad vendida: ${unidades.toLocaleString("es-BO")} · Total cobrado con descuentos: ${moneda(total)}`,
        head: ["Fecha y hora", "Venta", "Cliente", "Producto / código", "Cantidad", "Importe"],
        body: ventas.flatMap(v => v.detalles.map(d => [
          mostrarFecha(v.cobrada_en), v.codigo, v.cliente?.nombre_razon_social || "Sin registro",
          [d.nombre_item, d.codigo_item].filter(Boolean).join("\n"),
          Number(d.cantidad).toLocaleString("es-BO"), moneda(Number(d.total)),
        ])),
        vacio: "No hay ventas de farmacia para este período.",
      });
      if (control.signal.aborted) return;
      pdf.save(`Ventas-farmacia-${periodo.desde}-${periodo.hasta}.pdf`);
      modal.current?.close();
    } catch (e) {
      if (!control.signal.aborted) avisar(e instanceof Error ? e.message : "No se pudo generar el PDF.");
    } finally {
      if (solicitud.current === control) procesar(false);
    }
  }

  return <>
    <button type="button" className="activo farmacia-exportar" onClick={() => {
      cambiar(fechas); avisar(""); modal.current?.showModal();
    }}><Icon name="fileText" size={17} /> Exportar reporte</button>
    <dialog className="farmacia-pdf" ref={modal} aria-labelledby="farmacia-pdf-titulo"
      onClose={() => { solicitud.current?.abort(); procesar(false); }}>
      <form onSubmit={e => { e.preventDefault(); void descargar(); }}>
        <h2 id="farmacia-pdf-titulo">Exportar ventas de farmacia</h2>
        <p>El PDF incluirá todas las ventas entre ambas fechas, sin aplicar la búsqueda del historial.</p>
        <div className="farmacia-pdf-fechas">
          {(["desde", "hasta"] as const).map(campo => (
            <label key={campo}>{campo === "desde" ? "Desde" : "Hasta"}
              <input type="date" required disabled={ocupado} value={periodo[campo]}
                onChange={e => { cambiar({ ...periodo, [campo]: e.target.value }); avisar(""); }} />
            </label>
          ))}
        </div>
        {error && <p className="farmacia-reporte-error" role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={() => modal.current?.close()}>Cancelar</button>
          <button type="submit" className="activo" disabled={ocupado}>{ocupado ? "Generando…" : "Descargar PDF"}</button>
        </footer>
      </form>
    </dialog>
  </>;
}
export function ReportesFarmaciaView({ soloVentas = false }: { soloVentas?: boolean }) {
  const [periodo, setPeriodo] = useState<Periodo>("hoy");
  const [fechas, setFechas] = useState(() => rango("hoy"));
  const [tipo, setTipo] = useState<TipoReporte>(soloVentas ? "ventas" : "todos");
  const [busqueda, setBusqueda] = useState("");
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [filasDescargo, setFilasDescargo] = useState<FilaDescargo[]>([]);
  const [errorDescargos, setErrorDescargos] = useState("");
  const [cargandoDescargos, setCargandoDescargos] = useState(false);
  const fechasValidas = Boolean(
    fechas.desde && fechas.hasta && fechas.desde <= fechas.hasta,
  );

  useEffect(() => {
    if (!fechasValidas) {
      setVentas([]);
      setCargando(false);
      return;
    }
    const controller = new AbortController();
    const cargar = async () => {
      setCargando(true);
      setError("");
      try {
        const datos = await consultarVentas(fechas, controller.signal);
        if (!controller.signal.aborted) setVentas(datos);
      } catch (problema) {
        if (!controller.signal.aborted) {
          setVentas([]);
          setError(
            problema instanceof Error
              ? problema.message
              : "No se pudieron consultar las ventas.",
          );
        }
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    };
    void cargar();
    return () => controller.abort();
  }, [fechas.desde, fechas.hasta, fechasValidas]);

  const seleccionarPeriodo = (valor: Exclude<Periodo, "personalizado">) => {
    setPeriodo(valor);
    setFechas(rango(valor));
  };
  useEffect(() => {
    if (soloVentas || !fechasValidas) { setFilasDescargo([]); setCargandoDescargos(false); setErrorDescargos(""); return; }
    const controller = new AbortController();
    let leyendo = false;
    setFilasDescargo([]); setCargandoDescargos(true); setErrorDescargos("");
    const cargar = async () => {
      if (leyendo) return;
      leyendo = true;
      try {
        const parametros = new URLSearchParams({ fecha_desde: fechas.desde, fecha_hasta: fechas.hasta });
        const respuesta = await apiFetch(`/api/v1/farmacia/reportes/descargos?${parametros}`, { signal: controller.signal });
        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error(resultado.message || "No se pudieron consultar los descargos.");
        if (!controller.signal.aborted) { setFilasDescargo(resultado.data); setErrorDescargos(""); }
      } catch (causa) {
        if (!controller.signal.aborted) { setFilasDescargo([]); setErrorDescargos(causa instanceof Error ? causa.message : "No se pudieron consultar los descargos."); }
      } finally { leyendo = false; if (!controller.signal.aborted) setCargandoDescargos(false); }
    };
    void cargar();
    const intervalo = window.setInterval(() => { if (!document.hidden) void cargar(); }, 15000);
    const enfocar = () => void cargar();
    window.addEventListener("focus", enfocar);
    return () => { controller.abort(); window.clearInterval(intervalo); window.removeEventListener("focus", enfocar); };
  }, [fechas.desde, fechas.hasta, fechasValidas, soloVentas]);
  const coincide = useCallback(
    (valor: string) =>
      valor.toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase()),
    [busqueda],
  );
  const ventasFiltradas = useMemo(
    () =>
      ventas.filter((venta) =>
        coincide(
          `${venta.codigo} ${venta.cliente?.nombre_razon_social || ""} ${venta.detalles.map((detalle) => `${detalle.nombre_item} ${detalle.codigo_item || ""}`).join(" ")}`,
        ),
      ),
    [ventas, coincide],
  );
  const descargosFiltrados = useMemo(
    () =>
      filasDescargo.filter((item) =>
        coincide(
          `${item.nombre} ${item.codigo} ${item.paciente} ${item.responsable}`,
        ),
      ),
    [filasDescargo, coincide],
  );
  const { total, unidades } = resumenVentas(ventasFiltradas);

  return (
    <section className="farmacia-reporte" aria-label={soloVentas ? "Historial de ventas de farmacia" : "Reportes de farmacia"}>
      <div className="farmacia-reporte-metricas">
        <article>
          <span>Ventas de farmacia</span>
          <strong>
            {error
              ? "No disponible"
              : cargando
                ? "Cargando…"
                : ventasFiltradas.length}
          </strong>
        </article>
        <article>
          <span>Total cobrado</span>
          <strong>
            {error ? "No disponible" : cargando ? "Cargando…" : moneda(total)}
          </strong>
        </article>
        <article>
          <span>Cantidad vendida</span>
          <strong>
            {error
              ? "No disponible"
              : cargando
                ? "Cargando…"
                : unidades.toLocaleString("es-BO")}
          </strong>
        </article>
        {!soloVentas && <article>
          <span>Ítems de descargos recibidos</span>
          <strong>{errorDescargos ? "No disponible" : cargandoDescargos ? "Consultando…" : descargosFiltrados.length}</strong>
        </article>}
      </div>
      <div
        className="farmacia-reporte-periodos"
        role="group"
        aria-label="Período del reporte"
      >
        {(
          [
            ["hoy", "Hoy"],
            ["semana", "Esta semana"],
            ["mes", "Este mes"],
          ] as const
        ).map(([id, nombre]) => (
          <button
            key={id}
            type="button"
            className={periodo === id ? "activo" : ""}
            aria-pressed={periodo === id}
            onClick={() => seleccionarPeriodo(id)}
          >
            {nombre}
          </button>
        ))}
        {soloVentas && <ExportarVentas fechas={fechas} />}
      </div>
      <div className="farmacia-reporte-filtros">
        <label>
          Desde
          <input
            type="date"
            value={fechas.desde}
            max={fechas.hasta || undefined}
            onChange={(evento) => {
              setPeriodo("personalizado");
              setFechas((actual) => ({
                ...actual,
                desde: evento.target.value,
              }));
            }}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={fechas.hasta}
            min={fechas.desde || undefined}
            onChange={(evento) => {
              setPeriodo("personalizado");
              setFechas((actual) => ({
                ...actual,
                hasta: evento.target.value,
              }));
            }}
          />
        </label>
        {!soloVentas && <label>
          Tipo
          <select
            value={tipo}
            onChange={(evento) => setTipo(evento.target.value as TipoReporte)}
          >
            <option value="todos">Ventas y descargos</option>
            <option value="ventas">Ventas</option>
            <option value="descargos">Descargos recibidos</option>
          </select>
        </label>}
        <label>
          Buscar
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Producto, código o persona"
          />
        </label>
      </div>
      {!fechasValidas && (
        <p className="farmacia-reporte-error" role="alert">
          Selecciona un rango de fechas válido.
        </p>
      )}
      {error && (
        <p className="farmacia-reporte-error" role="alert">
          No se pudieron cargar las ventas: {error}
        </p>
      )}
      {tipo !== "descargos" && (
        <section className="farmacia-reporte-seccion">
          <header>
            <h3>Ventas</h3>
            <span>{ventasFiltradas.length} registros</span>
          </header>
          <div className="farmacia-reporte-tabla">
            <table>
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Venta</th>
                  <th>Cliente</th>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Importe</th>
                </tr>
              </thead>
              <tbody>
                {ventasFiltradas.flatMap((venta) =>
                  venta.detalles.map((item) => (
                    <tr key={`${venta.id}-${item.id}`}>
                      <td>{mostrarFecha(venta.cobrada_en)}</td>
                      <td>{venta.codigo}</td>
                      <td>
                        {venta.cliente?.nombre_razon_social || "Sin registro"}
                      </td>
                      <td>
                        <strong>{item.nombre_item}</strong>
                        <small>{item.codigo_item || "Sin código"}</small>
                      </td>
                      <td>{Number(item.cantidad).toLocaleString("es-BO")}</td>
                      <td>{moneda(Number(item.total) || 0)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
            {!ventasFiltradas.length && (
              <p className="farmacia-reporte-vacio">
                {cargando
                  ? "Cargando ventas…"
                  : error
                    ? "No fue posible consultar las ventas."
                    : "No hay ventas de farmacia para este período."}
              </p>
            )}
          </div>
          <p className="farmacia-reporte-nota">
            El total cobrado incluye los descuentos de cada venta. Solo se
            incluyen las ventas identificadas como Farmacia.
          </p>
        </section>
      )}
      {tipo !== "ventas" && (
        <section className="farmacia-reporte-seccion">
          <header>
            <h3>Descargos recibidos</h3>
            <span>{descargosFiltrados.length} ítems</span>
          </header>
          {errorDescargos && <p role="alert">{errorDescargos}</p>}
          {cargandoDescargos && <p role="status">Consultando descargos…</p>}
          <div className="farmacia-reporte-tabla">
            <table>
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Producto o insumo</th>
                  <th>Cantidad</th>
                  <th>Paciente</th>
                  <th>Responsable</th>
                  <th>Origen</th>
                </tr>
              </thead>
              <tbody>
                {descargosFiltrados.map((item) => (
                  <tr key={item.id}>
                    <td>{mostrarFecha(item.fecha)}</td>
                    <td>
                      <strong>{item.nombre}</strong>
                      <small>{item.codigo || "Sin código"}</small>
                    </td>
                    <td>{item.cantidad}</td>
                    <td>{item.paciente}</td>
                    <td>{item.responsable}</td>
                    <td>{item.origen === "historico" ? "Historial importado" : "Dispensación"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!descargosFiltrados.length && !errorDescargos && !cargandoDescargos && (
              <p className="farmacia-reporte-vacio">
                No hay descargos recibidos para este período.
              </p>
            )}
          </div>
          <p className="farmacia-reporte-nota">
            Los descargos se consultan en el servidor. El historial antiguo debe importarse desde el navegador que conserva los registros originales.
          </p>
        </section>
      )}
    </section>
  );
}
