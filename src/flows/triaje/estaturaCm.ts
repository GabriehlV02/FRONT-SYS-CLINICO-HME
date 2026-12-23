export type EstaturaRegistrada = { id: string; valor: string; unidad: string; fecha: string };

export function esCampoEstatura(campo: { id: string; etiqueta: string }): boolean {
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  return [campo.id, campo.etiqueta].some(texto => ["estatura", "altura", "talla"].includes(normalizar(texto)));
}

// Se conserva el texto mientras se escribe. Solo el valor en cm llega al registro.
export function estaturaCm(entrada: string): string {
  const texto = entrada.trim().replace(",", ".");
  if (!/^(?:\d+|\d*\.\d+)$/.test(texto)) return "";
  const valor = Number(texto);
  if (!Number.isFinite(valor) || valor <= 0) return "";
  if (valor >= 3) return String(valor);
  // Desplazar el separador evita errores de redondeo como 1.9 → 189.999…
  const [entera, decimales = ""] = texto.split(".");
  const cifras = decimales.padEnd(2, "0");
  return String(Number(`${entera}${cifras.slice(0, 2)}.${cifras.slice(2)}`));
}
