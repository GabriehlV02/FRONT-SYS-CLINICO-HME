import type { StockInsumos } from './insumosEnfermeriaApi';
import { fechaVencimientoVisible } from '../../ui/components/semaforoMedicamentos';

export async function crearReporteInsumosPdf({ insumos, servicio, almacen, sucursal, filtros, controlStock, fecha = new Date() }: {
  insumos: StockInsumos[]; servicio: string; almacen: string; sucursal: string;
  filtros: string; controlStock: boolean; fecha?: Date;
}) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const logo = new Image();
  await new Promise<void>((resolve, reject) => {
    logo.onload = () => resolve();
    logo.onerror = () => reject(new Error('No se pudo cargar el logo institucional.'));
    logo.src = '/logo-hospital-reportes.png';
  });
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' });
  const azul: [number, number, number] = [22, 57, 96];
  const gris: [number, number, number] = [83, 109, 136];
  const fechaVisible = fecha.toLocaleString('es-BO', { timeZone: 'America/La_Paz', dateStyle: 'short', timeStyle: 'short' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const detalle = doc.splitTextToSize(`Almacén: ${almacen} · Sucursal: ${sucursal}\n${filtros}`, 269) as string[];
  const inicioTabla = 44 + detalle.length * 4;
  const cabecera = () => {
    doc.setFillColor(...azul); doc.rect(0, 0, 297, 2.5, 'F');
    const escala = Math.min(56 / logo.naturalWidth, 22 / logo.naturalHeight);
    doc.addImage(logo, 'PNG', 14, 8, logo.naturalWidth * escala, logo.naturalHeight * escala);
    doc.setFont('helvetica', 'bold'); doc.setTextColor(...azul); doc.setFontSize(15);
    doc.text('INVENTARIO DE INSUMOS', 159, 15, { align: 'center' });
    doc.setTextColor(...gris); doc.setFontSize(10);
    doc.text(doc.splitTextToSize(servicio.toLocaleUpperCase('es'), 164), 159, 23, { align: 'center' });
    doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(...azul);
    doc.text(`Cantidad de ítems: ${insumos.length.toLocaleString('es-BO')}`, 283, 28, { align: 'right' });
    doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(...gris);
    doc.text(`Emisión: ${fechaVisible}`, 283, 33, { align: 'right' });
    doc.setDrawColor(184, 207, 229); doc.setLineWidth(0.5); doc.line(14, 36, 283, 36);
    doc.setFontSize(8); doc.text(detalle, 14, 42);
  };
  autoTable(doc, {
    startY: inicioTabla,
    margin: { top: inicioTabla, left: 14, right: 14, bottom: 16 },
    head: [['Ítem', 'Código', 'Stock ideal', controlStock ? 'Stock utilizable actual' : 'Stock actual', 'Unidad', 'Vencimiento']],
    body: insumos.length ? insumos.map(item => [item.nombre, item.codigo || 'Sin código', item.stockIdeal == null ? 'Sin registrar' : Number(item.stockIdeal).toLocaleString('es-BO', { maximumFractionDigits: 3 }), Number(controlStock ? item.cantidadVendible ?? item.cantidad : item.cantidad).toLocaleString('es-BO', { maximumFractionDigits: 3 }), item.unidad, fechaVencimientoVisible(item.fechaVencimiento)]) : [[{ content: 'No hay existencias con los filtros seleccionados al momento de emitir el reporte.', colSpan: 6, styles: { halign: 'center' } }]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 3, overflow: 'linebreak', textColor: azul, lineColor: [204, 220, 235], lineWidth: 0.2 },
    headStyles: { fillColor: azul, textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [236, 243, 249] },
    columnStyles: { 0: { cellWidth: 94 }, 1: { cellWidth: 35 }, 2: { cellWidth: 35, halign: 'right' }, 3: { cellWidth: 35, halign: 'right' }, 4: { cellWidth: 30 }, 5: { cellWidth: 40 } },
    rowPageBreak: 'avoid',
    didDrawPage: cabecera,
  });
  let y = ((doc as typeof doc & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? inicioTabla) + 8;
  if (y + 62 > 193) { doc.addPage(); cabecera(); y = inicioTabla; }
  doc.setDrawColor(184, 207, 229); doc.setFillColor(236, 243, 249); doc.setLineWidth(0.3);
  doc.roundedRect(14, y, 269, 23, 2, 2, 'FD');
  doc.setTextColor(...azul); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  doc.text(`Cantidad de ítems: ${insumos.length.toLocaleString('es-BO')}`, 19, y + 9);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text(almacen === 'Sin almacén asignado' ? 'Sin almacén asignado al servicio; no se consultaron existencias.' : 'Existencias actuales consultadas al momento de la emisión.', 19, y + 18);
  doc.setDrawColor(...azul); doc.line(30, y + 49, 120, y + 49); doc.line(177, y + 49, 267, y + 49);
  doc.text('Firma encargada del servicio', 75, y + 55, { align: 'center' });
  doc.text('Firma encargado de control y seguimiento', 222, y + 55, { align: 'center' });
  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    doc.setPage(pagina); doc.setDrawColor(184, 207, 229); doc.line(14, 197, 283, 197);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...gris);
    doc.text('Hospital María Esperanza', 14, 202);
    doc.text(`Página ${pagina} de ${paginas}`, 283, 202, { align: 'right' });
  }
  return doc;
}
