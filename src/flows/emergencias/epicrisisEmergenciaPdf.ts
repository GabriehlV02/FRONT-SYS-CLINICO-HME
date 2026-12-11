import { jsPDF } from 'jspdf';

import { estructuraEpicrisis, contenidoEpicrisis } from '../internacion/epicrisisEstructura.ts';
export const camposEpicrisisEmergencia = estructuraEpicrisis.map(s => [s.id,s.titulo] as const);

/** Formato institucional de epicrisis con ficha clínica y apartados legibles. */
export async function crearEpicrisisEmergenciaPdf(datos: Record<string, string>, logo?: string) {
  if (!logo && typeof Image !== 'undefined') {
    const imagen = new Image();
    await new Promise<void>((resolve, reject) => {
      imagen.onload = () => resolve(); imagen.onerror = () => reject(new Error('No se pudo cargar el logo institucional.'));
      imagen.src = '/logo-hospital-reportes.png';
    });
    const canvas = document.createElement('canvas'); canvas.width = imagen.naturalWidth; canvas.height = imagen.naturalHeight;
    const contexto = canvas.getContext('2d');
    if (!contexto) throw new Error('No se pudo preparar el logo institucional.');
    contexto.drawImage(imagen, 0, 0); logo = canvas.toDataURL('image/png');
  }
  const fecha = (valor: string) => {
    if (!valor) return 'Sin registrar';
    const [dia, hora] = valor.split('T');
    return `${dia.split('-').reverse().join('/')} ${hora || ''}`.trim();
  };
  const construir = (tamano: number) => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
    const margen = 16, ancho = 178, limite = 267, interlineado = tamano * .42;
    let y = 0;
    const fuente = (negrita = false, size = tamano, color: [number, number, number] = [39, 57, 72]) => {
      pdf.setFont('helvetica', negrita ? 'bold' : 'normal');
      pdf.setFontSize(size);
      pdf.setTextColor(color[0], color[1], color[2]);
    };
    const encabezado = () => {
      pdf.setFillColor(29, 57, 110);
      pdf.rect(0, 0, 210, 2, 'F');
      if (logo) {
        const medidas = pdf.getImageProperties(logo);
        const escala = Math.min(43 / medidas.width, 17 / medidas.height);
        pdf.addImage(logo, 'PNG', margen, 8, medidas.width * escala, medidas.height * escala);
      } else {
        fuente(true, 8, [29, 57, 110]);
        pdf.text(['HOSPITAL', 'MARÍA ESPERANZA'], margen, 13);
      }
      const textoX = margen + 49;
      fuente(true, 18, [29, 57, 110]);
      pdf.text('Epicrisis', textoX, 15);
      fuente(true, 7.5, [22, 126, 167]);
      pdf.text('RESUMEN CLÍNICO DE EGRESO', textoX, 20);
      fuente(false, 8.5, [91, 110, 128]);
      const servicio = pdf.splitTextToSize(`Servicio de atención: ${datos.servicioEgreso || 'Sin registrar'}`, 193 - textoX) as string[];
      pdf.text(servicio, textoX, 25);
      const separador = Math.max(31, 22 + servicio.length * 3.8);
      pdf.setDrawColor(207, 222, 232);
      pdf.setLineWidth(.35);
      pdf.line(margen, separador, 194, separador);
      y = separador + 5;
    };
    const nueva = () => { pdf.addPage(); encabezado(); };
    encabezado();
    pdf.setFillColor(22, 126, 167);
    pdf.roundedRect(margen, y, 1.5, 4, .6, .6, 'F');
    fuente(true, 7.5, [29, 57, 110]);
    pdf.text('DATOS DEL PACIENTE Y DEL EPISODIO', margen + 4, y + 3);
    y += 6;
    const filas = [
      [{ etiqueta: 'NOMBRE COMPLETO DEL PACIENTE', valor: datos.paciente || [datos.nombres, datos.apellidoPaterno, datos.apellidoMaterno].filter(Boolean).join(' '), ancho: 101 }, { etiqueta: 'EDAD', valor: datos.edad, ancho: 32 }, { etiqueta: 'N.º HISTORIA CLÍNICA', valor: datos.historiaClinica, ancho: 43 }],
      [{ etiqueta: 'DEPARTAMENTO', valor: datos.departamento, ancho: 44 }, { etiqueta: 'LOCALIDAD', valor: datos.localidad, ancho: 44 }, { etiqueta: 'FECHA Y HORA DE INGRESO', valor: fecha(datos.fechaIngreso), ancho: 44 }, { etiqueta: 'FECHA Y HORA DE EGRESO', valor: fecha(datos.fechaEgreso), ancho: 44 }],
    ];
    for (const fila of filas) {
      const celdas = fila.map(c => {
        fuente(false, 9.2);
        return { ...c, lineas: pdf.splitTextToSize(c.valor || 'Sin registrar', c.ancho - 5) as string[] };
      });
      const alto = Math.max(13, 8.5 + Math.max(...celdas.map(c => c.lineas.length)) * 4);
      let x = margen;
      celdas.forEach(c => {
        pdf.setDrawColor(214, 226, 234);
        pdf.setFillColor(248, 251, 253);
        pdf.rect(x, y, c.ancho, alto, 'FD');
        fuente(true, 6.8, [76, 105, 124]);
        pdf.text(c.etiqueta, x + 2.5, y + 3.6);
        fuente(false, 9.2, [35, 57, 74]);
        pdf.text(c.lineas, x + 2.5, y + 9);
        x += c.ancho;
      });
      y += alto;
    }
    y += 6;
    const encabezadoSeccion = (indice: number, titulo: string, continuacion = false) => {
      pdf.setFillColor(237, 246, 251);
      pdf.roundedRect(margen, y, ancho, 7.5, 1.3, 1.3, 'F');
      pdf.setFillColor(22, 126, 167);
      pdf.roundedRect(margen, y, 1.8, 7.5, .8, .8, 'F');
      fuente(true, 9.1, [29, 57, 110]);
      const etiqueta = continuacion
        ? `${titulo.toLocaleUpperCase('es')} (CONTINUACIÓN)`
        : `${indice + 1}.  ${titulo.toLocaleUpperCase('es')}:`;
      pdf.text(etiqueta, margen + 4, y + 5.2);
      y += 10;
    };
    for (const [indice, [id, titulo]] of camposEpicrisisEmergencia.entries()) {
      const texto = contenidoEpicrisis(datos, id).trim();
      const sinRegistro = !texto;
      const lineas = pdf.splitTextToSize(texto || 'Sin registrar', ancho - 7) as string[];
      if (y + 10 + interlineado > limite) nueva();
      encabezadoSeccion(indice, titulo);
      for (const linea of lineas) {
        if (y + interlineado > limite) {
          nueva();
          encabezadoSeccion(indice, titulo, true);
        }
        fuente(false, 9.6, sinRegistro ? [116, 132, 145] : [43, 61, 77]);
        if (sinRegistro) pdf.setFont('helvetica', 'italic');
        pdf.text(linea, margen + 4, y);
        y += interlineado;
      }
      y += 2.5;
    }
    if (y + 28 > limite) nueva();
    pdf.setDrawColor(214, 226, 234);
    pdf.setFillColor(248, 251, 253);
    pdf.roundedRect(margen, y + 2, ancho, 26, 1.5, 1.5, 'FD');
    fuente(true, 7.2, [29, 57, 110]);
    pdf.text('MÉDICO RESPONSABLE', margen + 5, y + 8);
    fuente(false, 9, [43, 61, 77]);
    pdf.text(datos.medico || 'Sin registrar', margen + 5, y + 14);
    fuente(false, 7.5, [91, 110, 128]);
    pdf.text(`Matrícula profesional: ${datos.matricula || 'Sin registrar'}`, margen + 5, y + 20);
    pdf.setDrawColor(119, 143, 159);
    pdf.setLineWidth(.3);
    pdf.line(125, y + 17, 190, y + 17);
    fuente(true, 7, [91, 110, 128]);
    pdf.text('FIRMA Y SELLO', 157.5, y + 23, { align: 'center' });
    const total = pdf.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      pdf.setPage(i);
      fuente(false, 7, [91, 110, 128]);
      pdf.setDrawColor(214, 226, 234);
      pdf.setLineWidth(.3);
      pdf.line(margen, 281, 194, 281);
      pdf.text(`H.C. ${datos.historiaClinica || 'Sin registrar'} · Epicrisis`, margen, 286);
      pdf.text(`Página ${i} de ${total}`, 194, 286, { align: 'right' });
    }
    return pdf;
  };
  const documento = construir(10.5);
  return { blob: documento.output('blob'), paginas: documento.getNumberOfPages() };
}
