type ActivoReporte = {
  nombre: string; cantidad: number; marca: string | null; medidas: string | null;
  codigo: string; piezas: number; observaciones: string | null; tiene_foto: number;
};

export async function crearReporteActivosPdf({ activos, servicio, logo, buscar, tipo, marca, fecha = new Date(), documento, numerar = true }: {
  activos: ActivoReporte[]; servicio: string; logo: string | HTMLImageElement;
  buscar: string; tipo: string; marca: string; fecha?: Date; documento?: import('jspdf').jsPDF; numerar?: boolean;
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = documento ?? new jsPDF({ orientation: "landscape", format: "a4" });
  const fechaVisible = fecha.toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" });
  const azul: [number, number, number] = [22, 57, 96];
  const totalActivos = activos.reduce((total, activo) => total + Number(activo.cantidad), 0);
  const inicioTabla = 40;
  const dibujarCabecera = () => {
      doc.setFillColor(...azul); doc.rect(0, 0, 297, 2.5, "F");
      const imagen = doc.getImageProperties(logo);
      const escala = Math.min(56 / imagen.width, 22 / imagen.height);
      doc.addImage(logo, "PNG", 14, 8, imagen.width * escala, imagen.height * escala);
      doc.setFont("helvetica", "bold"); doc.setTextColor(...azul); doc.setFontSize(15);
      doc.text("REPORTE DE ACTIVOS FIJOS", 159, 15, { align: "center" });
      doc.setTextColor(83, 109, 136); doc.setFontSize(10);
      doc.text(doc.splitTextToSize(servicio.toLocaleUpperCase("es"), 164), 159, 23, { align: "center" });
      doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(...azul);
      doc.text(`Total de activos: ${totalActivos.toLocaleString("es-BO")}`, 283, 28, { align: "right" });
      doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(83, 109, 136);
      doc.text(`Emisión: ${fechaVisible}`, 283, 33, { align: "right" });
      doc.setDrawColor(184, 207, 229); doc.setLineWidth(0.5); doc.line(14, 36, 283, 36);
  };
  autoTable(doc, {
    startY: inicioTabla,
    margin: { top: inicioTabla, left: 14, right: 14, bottom: 16 },
    head: [["Foto", "Nombre", "Cantidad", "Marca", "Medidas", "Código", "Piezas", "Descripción u observaciones"]],
    body: activos.length ? activos.map(a => [a.tiene_foto ? "Adjunta" : "Sin foto", a.nombre, a.cantidad, a.marca || "—", a.medidas || "—", a.codigo, a.piezas, a.observaciones || "—"]) : [[{ content: "No hay activos registrados con los filtros seleccionados.", colSpan: 8, styles: { halign: "center" } }]],
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak", textColor: azul, lineColor: [204, 220, 235], lineWidth: 0.2 },
    headStyles: { fillColor: azul, textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 18 },
      1: { cellWidth: 65 },
      2: { cellWidth: 20 },
      3: { cellWidth: 25 },
      4: { cellWidth: 28 },
      5: { cellWidth: 28 },
      6: { cellWidth: 18 },
      7: { cellWidth: 67 },
    },
    alternateRowStyles: { fillColor: [236, 243, 249] },
    didDrawPage: dibujarCabecera,
  });
  const tabla = (doc as typeof doc & { lastAutoTable?: { finalY: number } }).lastAutoTable;
  let resumenY = (tabla?.finalY ?? inicioTabla) + 8;
  if (resumenY + 62 > 193) {
    doc.addPage();
    dibujarCabecera();
    resumenY = inicioTabla;
  }
  doc.setDrawColor(184, 207, 229); doc.setFillColor(236, 243, 249); doc.setLineWidth(0.3);
  doc.roundedRect(14, resumenY, 269, 23, 2, 2, "FD");
  doc.setTextColor(...azul); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text(`Cantidad de ítems: ${activos.length.toLocaleString("es-BO")}`, 19, resumenY + 9);
  doc.text(`Cantidad de activos: ${totalActivos.toLocaleString("es-BO")}`, 19, resumenY + 18);
  const firmasY = resumenY + 49;
  doc.setDrawColor(...azul); doc.line(30, firmasY, 120, firmasY); doc.line(177, firmasY, 267, firmasY);
  doc.setFontSize(9); doc.setFont("helvetica", "normal");
  doc.text("Firma encargada del servicio", 75, firmasY + 6, { align: "center" });
  doc.text("Firma encargado de control y seguimiento", 222, firmasY + 6, { align: "center" });
  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; numerar && pagina <= paginas; pagina++) {
    doc.setPage(pagina); doc.setDrawColor(184, 207, 229); doc.line(14, 197, 283, 197);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(83, 109, 136);
    doc.text("Hospital María Esperanza", 14, 202);
    doc.text(`Página ${pagina} de ${paginas}`, 283, 202, { align: "right" });
  }
  return doc;
}
