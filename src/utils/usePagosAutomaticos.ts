import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { completarUltimoPago } from './distribuirPagos';

export function usePagosAutomaticos<T extends { id: number | string; monto: string }>(total: number, pagos: T[], setPagos: Dispatch<SetStateAction<T[]>>, activo = true) {
  const estructura = JSON.stringify(pagos.map((pago, indice) => [pago.id, indice < pagos.length - 1 ? pago.monto : null]));
  useEffect(() => {
    if (activo) setPagos(actuales => completarUltimoPago(total, actuales));
  }, [total, estructura, activo, setPagos]);
}
