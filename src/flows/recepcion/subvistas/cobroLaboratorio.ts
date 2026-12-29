import { apiFetch } from "../../../radius/api";
import type { TipoLaboratorio } from "../../laboratorio/catalogoLaboratorio";

export type PagoLaboratorio = { id: number; metodo: string; monto: string };
export type CompraLaboratorio = {
  solicitudId: string;
  paciente: { id: string; nombre: string; ci: string };
  estudios: TipoLaboratorio[];
  precios: Record<string, number>;
  pagos: { metodo: string; monto: string }[];
  medico: string;
  profesionalId?: string;
  indicaciones: string;
  prioridad: "normal" | "urgente";
  solicitadoPor: string;
};
export const claveCompraLaboratorio = "clinico.laboratorio.cobro-pendiente.v1";
export const totalCompraLaboratorio = (compra: Pick<CompraLaboratorio, "estudios" | "precios">) => compra.estudios.reduce((total, estudio) => total + Math.round(compra.precios[estudio.id] * 100), 0) / 100;

export class ErrorCobroLaboratorio extends Error {
  constructor(message: string, public status: number) { super(message); }
}
async function post<T>(ruta: string, datos: object): Promise<T> {
  const r = await apiFetch(ruta, { method: "POST", headers: { Accept: "application/json" }, body: JSON.stringify(datos) });
  const d = await r.json();
  if (!r.ok) throw new ErrorCobroLaboratorio(Object.values(d.errors ?? {}).flat()[0] as string || d.message || "No se pudo registrar el cobro.", r.status);
  return d as T;
}
export async function cobrarCompraLaboratorio(compra: CompraLaboratorio): Promise<{ id: string; codigo: string; total: number; ordenesPendientes: boolean }> {
  const cliente = await post<{ data: { id: string } }>(`/api/v1/pacientes/${encodeURIComponent(compra.paciente.id)}/cliente-contable`, {});
  if (!cliente.data?.id) throw new Error("No se pudo confirmar el cliente para este cobro.");
  const r = await post<{ data: { id: string; codigo: string; total: string | number }; ordenes_pendientes?: boolean }>("/api/v1/recepcion/ventas", {
    solicitud_id: compra.solicitudId, cliente_id: cliente.data.id, usar_asignacion_usuario: true, descuento: 0,
    laboratorio: { pacienteId: compra.paciente.id, medico: compra.medico, profesionalId: compra.profesionalId || null, prioridad: compra.prioridad, indicaciones: compra.indicaciones },
    pagos: compra.pagos,
    detalles: compra.estudios.map(estudio => ({ servicio_id: Number(estudio.inventarioId!.slice(9)), cantidad: 1, precio_unitario: compra.precios[estudio.id] })),
  });
  if (!r.data?.id || !r.data.codigo || !Number.isFinite(Number(r.data.total)) || Number(r.data.total) <= 0) throw new Error("No se pudo confirmar la respuesta del cobro. Completa la operación pendiente para verificarla.");
  return { id: r.data.id, codigo: r.data.codigo, total: Number(r.data.total), ordenesPendientes: !!r.ordenes_pendientes };
}
