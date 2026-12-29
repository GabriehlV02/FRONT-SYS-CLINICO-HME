export type PasoVentaFarmacia = 'caja' | 'almacen' | 'productos' | 'paciente' | 'stock' | 'lote' | 'pago' | 'procesando' | 'listo';
type RequisitosVenta = { caja: boolean; almacen: boolean; productos: number; cliente: boolean; pendiente: number; stockExcedido?: string; lotePendiente?: string; procesando: boolean };

export function estadoVentaFarmacia(datos: RequisitosVenta): { paso: PasoVentaFarmacia; mensaje: string } {
  if (datos.procesando) return { paso: 'procesando', mensaje: 'Procesando la venta. Espera un momento.' };
  if (!datos.caja) return { paso: 'caja', mensaje: 'Selecciona una caja para comenzar la venta.' };
  if (!datos.almacen) return { paso: 'almacen', mensaje: 'Selecciona el almacén del que saldrán los productos.' };
  if (!datos.productos) return { paso: 'productos', mensaje: 'Busca y agrega los productos al carrito.' };
  if (!datos.cliente) return { paso: 'paciente', mensaje: 'Busca o registra al paciente antes de cobrar.' };
  if (datos.stockExcedido) return { paso: 'stock', mensaje: `Revisa la cantidad de ${datos.stockExcedido}: supera las existencias disponibles.` };
  if (datos.lotePendiente) return { paso: 'lote', mensaje: `Selecciona un lote disponible de ${datos.lotePendiente}.` };
  if (datos.pendiente > 0) return { paso: 'pago', mensaje: 'Completa los métodos de pago para cubrir el total de la venta.' };
  return { paso: 'listo', mensaje: 'La venta está lista para confirmar el cobro.' };
}

export function coincideBusquedaFarmacia(texto: string, busqueda: string): boolean {
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  const contenido = normalizar(texto);
  return normalizar(busqueda).trim().split(/\s+/).filter(Boolean).every(palabra => contenido.includes(palabra));
}
