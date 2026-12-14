import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch } from "../../radius/api";
import "./RegistroMedicamentos.css";

type Opcion = { id: string | number; nombre: string; sucursal?: string };
type Catalogo = "presentaciones" | "familias";
type Opciones = Record<Catalogo | "almacenes", Opcion[]>;
const ruta = "/api/v1/farmacia/medicamentos";
const fila = () => ({ familia: "", valor: "", unidad: "" });

async function consultar<T>(path: string, body?: object): Promise<T> {
  const res = await apiFetch(ruta + path, { method: body ? "POST" : "GET", headers: { Accept: "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(Object.values(data.errors ?? {}).flat()[0] || data.message || "No se pudo completar la operación.");
  return data;
}

export function RegistroMedicamentos() {
  const [op, setOp] = useState<Opciones | null>(null);
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [nombreCatalogo, setNombreCatalogo] = useState("");
  const [presentacion, setPresentacion] = useState("");
  const [componentes, setComponentes] = useState([fila()]);
  const [destino, setDestino] = useState(0);
  const solicitud = useRef({ datos: "", id: "" });
  const bloqueo = useRef(false);
  useEffect(() => {
    let activo = true;
    setError("");
    consultar<Opciones>("/opciones").then(r => { if (activo) setOp(r); }).catch(e => { if (activo) setError(e.message); });
    return () => { activo = false; };
  }, [intento]);

  const cambiar = (i: number, campo: keyof ReturnType<typeof fila>, valor: string) =>
    setComponentes(cs => cs.map((c, n) => n === i ? { ...c, [campo]: valor } : c));
  function abrir(tipo: Catalogo, i = 0) {
    setError(""); setAviso(""); setCatalogo(tipo); setDestino(i); setNombreCatalogo("");
  }
  async function guardarCatalogo(e: FormEvent) {
    e.preventDefault();
    if (!catalogo || bloqueo.current) return;
    bloqueo.current = true; setOcupado(true); setError("");
    try {
      const nuevo = await consultar<Opcion>("/catalogos/" + catalogo, { nombre: nombreCatalogo.trim() });
      setOp(actual => actual && { ...actual, [catalogo]: [...actual[catalogo], nuevo].sort((a,b) => a.nombre.localeCompare(b.nombre)) });
      if (catalogo === "presentaciones") setPresentacion(String(nuevo.id));
      else cambiar(destino, "familia", String(nuevo.id));
      setCatalogo(null);
    } catch (e) { setError((e as Error).message); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bloqueo.current) return;
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form));
    const [anio, mes] = String(d.vence).split("-").map(Number);
    const vence = new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
    const cuerpo = { ...d, vence, componentes, presentacion };
    const datos = JSON.stringify(cuerpo);
    bloqueo.current = true; setOcupado(true); setError(""); setAviso("");
    try {
      if (solicitud.current.datos !== datos) solicitud.current = { datos, id: crypto.randomUUID() };
      const r = await consultar<{ ingreso_id: number }>("", { ...cuerpo, solicitud: solicitud.current.id });
      setAviso("Medicamento registrado. Ingreso de inventario N.º " + r.ingreso_id);
      solicitud.current = { datos: "", id: "" }; form.reset(); setPresentacion(""); setComponentes([fila()]);
    } catch (e) { setError((e as Error).message); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  const opciones = (items: Opcion[]) => items.map(o => <option key={o.id} value={o.id}>{o.sucursal ? o.sucursal + " · " : ""}{o.nombre}</option>);
  return <section className="registro-medicamentos">
    <header><h2>Registro de medicamentos</h2></header>
    {error && <p role="alert">{error}</p>}
    {aviso && <p role="status">{aviso}</p>}
    {!op ? error ? <button type="button" onClick={() => setIntento(n => n + 1)}>Reintentar</button> : <p>Cargando catálogos…</p> : <>
      {catalogo && <form className="rm-catalogo" onSubmit={guardarCatalogo}>
        <label>{catalogo === "familias" ? "Nueva familia" : "Nueva presentación"}<input autoFocus required maxLength={100} value={nombreCatalogo} onChange={e => setNombreCatalogo(e.target.value)} /></label>
        <button disabled={ocupado}>Guardar</button><button disabled={ocupado} type="button" onClick={() => setCatalogo(null)}>Cancelar</button>
      </form>}
      <form onSubmit={guardar}><fieldset disabled={ocupado || !!catalogo}><legend>Identificación</legend><div className="rm-grid">
        <label>Nombre comercial (ítem impuestos)<input name="nombre" required maxLength={150} /></label>
        <label>Descripción impuestos<input name="descripcion" required maxLength={1000} /></label>
        <label>Genérico<input name="generico" required maxLength={150} /></label>
        <label>Laboratorio<input name="laboratorio" required maxLength={100} /></label>
        <div><label>Presentación<select required value={presentacion} onChange={e => setPresentacion(e.target.value)}><option value="">Seleccionar</option>{opciones(op.presentaciones)}</select></label><button type="button" onClick={() => abrir("presentaciones")}>+ Nueva presentación</button></div>
        <label>Código de barras<input name="barras" maxLength={100} /></label>
      </div></fieldset>
      <fieldset disabled={ocupado || !!catalogo}><legend>Familia y concentración</legend>
        {componentes.map((c,i) => <div className="rm-fila" key={i}>
          <div><label>Familia<select required value={c.familia} onChange={e => cambiar(i,"familia",e.target.value)}><option value="">Seleccionar</option>{opciones(op.familias)}</select></label><button type="button" onClick={() => abrir("familias",i)}>+ Nueva familia</button></div>
          <label>Concentración<input required placeholder="Ej. 40/5" maxLength={40} value={c.valor} onChange={e => cambiar(i,"valor",e.target.value)} /></label>
          <label>Tipo de concentración<input required placeholder="Ej. mg/ml" maxLength={40} value={c.unidad} onChange={e => cambiar(i,"unidad",e.target.value)} /></label>
          {componentes.length > 1 && <button type="button" aria-label={"Quitar fila " + (i+1)} onClick={() => setComponentes(cs => cs.filter((_,n) => n !== i))}>Quitar</button>}
        </div>)}
        <button type="button" disabled={componentes.length >= 20} onClick={() => setComponentes(cs => [...cs,fila()])}>+ Agregar concentración</button>
      </fieldset>
      <fieldset disabled={ocupado || !!catalogo}><legend>Lote y existencias iniciales</legend><div className="rm-grid">
        <label>Almacén<select required name="almacen" defaultValue=""><option value="">Seleccionar</option>{opciones(op.almacenes)}</select></label>
        <label>Cantidad<input type="number" name="cantidad" required step="1" min="1" max="99999999" /></label>
        <label>Lote<input name="lote" required maxLength={80} /></label>
        <label>Mes de vencimiento<input type="month" name="vence" required min="1900-01" max="9999-12" /></label>
        <label>Venta 1 (Bs)<input name="venta1" type="number" min="0" max="99999999" step="0.01" /></label>
        <label>Venta 2 (Bs)<input name="venta2" type="number" min="0" max="99999999" step="0.01" /></label>
      </div></fieldset>
      <footer><button disabled={ocupado || !!catalogo || !op.almacenes.length}>Registrar medicamento</button></footer>
      {!op.almacenes.length && <p role="alert">Se necesita un almacén activo habilitado para productos.</p>}
      </form></>}
    </section>;
}
