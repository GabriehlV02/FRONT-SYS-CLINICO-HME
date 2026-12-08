export type DiaVentaCocinaReporte = { fecha: string; ventas: number; total: string | number; pagado: string | number; a_cuenta: string | number };
export type CompraCocinaReporte = { id: number; fecha: string; nombre: string; producto_id: number; tipo: string; cantidad: number | string; precio_unitario: number | string; precio_venta: number | string; total: number | string };
export type ResumenCocinaReporte = { ventas?: number; cargas?: number; cantidad?: string | number; total?: string | number; pagado?: string | number; a_cuenta?: string | number };

export async function exportarReporteCocina({ tipo, desde, hasta, filas, resumen }: {
  tipo: "ventas" | "compras"; desde: string; hasta: string; filas: (DiaVentaCocinaReporte | CompraCocinaReporte)[]; resumen: ResumenCocinaReporte;
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const logo = new Image();
  await new Promise<void>((resolve, reject) => { logo.onload = () => resolve(); logo.onerror = () => reject(new Error("No se pudo cargar el logo institucional.")); logo.src = "/logo-hospital-reportes.png"; });
  const lienzo = document.createElement("canvas"); lienzo.width = logo.naturalWidth; lienzo.height = logo.naturalHeight;
  const contexto = lienzo.getContext("2d"); if (!contexto) throw new Error("No se pudo preparar el reporte.");
  contexto.drawImage(logo, 0, 0); const imagen = lienzo.toDataURL("image/png");
  const pdf = new jsPDF({ orientation: "landscape", format: "a4" });
  const ancho = pdf.internal.pageSize.getWidth(), alto = pdf.internal.pageSize.getHeight();
  const dinero = (valor: string | number) => `Bs ${Number(valor).toFixed(2)}`;
  const periodo = `${desde.split("-").reverse().join("/")} al ${hasta.split("-").reverse().join("/")}`;
  const titulo = tipo === "ventas" ? "Ventas de cocina por día" : "Compras y cargas de stock de cocina";
  const emitir = new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" });
  const cabecera = () => {
    pdf.setFillColor(24, 59, 103); pdf.rect(0, 0, ancho, 2.5, "F");
    const escala = Math.min(45 / logo.naturalWidth, 19 / logo.naturalHeight);
    pdf.addImage(imagen, "PNG", 14, 7, logo.naturalWidth * escala, logo.naturalHeight * escala);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.setTextColor(24, 59, 103); pdf.text(titulo, 66, 15);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(82, 112, 139); pdf.text(`Cocina · Período: ${periodo}`, 66, 22);
    pdf.setFontSize(7); pdf.text(`Emitido: ${emitir}`, ancho - 14, 29, { align: "right" });
    pdf.setDrawColor(190, 214, 231); pdf.line(14, 33, ancho - 14, 33);
    pdf.setFontSize(9); pdf.setTextColor(29, 83, 119);
    pdf.text(tipo === "ventas" ? `${resumen.ventas || 0} ventas · Pagado: ${dinero(resumen.pagado || 0)} · A cuenta: ${dinero(resumen.a_cuenta || 0)} · Total: ${dinero(resumen.total || 0)}` : `${resumen.cargas || 0} cargas · Cantidad ingresada: ${Number(resumen.cantidad || 0).toLocaleString("es-BO")} · Total de compra: ${dinero(resumen.total || 0)}`, 14, 40);
  };
  const head = tipo === "ventas" ? ["Fecha", "N.º de ventas", "Pagado", "A cuenta", "Total vendido"] : ["Fecha y hora", "Producto / código", "Movimiento", "Cantidad", "Costo unitario", "Total compra", "Precio venta"];
  const body = filas.map(fila => {
    if (tipo === "ventas") { const dia = fila as DiaVentaCocinaReporte; return [dia.fecha.split("-").reverse().join("/"), dia.ventas, dinero(dia.pagado), dinero(dia.a_cuenta), dinero(dia.total)]; }
    const carga = fila as CompraCocinaReporte;
    return [carga.fecha.replace("T", " ").slice(0, 19), `${carga.nombre}\nCOC-${carga.producto_id}`, carga.tipo === "registro" ? "Registro inicial" : "Carga de stock", Number(carga.cantidad).toLocaleString("es-BO"), dinero(carga.precio_unitario), dinero(carga.total), dinero(carga.precio_venta)];
  });
  autoTable(pdf, { startY: 47, margin: { top: 47, bottom: 15, left: 14, right: 14 }, head: [head], body,
    styles: { font: "helvetica", fontSize: 8, cellPadding: 3, textColor: [35, 70, 99], lineColor: [216, 231, 242], lineWidth: .15 },
    headStyles: { fillColor: [10, 126, 171], textColor: 255, fontStyle: "bold" }, alternateRowStyles: { fillColor: [243, 249, 253] }, didDrawPage: cabecera,
  });
  for (let pagina = 1; pagina <= pdf.getNumberOfPages(); pagina++) { pdf.setPage(pagina); pdf.setFontSize(7); pdf.setTextColor(103, 128, 147); pdf.text(`Cocina · ${titulo}`, 14, alto - 7); pdf.text(`Página ${pagina} de ${pdf.getNumberOfPages()}`, ancho - 14, alto - 7, { align: "right" }); }
  pdf.save(`cocina-${tipo}-${desde}-al-${hasta}.pdf`);
}
