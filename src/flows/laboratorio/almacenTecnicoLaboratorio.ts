import { crearAlmacenRemoto, laboratorioApi } from "./laboratorioApi";

export type AlmacenTecnicoLaboratorio = {
  revision: number;
  equipos: { id: string; nombre: string; codigo: string }[];
  insumos: { id: string; nombre: string; unidad: string }[];
  asociaciones: { equipoId: string; insumoId: string }[];
  solicitudesStock: { id: string; fecha: string; items: { nombre: string; cantidad: number; unidad: string }[] }[];
};
const remoto = crearAlmacenRemoto<AlmacenTecnicoLaboratorio>("/almacen", { revision: 0, equipos: [], insumos: [], asociaciones: [], solicitudesStock: [] });
export const leerAlmacenTecnico = remoto.leer;
export const suscribirAlmacenTecnico = remoto.suscribir;
export async function guardarAlmacenTecnico(datos: AlmacenTecnicoLaboratorio) {
  const { equipos, insumos, asociaciones, revision } = datos;
  const nuevo = await laboratorioApi<AlmacenTecnicoLaboratorio>("/almacen", { equipos, insumos, asociaciones, revision }, "PUT");
  remoto.asignar(nuevo);
  return nuevo;
}
export async function solicitarStockLaboratorio(id: string, items: { id: string; nombre: string; codigo: string; unidad: string; cantidad: number }[]) {
  await laboratorioApi("/stock", { id, items: items.map(({id,nombre,codigo,unidad,cantidad})=>({id,nombre,codigo,unidad,cantidad})) });
  await remoto.actualizar();
}
