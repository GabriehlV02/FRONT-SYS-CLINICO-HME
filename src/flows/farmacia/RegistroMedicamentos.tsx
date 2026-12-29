import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch } from "../../radius/api";
import "./RegistroMedicamentos.css";

type Opcion = { id: string | number; nombre: string; sucursal?: string };
type Catalogo = "presentaciones" | "familias";
type Opciones = Record<Catalogo | "almacenes", Opcion[]>;
const ruta = "/api/v1/farmacia/medicamentos";
const fila = () => ({ familia: "", componente: "", valor: "", unidad: "" });

type ExistenciaEditable = { id: number; loteId: number; cantidad: string; almacen: number; almacenNombre: string; sucursal: string; lote: string | null; vencimiento: string | null };
type Editable = { nombre: string; generico: string; laboratorio: string; barras: string | null; descripcion: string | null; presentacion: string; componentes: ReturnType<typeof fila>[]; venta1: string | null; venta2: string | null; version: string; existencias: ExistenciaEditable[] };
async function consultar<T>(path: string, body?: object, metodo?: "PUT"): Promise<T> {
  const res = await apiFetch(ruta + path, { method: metodo ?? (body ? "POST" : "GET"), headers: { Accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(Object.values(data.errors ?? {}).flat()[0] || data.message || "No se pudo completar la operación.");
  return data;
}

export function RegistroMedicamentos({ itemId, onOcupado, onRegistrado }: { itemId?: number; onOcupado?: (ocupado: boolean) => void; onRegistrado?: () => void } = {}) {
  const [edicion, setEdicion] = useState<Editable | null>(null);
  function editarLote(loteId: number, campo: "lote" | "vencimiento", valor: string) {
    setEdicion(actual => actual && {
      ...actual,
      existencias: actual.existencias.map(fila => fila.loteId === loteId ? { ...fila, [campo]: valor || null } : fila),
    });
  }
  const [op, setOp] = useState<Opciones | null>(null);
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { onOcupado?.(ocupado); }, [ocupado, onOcupado]);
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const modalCatalogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (catalogo && !modalCatalogo.current?.open) modalCatalogo.current?.showModal();
    if (!catalogo && modalCatalogo.current?.open) modalCatalogo.current.close();
  }, [catalogo]);
  const [nombreCatalogo, setNombreCatalogo] = useState("");
  const [presentacion, setPresentacion] = useState("");
  const [componentes, setComponentes] = useState([fila()]);
  const [familia, setFamilia] = useState("");
  const [lotes, setLotes] = useState([0]);
  const siguienteLote = useRef(1);
  const solicitud = useRef({ datos: "", id: "" });
  const bloqueo = useRef(false);
  useEffect(() => {
    let activo = true;
    setError("");
    Promise.all([consultar<Opciones>("/opciones"), itemId ? consultar<{ data: Editable }>("/" + itemId) : Promise.resolve(null)]).then(([r, respuesta]) => { if (!activo) return; if (respuesta) { const d = respuesta.data; setEdicion(d); setPresentacion(d.presentacion); setFamilia(d.componentes[0]?.familia ?? ""); setComponentes(d.componentes.map(c => ({ ...c, componente: c.componente ?? "" }))); } setOp(r); }).catch(e => { if (activo) setError(e.message); });
    return () => { activo = false; };
  }, [intento, itemId]);

  const cambiar = (i: number, campo: keyof ReturnType<typeof fila>, valor: string) =>
    setComponentes(cs => cs.map((c, n) => n === i ? { ...c, [campo]: valor } : c));
  function abrir(tipo: Catalogo) {
    setError(""); setAviso(""); setCatalogo(tipo); setNombreCatalogo("");
  }
  async function guardarCatalogo(e: FormEvent) {
    e.preventDefault();
    if (!catalogo || bloqueo.current) return;
    bloqueo.current = true; setOcupado(true); setError("");
    try {
      const nuevo = await consultar<Opcion>("/catalogos/" + catalogo, { nombre: nombreCatalogo.trim() });
      setOp(actual => actual && { ...actual, [catalogo]: [...actual[catalogo], nuevo].sort((a,b) => a.nombre.localeCompare(b.nombre)) });
      if (catalogo === "presentaciones") setPresentacion(String(nuevo.id));
      else { setFamilia(String(nuevo.id)); setComponentes(cs => cs.map(c => ({ ...c, familia: String(nuevo.id) }))); }
      setCatalogo(null);
    } catch (e) { setError((e as Error).message); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bloqueo.current) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form));
    const registros = lotes.map(id => {
      const campos = Object.fromEntries(["cantidad", "lote", "vence"].map(campo => [campo, d[campo + "_" + id]]));
      const [anio, mes] = String(campos.vence).split("-").map(Number);
      return { ...campos, lote: campos.lote || null, almacen: d.almacen, venta1: d.venta1 || null, venta2: d.venta2 || null, vence: campos.vence ? new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10) : null };
    });
    const cuerpo = { nombre: d.nombre, generico: d.generico, laboratorio: d.laboratorio, barras: String(d.barras || "").trim() || null, descripcion: d.descripcion,
      lotes: registros, componentes: componentes.map(c => ({ ...c, familia: c.familia || familia })), presentacion };
    const datos = JSON.stringify(cuerpo);
    bloqueo.current = true; setOcupado(true); setError(""); setAviso("");
    try {
      if (itemId && edicion) {
        const { lotes: _lotes, ...campos } = cuerpo;
        await consultar("/" + itemId, { ...campos, venta1: d.venta1 || null, venta2: d.venta2 || null, version: edicion.version,
          existencias: edicion.existencias.map(existencia => ({ id: existencia.id, lote: existencia.lote, vencimiento: existencia.vencimiento, cantidad: d["existencia_" + existencia.id] })) }, "PUT");
        onRegistrado?.(); return;
      }
      if (solicitud.current.datos !== datos) solicitud.current = { datos, id: crypto.randomUUID() };
      const r = await consultar<{ ingreso_id: number }>("", { ...cuerpo, solicitud: solicitud.current.id });
      setAviso("Medicamento registrado. Ingreso de inventario N.º " + r.ingreso_id);
      solicitud.current = { datos: "", id: "" }; form.reset(); setPresentacion(""); setFamilia(""); setComponentes([fila()]); setLotes([0]); siguienteLote.current = 1;
      onRegistrado?.();
    } catch (e) { setError((e as Error).message); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  const opciones = (items: Opcion[]) => items.map(o => <option key={o.id} value={o.id}>{o.sucursal ? o.sucursal + " · " : ""}{o.nombre}</option>);
  return <section className="registro-medicamentos">
    <header><h2>Registro de medicamentos</h2></header>
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status">{aviso}</p>}
    {!op ? error ? <button type="button" onClick={() => setIntento(n => n + 1)}>Reintentar</button> : <p>Cargando catálogos…</p> : <>
      <dialog ref={modalCatalogo} className="rm-catalogo-modal" aria-labelledby="rm-catalogo-titulo" onCancel={e => { e.preventDefault(); if (!ocupado) setCatalogo(null); }}>
        {catalogo && <form onSubmit={guardarCatalogo}>
          <header><h3 id="rm-catalogo-titulo">{catalogo === "familias" ? "Nueva familia" : "Nueva presentación"}</h3><button type="button" aria-label="Cerrar" disabled={ocupado} onClick={() => setCatalogo(null)}>×</button></header>
          <div className="rm-catalogo-cuerpo"><label>Nombre<input autoFocus required disabled={ocupado} maxLength={100} value={nombreCatalogo} onChange={e => setNombreCatalogo(e.target.value)} placeholder={catalogo === "familias" ? "Nombre de la familia" : "Nombre de la presentación"} /></label>{error && <p role="alert">{error}</p>}</div>
          <footer><button disabled={ocupado} type="button" onClick={() => setCatalogo(null)}>Cancelar</button><button type="submit" disabled={ocupado || !nombreCatalogo.trim()}>{ocupado ? "Guardando…" : "Guardar"}</button></footer>
        </form>}
      </dialog>
      <form onSubmit={guardar}><fieldset disabled={ocupado || !!catalogo}><legend>Identificación</legend><div className="rm-grid rm-identificacion">
        <label>Nombre comercial (ítem impuestos)<input name="nombre" defaultValue={edicion?.nombre ?? ""} required maxLength={150} /></label>
        <label>Genérico<input name="generico" defaultValue={edicion?.generico ?? ""} required maxLength={150} /></label>
        <label>Laboratorio<input name="laboratorio" defaultValue={edicion?.laboratorio ?? ""} required maxLength={100} /></label>
        <label>Código de barras · Opcional<input name="barras" defaultValue={edicion?.barras ?? ""} maxLength={100} /></label>
        <label>Descripción impuestos<input name="descripcion" defaultValue={edicion?.descripcion ?? ""} maxLength={1000} /></label>
        <div><label>Presentación<select required value={presentacion} onChange={e => setPresentacion(e.target.value)}><option value="">Seleccionar</option>{opciones(op.presentaciones)}</select></label><button type="button" onClick={() => abrir("presentaciones")} aria-label="Crear presentación">+ Nueva</button></div>
        <div className="rm-familia-identificacion"><label>Familia<select required={componentes.length > 0} value={familia} onChange={e => { setFamilia(e.target.value); setComponentes(cs => cs.map(c => ({ ...c, familia: e.target.value }))); }}><option value="">Seleccionar</option>{opciones(op.familias)}</select></label><button type="button" onClick={() => abrir("familias")} aria-label="Crear familia">+ Nueva</button></div>
      </div></fieldset>
      <fieldset disabled={ocupado || !!catalogo}><legend>Concentraciones</legend>
        <div className="rm-concentraciones-cabecera"><span>{componentes.length} {componentes.length === 1 ? "concentración" : "concentraciones"}</span><button type="button" disabled={componentes.length >= 20} onClick={() => setComponentes(cs => [...cs,fila()])}>+ Agregar concentración</button></div>
        {componentes.map((c,i) => <article className="rm-concentracion" key={i}>
          <header><strong>Concentración {i + 1}</strong>{componentes.length > 1 && <button type="button" aria-label={"Quitar concentración " + (i+1)} onClick={() => setComponentes(cs => cs.filter((_,n) => n !== i))}>Quitar</button>}</header>
          <div className="rm-fila">
          <label>Componente<input required={!itemId} maxLength={150} placeholder="Ej. Trimetoprima" value={c.componente} onChange={e => cambiar(i,"componente",e.target.value)} /></label>
          <label>Concentración<input required placeholder="Ej. 40/5" maxLength={40} value={c.valor} onChange={e => cambiar(i,"valor",e.target.value)} /></label>
          <label>Tipo de concentración<input required placeholder="Ej. mg/ml" maxLength={40} value={c.unidad} onChange={e => cambiar(i,"unidad",e.target.value)} /></label>
          </div>
        </article>)}
      </fieldset>
      <fieldset disabled={ocupado || !!catalogo}><legend>{itemId ? "Precios de venta" : "Almacén y precios de venta"}</legend><div className="rm-grid">
        {!itemId && <label>Almacén<select required name="almacen" defaultValue=""><option value="">Seleccionar</option>{opciones(op.almacenes)}</select></label>}
        <label>Precio de venta 1 (Bs) · Opcional<input name="venta1" defaultValue={edicion?.venta1 ?? ""} type="number" min="0" max="99999999" step="0.01" /></label>
        <label>Precio de venta 2 (Bs) · Opcional<input name="venta2" defaultValue={edicion?.venta2 ?? ""} type="number" min="0" max="99999999" step="0.01" /></label>
      </div></fieldset>
      {itemId && edicion && <fieldset disabled={ocupado || !!catalogo}><legend>Cantidades por almacén y lote</legend>
        <p>Puedes corregir el lote y su vencimiento sin cambiar la cantidad disponible.</p>
        {edicion.existencias.map(existencia => <div className="rm-fila" key={existencia.id}>
          <label>Almacén<input readOnly value={existencia.sucursal + " · " + existencia.almacenNombre} /></label>
          <label>Lote<input maxLength={100} placeholder="Sin lote" value={existencia.lote ?? ""} onChange={e => editarLote(existencia.loteId, "lote", e.target.value)} /></label>
          <label>Vencimiento<input type="date" value={existencia.vencimiento ?? ""} onChange={e => editarLote(existencia.loteId, "vencimiento", e.target.value)} /></label>
          <label>Cantidad disponible<input name={"existencia_" + existencia.id} aria-label={"Cantidad disponible en " + existencia.almacenNombre + ", lote " + (existencia.lote || "sin lote") + ", registro " + existencia.id} defaultValue={existencia.cantidad} required type="number" min="0" max="99999999" step="0.001" /></label>
        </div>)}
        {!edicion.existencias.length && <p>No hay existencias registradas para este ítem.</p>}
      </fieldset>}
      {!itemId && lotes.map((id, indice) => (
      <fieldset key={id} disabled={ocupado || !!catalogo}><legend>Lote {indice + 1} y existencias iniciales</legend>
        {indice === 0 && <div className="rm-concentraciones-cabecera"><span>{lotes.length} {lotes.length === 1 ? "lote" : "lotes"}</span><button type="button" disabled={lotes.length >= 20} onClick={() => { const nuevoId = siguienteLote.current++; setLotes(actuales => [...actuales, nuevoId]); }}>+ Agregar lote</button></div>}
        <div className="rm-grid">
        <label>Cantidad<input type="number" name={"cantidad_" + id} required step="1" min="1" max="99999999" /></label>
        <label>Lote · Opcional<input name={"lote_" + id} maxLength={80} /></label>
        <label>Mes de vencimiento · Opcional<input type="month" name={"vence_" + id} min="1900-01" max="9999-12" /></label>
      </div>{lotes.length > 1 && <button type="button" onClick={() => setLotes(actuales => actuales.filter(loteId => loteId !== id))}>Quitar lote {indice + 1}</button>}</fieldset>
      ))}
      <footer><button disabled={ocupado || !!catalogo || (!itemId && !op.almacenes.length)}>{itemId ? "Guardar cambios" : "Registrar medicamento"}</button></footer>
      {!itemId && !op.almacenes.length && <p role="alert">Se necesita un almacén activo habilitado para productos.</p>}
      </form></>}
    </section>;
}
