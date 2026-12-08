import type { RegistroInternacion } from "./registroInternaciones";

/** Todos los ingresos efectivos; las solicitudes pendientes todavía no son internaciones. */
export function obtenerHistorialInternaciones(registros: readonly RegistroInternacion[]): RegistroInternacion[] {
  const marcaIngreso = (registro: RegistroInternacion) => {
    const valor = registro.fechaIngreso || registro.fecha;
    const partes = valor.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    const fecha = partes ? `${partes[3]}-${partes[2].padStart(2, "0")}-${partes[1].padStart(2, "0")}` : valor.slice(0, 10);
    const marca = Date.parse(`${fecha}T${registro.horaIngreso || "00:00"}:00`);
    return Number.isFinite(marca) ? marca : 0;
  };
  return registros.filter(registro => registro.estado === "confirmada" || registro.estado === "alta")
    .sort((a, b) => marcaIngreso(b) - marcaIngreso(a) || b.id.localeCompare(a.id));
}
