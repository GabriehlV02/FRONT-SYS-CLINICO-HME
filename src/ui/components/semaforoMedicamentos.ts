export type ColorVencimiento = "verde" | "amarillo" | "rojo" | "azul" | "sin-fecha";

type EvaluacionVencimiento = {
  color: ColorVencimiento;
  etiqueta: string;
  texto: string;
  fecha: string;
  vencido: boolean;
  dias: number | null;
};

const diaEnMilisegundos = 86_400_000;

export function hoyEnBolivia(): string {
  const partes = new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const parte = (tipo: string) => partes.find(actual => actual.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

export function evaluarVencimiento(valor?: string | null, hoy = hoyEnBolivia()): EvaluacionVencimiento {
  const fecha = valor?.slice(0, 10) ?? "";
  const vencimientoMs = Date.parse(`${fecha}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !Number.isFinite(vencimientoMs) || new Date(vencimientoMs).toISOString().slice(0, 10) !== fecha) {
    return { color: "sin-fecha", etiqueta: "Sin fecha", texto: "Sin fecha de vencimiento registrada", fecha: "", vencido: false, dias: null };
  }

  const hoyMs = Date.parse(`${hoy}T00:00:00Z`);
  if (!Number.isFinite(hoyMs)) throw new RangeError("La fecha de consulta debe tener el formato AAAA-MM-DD.");

  const dias = Math.round((vencimientoMs - hoyMs) / diaEnMilisegundos);
  const vencido = dias < 0;
  const color: ColorVencimiento = dias > 400 ? "verde" : dias > 150 ? "amarillo" : dias > 10 ? "rojo" : "azul";
  const etiqueta = color[0].toUpperCase() + color.slice(1);
  const detalle = vencido
    ? `vencido hace ${Math.abs(dias)} día${dias === -1 ? "" : "s"}`
    : dias === 0
      ? "vence hoy"
      : `vence en ${dias} día${dias === 1 ? "" : "s"}`;

  return { color, etiqueta, texto: `${etiqueta} · ${detalle}`, fecha, vencido, dias };
}

export function fechaVencimientoVisible(valor?: string | null): string {
  const fecha = evaluarVencimiento(valor).fecha;
  return fecha ? fecha.split("-").reverse().join("/") : "Sin fecha";
}

export const claseVencimiento = (fecha?: string | null) => `medicamento-vigencia medicamento-vigencia--${evaluarVencimiento(fecha).color}`;
