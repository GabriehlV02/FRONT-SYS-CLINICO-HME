import "./SelectorLoteVenta.css";

export type LoteVenta = {
  id: number;
  numero: string;
  fechaVencimiento: string | null;
  almacenId: number;
  stock: number;
  vendible: boolean;
};

export function SelectorLoteVenta({ producto, lotes, valor, sinAlmacen, onChange }: {
  producto: string;
  lotes: LoteVenta[];
  valor?: number;
  sinAlmacen: boolean;
  onChange: (loteId: number) => void;
}) {
  const etiqueta = (lote: LoteVenta) => `${lote.fechaVencimiento ? lote.fechaVencimiento.slice(0, 10).split("-").reverse().join("/") : "Sin fecha"} · Lote ${lote.numero}`;
  const seleccionado = lotes.find(lote => lote.id === valor);
  return <select className="selector-lote-venta" aria-label={`Vencimiento y lote de ${producto}`} value={valor ?? ""} disabled={sinAlmacen || !lotes.length} onChange={evento => onChange(Number(evento.target.value))} title={seleccionado ? etiqueta(seleccionado) : undefined}>
    <option value="" disabled>{sinAlmacen ? "Selecciona un almacén" : lotes.length ? "Selecciona un lote" : "Sin lotes disponibles"}</option>
    {lotes.map(lote => <option key={lote.id} value={lote.id} disabled={!lote.vendible || lote.stock <= 0}>{etiqueta(lote)}</option>)}
  </select>;
}
