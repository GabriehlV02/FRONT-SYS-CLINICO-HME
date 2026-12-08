import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../../radius/api";

export type ProductoCocina = { id: number; nombre: string; stock: string | number; precio_compra: string | number; precio_venta: string | number; tiene_foto: boolean };
export const dineroCocina = (valor: number | string) => `Bs ${Number(valor).toFixed(2)}`;
export const positivoCocina = (valor: string, decimales: number) => new RegExp(`^\\d+(?:\\.\\d{1,${decimales}})?$`).test(valor) && Number.isFinite(Number(valor)) && Number(valor) > 0 && Number(valor) <= 1000000;

export async function respuestaCocina<T>(respuesta: Response): Promise<T> {
  const datos = await respuesta.json() as T & { message?: string; errors?: Record<string, string[]> };
  if (!respuesta.ok) throw new Error(Object.values(datos.errors || {}).flat()[0] || datos.message || "No se pudo completar la operación de Cocina.");
  return datos;
}

export function useInventarioCocina() {
  const [productos, setProductos] = useState<ProductoCocina[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [revision, setRevision] = useState(0);
  const actualizar = useCallback(() => setRevision(valor => valor + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setCargando(true); setError("");
    void apiFetch("/api/v1/cocina/inventario", { signal: controller.signal }).then(respuestaCocina<{ data: ProductoCocina[] }>)
      .then(datos => { if (!controller.signal.aborted) setProductos(datos.data); })
      .catch(causa => { if (!controller.signal.aborted) setError((causa as Error).message); })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [revision]);
  return { productos, error, cargando, actualizar };
}

export function FotoProductoCocina({ producto }: { producto: ProductoCocina }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const controller = new AbortController(); let foto = "";
    setUrl("");
    if (producto.tiene_foto) void apiFetch(`/api/v1/cocina/inventario/${producto.id}/foto`, { signal: controller.signal })
      .then(async respuesta => { if (!respuesta.ok) return; const blob = await respuesta.blob(); if (!controller.signal.aborted) { foto = URL.createObjectURL(blob); setUrl(foto); } }).catch(() => {});
    return () => { controller.abort(); if (foto) URL.revokeObjectURL(foto); };
  }, [producto.id, producto.tiene_foto]);
  return url ? <img className="cocina-producto-foto" src={url} alt={producto.nombre} loading="lazy" /> : <span className="cocina-producto-sin-foto" aria-hidden="true">{producto.nombre.slice(0, 1).toLocaleUpperCase("es")}</span>;
}
