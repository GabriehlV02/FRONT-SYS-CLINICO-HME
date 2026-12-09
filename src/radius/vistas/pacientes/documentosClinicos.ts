import { apiFetch } from "../../api";

export type SeccionHojaClinica = {
  titulo: string;
  contenido: string | string[];
  formato?: "ficha";
};

export type HojaClinicaPdf = {
  institucional?: boolean;
  consultaExterna?: { identificacion: Record<string,string>; fechaCierre?: string; especialidad?: string };
  titulo: string;
  servicio: string;
  paciente: string;
  ci: string;
  historiaClinica?: string;
  fecha: string;
  membrete?: { medico: string; fechaHora: string; diasInternacion: string; emitido: string };
  secciones: SeccionHojaClinica[];
};

export async function crearHojaClinicaPdf(datos: HojaClinicaPdf): Promise<Blob> {
  if (datos.consultaExterna) {
    const { crearHistoriaConsultaExternaPdf } = await import("./historiaConsultaExternaPdf");
    return crearHistoriaConsultaExternaPdf(datos);
  }
  if (datos.institucional && !datos.membrete) {
    const { crearHojaClinicaCompacta } = await import("./hojaClinicaCompacta");
    return crearHojaClinicaCompacta(datos);
  }
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const margen = 16;
  const anchoTexto = ancho - margen * 2;
  let y = 17;
  let logo: string | null = null;
  if (datos.membrete || datos.institucional) {
    const imagen = new Image();
    await new Promise<void>((resolve, reject) => {
      imagen.onload = () => resolve();
      imagen.onerror = () => reject(new Error("No se pudo cargar el logo institucional."));
      imagen.src = "/logo-hospital-reportes.png";
    });
    const lienzo = document.createElement("canvas");
    lienzo.width = imagen.naturalWidth;
    lienzo.height = imagen.naturalHeight;
    const contexto = lienzo.getContext("2d");
    if (!contexto) throw new Error("No se pudo preparar el logo institucional.");
    contexto.drawImage(imagen, 0, 0);
    logo = lienzo.toDataURL("image/png");
  }

  const encabezado = () => {
    pdf.setFillColor(18, 56, 98);
    pdf.rect(0, 0, ancho, 3, "F");
    if (datos.membrete && logo) {
      const medidas = pdf.getImageProperties(logo);
      const escala = Math.min(43 / medidas.width, 19 / medidas.height);
      pdf.addImage(logo, "PNG", margen, 7, medidas.width * escala, medidas.height * escala);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(19);
      pdf.setTextColor(29, 57, 110);
      const titulo = pdf.splitTextToSize(datos.titulo, anchoTexto - 51);
      pdf.text(titulo, margen + 51, 13);
      const abajoTitulo = 13 + (titulo.length - 1) * 6;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(83, 109, 136);
      pdf.text(`Servicio: ${datos.servicio}`, margen + 51, abajoTitulo + 6);
      pdf.setFontSize(7);
      pdf.text(`Emitido: ${datos.membrete.emitido}`, ancho - margen, abajoTitulo + 13, { align: "right" });
      y = Math.max(33, abajoTitulo + 18);
      pdf.setDrawColor(185, 207, 229);
      pdf.line(margen, y, ancho - margen, y);
      y += 7;
      pdf.setFontSize(8.5);
      pdf.setTextColor(35, 65, 91);
      const inicioFicha = y - 3;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      const nombre = pdf.splitTextToSize(datos.paciente, anchoTexto - 12);
      const medico = pdf.splitTextToSize(datos.membrete.medico, anchoTexto - 12);
      const altoFicha = 34 + nombre.length * 4.5 + medico.length * 4;
      pdf.setFillColor(240, 248, 253);
      pdf.setDrawColor(203, 225, 240);
      pdf.roundedRect(margen, inicioFicha, anchoTexto, altoFicha, 2, 2, "FD");
      pdf.setFillColor(17, 148, 195);
      pdf.rect(margen, inicioFicha + 3, 1, altoFicha - 6, "F");
      const etiqueta = (texto: string, x: number, linea: number) => {
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(6.8); pdf.setTextColor(91, 130, 155);
        pdf.text(texto, x, linea);
      };
      const texto = (valor: string | string[], x: number, linea: number, tamano = 8.5) => {
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(tamano); pdf.setTextColor(28, 72, 107);
        pdf.text(valor, x, linea);
      };
      const x = margen + 5, derecha = margen + anchoTexto * .55;
      etiqueta("PACIENTE", x, y + 1);
      texto(nombre, x, y + 6, 10);
      y += nombre.length * 4.5 + 9;
      etiqueta("CI / DOCUMENTO", x, y);
      etiqueta("HISTORIA CLÍNICA", derecha, y);
      texto(datos.ci || "Sin documento", x, y + 4);
      texto(datos.historiaClinica || "Sin registrar", derecha, y + 4);
      y += 10;
      etiqueta("MÉDICO REDACTOR", x, y);
      texto(medico, x, y + 4);
      y += medico.length * 4 + 6;
      etiqueta("FECHA Y HORA", x, y);
      etiqueta("DÍAS INTERNADO", derecha, y);
      texto(datos.membrete.fechaHora, x, y + 4);
      texto(datos.membrete.diasInternacion, derecha, y + 4);
      y = inicioFicha + altoFicha + 8;
      return;
    }
    if (datos.institucional && logo) {
      const medidas = pdf.getImageProperties(logo);
      const escala = Math.min(48 / medidas.width, 20 / medidas.height);
      pdf.addImage(logo, 'PNG', margen, 9, medidas.width * escala, medidas.height * escala);
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13); pdf.setTextColor(24, 59, 105);
      const titulo = pdf.splitTextToSize(datos.titulo, anchoTexto - 58) as string[];
      pdf.text(titulo, margen + 58, 15);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
      const servicio = pdf.splitTextToSize(datos.servicio, anchoTexto - 58) as string[];
      pdf.text(servicio, margen + 58, 15 + titulo.length * 6);
      y = Math.max(33, 19 + titulo.length * 6 + servicio.length * 4);
      pdf.setDrawColor(24, 59, 105); pdf.setLineWidth(.6); pdf.line(margen, y, ancho - margen, y);
      y += 8; pdf.setFontSize(9); pdf.setTextColor(35, 65, 91);
      for (const dato of [`Paciente: ${datos.paciente}`, `CI: ${datos.ci}    Historia: ${datos.historiaClinica || 'Sin registrar'}`, `Fecha y hora: ${datos.fecha}`]) {
        const lineas = pdf.splitTextToSize(dato, anchoTexto) as string[]; pdf.text(lineas, margen, y); y += lineas.length * 4.5 + 2;
      }
      y += 4; return;
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.setTextColor(18, 56, 98);
    pdf.text("HOSPITAL MARÍA ESPERANZA", margen, 12);
    pdf.setFontSize(7.5);
    pdf.setTextColor(83, 109, 136);
    pdf.text(datos.servicio.toLocaleUpperCase("es"), ancho - margen, 12, { align: "right" });
    pdf.setDrawColor(185, 207, 229);
    pdf.setLineWidth(0.35);
    pdf.line(margen, 16, ancho - margen, 16);
    y = 24;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.setTextColor(18, 56, 98);
    const lineasTitulo = pdf.splitTextToSize(datos.titulo.toLocaleUpperCase("es"), anchoTexto);
    pdf.text(lineasTitulo, margen, y);
    y += lineasTitulo.length * 6 + 3;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(35, 65, 91);
    const paciente = `PACIENTE: ${datos.paciente}    CI: ${datos.ci || "Sin documento"}`;
    pdf.text(pdf.splitTextToSize(paciente, anchoTexto), margen, y);
    y += 5;
    if (datos.historiaClinica) {
      pdf.text(`HISTORIA CLÍNICA: ${datos.historiaClinica}`, margen, y);
      y += 5;
    }
    pdf.text(`FECHA: ${datos.fecha}`, margen, y);
    y += 7;
    pdf.setDrawColor(185, 207, 229);
    pdf.line(margen, y, ancho - margen, y);
    y += 6;
  };

  const nuevaPagina = () => {
    pdf.addPage("a4", "portrait");
    encabezado();
  };

  encabezado();
  let numeroSeccion = 0;
  for (const seccion of datos.secciones) {
    const contenido = (Array.isArray(seccion.contenido) ? seccion.contenido : [seccion.contenido])
      .map((linea) => linea.trim())
      .filter(Boolean);
    if (!contenido.length) continue;
    if (datos.membrete || datos.institucional) {
      numeroSeccion++;
      const dibujarTitulo = (continuacion = false) => {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8.5);
        const titulo = pdf.splitTextToSize(`${seccion.titulo}${continuacion ? " (continuación)" : ""}`, anchoTexto - 15);
        const alturaTitulo = Math.max(9, titulo.length * 4 + 4);
        pdf.setFillColor(231, 243, 251);
        pdf.roundedRect(margen, y - 4, anchoTexto, alturaTitulo, 1.5, 1.5, "F");
        pdf.setFillColor(14, 135, 185);
        pdf.roundedRect(margen + 2, y - 2.5, 7, 6, 1, 1, "F");
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(6.5);
        pdf.text(String(numeroSeccion).padStart(2, "0"), margen + 5.5, y + 1.5, { align: "center" });
        pdf.setTextColor(25, 80, 118);
        pdf.setFontSize(8.5);
        pdf.text(titulo, margen + 12, y + 1);
        y += alturaTitulo + 2;
      };
      if (y + 20 > alto - 19) nuevaPagina();
      dibujarTitulo();
      if (seccion.formato === "ficha") {
        const anchoCelda = (anchoTexto - 4) / 2;
        for (let indice = 0; indice < contenido.length; indice += 2) {
          pdf.setFont("helvetica", "normal"); pdf.setFontSize(8);
          const celdas = contenido.slice(indice, indice + 2).map(valor => {
            const separador = valor.indexOf(":");
            return { titulo: separador >= 0 ? valor.slice(0, separador) : "", lineas: pdf.splitTextToSize(separador >= 0 ? valor.slice(separador + 1).trim() : valor, anchoCelda - 8) as string[] };
          });
          const alturaFila = Math.max(15, ...celdas.map(celda => 9 + celda.lineas.length * 3.8));
          if (y + alturaFila > alto - 19) { nuevaPagina(); dibujarTitulo(true); }
          celdas.forEach((celda, columna) => {
            const x = margen + columna * (anchoCelda + 4);
            pdf.setFillColor(248, 251, 253); pdf.setDrawColor(218, 231, 240);
            pdf.roundedRect(x, y - 2, anchoCelda, alturaFila, 1.5, 1.5, "FD");
            pdf.setFont("helvetica", "bold"); pdf.setFontSize(6.5); pdf.setTextColor(94, 128, 151);
            pdf.text(celda.titulo.toLocaleUpperCase("es"), x + 4, y + 2);
            pdf.setFont("helvetica", "normal"); pdf.setFontSize(8); pdf.setTextColor(35, 65, 91);
            pdf.text(celda.lineas, x + 4, y + 7);
          });
          y += alturaFila + 3;
        }
      } else {
        pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5);
        const lineas = contenido.flatMap(linea => pdf.splitTextToSize(linea, anchoTexto - 6));
        for (const linea of lineas) {
          if (y + 4.4 > alto - 19) { nuevaPagina(); dibujarTitulo(true); }
          pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5);
          if (contenido.length === 1 && contenido[0] === "Sin registrar") pdf.setTextColor(135, 151, 163);
          else pdf.setTextColor(42, 61, 76);
          pdf.text(linea, margen + 3, y); y += 4.4;
        }
      }
      y += 7;
      continue;
    }
    const lineas = contenido.flatMap((linea) => pdf.splitTextToSize(linea, anchoTexto));
    const altura = 5 + lineas.length * 4.3 + 5;
    if (y + altura > alto - 17) nuevaPagina();
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(18, 56, 98);
    pdf.text(seccion.titulo.toLocaleUpperCase("es"), margen, y);
    y += 5;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8.5);
    pdf.setTextColor(35, 65, 91);
    for (const linea of lineas) {
      if (y > alto - 15) nuevaPagina();
      pdf.text(linea, margen, y);
      y += 4.3;
    }
    y += 5;
  }

  for (let pagina = 1; pagina <= pdf.getNumberOfPages(); pagina++) {
    pdf.setPage(pagina);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(103, 128, 147);
    if (datos.membrete || datos.institucional) {
      pdf.setDrawColor(202, 223, 238); pdf.line(margen, alto - 13, ancho - margen, alto - 13);
      pdf.text(`${datos.titulo} · ${datos.historiaClinica || datos.ci}`, margen, alto - 8);
    }
    pdf.text(`Hoja clínica · ${pagina} de ${pdf.getNumberOfPages()}`, ancho - margen, alto - 8, { align: "right" });
  }

  return pdf.output("blob");
}

export async function archivarHojaClinica(datos: {
  pacienteId: string;
  referenciaId: string;
  categoriaReferencia?: "emergencia" | "cita";
  tipo: "hoja_atencion_emergencia" | "hoja_consulta_ambulatoria";
  titulo: string;
  archivo: Blob;
}): Promise<void> {
  const formulario = new FormData();
  const nombreArchivo = `${datos.tipo}-${datos.referenciaId}.pdf`;
  formulario.append("archivo", datos.archivo, nombreArchivo);
  formulario.append("tipo", datos.tipo);
  formulario.append("titulo", datos.titulo);
  formulario.append("referencia_id", datos.referenciaId);
  formulario.append("categoria_referencia", datos.categoriaReferencia || "emergencia");

  const ruta = datos.categoriaReferencia === "cita"
    ? `/api/v1/citas/${encodeURIComponent(datos.referenciaId)}/documento-clinico`
    : datos.pacienteId ? `/api/v1/pacientes/${encodeURIComponent(datos.pacienteId)}/documentos-clinicos` : `/api/v1/emergencias/${encodeURIComponent(datos.referenciaId)}/reportes`;
  const respuesta = await apiFetch(ruta, {
    method: "POST",
    body: formulario,
  });
  const resultado = await respuesta.json().catch(() => null) as { message?: string; errors?: Record<string, string[]> } | null;
  if (!respuesta.ok) {
    const detalle = resultado?.errors && Object.values(resultado.errors).flat().find(Boolean);
    throw new Error(detalle || resultado?.message || "No se pudo guardar la hoja en la historia clínica.");
  }
}
