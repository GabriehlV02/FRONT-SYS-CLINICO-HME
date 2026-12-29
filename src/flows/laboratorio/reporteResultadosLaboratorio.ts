import type { SolicitudLaboratorio } from "./almacenLaboratorio";
import { compararReferencia, describirReferencia } from "./rangosLaboratorio";

export async function crearPdfResultadosLaboratorio(solicitud: SolicitudLaboratorio): Promise<Blob> {
  const fechaResultado = solicitud.fechaResultado || (solicitud.finalizadoEn ? new Date(solicitud.finalizadoEn).toLocaleDateString("en-CA", { timeZone: "America/La_Paz" }) : "");
  if (!fechaResultado) throw new Error("Guarda la fecha del resultado antes de generar el reporte.");
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const respuesta = await fetch("/logo-hospital-reportes.png");
  if (!respuesta.ok) throw new Error("No se pudo cargar el logo institucional.");
  const logo = new Uint8Array(await respuesta.arrayBuffer());
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: false });
  const propiedades = pdf.getImageProperties(logo);
  const escala = Math.min(44 / propiedades.width, 17 / propiedades.height);
  const ancho = pdf.internal.pageSize.getWidth(), alto = pdf.internal.pageSize.getHeight();
  const fecha = fechaResultado.split("-").reverse().join("/");
  const fechaHora = (valor: string) => new Date(valor).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" });
  const textoPdf = (texto: string) => texto.replace(/\u2264/g, "<=").replace(/\u2265/g, ">=").replace(/[\u2013\u2014]/g, "-").replace(/[\u2191\u2193]/g, "");
  const paginas = new Set<number>();
  const paciente = pdf.splitTextToSize("Paciente: " + solicitud.paciente, ancho - 28) as string[];
  const medico = pdf.splitTextToSize("Médico solicitante: " + (solicitud.medico || "Sin registrar"), ancho - 28) as string[];
  const cabeceraFin = 42 + paciente.length * 4 + medico.length * 4 + 14;
  function cabecera() {
    const pagina = pdf.getCurrentPageInfo().pageNumber;
    if (paginas.has(pagina)) return;
    paginas.add(pagina);
    pdf.setFillColor(24, 59, 103).rect(0, 0, ancho, 2, "F");
    pdf.addImage(logo, "PNG", 14, 7, propiedades.width * escala, propiedades.height * escala);
    pdf.setTextColor(24, 59, 103).setFont("helvetica", "bold").setFontSize(14).text("Resultados de laboratorio", 65, 15);
    pdf.setFont("helvetica", "normal").setFontSize(8).text("Orden: " + solicitud.id.slice(0, 8).toUpperCase(), 65, 21);
    const estado = solicitud.estado === "completado" ? (solicitud.historial?.some(evento => evento.accion === "corregir") ? "Informe corregido" : "Resultados finalizados") : solicitud.estado === "anulado" ? "ORDEN ANULADA" : "BORRADOR - Resultados en proceso";
    pdf.setFont("helvetica", "bold").setFontSize(9).text(estado, 14, 33);
    pdf.setFont("helvetica", "normal").setFontSize(9);
    pdf.text(paciente, 14, 41); let posicion = 42 + paciente.length * 4;
    pdf.text("CI / documento: " + solicitud.ci, 14, posicion); posicion += 5;
    pdf.text(medico, 14, posicion); posicion += medico.length * 4 + 3;
    pdf.text("Toma de muestra: " + (solicitud.tomaMuestra ? fechaHora(solicitud.tomaMuestra.tomadaEn) : "No registrada en esta orden anterior"), 14, posicion);
  }
  cabecera(); let y = cabeceraFin + 5;
  function lineas(titulo: string, contenido: string) {
    if (!contenido.trim()) return;
    const filas = pdf.splitTextToSize(textoPdf(titulo + ": " + contenido), ancho - 28) as string[];
    pdf.setFont("helvetica", "normal").setFontSize(9).setTextColor(35, 70, 95);
    for (const fila of filas) {
      if (y + 5 > alto - 22) { pdf.addPage(); cabecera(); y = cabeceraFin + 5; }
      pdf.text(fila, 14, y); y += 4.5;
    }
    y += 3;
  }
  for (const estudio of solicitud.estudios) {
    if (y + 28 > alto - 22) { pdf.addPage(); cabecera(); y = cabeceraFin + 5; }
    const nombre = pdf.splitTextToSize(textoPdf(estudio.nombre), ancho - 28) as string[];
    pdf.setFont("helvetica", "bold").setFontSize(11).setTextColor(24, 59, 103).text(nombre, 14, y); y += nombre.length * 5 + 2;
    const muestra = solicitud.tomaMuestra?.muestras.find(m => m.estudioId === estudio.id);
    if (muestra) lineas("Muestra", muestra.tipoMuestra);
    autoTable(pdf, {
      startY: y, margin: { top: cabeceraFin + 5, left: 14, right: 14, bottom: 22 }, theme: "grid",
      head: [["Parámetro", "Resultado", "Unidad", "Referencia", "Estado de referencia"]],
      body: estudio.resultados.map(r => { const estado = compararReferencia(r.valor, r.referencia, r.rangoReferencia, r.tipo !== "texto"); return [textoPdf(r.parametro), r.valor || "Pendiente", r.unidad || "-", textoPdf(describirReferencia(r.referencia, r.rangoReferencia)), textoPdf(r.valor && !["sin-rango", "pendiente"].includes(estado.estado) ? estado.texto : "Sin comparación")]; }),
      styles: { font: "helvetica", fontSize: 8, cellPadding: 3, overflow: "linebreak", textColor: [35, 70, 95] },
      headStyles: { fillColor: [31, 102, 135], textColor: 255 },
      didDrawPage: cabecera,
    });
    y = ((pdf as typeof pdf & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y) + 7;
    lineas("Notas", estudio.notas || ""); lineas("Metodología", estudio.metodologia || ""); y += 3;
  }
  lineas("Observaciones", solicitud.observacion || "");
  lineas("Fecha del resultado", fecha);
  if (solicitud.tomaMuestra?.id) lineas("Muestra", solicitud.tomaMuestra.id);
  if (solicitud.revision) lineas("Revisión de la orden", String(solicitud.revision));
  lineas("Registrado por", solicitud.registradoPor || "Sin registrar");
  if (solicitud.tomaMuestra) lineas("Responsable de la toma", solicitud.tomaMuestra.registradoPor);
  for (let pagina = 1; pagina <= pdf.getNumberOfPages(); pagina++) {
    pdf.setPage(pagina); pdf.setFont("helvetica", "normal").setFontSize(7).setTextColor(100, 120, 135);
    pdf.text("Fecha del resultado: " + fecha, 14, alto - 12);
    pdf.text(pagina + " / " + pdf.getNumberOfPages(), ancho - 14, alto - 12, { align: "right" });
  }
  pdf.setProperties({ title: "Resultados de laboratorio - " + solicitud.paciente });
  return new Blob([pdf.output("arraybuffer")], { type: "application/pdf" });
}
