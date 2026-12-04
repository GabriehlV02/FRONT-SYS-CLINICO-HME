import type { StockInsumos } from '../emergencias/insumosEnfermeriaApi';

export type InsumosReporte = { servicio: string; almacen: string; items: StockInsumos[] };

export async function crearReporteInsumosServicios(secciones: InsumosReporte[], logo: string | HTMLImageElement, fecha = new Date()) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' });
  const azul: [number, number, number] = [22, 57, 96];
  const emision = fecha.toLocaleString('es-BO', { timeZone: 'America/La_Paz', dateStyle: 'short', timeStyle: 'short' });
  for (const [indice, seccion] of secciones.entries()) {
    if (indice) doc.addPage();
    autoTable(doc, {
      startY: 47, margin: { top: 47, bottom: 17, left: 14, right: 14 }, theme: 'grid',
      head: [['Insumo', 'Código', 'Unidad', 'Cantidad', 'Familia', 'Estado']],
      body: seccion.items.length ? seccion.items.map(item => [item.nombre, item.codigo, item.unidad, Number(item.cantidad).toLocaleString('es-BO'), item.familia || 'Sin familia', item.estado === 'ACTIVO' && item.estado_producto === 'ACTIVO' ? 'Activo' : 'Inactivo']) : [[{ content: 'No hay insumos registrados con los filtros seleccionados.', colSpan: 6, styles: { halign: 'center' } }]],
      styles: { fontSize: 9, cellPadding: 3, overflow: 'linebreak', textColor: azul, lineColor: [205, 225, 240], lineWidth: .2 },
      headStyles: { fillColor: azul, textColor: [255, 255, 255] },
      columnStyles: { 0: { cellWidth: 85 }, 1: { cellWidth: 35 }, 2: { cellWidth: 40 }, 3: { cellWidth: 29 }, 4: { cellWidth: 45 }, 5: { cellWidth: 35 } },
      alternateRowStyles: { fillColor: [238, 247, 254] },
      didDrawPage: () => {
        doc.setFillColor(...azul); doc.rect(0, 0, 297, 2.5, 'F');
        const imagen = doc.getImageProperties(logo), escala = Math.min(53 / imagen.width, 21 / imagen.height);
        doc.addImage(logo, 'PNG', 14, 8, imagen.width * escala, imagen.height * escala);
        doc.setTextColor(...azul); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
        doc.text('REPORTE DE INSUMOS POR SERVICIO', 178, 15, { align: 'center' });
        doc.setFontSize(11); doc.text(seccion.servicio, 178, 24, { align: 'center' });
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
        doc.text(doc.splitTextToSize(`Almacén: ${seccion.almacen}`, 200), 14, 36);
        doc.text(`Ítems: ${seccion.items.length} · Emisión: ${emision}`, 283, 42, { align: 'right' });
      },
    });
  }
  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    doc.setPage(pagina); doc.setDrawColor(184, 207, 229); doc.line(14, 197, 283, 197);
    doc.setTextColor(83, 109, 136); doc.setFontSize(8); doc.setFont('helvetica', 'normal');
    doc.text('Hospital María Esperanza', 14, 202); doc.text(`Página ${pagina} de ${paginas}`, 283, 202, { align: 'right' });
  }
  return doc;
}
