import { crearReporteVentasHospital } from "../../utils/crearReporteVentasHospital";
export type DiaVentaCocinaReporte = { fecha: string; ventas: number; total: string | number; pagado: string | number; a_cuenta: string | number };
export type CompraCocinaReporte = { id: number; fecha: string; nombre: string; producto_id: number; tipo: string; cantidad: number | string; precio_unitario: number | string; precio_venta: number | string; total: number | string };
export type ResumenCocinaReporte = { ventas?: number; cargas?: number; cantidad?: string | number; total?: string | number; pagado?: string | number; a_cuenta?: string | number };

export async function exportarReporteCocina({ tipo, desde, hasta, filas, resumen }: {
  tipo: "ventas" | "compras"; desde: string; hasta: string; filas: (DiaVentaCocinaReporte | CompraCocinaReporte)[]; resumen: ResumenCocinaReporte;
}) {
  const dinero = (valor: string | number) => `Bs ${Number(valor).toFixed(2)}`;
  const titulo = tipo === "ventas" ? "Ventas de cocina por día" : "Compras y cargas de stock de cocina";
  const head = tipo === "ventas" ? ["Fecha", "N.º de ventas", "Pagado", "A cuenta", "Total vendido"] : ["Fecha y hora", "Producto / código", "Movimiento", "Cantidad", "Costo unitario", "Total compra", "Precio venta"];
  const body = filas.map(fila => {
    if (tipo === "ventas") { const dia = fila as DiaVentaCocinaReporte; return [dia.fecha.split("-").reverse().join("/"), dia.ventas, dinero(dia.pagado), dinero(dia.a_cuenta), dinero(dia.total)]; }
    const carga = fila as CompraCocinaReporte;
    return [carga.fecha.replace("T", " ").slice(0, 19), `${carga.nombre}\nCOC-${carga.producto_id}`, carga.tipo === "registro" ? "Registro inicial" : "Carga de stock", Number(carga.cantidad).toLocaleString("es-BO"), dinero(carga.precio_unitario), dinero(carga.total), dinero(carga.precio_venta)];
  });
  const pdf = await crearReporteVentasHospital({
    area: "Cocina", titulo, desde, hasta, head, body,
    vacio: "No hay registros para este período.",
    resumen: tipo === "ventas" ? `${resumen.ventas || 0} ventas · Pagado: ${dinero(resumen.pagado || 0)} · A cuenta: ${dinero(resumen.a_cuenta || 0)} · Total: ${dinero(resumen.total || 0)}` : `${resumen.cargas || 0} cargas · Cantidad ingresada: ${Number(resumen.cantidad || 0).toLocaleString("es-BO")} · Total de compra: ${dinero(resumen.total || 0)}`,
  });
  pdf.save(`cocina-${tipo}-${desde}-al-${hasta}.pdf`);
}
