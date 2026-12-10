import { jsPDF } from 'jspdf';

export const camposEpicrisisEmergencia = [
  ['resumenClinico', 'Resumen del examen clínico'],
  ['examenIngreso', 'Examen físico de ingreso'],
  ['signosIngreso', 'Signos vitales de ingreso'],
  ['examenEgreso', 'Examen físico de egreso'],
  ['signosEgreso', 'Signos vitales de egreso'],
  ['estudios', 'Estudios complementarios'],
  ['diagnosticosIngreso', 'Diagnósticos de ingreso'],
  ['evolucion', 'Evolución durante la atención'],
  ['diagnosticosEgreso', 'Diagnósticos de egreso'],
  ['tratamiento', 'Tratamiento médico'],
  ['tratamientoAlta', 'Tratamiento al alta'],
  ['controles', 'Controles y recomendaciones'],
  ['signosAlarma', 'Signos de alarma'],
] as const;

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
      fuente(true, 15); pdf.text('EPICRISIS', 193, 20, { align: 'right' });
      pdf.setDrawColor(140); pdf.setLineWidth(.25); pdf.line(margen, 28, 193, 28);
      y = 34;
    };
    const nueva = () => { pdf.addPage(); encabezado(); };
    const espacio = (alto: number) => { if (y + alto > limite) nueva(); };
    encabezado();
    const filas = [
      [['A. PATERNO', datos.apellidoPaterno], ['A. MATERNO', datos.apellidoMaterno], ['NOMBRES', datos.nombres], ['EDAD', datos.edad], ['N.º H.C.', datos.historiaClinica]],
      [['LOCALIDAD', datos.localidad], ['PROVINCIA', datos.provincia], ['DPTO.', datos.departamento], ['FECHA DE INGRESO', fecha(datos.fechaIngreso)], ['FECHA DE EGRESO', fecha(datos.fechaEgreso)]],
      [['SERVICIO DE EGRESO', datos.servicioEgreso], ['MÉDICO RESPONSABLE', datos.medico], ['MATRÍCULA', datos.matricula], ['DOCUMENTO', datos.documento]],
    ];
    for (const fila of filas) {
      const celda = ancho / fila.length;
      const celdas = fila.map(([etiqueta, valor]) => { fuente(false, 9); return { etiqueta, lineas: pdf.splitTextToSize(valor || 'Sin registrar', celda - 5) as string[] }; });
      const alto = 8 + Math.max(...celdas.map(c => c.lineas.length)) * 3.8;
      celdas.forEach((c, i) => {
        const x = margen + i * celda;
        pdf.setDrawColor(150); pdf.rect(x, y, celda, alto);
        fuente(true, 6.6); pdf.text(c.etiqueta, x + 2, y + 3.5);
        fuente(false, 9); pdf.text(c.lineas, x + 2, y + 8);
      });
      y += alto;
    }
    y += 7;
    for (const [id, titulo] of camposEpicrisisEmergencia) {
      // El bloque de diagnósticos abre la segunda hoja como en el modelo.
      if (id === 'diagnosticosIngreso' && pdf.getNumberOfPages() === 1) nueva();
      espacio(interlineado * 3);
      fuente(true); pdf.text(`${titulo.toLocaleUpperCase('es')}:`, margen, y); y += interlineado + 1;
      fuente();
      const lineas = pdf.splitTextToSize((datos[id] || '').trim() || 'Sin registrar', ancho) as string[];
      for (const linea of lineas) {
        if (y + interlineado > limite) {
          nueva(); fuente(true, tamano - .5); pdf.text(`${titulo.toLocaleUpperCase('es')} (CONTINUACIÓN)`, margen, y); y += interlineado + 1;
        }
        fuente(); pdf.text(linea, margen, y); y += interlineado;
      }
      y += 3;
    }
    espacio(16); y += 10; pdf.setDrawColor(100); pdf.line(123, y, 193, y);
    fuente(false, 8); pdf.text('Firma y sello del médico responsable', 158, y + 4, { align: 'center' });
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
