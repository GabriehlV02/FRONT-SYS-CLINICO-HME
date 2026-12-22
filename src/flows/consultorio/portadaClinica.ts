import type { PacienteHistoria } from "./ConsultorioView";

export async function crearPortadaClinica(
  paciente: PacienteHistoria,
  contenido: string,
  titulo = "Historia clínica",
) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4", unit: "mm", compress: true });
  const azul = "#103955", turquesa = "#007E86", gris = "#45657B";
  const texto = (valor: string, x: number, y: number, puntos: number, color: string, negrita = false) => {
    pdf.setFont("helvetica", negrita ? "bold" : "normal").setFontSize(puntos).setTextColor(color);
    pdf.text(valor, x, y);
  };
  const campo = (valor: string, x: number, y: number, ancho: number, puntos: number) => {
    pdf.setFont("helvetica", "bold").setTextColor(azul);
    let lineas: string[];
    do {
      pdf.setFontSize(puntos--);
      lineas = pdf.splitTextToSize(valor?.trim() || "Sin registrar", ancho);
    } while (lineas.length > 2 && puntos >= 9);
    pdf.text(lineas, x, y);
  };

  pdf.setFillColor(turquesa).rect(0, 0, 210, 3, "F");
  const logo = new Image();
  logo.src = "/logo-hospital-reportes.png";
  try {
    await logo.decode();
    pdf.addImage(logo, "PNG", 18, 13, 66, 22, undefined, "FAST");
  } catch {
    texto("Hospital María Esperanza", 18, 27, 16, azul, true);
  }
  texto("ARCHIVO CLÍNICO", 149, 23, 10, turquesa, true);
  texto("María Esperanza", 149, 30, 11, gris);

  pdf.setFillColor(azul).rect(0, 46, 210, 66, "F");
  pdf.setFillColor("#15506B").circle(182, 79, 28, "F");
  pdf.setFillColor("#1D6981").roundedRect(175, 60, 14, 38, 2, 2, "F");
  pdf.roundedRect(163, 72, 38, 14, 2, 2, "F");
  pdf.setDrawColor("#68DFD4").setLineWidth(0.9);
  pdf.lines([[13,0],[3,-4],[4,8],[4,-16],[5,21],[4,-9],[4,0],[3,-3],[3,3],[15,0]], 152, 80);
  texto("DOCUMENTACIÓN DEL PACIENTE", 18, 68, 10, "#90E9E0", true);
  texto(titulo, 18, 88, 32, "#FFFFFF", true);
  pdf.setFillColor(turquesa).rect(18, 110, 40, 2, "F");

  texto("NOMBRE COMPLETO", 18, 133, 10, turquesa, true);
  campo(paciente.nombre, 18, 146, 174, 21);
  pdf.setFillColor("#EFF7FA").roundedRect(18, 168, 174, 39, 3, 3, "F");
  pdf.setDrawColor("#BEDAE3").setLineWidth(0.3).line(102, 175, 102, 200);
  texto("CÉDULA DE IDENTIDAD", 24, 180, 9, gris, true);
  campo(paciente.ci, 24, 192, 72, 14);
  texto("N.º DE HISTORIA CLÍNICA", 109, 180, 9, gris, true);
  campo(paciente.numeroHistoria, 109, 192, 77, 14);
  texto("CONTENIDO", 18, 228, 9, turquesa, true);
  texto(contenido, 18, 238, 12, azul);
  pdf.line(18, 263, 192, 263);
  texto("CONFIDENCIAL", 18, 274, 9, azul, true);
  texto("Uso exclusivo del personal autorizado.", 18, 281, 10, gris);
  texto("Fecha de emisión", 151, 274, 9, gris);
  texto(new Date().toLocaleDateString("es-BO", { timeZone: "America/La_Paz" }), 151, 281, 11, azul, true);
  pdf.setFillColor(azul).rect(0, 293, 210, 4, "F");
  return pdf.output("blob");
}
