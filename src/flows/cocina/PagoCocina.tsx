import { useEffect, useState } from "react";
import { apiFetch } from "../../radius/api";
import "./PagoCocina.css";

type Personal = { id: string; nombres: string; apellidos: string | null; usuario: string; ci: string | null };
export type CondicionCocina = { aCuenta: boolean; usuarioId: string; nombre: string; metodo: string };
export const condicionCocinaInicial: CondicionCocina = { aCuenta: false, usuarioId: "", nombre: "", metodo: "Efectivo" };

export function PagoCocina({ valor, onChange, total, disabled }: {
  valor: CondicionCocina; onChange: (valor: CondicionCocina) => void; total: number; disabled: boolean;
}) {
  const [buscar, setBuscar] = useState("");
  const [personal, setPersonal] = useState<Personal[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    setPersonal([]);
    setError("");
    setCargando(false);
    if (!valor.aCuenta || valor.usuarioId || buscar.trim().length < 2) return;
    const controller = new AbortController();
    setCargando(true);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const r = await apiFetch(`/api/v1/cocina/personal?buscar=${encodeURIComponent(buscar.trim())}`, { signal: controller.signal });
          if (!r.ok) throw new Error("No se pudo buscar al personal. Intenta nuevamente.");
          const data = await r.json() as { data: Personal[] };
          if (!controller.signal.aborted) setPersonal(data.data);
        } catch (e) {
          if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "No se pudo buscar al personal.");
        } finally {
          if (!controller.signal.aborted) setCargando(false);
        }
      })();
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [buscar, valor.aCuenta, valor.usuarioId]);

  return <fieldset className="cocina-condicion" disabled={disabled}>
    <legend>Registrar venta</legend>
    <div className="cocina-condicion-opciones">
      <label><input type="radio" name="condicion-cocina" checked={!valor.aCuenta} onChange={() => onChange({ ...condicionCocinaInicial, metodo: valor.metodo })} /> Pagado</label>
      <label><input type="radio" name="condicion-cocina" checked={valor.aCuenta} onChange={() => onChange({ ...valor, aCuenta: true })} /> A cuenta</label>
    </div>
    {valor.aCuenta ? <>
      <p>El importe quedará pendiente en la cuenta del personal seleccionado.</p>
      {valor.usuarioId ? <div className="cocina-personal-seleccionado"><strong>{valor.nombre}</strong><button type="button" onClick={() => { setBuscar(""); onChange({ ...valor, usuarioId: "", nombre: "" }); }}>Cambiar personal</button></div> : <>
        <label>Buscar personal<input type="search" value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Nombre, usuario o CI" autoComplete="off" /></label>
        {cargando && <p role="status">Buscando personal…</p>}
        {error && <p role="alert">{error}</p>}
        {!cargando && !error && buscar.trim().length >= 2 && personal.length === 0 && <p>No se encontraron usuarios activos.</p>}
        <div className="cocina-personal-resultados">{personal.map(p => <button type="button" key={p.id} onClick={() => onChange({ ...valor, usuarioId: p.id, nombre: `${p.nombres} ${p.apellidos ?? ""}`.trim() })}><strong>{p.nombres} {p.apellidos}</strong><small>{p.usuario}{p.ci ? ` · CI ${p.ci}` : ""}</small></button>)}</div>
      </>}
    </> : <label>Método de pago<select value={valor.metodo} onChange={e => onChange({ ...valor, metodo: e.target.value })}><option>Efectivo</option><option>QR</option><option>Tarjeta</option><option>Transferencia</option></select></label>}
    <div className="cocina-total"><span>{valor.aCuenta ? "Total a cuenta" : "Total de venta"}</span><strong>Bs {total.toFixed(2)}</strong></div>
  </fieldset>;
}
