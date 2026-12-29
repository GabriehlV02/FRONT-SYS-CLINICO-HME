import { apiFetch } from "../../radius/api";

export type AlmacenInsumos = { id: number; nombre: string; sucursal: string };
export type ItemInsumos = { id: number; nombre: string; codigo: string; unidad: string; familia?: string | null; fechaVencimiento?: string | null };
export type StockInsumos = ItemInsumos & { cantidad: number | string; stockIdeal?: number | string | null; cantidadVendible?: number | string; cantidadVencida?: number | string; estado: string; estado_producto: string };
export type DetalleSolicitud = { item_id: number; nombre: string; unidad: string; cantidad: number };
export type SolicitudInsumos = { id: string; almacen_destino_id: number; almacen: string; solicitante: string; servicio?: string | null; pacientes?: string[]; estado: "pendiente" | "dispensada" | "anulada"; detalles: DetalleSolicitud[]; observacion: string | null; created_at: string; dispensado_en?: string | null; anulada_en?: string | null };
export type OpcionesInsumos = { almacenes: AlmacenInsumos[]; catalogo: ItemInsumos[]; puedeRegistrarInventario?: boolean };
export type InventarioIdeal = { item_id: number; nombre: string; stock_ideal: number | string };
const ruta = "/api/v1/enfermeria/insumos";
async function solicitar<T>(path: string, body?: object): Promise<T> {
  const respuesta = await apiFetch(`${ruta}${path}`, body ? { method: "POST", body: JSON.stringify(body) } : {});
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(Object.values(datos.errors || {}).flat().join(" ") || datos.message || "No se pudo completar la operación.");
  return datos;
}
export const opcionesInsumos = (area?: string) => solicitar<OpcionesInsumos>(area ? `/opciones?area=${encodeURIComponent(area)}` : "/opciones");
export const inventarioIdeal = (area: string) => solicitar<{ data: InventarioIdeal[] }>(`/inventario-ideal?area=${encodeURIComponent(area)}`);
export const guardarInventarioIdeal = (area: string, item_id: number, stock_ideal: number) => solicitar('/inventario-ideal', { area, item_id, stock_ideal });
export const stockInsumos = (almacen: number, area?: string) => {
  const parametros = new URLSearchParams({ almacen_id: String(almacen), ...(area ? { area } : {}) });
  return solicitar<{ data: StockInsumos[] }>(`/stock?${parametros}`);
};
const rutaAlmacenes = "/api/v1/enfermeria/almacenes-servicios";
async function consultarAlmacenes<T>(servicio?: string, almacen?: number | null): Promise<T> {
  const respuesta = await apiFetch(servicio ? `${rutaAlmacenes}/${encodeURIComponent(servicio)}` : rutaAlmacenes,
    servicio ? { method: "PUT", body: JSON.stringify({ almacen_id: almacen }), headers: { Accept: "application/json" } } : {});
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(Object.values(datos.errors || {}).flat().join(" ") || datos.message || "No se pudieron consultar los almacenes.");
  return datos;
}
export const almacenesServicios = () => consultarAlmacenes<{ servicios: { id: string; nombre: string; almacen_id: number | null }[]; almacenes: AlmacenInsumos[] }>();
export const guardarAlmacenServicio = (servicio: string, almacen: number | null) => consultarAlmacenes<{ message: string }>(servicio, almacen);
export const solicitudesInsumos = (farmacia = false, pagina = 1, filtros: { estado?: string; buscar?: string; servicio?: string } = {}) => {
  const parametros = new URLSearchParams({ ...(farmacia ? { farmacia: "1" } : {}), page: String(pagina), ...filtros });
  return solicitar<{ data: SolicitudInsumos[]; current_page?: number; last_page?: number; total?: number; per_page?: number; servicios?: string[]; almacenes?: AlmacenInsumos[] }>(`/solicitudes?${parametros}`);
};
export const enviarSolicitudInsumos = (body: { id: string; almacen_destino_id: number; area?: string; servicio: string; pacientes: string[]; detalles: { item_id: number; cantidad: number }[]; observacion: string }) => solicitar("/solicitudes", body);
export const dispensarSolicitudInsumos = (id: string, almacen: number) => solicitar(`/solicitudes/${id}/dispensar`, { almacen_origen_id: almacen });
export const anularSolicitudInsumos = (id: string) => solicitar(`/solicitudes/${id}/anular`, {});
