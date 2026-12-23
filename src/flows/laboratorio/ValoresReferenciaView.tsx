import "./ValoresReferenciaView.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "../../radius/api";
import { leerRangoReferencia, validarRangoReferencia, type RangoReferencia } from "./rangosLaboratorio";

export type ReferenciaGuardada = { id: string; empresa: string; descripcion: string | null; nombre: string; unidad: string; numerico: boolean; referencia: string; rango: RangoReferencia | null; activo: boolean; revision: number };
const nueva = (): ReferenciaGuardada => ({ id: "", empresa: "", descripcion: "", nombre: "", unidad: "", numerico: true, referencia: "", rango: null, activo: true, revision: 0 });
export async function cargarReferencias(): Promise<ReferenciaGuardada[]> {
  const r = await apiFetch("/api/v1/laboratorio/referencias", { headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("No se pudieron cargar los valores de referencia.");
  return (await r.json()).data;
}
export function ValoresReferenciaView() {
  const [items, setItems] = useState<ReferenciaGuardada[]>([]);
  const [editor, setEditor] = useState<ReferenciaGuardada | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [ciclo, setCiclo] = useState(0);
  const ventana = useRef<HTMLDialogElement>(null);
  const abierto = editor !== null;
  useEffect(() => {
    if (!abierto) return;
    const dialogo = ventana.current;
    const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogo?.showModal();
    dialogo?.querySelector<HTMLInputElement>("input")?.focus();
    return () => { dialogo?.close(); focoAnterior?.focus(); };
  }, [abierto]);
  function cerrar() {
    if (!guardando && window.confirm("¿Descartar los cambios?")) { setEditor(null); setError(""); }
  }
  useEffect(() => {
    let activo = true;
    setCargando(true);
    cargarReferencias().then(datos => { if (activo) { setItems(datos); setError(""); } })
      .catch(e => { if (activo) setError(e.message); }).finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [ciclo]);
  function abrir(item: ReferenciaGuardada) {
    if (editor && !window.confirm("¿Descartar los cambios de la referencia actual?")) return;
    setEditor(structuredClone(item)); setError("");
  }
  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!editor || guardando) return;
    setError(""); setGuardando(true);
    try {
      if (editor.rango) validarRangoReferencia(editor.rango);
      const r = await apiFetch("/api/v1/laboratorio/referencias" + (editor.id ? "/" + editor.id : ""), {
        method: editor.id ? "PUT" : "POST", headers: { Accept: "application/json" }, body: JSON.stringify(editor),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(Object.values(d.errors ?? {}).flat()[0] || d.message || "No se pudo guardar.");
      setEditor(null); setCiclo(n => n + 1);
    } catch (e) { setError((e as Error).message); }
    finally { setGuardando(false); }
  }
  const visibles = items.filter(i => ([i.empresa, i.nombre, i.descripcion, i.unidad, i.referencia].filter(Boolean).join(" ")).toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()));
  return <section className="lab-valores-referencia">
    <div className="lab-cabecera"><label className="lab-busqueda">Buscar referencia<input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Nombre, valor de referencia o unidad de medida" /></label>
      <button type="button" className="lab-boton principal" disabled={guardando} onClick={() => abrir(nueva())}>Crear valor de referencia</button></div>
    {error && !editor && <p className="lab-error" role="alert">{error} <button type="button" onClick={() => setCiclo(n => n + 1)}>Recargar</button></p>}
    {cargando ? <p role="status">Cargando referencias…</p> : <div className="lab-bandeja panel lab-tabla-scroll"><h3>Valores de referencia</h3><table><thead><tr><th>#</th><th>Nombre</th><th>Valor de referencia</th><th>Unidad de medida</th><th>Activo</th><th>Acciones</th></tr></thead><tbody>
      {visibles.map((i, indice) => <tr key={i.id}><td>{indice + 1}</td><td>{i.nombre}</td><td>{i.referencia}</td><td>{i.unidad || "—"}</td><td>{i.activo ? "Sí" : "No"}</td><td><button type="button" className="lab-boton" disabled={guardando} onClick={() => abrir(i)}>Editar</button></td></tr>)}
      {!visibles.length && <tr><td colSpan={6}>No hay valores de referencia con estos filtros.</td></tr>}
    </tbody></table></div>}
    {editor && createPortal(<dialog ref={ventana} className="lab-configuracion lab-valores-referencia lab-referencia-modal" aria-labelledby="lab-referencia-titulo" onCancel={e => { e.preventDefault(); cerrar(); }}>
      <header className="lab-referencia-modal-cabecera"><h2 id="lab-referencia-titulo">{editor.id ? "Editar referencia" : "Nueva referencia"}</h2><button type="button" className="lab-boton" aria-label="Cerrar referencia" disabled={guardando} onClick={cerrar}>×</button></header>
      <form className="lab-editor" onSubmit={guardar} aria-busy={guardando}>
      {error && <p className="lab-error" role="alert">{error}</p>}
      <fieldset disabled={guardando}>
      <label>Nombre<input autoFocus required maxLength={150} value={editor.nombre} onChange={e => setEditor({ ...editor, nombre: e.target.value })} /></label>
      <label>Valor de referencia<textarea required rows={3} maxLength={3000} value={editor.referencia} onChange={e => setEditor({ ...editor, referencia: e.target.value, rango: editor.numerico ? leerRangoReferencia(e.target.value) ?? null : null })} /></label>
      <label>Unidad de medida<input maxLength={80} value={editor.unidad} onChange={e => setEditor({ ...editor, unidad: e.target.value })} /></label>
      <label className="lab-referencia-activa"><input type="checkbox" checked={editor.activo} onChange={e => setEditor({ ...editor, activo: e.target.checked })} />Activa</label>
      <footer><button type="button" className="lab-boton" onClick={cerrar}>Cancelar</button><button className="lab-boton principal" disabled={!editor.referencia.trim()}>{guardando ? "Guardando…" : "Guardar referencia"}</button></footer>
    </fieldset></form></dialog>, document.body)}
  </section>;
}
