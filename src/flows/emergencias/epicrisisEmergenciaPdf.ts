import { jsPDF } from 'jspdf';

import { estructuraEpicrisis, contenidoEpicrisis } from '../internacion/epicrisisEstructura.ts';
export const camposEpicrisisEmergencia = estructuraEpicrisis.map(s => [s.id,s.titulo] as const);

/** Formato de epicrisis independiente: ficha tabulada y relato clínico continuo. */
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
    const margen = 17, ancho = 176, limite = 267, interlineado = tamano * .43;
    let y = 0;
    const fuente = (negrita = false, size = tamano) => { pdf.setFont('helvetica', negrita ? 'bold' : 'normal'); pdf.setFontSize(size); pdf.setTextColor(25); };
    const encabezado = () => {
      if (logo) {
        const medidas = pdf.getImageProperties(logo);
        const escala = Math.min(43 / medidas.width, 15 / medidas.height);
        pdf.addImage(logo, 'PNG', margen, 10, medidas.width * escala, medidas.height * escala);
      } else { fuente(true, 10); pdf.text('HOSPITAL MARÍA ESPERANZA', margen, 17); }
      fuente(true, 14); pdf.text('EPICRISIS', 105, 20, { align: 'center' });
      fuente(true, 10); const servicio=pdf.splitTextToSize(`SERVICIO DE ATENCIÓN: ${datos.servicioEgreso || 'Sin registrar'}`, ancho); pdf.text(servicio, 105, 26, {align:'center'});
      pdf.setDrawColor(140); pdf.setLineWidth(.25); pdf.line(margen, 31, 193, 31);
      y = 36;
    };
    const nueva = () => { pdf.addPage(); encabezado(); };
    const espacio = (alto: number) => { if (y + alto > limite) nueva(); };
    encabezado();
    const filas = [
      [{ etiqueta: 'NOMBRE COMPLETO DEL PACIENTE', valor: datos.paciente || [datos.nombres, datos.apellidoPaterno, datos.apellidoMaterno].filter(Boolean).join(' '), ancho: 101 }, { etiqueta: 'EDAD', valor: datos.edad, ancho: 32 }, { etiqueta: 'N.º HISTORIA CLÍNICA', valor: datos.historiaClinica, ancho: 43 }],
      [{ etiqueta: 'DEPARTAMENTO', valor: datos.departamento, ancho: 44 }, { etiqueta: 'LOCALIDAD', valor: datos.localidad, ancho: 44 }, { etiqueta: 'FECHA Y HORA DE INGRESO', valor: fecha(datos.fechaIngreso), ancho: 44 }, { etiqueta: 'FECHA Y HORA DE EGRESO', valor: fecha(datos.fechaEgreso), ancho: 44 }],
    ];
    for (const fila of filas) {
      const celdas = fila.map(c => { fuente(false, 9); return { ...c, lineas: pdf.splitTextToSize(c.valor || 'Sin registrar', c.ancho - 5) as string[] }; });
      const alto = 9 + Math.max(...celdas.map(c => c.lineas.length)) * 3.8;
      let x = margen;
      celdas.forEach(c => {
        pdf.setDrawColor(80); pdf.rect(x, y, c.ancho, alto);
        fuente(true, 7); pdf.text(c.etiqueta, x + c.ancho / 2, y + 3.5, {align:'center'});
        fuente(false, 9); pdf.text(c.lineas, x + 2.5, y + 9);
        x += c.ancho;
      });
      y += alto;
    }
    y += 7;
    for (const [indice, [id, titulo]] of camposEpicrisisEmergencia.entries()) {
      // El bloque de diagnósticos abre la segunda hoja como en el modelo.
      if (id === 'diagnosticosIngreso' && pdf.getNumberOfPages() === 1) nueva();
      espacio(interlineado * 3);
      fuente(true); pdf.text(`${indice+1}.  ${titulo.toLocaleUpperCase('es')}:`, margen, y); y += interlineado + 1;
      fuente();
      const lineas = pdf.splitTextToSize(contenidoEpicrisis(datos,id).trim() || 'Sin registrar', ancho) as string[];
      for (const linea of lineas) {
        if (y + interlineado > limite) {
          nueva(); fuente(true, tamano - .5); pdf.text(`${titulo.toLocaleUpperCase('es')} (CONTINUACIÓN)`, margen, y); y += interlineado + 1;
        }
        fuente(); pdf.text(linea, margen, y); y += interlineado;
      }
      y += 3;
    }
    espacio(16); y += 10; pdf.setDrawColor(100); pdf.line(123, y, 193, y);
    fuente(false, 8); pdf.text(datos.medico || 'Médico responsable', 158, y + 4, { align: 'center' }); pdf.text(`Firma y sello · Matrícula: ${datos.matricula || 'Sin registrar'}`,158,y+8,{align:'center'});
    const total = pdf.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      pdf.setPage(i); fuente(false, 7); pdf.setDrawColor(180); pdf.line(margen, 281, 193, 281);
      pdf.text(`H.C. ${datos.historiaClinica || 'Sin registrar'} · Epicrisis`, margen, 286);
      pdf.text(`Página ${i} de ${total}`, 193, 286, { align: 'right' });
    }
    return pdf;
  };
  let documento = construir(10.5);
  for (const size of [10, 9.5]) {
    if (documento.getNumberOfPages() <= 3) break;
    documento = construir(size);
  }
  if (documento.getNumberOfPages() > 3) throw new Error('El contenido supera las 3 hojas con letra legible. Resume los apartados extensos para imprimir; no se ha recortado ningún texto.');
  return { blob: documento.output('blob'), paginas: documento.getNumberOfPages() };
}
