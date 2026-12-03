type ActivoReporte = {
  nombre: string; cantidad: number; marca: string | null; medidas: string | null;
  codigo: string; piezas: number; observaciones: string | null; tiene_foto: number;
};

export async function crearReporteActivosPdf({ activos, servicio, logo, buscar, tipo, marca, fecha = new Date() }: {
  activos: ActivoReporte[]; servicio: string; logo: string | HTMLImageElement;
  buscar: string; tipo: string; marca: string; fecha?: Date;
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  const fechaVisible = fecha.toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" });
  const azul: [number, number, number] = [22, 57, 96];
  const filtros = doc.splitTextToSize(`Búsqueda: ${buscar || "Todas"}   |   Tipo: ${tipo || "Todos"}   |   Marca: ${marca || "Todas"}`, 267);
  const inicioTabla = 46 + filtros.length * 4;
  autoTable(doc, {
    startY: inicioTabla,
    margin: { top: inicioTabla, left: 14, right: 14, bottom: 16 },
    head: [["Foto", "Nombre", "Cantidad", "Marca", "Dimensiones o medidas", "Código", "Piezas", "Descripción u observaciones"]],
    body: activos.length ? activos.map(a => [a.tiene_foto ? "Adjunta" : "Sin foto", a.nombre, a.cantidad, a.marca || "—", a.medidas || "—", a.codigo, a.piezas, a.observaciones || "—"]) : [[{ content: "No hay activos registrados con los filtros seleccionados.", colSpan: 8, styles: { halign: "center" } }]],
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak", textColor: azul, lineColor: [204, 220, 235], lineWidth: 0.2 },
    headStyles: { fillColor: azul, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [236, 243, 249] },
    didDrawPage: () => {
      doc.setFillColor(...azul); doc.rect(0, 0, 297, 2.5, "F");
      const imagen = doc.getImageProperties(logo);
      const escala = Math.min(56 / imagen.width, 22 / imagen.height);
      doc.addImage(logo, "PNG", 14, 8, imagen.width * escala, imagen.height * escala);
      doc.setFont("helvetica", "bold"); doc.setTextColor(...azul); doc.setFontSize(15);
      doc.text("REPORTE DE ACTIVOS FIJOS", 159, 15, { align: "center" });
      doc.setTextColor(83, 109, 136); doc.setFontSize(10);
      doc.text(doc.splitTextToSize(servicio.toLocaleUpperCase("es"), 164), 159, 23, { align: "center" });
      doc.setFontSize(8); doc.setFont("helvetica", "normal");
      doc.text(`Emisión: ${fechaVisible}`, 283, 33, { align: "right" });
      doc.setDrawColor(184, 207, 229); doc.setLineWidth(0.5); doc.line(14, 36, 283, 36);
      doc.setTextColor(...azul); doc.setFont("helvetica", "bold");
      doc.text(`Servicio: ${servicio}`, 14, 42);
      doc.text(`Activos: ${activos.length}`, 283, 42, { align: "right" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(83, 109, 136);
      doc.text(filtros, 14, 47);
    },
  });
  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    doc.setPage(pagina); doc.setDrawColor(184, 207, 229); doc.line(14, 197, 283, 197);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(83, 109, 136);
    doc.text("Hospital María Esperanza", 14, 202);
    doc.text(`Página ${pagina} de ${paginas}`, 283, 202, { align: "right" });
  }
  return doc;
}
