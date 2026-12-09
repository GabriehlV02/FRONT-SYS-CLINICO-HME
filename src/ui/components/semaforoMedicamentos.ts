export type ColorVencimiento = "verde" | "amarillo" | "rojo" | "sin-fecha";
export function hoyEnBolivia(): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const parte = (tipo: string) => partes.find(actual => actual.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}
function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const primero = new Date(Date.UTC(anio, mes - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + 1, 0)).getUTCDate();
  primero.setUTCDate(Math.min(dia, ultimo));
  return primero.toISOString().slice(0, 10);
}
export function evaluarVencimiento(valor?: string | null, hoy = hoyEnBolivia()): { color: ColorVencimiento; texto: string; fecha: string; vencido: boolean } {
  const fecha = valor?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(Date.parse(`${fecha}T00:00:00Z`)) || new Date(`${fecha}T00:00:00Z`).toISOString().slice(0, 10) !== fecha) {
    return { color: "sin-fecha", texto: "Sin vencimiento registrado", fecha: "", vencido: false };
  }
  if (fecha < hoy) return { color: "rojo", texto: "Vencido · no utilizar", fecha, vencido: true };
  if (fecha === hoy) return { color: "rojo", texto: "Vence hoy", fecha, vencido: false };
  if (fecha < sumarMeses(hoy, 6)) return { color: "rojo", texto: "Próximo a vencer · menos de 6 meses", fecha, vencido: false };
  if (fecha <= sumarMeses(hoy, 12)) return { color: "amarillo", texto: "Uso prioritario · de 6 a 12 meses", fecha, vencido: false };
  return { color: "verde", texto: "Vigencia amplia · más de 12 meses", fecha, vencido: false };
}
export const claseVencimiento = (fecha?: string | null) => `medicamento-vigencia medicamento-vigencia--${evaluarVencimiento(fecha).color}`;
