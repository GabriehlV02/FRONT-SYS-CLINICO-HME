export async function crearReporteVentasHospital({
  area, titulo, desde, hasta, resumen, head, body, vacio, cierre,
}: {
  area: string;
  titulo: string;
  desde: string;
  hasta: string;
  resumen: string;
  head: string[];
  body: (string | number)[][];
  vacio: string;
  cierre?: string[][];
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const logo = new Image();
  await new Promise<void>((resolve, reject) => { logo.onload = () => resolve(); logo.onerror = () => reject(new Error("No se pudo cargar el logo institucional.")); logo.src = "/logo-hospital-reportes.png"; });
  const lienzo = document.createElement("canvas"); lienzo.width = logo.naturalWidth; lienzo.height = logo.naturalHeight;
  const contexto = lienzo.getContext("2d"); if (!contexto) throw new Error("No se pudo preparar el reporte.");
  contexto.drawImage(logo, 0, 0); const imagen = lienzo.toDataURL("image/png");
  const pdf = new jsPDF({ orientation: "landscape", format: "a4" });
  const ancho = pdf.internal.pageSize.getWidth(), alto = pdf.internal.pageSize.getHeight();
  const periodo = `${desde.split("-").reverse().join("/")} al ${hasta.split("-").reverse().join("/")}`;
  const emitir = new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" });
  const farmacia = area === "Farmacia";
  const azul: [number, number, number] = [22, 57, 96];
  const tablaClinica = {
    theme: "grid" as const,
    styles: { fontSize: 8, cellPadding: 3, overflow: "linebreak" as const, textColor: azul },
    headStyles: { fillColor: azul, textColor: 255 },
    alternateRowStyles: { fillColor: [238, 247, 254] as [number, number, number] },
    margin: { top: 49, bottom: 17, left: 14, right: 14 },
  };
  const cabecera = () => {
    if (farmacia) {
      pdf.setFillColor(...azul).rect(0, 0, ancho, 2.5, "F");
      const escala = Math.min(52 / logo.naturalWidth, 21 / logo.naturalHeight);
      pdf.addImage(imagen, "PNG", 14, 8, logo.naturalWidth * escala, logo.naturalHeight * escala);
      pdf.setTextColor(...azul).setFont("helvetica", "bold").setFontSize(14);
      pdf.text(titulo.toLocaleUpperCase("es"), 178, 15, { align: "center" });
      pdf.setFontSize(11).text(periodo, 178, 24, { align: "center" });
      pdf.setFont("helvetica", "normal").setFontSize(8);
      pdf.text(resumen, 14, 35);
      pdf.text(`Emisión: ${emitir}`, ancho - 14, 44, { align: "right" });
      return;
    }
    pdf.setFillColor(24, 59, 103); pdf.rect(0, 0, ancho, 2.5, "F");
    const escala = Math.min(45 / logo.naturalWidth, 19 / logo.naturalHeight);
    pdf.addImage(imagen, "PNG", 14, 7, logo.naturalWidth * escala, logo.naturalHeight * escala);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.setTextColor(24, 59, 103); pdf.text(titulo, 66, 15);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(82, 112, 139); pdf.text(`${area} · Período: ${periodo}`, 66, 22);
    pdf.setFontSize(7); pdf.text(`Emitido: ${emitir}`, ancho - 14, 29, { align: "right" });
    pdf.setDrawColor(190, 214, 231); pdf.line(14, 33, ancho - 14, 33);
    pdf.setFontSize(9); pdf.setTextColor(29, 83, 119);
    pdf.text(resumen, 14, 40);
  };
  autoTable(pdf, {
    ...(farmacia ? { ...tablaClinica, startY: 49 } : {
      startY: 47, margin: { top: 47, bottom: 15, left: 14, right: 14 },
      styles: { font: "helvetica", fontSize: 8, cellPadding: 3, textColor: [35, 70, 99] as [number, number, number], lineColor: [216, 231, 242] as [number, number, number], lineWidth: .15 },
      headStyles: { fillColor: [10, 126, 171] as [number, number, number], textColor: 255, fontStyle: "bold" as const },
      alternateRowStyles: { fillColor: [243, 249, 253] as [number, number, number] },
    }),
    head: [head],
    body: body.length ? body : [[{ content: vacio, colSpan: head.length, styles: { halign: "center", cellPadding: farmacia ? 3 : 6 } }]],
    didDrawPage: cabecera,
  });
  const paginasDetalle = pdf.getNumberOfPages();
  if (cierre?.length) {
    const final = (pdf as typeof pdf & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    autoTable(pdf, {
      startY: final + 7, pageBreak: "avoid",
      ...tablaClinica,
      head: [[{ content: "Resumen de cobros", colSpan: 2 }, { content: "Indicadores del período", colSpan: 2 }]],
      body: cierre.slice(0, -1),
      foot: [cierre[cierre.length - 1]],
      footStyles: { fillColor: azul, textColor: 255 },
      columnStyles: { 1: { halign: "right" }, 3: { halign: "right" } },
      didDrawPage: () => { if (pdf.getNumberOfPages() > paginasDetalle) cabecera(); },
    });
  }
  for (let pagina = 1; pagina <= pdf.getNumberOfPages(); pagina++) { pdf.setPage(pagina);
    if (farmacia) {
      pdf.setDrawColor(184, 207, 229).line(14, 197, ancho - 14, 197);
      pdf.setTextColor(83, 109, 136).setFont("helvetica", "normal").setFontSize(8);
      pdf.text("Hospital María Esperanza", 14, 202);
      pdf.text(`Página ${pagina} de ${pdf.getNumberOfPages()}`, ancho - 14, 202, { align: "right" });
      continue;
    }
    pdf.setFontSize(7); pdf.setTextColor(103, 128, 147); pdf.text(`${area} · ${titulo}`, 14, alto - 7); pdf.text(`Página ${pagina} de ${pdf.getNumberOfPages()}`, ancho - 14, alto - 7, { align: "right" }); }
  return pdf;
}
