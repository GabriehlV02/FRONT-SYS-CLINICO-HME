import "./ValoresReferenciaView.css";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../../radius/api";
import { ReferenciaLaboratorio } from "./ReferenciaLaboratorio";
import { validarRangoReferencia, type RangoReferencia } from "./rangosLaboratorio";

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
    <div className="lab-cabecera"><label className="lab-busqueda">Buscar referencia<input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Empresa, nombre, descripción o referencia" /></label>
      <button type="button" className="lab-boton principal" disabled={guardando} onClick={() => abrir(nueva())}>Crear valor de referencia</button></div>
    {error && <p className="lab-error" role="alert">{error} <button type="button" onClick={() => setCiclo(n => n + 1)}>Recargar</button></p>}
    {cargando ? <p role="status">Cargando referencias…</p> : <div className="lab-bandeja panel lab-tabla-scroll"><h3>Lista de reactivos</h3><table><thead><tr><th>#</th><th>Empresa</th><th>Nombre</th><th>Descripción</th><th>Valor de referencia</th><th>Unidad de medida</th><th>Activo</th><th>Acciones</th></tr></thead><tbody>
      {visibles.map((i, indice) => <tr key={i.id}><td>{indice + 1}</td><td>{i.empresa || "—"}</td><td>{i.nombre}</td><td>{i.descripcion || "—"}</td><td>{i.referencia}</td><td>{i.unidad || "—"}</td><td>{i.activo ? "Sí" : "No"}</td><td><button type="button" className="lab-boton" disabled={guardando} onClick={() => abrir(i)}>Editar</button></td></tr>)}
      {!visibles.length && <tr><td colSpan={8}>No hay valores de referencia con estos filtros.</td></tr>}
    </tbody></table></div>}
    {editor && <form className="panel lab-editor" onSubmit={guardar}><fieldset disabled={guardando}><legend>{editor.id ? "Editar referencia" : "Nueva referencia"}</legend>
      <label>Empresa<input maxLength={150} value={editor.empresa ?? ""} onChange={e => setEditor({ ...editor, empresa: e.target.value })} /></label>
      <label>Nombre<input required maxLength={150} value={editor.nombre} onChange={e => setEditor({ ...editor, nombre: e.target.value })} /></label>
      <label>Descripción<textarea rows={2} maxLength={3000} value={editor.descripcion ?? ""} onChange={e => setEditor({ ...editor, descripcion: e.target.value })} /></label>
      <label>Unidad de medida<input maxLength={80} value={editor.unidad} onChange={e => setEditor({ ...editor, unidad: e.target.value })} /></label>
      <label>Tipo<select value={editor.numerico ? "numero" : "texto"} onChange={e => setEditor({ ...editor, numerico: e.target.value === "numero", rango: null, referencia: "" })}><option value="numero">Numérico</option><option value="texto">Texto</option></select></label>
      <ReferenciaLaboratorio key={editor.id + String(editor.numerico)} numerico={editor.numerico} referencia={editor.referencia} rango={editor.rango ?? undefined} onCambio={(referencia, rango) => setEditor({ ...editor, referencia, rango: rango ?? null })} />
      <label><input type="checkbox" checked={editor.activo} onChange={e => setEditor({ ...editor, activo: e.target.checked })} />Activa</label>
      <footer><button type="button" className="lab-boton" onClick={() => { if (window.confirm("¿Descartar los cambios?")) setEditor(null); }}>Cancelar</button><button className="lab-boton principal" disabled={!editor.referencia.trim()}>{guardando ? "Guardando…" : "Guardar referencia"}</button></footer>
    </fieldset></form>}
  </section>;
}
