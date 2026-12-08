import { useEffect, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import { fechaISOEnBolivia } from "../../utils/fechaBolivia";
import { dineroCocina, respuestaCocina } from "./inventarioCocinaApi";
import { exportarReporteCocina, type CompraCocinaReporte, type DiaVentaCocinaReporte, type ResumenCocinaReporte } from "./exportarReporteCocina";
import "./ReportesCocinaPropia.css";
import "./InventarioCocinaView.css";

type Resultado = { data: (DiaVentaCocinaReporte | CompraCocinaReporte)[]; last_page?: number; total?: number; resumen: ResumenCocinaReporte };
export function ReportesCocinaPropia() {
  return <div className="cocina-reportes-propios"><ReporteCocina tipo="ventas" /><ReporteCocina tipo="compras" /></div>;
}
function ReporteCocina({ tipo }: { tipo: "ventas" | "compras" }) {
  const [desde, setDesde] = useState(fechaISOEnBolivia), [hasta, setHasta] = useState(fechaISOEnBolivia);
  const [filas, setFilas] = useState<Resultado["data"]>([]);
  const [resumen, setResumen] = useState<ResumenCocinaReporte>({});
  const [pagina, setPagina] = useState(1), [ultima, setUltima] = useState(1), [total, setTotal] = useState(0), [revision, setRevision] = useState(0);
  const [error, setError] = useState(""), [errorExportar, setErrorExportar] = useState("");
  const [cargando, setCargando] = useState(true), [exportando, setExportando] = useState(false);
  const periodoValido = Boolean(desde && hasta && desde <= hasta);
  const titulo = tipo === "ventas" ? "Ventas por día" : "Compras y cargas de stock";
  useEffect(() => {
    const controller = new AbortController(); setFilas([]); setResumen({}); setTotal(0); setError("");
    if (!periodoValido) { setCargando(false); return; }
    setCargando(true);
    const parametros = new URLSearchParams({ desde, hasta, page: String(pagina) });
    void apiFetch(`/api/v1/cocina/reportes/${tipo}?${parametros}`, { signal: controller.signal }).then(respuestaCocina<Resultado>).then(datos => {
      if (!controller.signal.aborted) { setFilas(datos.data); setResumen(datos.resumen); setUltima(datos.last_page || 1); setTotal(datos.total || 0); }
    }).catch(causa => { if (!controller.signal.aborted) setError((causa as Error).message); }).finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [tipo, desde, hasta, pagina, revision, periodoValido]);
  const indicadores = tipo === "ventas"
    ? [["Ventas registradas", String(resumen.ventas || 0)], ["Pagado", dineroCocina(resumen.pagado || 0)], ["A cuenta", dineroCocina(resumen.a_cuenta || 0)], ["Total vendido", dineroCocina(resumen.total || 0)]]
    : [["Cargas registradas", String(resumen.cargas || 0)], ["Cantidad ingresada", Number(resumen.cantidad || 0).toLocaleString("es-BO")], ["Total de compra", dineroCocina(resumen.total || 0)]];
  return <section className="cocina-inventario cocina-reporte" aria-label={titulo}>
    <header><div className="cocina-reporte-titulo"><span aria-hidden="true"><Icon name={tipo === "ventas" ? "audit" : "package"} size={23} /></span><div><small>{tipo === "ventas" ? "01 · INGRESOS POR VENTAS" : "02 · INGRESOS AL INVENTARIO"}</small><h2>{titulo}</h2><p>{tipo === "ventas" ? "Ventas agrupadas por fecha, con el total pagado y a cuenta de cada día." : "Registro inicial y reposiciones de productos, con su costo unitario y cantidad."}</p></div></div>
      <button type="button" disabled={cargando || exportando || !periodoValido || !!error || total === 0} onClick={async () => {
        if (exportando || !periodoValido) return;
        setExportando(true); setErrorExportar("");
        const periodo = { desde, hasta };
        try {
          const parametros = new URLSearchParams({ ...periodo, exportar: "1" });
          const resultado = await respuestaCocina<Resultado>(await apiFetch(`/api/v1/cocina/reportes/${tipo}?${parametros}`));
          await exportarReporteCocina({ tipo, ...periodo, filas: resultado.data, resumen: resultado.resumen });
        } catch (causa) { setErrorExportar((causa as Error).message); }
        finally { setExportando(false); }
      }}><Icon name="download" size={16} />{exportando ? "Generando PDF…" : "Exportar PDF"}</button>
    </header>
    <div className="cocina-reporte-filtros"><label>Desde<input type="date" value={desde} max={hasta || undefined} onChange={e => { setDesde(e.target.value); setPagina(1); setErrorExportar(""); }} /></label><label>Hasta<input type="date" value={hasta} min={desde || undefined} onChange={e => { setHasta(e.target.value); setPagina(1); setErrorExportar(""); }} /></label><button type="button" className="cocina-boton-secundario" disabled={cargando || !periodoValido} onClick={() => { const hoy = fechaISOEnBolivia(); setDesde(hoy); setHasta(hoy); setPagina(1); setRevision(r => r + 1); }}>Hoy</button><button type="button" className="cocina-boton-secundario" disabled={cargando || !periodoValido} onClick={() => setRevision(r => r + 1)}>Actualizar</button><small>Los totales y el PDF incluyen todo el período seleccionado.</small></div>
    {!periodoValido && <p className="cocina-error">Selecciona un rango válido de fechas.</p>}{(error || errorExportar) && <p className="cocina-error" role="alert">{error || errorExportar}</p>}
    <div className="cocina-reporte-indicadores">{indicadores.map(([nombre, valor]) => <article key={nombre}><small>{nombre}</small><strong>{cargando ? "…" : valor}</strong></article>)}</div>
    <div className="cocina-tabla-scroll"><table><thead>{tipo === "ventas" ? <tr><th>Fecha</th><th>N.º de ventas</th><th>Pagado</th><th>A cuenta</th><th>Total vendido</th></tr> : <tr><th>Fecha y hora</th><th>Producto</th><th>Movimiento</th><th>Cantidad</th><th>Costo unitario</th><th>Total compra</th><th>Precio de venta</th></tr>}</thead><tbody>{cargando ? <tr><td colSpan={tipo === "ventas" ? 5 : 7}>Consultando reporte…</td></tr> : filas.map(fila => tipo === "ventas" ? (() => { const dia = fila as DiaVentaCocinaReporte; return <tr key={dia.fecha}><td><strong>{new Date(`${dia.fecha}T12:00:00`).toLocaleDateString("es-BO")}</strong></td><td>{dia.ventas}</td><td>{dineroCocina(dia.pagado)}</td><td>{dineroCocina(dia.a_cuenta)}</td><td><strong>{dineroCocina(dia.total)}</strong></td></tr>; })() : (() => { const carga = fila as CompraCocinaReporte; return <tr key={carga.id}><td>{carga.fecha.replace("T", " ").slice(0, 19)}</td><td><strong>{carga.nombre}</strong><small className="cocina-reporte-codigo">COC-{carga.producto_id}</small></td><td>{carga.tipo === "registro" ? "Registro inicial" : "Carga de stock"}</td><td>{Number(carga.cantidad).toLocaleString("es-BO")}</td><td>{dineroCocina(carga.precio_unitario)}</td><td><strong>{dineroCocina(carga.total)}</strong></td><td>{dineroCocina(carga.precio_venta)}</td></tr>; })())}{!cargando && !filas.length && <tr><td className="cocina-tabla-vacia" colSpan={tipo === "ventas" ? 5 : 7}>{tipo === "ventas" ? "No hay ventas registradas en este período." : "No hay compras ni cargas de stock registradas en este período."}</td></tr>}</tbody></table></div>
    <footer className="cocina-paginacion"><small>{total} {tipo === "ventas" ? "días con ventas" : "cargas de inventario"} · 10 por página</small><div><button type="button" disabled={cargando || pagina <= 1 || !periodoValido} onClick={() => setPagina(p => p - 1)}>Anterior</button><span>Página {pagina} de {ultima}</span><button type="button" disabled={cargando || pagina >= ultima || !periodoValido} onClick={() => setPagina(p => p + 1)}>Siguiente</button></div></footer>
  </section>;
}
