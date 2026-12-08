type FechaHora = { fecha: string; hora: string };

function moverFecha(fecha: string, dias: number) {
  const valor = new Date(`${fecha}T12:00:00`);
  valor.setDate(valor.getDate() + dias);
  return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, "0")}-${String(valor.getDate()).padStart(2, "0")}`;
}

/** Intervalos cerrados al inicio y abiertos al final: 07:30 y 19:30 inician otro turno. */
export function turnoDeRegistro({ fecha, hora }: FechaHora): string {
  const minutos = Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
  if (minutos < 450) return `${moverFecha(fecha, -1)}T19:30`;
  return `${fecha}T${minutos < 1170 ? "07:30" : "19:30"}`;
}

export function intervaloTurno(turno: string) {
  const [fecha, hora] = turno.split("T");
  return { inicio: turno, fin: hora === "07:30" ? `${fecha}T19:30` : `${moverFecha(fecha, 1)}T07:30` };
}

export function descripcionTurno(turno: string) {
  const { inicio, fin } = intervaloTurno(turno);
  const mostrar = (valor: string) => `${new Date(`${valor.slice(0, 10)}T12:00:00`).toLocaleDateString("es-BO")} · ${valor.slice(11)}`;
  return `Turno ${turno.endsWith("07:30") ? "diurno" : "nocturno"}: ${mostrar(inicio)} — ${mostrar(fin)}`;
}

export function registrosDelTurno<T extends FechaHora>(registros: T[], turno: string): T[] {
  return registros.filter(registro => turnoDeRegistro(registro) === turno);
}
