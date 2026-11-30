export function completarUltimoPago<T extends { monto: string }>(total: number, pagos: T[]): T[] {
  if (!pagos.length || !Number.isFinite(total)) return pagos;
  const anteriores = pagos.slice(0, -1).reduce((suma, pago) => suma + Math.round(Math.max(0, Number(pago.monto) || 0) * 100), 0);
  const monto = (Math.max(0, Math.round(Math.max(0, total) * 100) - anteriores) / 100).toFixed(2);
  const ultimo = pagos.length - 1;
  return pagos[ultimo].monto === monto ? pagos : pagos.map((pago, indice) => indice === ultimo ? { ...pago, monto } : pago);
}
