import type { FilaHistorialServicio, ServicioHistorial } from './historialServiciosDatos';

export async function crearReporteHistorialServicios(secciones: { servicio: ServicioHistorial; filas: FilaHistorialServicio[] }[], logo: string | HTMLImageElement, fecha = new Date()) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' });
  const azul: [number, number, number] = [22, 57, 96];
  for (const [indice, seccion] of secciones.entries()) {
    if (indice) doc.addPage();
    autoTable(doc, { startY: 49, margin: { top: 49, bottom: 17, left: 14, right: 14 }, theme: 'grid', head: [['Paciente', 'CI', 'Médico', 'Ubicación', 'Fecha', 'Hora', 'Estado', 'Motivo']],
      body: seccion.filas.length ? seccion.filas.map(f => [f.paciente || 'Sin identificar', f.ci || 'Sin registro', f.medico || 'Sin registro', f.ubicacion || 'Sin registro', f.fecha, f.hora || '—', f.estado, f.motivo || 'Sin registro']) : [[{ content: 'No hay registros con los filtros seleccionados.', colSpan: 8, styles: { halign: 'center' } }]],
      styles: { fontSize: 8, cellPadding: 3, overflow: 'linebreak', textColor: azul }, headStyles: { fillColor: azul, textColor: [255, 255, 255] }, alternateRowStyles: { fillColor: [238, 247, 254] },
      columnStyles: { 0: { cellWidth: 50 }, 1: { cellWidth: 25 }, 2: { cellWidth: 39 }, 3: { cellWidth: 30 }, 4: { cellWidth: 24 }, 5: { cellWidth: 18 }, 6: { cellWidth: 32 }, 7: { cellWidth: 51 } },
      didDrawPage: () => {
        doc.setFillColor(...azul); doc.rect(0, 0, 297, 2.5, 'F');
        const imagen = doc.getImageProperties(logo), escala = Math.min(52 / imagen.width, 21 / imagen.height);
        doc.addImage(logo, 'PNG', 14, 8, imagen.width * escala, imagen.height * escala);
        doc.setTextColor(...azul); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('HISTORIAL DE ATENCIÓN POR SERVICIO', 178, 15, { align: 'center' });
        doc.setFontSize(11); doc.text(seccion.servicio.nombre, 178, 24, { align: 'center' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(doc.splitTextToSize(seccion.servicio.fuente, 269), 14, 35);
        doc.text(`Registros: ${seccion.filas.length} · Emisión: ${fecha.toLocaleString('es-BO', { timeZone: 'America/La_Paz' })}`, 283, 44, { align: 'right' });
      },
    });
  }
  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    doc.setPage(pagina); doc.setDrawColor(184, 207, 229); doc.line(14, 197, 283, 197); doc.setTextColor(83, 109, 136); doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    doc.text('Hospital María Esperanza', 14, 202); doc.text(`Página ${pagina} de ${paginas}`, 283, 202, { align: 'right' });
  }
  return doc;
}
