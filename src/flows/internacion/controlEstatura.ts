import type { TomaSignosInternacion } from "./registroInternaciones";

function fechaCalendario(valor: string) {
  const dia = valor.slice(0, 10);
  const fecha = new Date(dia + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) &&
    Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === dia ? dia : null;
}

function aniversario(fecha: string, anios: number) {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(anio + anios, mes, 0)).getUTCDate();
  return new Date(Date.UTC(anio + anios, mes - 1, Math.min(dia, ultimoDia))).toISOString().slice(0, 10);
}

export function controlEstatura(nacimiento: string, fechaMedicion: string, signos: readonly TomaSignosInternacion[], internacionId: string) {
  const fecha = fechaCalendario(fechaMedicion);
  const fechaNacimiento = fechaCalendario(nacimiento);
  const bienal = Boolean(fecha && fechaNacimiento &&
    fecha >= aniversario(fechaNacimiento, 18) && fecha < aniversario(fechaNacimiento, 61));
  const ultima = signos.reduce<{ fecha: string; estatura: string } | null>((resultado, toma) => {
    // En las tomas, pacienteId identifica la internación y no la ficha personal.
    if (!bienal && toma.pacienteId !== internacionId) return resultado;
    const dia = fechaCalendario(toma.fecha);
    const estatura = toma.valores?.estatura;
    const cm = Number(String(estatura ?? "").replace(",", "."));
    if (!dia || !estatura || !Number.isFinite(cm) || cm <= 0) return resultado;
    return !resultado || dia >= resultado.fecha ? { fecha: dia, estatura } : resultado;
  }, null);
  const siguiente = bienal && ultima ? aniversario(ultima.fecha, 2) : null;
  return { ultima, siguiente, medir: !ultima || Boolean(siguiente && fecha && fecha >= siguiente) };
}
