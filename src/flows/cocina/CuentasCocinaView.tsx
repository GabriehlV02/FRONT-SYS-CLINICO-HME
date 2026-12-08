import { useEffect, useState } from "react";
import { apiFetch } from "../../radius/api";
import "./PagoCocina.css";

type Cuenta = { venta_id: string; usuario_id: string; nombre_personal: string; saldo: number | string; codigo: string; created_at: string };
export function CuentasCocinaView({ origen = "propio" }: { origen?: "propio" | "anterior" }) {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [pagina, setPagina] = useState(1);
  const [ultima, setUltima] = useState(1);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setCargando(true); setError(""); setCuentas([]);
    void (async () => {
      try {
        const r = await apiFetch(`/api/v1/cocina/${origen === "propio" ? "cuentas-propias" : "cuentas"}?page=${pagina}`, { signal: controller.signal });
        if (!r.ok) throw new Error("No se pudieron consultar las cuentas de Cocina.");
        const data = await r.json() as { data: Cuenta[]; last_page: number };
        if (!controller.signal.aborted) { setCuentas(data.data); setUltima(data.last_page); }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "No se pudieron consultar las cuentas.");
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    })();
    return () => controller.abort();
  }, [pagina, revision, origen]);
  return <section className="cocina-cuentas" aria-label="Cuentas pendientes de Cocina">
    <header><h2>Cuentas pendientes del personal</h2><button type="button" onClick={() => setRevision(r => r + 1)} disabled={cargando}>Actualizar</button></header>
    {cargando ? <p role="status">Consultando cuentas…</p> : error ? <p role="alert">{error}</p> : cuentas.length === 0 ? <p>No hay ventas a cuenta pendientes.</p> : cuentas.map(c => <article key={c.venta_id}><strong>{c.nombre_personal}</strong><small>{c.codigo} · {new Date(c.created_at).toLocaleString("es-BO")}</small><b>Bs {Number(c.saldo).toFixed(2)}</b></article>)}
    {ultima > 1 && <footer><button type="button" disabled={cargando || pagina <= 1} onClick={() => setPagina(p => p - 1)}>Anterior</button><span>Página {pagina} de {ultima}</span><button type="button" disabled={cargando || pagina >= ultima} onClick={() => setPagina(p => p + 1)}>Siguiente</button></footer>}
  </section>;
}
