export type PrescripcionConsulta = {
  id: string;
  cita_id?: string | number;
  paciente_id: string;
  tipo: string;
  nombre: string;
  item_ref: string | null;
  cantidad: number;
  doctor: string;
  estado: "No pagado" | "Pagado" | "Anulado";
  created_at: string;
  venta?: string | null;
};

export function agruparPrescripcionesConsulta(ordenes: PrescripcionConsulta[]) {
  const grupos = new Map<string, { id: string; ordenes: PrescripcionConsulta[] }>();
  for (const orden of ordenes) {
    const estudio = orden.tipo === "Laboratorio" || orden.tipo === "Imagenología";
    const consulta = orden.cita_id ?? `${orden.created_at.slice(0, 10)}:${orden.doctor}`;
    const id = estudio ? JSON.stringify([orden.paciente_id, consulta, orden.tipo, orden.estado, orden.venta ?? null]) : orden.id;
    const grupo = grupos.get(id);
    if (grupo) grupo.ordenes.push(orden);
    else grupos.set(id, { id, ordenes: [orden] });
  }
  return [...grupos.values()];
}
