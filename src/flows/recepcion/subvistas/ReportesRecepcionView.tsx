import { useEffect, useState } from "react";
import Icon from "../../../radius/componentes/Icono";
import { apiFetch } from "../../../radius/api";
import { leerSesion } from "../../../radius/types/sesion";
import "./ReportesRecepcionView.css";

type DetalleVenta = {
  id: string;
  codigo_item: string | null;
  nombre_item: string;
  cantidad: string;
  precio_unitario: string;
  total: string;
};

type Venta = {
  id: string;
  codigo: string;
  subtotal: string;
  descuento: string;
  total: string;
  cobrada_en: string;
  cliente: {
    nit_ci: string | null;
    nombre_razon_social: string;
    telefono: string | null;
    correo: string | null;
  };
  detalles: DetalleVenta[];
};

type PaginaVentas = { data: Venta[]; total: number; last_page: number; monto: string | number; ultima: string | null };

function ventasPrueba(desde: string, hasta: string, pagina: number): PaginaVentas {
  const clientes = ["Ana Rojas", "Luis Vega", "María Flores", "Diego Paz", "Elena Soto", "Bruno Ruiz"];
  const servicios = [
    ["Consulta externa", 120], ["Hemograma", 65], ["Ecografía", 180],
    ["Radiografía", 145], ["Control médico", 80], ["Curación", 52.5],
  ] as const;
  const ventas = Array.from({ length: 12 }, (_, i): Venta => {
    const codigo = `DEMO-${String(12 - i).padStart(3, "0")}`;
    const [nombre, precio] = servicios[i % servicios.length];
    const items: [string, number, number][] = [[nombre, precio, 1]];
    if (i % 3 === 0) items.push(["Material de curación", 7.5, 2]);
    const subtotal = items.reduce((s, [, p, n]) => s + p * n, 0);
    const descuento = i % 4 === 0 ? 10 : 0;
    return {
      id: codigo, codigo, subtotal: subtotal.toFixed(2), descuento: descuento.toFixed(2),
      total: (subtotal - descuento).toFixed(2),
      cobrada_en: `2026-12-${21 - Math.floor(i / 3)}T${["16:35", "12:10", "08:45"][i % 3]}:00-04:00`,
      cliente: { nombre_razon_social: clientes[i % clientes.length] + " (Prueba)", nit_ci: `DEMO-${i % clientes.length + 1}`, telefono: null, correo: null },
      detalles: items.map(([nombre_item, p, n], j) => ({
        id: `${codigo}-${j}`, codigo_item: null, nombre_item, cantidad: String(n),
        precio_unitario: p.toFixed(2), total: (p * n).toFixed(2),
      })),
    };
  }).filter(venta => {
    const dia = venta.cobrada_en.slice(0, 10);
    return (!desde || dia >= desde) && (!hasta || dia <= hasta);
  });
  return {
    data: ventas.slice((pagina - 1) * 10, pagina * 10), total: ventas.length,
    last_page: Math.max(1, Math.ceil(ventas.length / 10)),
    monto: ventas.reduce((s, v) => s + Number(v.total), 0), ultima: ventas[0]?.cobrada_en ?? null,
  };
}

async function consultarVentas(desde: string, hasta: string, pagina: number, demo: boolean, signal?: AbortSignal): Promise<PaginaVentas> {
  if (demo) return ventasPrueba(desde, hasta, pagina);
  const parametros = new URLSearchParams({ page: String(pagina) });
  if (desde) parametros.set("fecha_desde", desde);
  if (hasta) parametros.set("fecha_hasta", hasta);
  const respuesta = await apiFetch(`/api/v1/recepcion/reportes/ventas-propias?${parametros}`, { signal, headers: { Accept: "application/json" } });
  if (!respuesta.ok) {
    const fallo = await respuesta.json().catch(() => ({})) as { message?: string; errors?: Record<string, string[]> };
    throw new Error(Object.values(fallo.errors || {}).flat()[0] || fallo.message || "No se pudieron cargar las ventas.");
  }
  return respuesta.json();
}

const dinero = (valor: string | number) =>
  `Bs ${Number(valor).toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fechaVenta = (fecha: string) =>
  new Intl.DateTimeFormat("es-BO", {
    timeZone: "America/La_Paz",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(fecha));

const horaVenta = (fecha: string) =>
  new Intl.DateTimeFormat("es-BO", {
    timeZone: "America/La_Paz",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(fecha));

export function ReportesRecepcionView() {
  const [demo, setDemo] = useState(false);
  const [resultado, setResultado] = useState<PaginaVentas | null>(null);
  const [pagina, setPagina] = useState(1);
  const [revision, setRevision] = useState(0);
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [ventaSeleccionada, setVentaSeleccionada] = useState<Venta | null>(
    null,
  );
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargarVentas = () => setRevision(actual => actual + 1);
  const ventas = resultado?.data ?? [];

  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError("");
    setErrorExportacion("");
    setResultado(null);
    setVentaSeleccionada(null);
    void consultarVentas(fechaDesde, fechaHasta, pagina, demo, controller.signal)
      .then(datos => { if (!controller.signal.aborted) setResultado(datos); })
      .catch(problema => {
        if (!controller.signal.aborted) setError(problema instanceof Error ? problema.message : "No se pudieron cargar las ventas.");
      })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [fechaDesde, fechaHasta, pagina, revision, demo]);

  async function exportarReporte() {
    setExportando(true);
    setErrorExportacion("");
    try {
      const [primera, { jsPDF }, { default: autoTable }] = await Promise.all([
        consultarVentas(fechaDesde, fechaHasta, 1, demo), import("jspdf"), import("jspdf-autotable"),
      ]);
      const todas = primera.data.slice();
      for (let numero = 2; numero <= primera.last_page; numero++) {
        todas.push(...(await consultarVentas(fechaDesde, fechaHasta, numero, demo)).data);
      }
      const pdf = new jsPDF({ format: "a4" });
      const operador = leerSesion()?.usuario;
      const fechaPdf = (fecha: string) => fecha.split("-").reverse().join("/");
      const periodo = [
        fechaDesde ? `Desde ${fechaPdf(fechaDesde)}` : "",
        fechaHasta ? `Hasta ${fechaPdf(fechaHasta)}` : "",
      ].filter(Boolean).join(" · ") || "Todas las fechas";
      pdf.setFontSize(16);
      pdf.setTextColor(24, 59, 103);
      pdf.text(demo ? "Reporte de ventas · DATOS DE PRUEBA" : "Reporte de mis ventas", 14, 17);
      pdf.setFontSize(10);
      pdf.text(`Recepción · ${operador?.nombre || operador?.usuario || "Usuario en sesión"}`, 14, 25);
      pdf.text(periodo, 14, 31);
      pdf.text(`${todas.length} ventas · Total cobrado: ${dinero(todas.reduce((total, venta) => total + Number(venta.total), 0))}`, 14, 37);
      autoTable(pdf, {
        startY: 43,
        head: [["Código", "Cliente", "Fecha", "Hora", "Monto pagado"]],
        body: todas.map(venta => [venta.codigo, venta.cliente.nombre_razon_social, fechaVenta(venta.cobrada_en), horaVenta(venta.cobrada_en), dinero(venta.total)]),
        headStyles: { fillColor: [10, 126, 171] },
        columnStyles: { 4: { halign: "right" } },
      });
      pdf.save(`${demo ? "prueba-" : ""}mis-ventas-${fechaDesde || "inicio"}-${fechaHasta || "actual"}.pdf`);
    } catch (problema) {
      setErrorExportacion(problema instanceof Error ? problema.message : "No se pudo generar el PDF.");
    } finally {
      setExportando(false);
    }
  }

  return (
    <section className="reporte-ventas" aria-label="Reporte de ventas">

      <div className="reporte-ventas-resumen">
        <article>
          <span>
            <Icon name="fileText" size={19} />
          </span>
          <div>
            <small>Ventas encontradas</small>
            <strong>{resultado?.total ?? 0}</strong>
          </div>
        </article>
        <article>
          <span>
            <Icon name="cash" size={19} />
          </span>
          <div>
            <small>Monto cobrado</small>
            <strong>{dinero(resultado?.monto ?? 0)}</strong>
          </div>
        </article>
        <article>
          <span>
            <Icon name="calendar" size={19} />
          </span>
          <div>
            <small>&Uacute;ltima venta</small>
            <strong>
              {resultado?.ultima ? fechaVenta(resultado.ultima) : "Sin ventas"}
            </strong>
          </div>
        </article>
      </div>

      <section
        className="reporte-ventas-filtros"
        aria-label="Filtros del reporte"
      >
        <label>
          <span>Desde</span>
          <input
            type="date"
            value={fechaDesde}
            max={fechaHasta || undefined}
            onChange={(evento) => { setPagina(1); setFechaDesde(evento.target.value); }}
          />
        </label>
        <label>
          <span>Hasta</span>
          <input
            type="date"
            value={fechaHasta}
            min={fechaDesde || undefined}
            onChange={(evento) => { setPagina(1); setFechaHasta(evento.target.value); }}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setPagina(1);
            setFechaDesde("");
            setFechaHasta("");
          }}
          disabled={!fechaDesde && !fechaHasta}
        >
          Limpiar fechas
        </button>
        <button type="button" onClick={() => void exportarReporte()} disabled={cargando || exportando || !resultado?.total}>
          <Icon name="fileText" size={16} /> {exportando ? "Generando PDF..." : "Exportar en PDF"}
        </button>
        {["localhost", "127.0.0.1"].includes(window.location.hostname) && (
          <button type="button" disabled={exportando} aria-pressed={demo} onClick={() => {
            setPagina(1);
            setFechaDesde("");
            setFechaHasta("");
            setResultado(null);
            setDemo(!demo);
          }}>
            {demo ? "Salir de datos de prueba" : "Ver datos de prueba"}
          </button>
        )}
      </section>
      {errorExportacion && <p role="alert">{errorExportacion}</p>}

      <div className="reporte-ventas-tabla-contenedor">
        <table className="reporte-ventas-tabla">
          <thead>
            <tr>
              <th>C&oacute;digo de venta</th>
              <th>Cliente</th>
              <th>Fecha</th>
              <th>Hora</th>
              <th>Monto pagado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((venta) => (
              <tr key={venta.id}>
                <td>
                  <strong className="reporte-codigo">{venta.codigo}</strong>
                </td>
                <td>
                  <strong>{venta.cliente.nombre_razon_social}</strong>
                  <small>
                    {venta.cliente.nit_ci
                      ? `NIT/CI ${venta.cliente.nit_ci}`
                      : "Sin NIT/CI"}
                  </small>
                </td>
                <td>{fechaVenta(venta.cobrada_en)}</td>
                <td>{horaVenta(venta.cobrada_en)}</td>
                <td>
                  <strong>{dinero(venta.total)}</strong>
                </td>
                <td>
                  <button
                    className="reporte-ver"
                    type="button"
                    onClick={() => setVentaSeleccionada(venta)}
                  >
                    <Icon name="eye" size={15} /> Ver detalle
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!cargando && !error && ventas.length === 0 && (
          <div className="reporte-ventas-vacio">
            <Icon name="fileText" size={25} />
            <strong>No hay ventas en este periodo</strong>
            <small>
              Prueba con otro rango de fechas o registra una venta desde Caja.
            </small>
          </div>
        )}
        {cargando && (
          <div className="reporte-ventas-vacio">
            <strong>Cargando ventas...</strong>
          </div>
        )}
        {error && (
          <div className="reporte-ventas-vacio error">
            <strong>No fue posible cargar el reporte</strong>
            <small>{error}</small>
            <button type="button" onClick={() => void cargarVentas()}>
              Reintentar
            </button>
          </div>
        )}
      </div>

      {(resultado?.last_page ?? 1) > 1 && (
        <nav className="reporte-ventas-filtros" aria-label="Páginas de ventas">
          <button type="button" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span>Página {pagina} de {resultado?.last_page}</span>
          <button type="button" disabled={pagina >= (resultado?.last_page ?? 1)} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
        </nav>
      )}

      {ventaSeleccionada && (
        <div
          className="reporte-detalle-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget)
              setVentaSeleccionada(null);
          }}
        >
          <aside
            className="reporte-detalle"
            role="dialog"
            aria-modal="true"
            aria-label={`Detalle de ${ventaSeleccionada.codigo}`}
          >
            <header>
              <div>
                <span>DETALLE DE VENTA</span>
                <h3>{ventaSeleccionada.codigo}</h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setVentaSeleccionada(null)}
              >
                &times;
              </button>
            </header>
            <div className="reporte-detalle-cliente">
              <Icon name="users" size={19} />
              <div>
                <strong>{ventaSeleccionada.cliente.nombre_razon_social}</strong>
                <small>
                  {ventaSeleccionada.cliente.nit_ci
                    ? `NIT/CI ${ventaSeleccionada.cliente.nit_ci}`
                    : "Sin NIT/CI registrado"}
                </small>
              </div>
            </div>
            <div className="reporte-detalle-fecha">
              <span>
                <small>Fecha</small>
                <strong>{fechaVenta(ventaSeleccionada.cobrada_en)}</strong>
              </span>
              <span>
                <small>Hora</small>
                <strong>{horaVenta(ventaSeleccionada.cobrada_en)}</strong>
              </span>
            </div>
            <div className="reporte-detalle-items">
              <header>
                <strong>Productos y servicios</strong>
                <small>
                  {ventaSeleccionada.detalles.length} registro
                  {ventaSeleccionada.detalles.length === 1 ? "" : "s"}
                </small>
              </header>
              {ventaSeleccionada.detalles.map((detalle) => (
                <article key={detalle.id}>
                  <div>
                    <strong>{detalle.nombre_item}</strong>
                    <small>
                      {detalle.codigo_item || "Sin código"} &middot;{" "}
                      {Number(detalle.cantidad)} &times;{" "}
                      {dinero(detalle.precio_unitario)}
                    </small>
                  </div>
                  <b>{dinero(detalle.total)}</b>
                </article>
              ))}
            </div>
            <div className="reporte-detalle-totales">
              <span>
                Subtotal <b>{dinero(ventaSeleccionada.subtotal)}</b>
              </span>
              <span>
                Descuento <b>&minus; {dinero(ventaSeleccionada.descuento)}</b>
              </span>
              <strong>
                Total pagado <b>{dinero(ventaSeleccionada.total)}</b>
              </strong>
            </div>
            <footer>
              <button type="button" onClick={() => window.print()}>
                <Icon name="print" size={16} /> Imprimir
              </button>
              <button
                type="button"
                className="principal"
                onClick={() => setVentaSeleccionada(null)}
              >
                Cerrar
              </button>
            </footer>
          </aside>
        </div>
      )}
    </section>
  );
}
