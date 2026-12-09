import { VencimientoMedicamento } from "../../ui/components/VencimientoMedicamento";
import { claseVencimiento } from "../../ui/components/semaforoMedicamentos";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch } from "../../radius/api";
import "./DevolucionesFarmaciaView.css";

type Almacen = { id: number; nombre: string; sucursal: string };
type Producto = { lote_id: number; item_id: number; nombre: string; lote: string; vencimiento: string | null; unidad: string; disponible: number | string };
type Linea = Producto & { cantidad: string };
type Movimiento = { item_id: number; producto: string; lote: string; cantidad: number; unidad: string; vencimiento: string | null };
type Devolucion = { id: string; origen: string; destino: string; responsable: string; motivo: string; fecha: string; movimientos: Movimiento[] };
type Pagina<T> = { data: T[]; current_page: number; last_page: number; total: number };
const vacia = <T,>(): Pagina<T> => ({ data: [], current_page: 1, last_page: 1, total: 0 });
const numero = (valor: number | string) => Number(valor).toLocaleString("es-BO", { maximumFractionDigits: 3 });
const codigo = (id: number) => `ITM-${String(id).padStart(6, "0")}`;
const fecha = (valor: string | null) => valor ? valor.slice(0, 10).split("-").reverse().join("/") : "Sin vencimiento";
const vencido = (valor: string | null) => !!valor && valor.slice(0, 10) < new Intl.DateTimeFormat("sv-SE", { timeZone: "America/La_Paz" }).format(new Date());
async function consultar<T>(url: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await apiFetch(url, opciones);
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(Object.values(datos.errors || {}).flat()[0] as string || datos.message || "No se pudo completar la operación.");
  return datos as T;
}

export function DevolucionesFarmaciaView({ historial = false }: { historial?: boolean }) {
  const [almacenes, setAlmacenes] = useState<Almacen[]>([]);
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [productos, setProductos] = useState<Pagina<Producto>>(vacia);
  const [registros, setRegistros] = useState<Pagina<Devolucion>>(vacia);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [motivo, setMotivo] = useState("");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [revision, setRevision] = useState(0);
  const envio = useRef<{ cuerpo: string; id: string } | null>(null);
  const enCurso = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    consultar<{ data: Almacen[] }>("/api/v1/farmacia/devoluciones/almacenes", { signal: controller.signal })
      .then(datos => setAlmacenes(datos.data)).catch(causa => { if (!controller.signal.aborted) setError(causa.message); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (!historial && !origen) { setProductos(vacia()); setCargando(false); return; }
    setCargando(true); setError("");
    if (historial) setRegistros(vacia()); else setProductos(vacia());
    const temporizador = window.setTimeout(() => {
      const parametros = new URLSearchParams({ buscar: busqueda.trim(), page: String(pagina) });
      if (!historial) parametros.set("almacen_id", origen);
      consultar<Pagina<Producto> | Pagina<Devolucion>>(`/api/v1/farmacia/devoluciones${historial ? "" : "/productos"}?${parametros}`, { signal: controller.signal })
        .then(datos => { if (!controller.signal.aborted) { if (historial) setRegistros(datos as Pagina<Devolucion>); else setProductos(datos as Pagina<Producto>); } })
        .catch(causa => { if (!controller.signal.aborted) setError(causa.message); })
        .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    }, 250);
    return () => { window.clearTimeout(temporizador); controller.abort(); };
  }, [historial, origen, busqueda, pagina, revision]);

  function cambiarOrigen(valor: string) {
    if (lineas.length && !window.confirm("Al cambiar de almacén se quitarán los medicamentos seleccionados. ¿Continuar?")) return;
    setOrigen(valor); setLineas([]); setPagina(1); setBusqueda(""); setMensaje("");
    if (destino === valor) setDestino("");
  }
  function agregar(producto: Producto) {
    if (lineas.some(linea => linea.lote_id === producto.lote_id)) return;
    setLineas(actuales => [...actuales, { ...producto, cantidad: String(Math.min(1, Number(producto.disponible))) }]);
    setMensaje("");
  }
  const cantidadesValidas = lineas.length > 0 && lineas.every(linea => Number(linea.cantidad) > 0 && Number(linea.cantidad) <= Number(linea.disponible) && Math.abs(Number(linea.cantidad) * 1000 - Math.round(Number(linea.cantidad) * 1000)) < 0.00001);
  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (enCurso.current || !cantidadesValidas || !origen || !destino || origen === destino || !motivo.trim()) return;
    enCurso.current = true; setGuardando(true); setError(""); setMensaje("");
    const datos = { almacen_origen_id: Number(origen), almacen_destino_id: Number(destino), motivo: motivo.trim().toUpperCase(), detalles: lineas.map(linea => ({ lote_id: linea.lote_id, cantidad: Number(linea.cantidad) })) };
    const cuerpo = JSON.stringify(datos);
    if (envio.current?.cuerpo !== cuerpo) envio.current = { cuerpo, id: crypto.randomUUID() };
    try {
      await consultar("/api/v1/farmacia/devoluciones", { method: "POST", body: JSON.stringify({ ...datos, solicitud_id: envio.current.id }) });
      envio.current = null; setLineas([]); setMotivo(""); setRevision(valor => valor + 1);
      setMensaje("Devolución registrada. Se descontó del origen y se ingresó al destino.");
    } catch (causa) { setError(causa instanceof Error ? causa.message : "No se pudo registrar la devolución."); }
    finally { enCurso.current = false; setGuardando(false); }
  }
  const paginacion = historial ? registros : productos;
  const paginador = <div className="df-paginador"><span>{numero(paginacion.total)} {historial ? "devoluciones" : "lotes"}</span><button type="button" disabled={cargando || pagina <= 1 || guardando} onClick={() => setPagina(valor => valor - 1)}>Anterior</button><span>Página {pagina} de {paginacion.last_page}</span><button type="button" disabled={cargando || pagina >= paginacion.last_page || guardando} onClick={() => setPagina(valor => valor + 1)}>Siguiente</button></div>;

  return <section className="fi-panel df-vista" aria-busy={guardando}>
    <header className="fi-encabezado"><div><h2>{historial ? "Historial de devoluciones" : "Devolución entre almacenes"}</h2><small>{historial ? "Movimientos registrados con sus medicamentos, lotes y responsables." : "Selecciona el origen, el destino y los medicamentos que vas a devolver."}</small></div></header>
    {error && <p className="df-error" role="alert">{error}</p>}
    {mensaje && <p className="df-exito" role="status">{mensaje}</p>}
    {historial ? <div className="df-contenido">
      <label>Buscar devoluciones<input type="search" maxLength={120} placeholder="Almacén, responsable o motivo" value={busqueda} onChange={evento => { setBusqueda(evento.target.value); setPagina(1); }} /></label>
      {paginador}
      <div className="fi-tabla-wrap"><table className="fi-tabla"><thead><tr><th>Fecha / responsable</th><th>Origen</th><th>Destino</th><th>Motivo</th><th>Medicamentos devueltos</th></tr></thead><tbody>{!cargando && registros.data.map(registro => <tr key={registro.id}>
        <td>{new Date(registro.fecha).toLocaleString("es-BO", { timeZone: "America/La_Paz" })}<small>{registro.responsable}</small></td><td>{registro.origen}</td><td>{registro.destino}</td><td>{registro.motivo}</td>
        <td><details><summary>{registro.movimientos.length} lote(s) · Ver detalle</summary><ul className="df-detalle">{registro.movimientos.map((movimiento, indice) => <li key={indice}><strong>{movimiento.producto}</strong><span>{codigo(movimiento.item_id)} · Lote {movimiento.lote || "Sin número"}</span><span>{numero(movimiento.cantidad)} {movimiento.unidad} · </span><VencimientoMedicamento fecha={movimiento.vencimiento} /></li>)}</ul></details></td>
      </tr>)}</tbody></table></div>
      {cargando ? <p role="status">Cargando devoluciones…</p> : !registros.data.length && <div className="fi-vacio">No hay devoluciones para esta búsqueda.</div>}
    </div> : <form className="df-contenido" onSubmit={guardar}>
      <fieldset disabled={guardando} className="df-formulario">
        <div className="df-almacenes"><label>Almacén de origen<select required value={origen} onChange={evento => cambiarOrigen(evento.target.value)}><option value="">Seleccionar origen</option>{almacenes.map(almacen => <option key={almacen.id} value={almacen.id}>{almacen.sucursal} · {almacen.nombre}</option>)}</select></label><span className="df-direccion" aria-hidden="true">→</span><label>Almacén de destino<select required value={destino} onChange={evento => setDestino(evento.target.value)}><option value="">Seleccionar destino</option>{almacenes.filter(almacen => String(almacen.id) !== origen).map(almacen => <option key={almacen.id} value={almacen.id}>{almacen.sucursal} · {almacen.nombre}</option>)}</select></label></div>
        <div className="df-columnas"><section className="df-seccion"><h3>Medicamentos disponibles</h3><div className="df-busqueda"><label>Buscar en el almacén de origen<input type="search" disabled={!origen} maxLength={120} value={busqueda} placeholder="Nombre, código o lote" onChange={evento => { setBusqueda(evento.target.value); setPagina(1); }} /></label><button type="button" disabled={!origen || cargando} onClick={() => setRevision(valor => valor + 1)}>Actualizar</button></div>
          {!origen ? <p className="fi-vacio">Selecciona un almacén de origen para ver sus medicamentos.</p> : <>{paginador}<div className="df-stock fi-tabla-wrap"><table className="fi-tabla"><thead><tr><th>Medicamento / lote</th><th>Disponible</th><th>Acción</th></tr></thead><tbody>{productos.data.map(producto => <tr key={producto.lote_id} className={claseVencimiento(producto.vencimiento)}><td><strong>{producto.nombre}</strong><small>{codigo(producto.item_id)} · Lote {producto.lote || "Sin número"}</small><VencimientoMedicamento fecha={producto.vencimiento} /></td><td>{numero(producto.disponible)}<small>{producto.unidad}</small></td><td><button type="button" disabled={lineas.some(linea => linea.lote_id === producto.lote_id) || lineas.length >= 100} onClick={() => agregar(producto)}>{lineas.some(linea => linea.lote_id === producto.lote_id) ? "Agregado" : "Agregar"}</button></td></tr>)}</tbody></table></div>{cargando ? <p role="status">Consultando existencias…</p> : !productos.data.length && <p className="fi-vacio">No hay existencias que coincidan.</p>}</>}
        </section><section className="df-seccion"><h3>Medicamentos a devolver <span>({lineas.length})</span></h3>{!lineas.length ? <p className="fi-vacio">Agrega medicamentos de la lista e indica la cantidad de cada lote.</p> : <div className="df-stock fi-tabla-wrap"><table className="fi-tabla"><thead><tr><th>Medicamento / lote</th><th>Cantidad</th><th>Acción</th></tr></thead><tbody>{lineas.map(linea => <tr key={linea.lote_id} className={claseVencimiento(linea.vencimiento)}><td><strong>{linea.nombre}</strong><small>Lote {linea.lote || "Sin número"} · {linea.unidad}</small><VencimientoMedicamento fecha={linea.vencimiento} /></td><td><input aria-label={`Cantidad a devolver de ${linea.nombre}, lote ${linea.lote}`} required type="number" min="0.001" max={Number(linea.disponible)} step="0.001" value={linea.cantidad} onChange={evento => setLineas(actuales => actuales.map(actual => actual.lote_id === linea.lote_id ? { ...actual, cantidad: evento.target.value } : actual))} /><small>Máximo {numero(linea.disponible)}</small></td><td><button type="button" onClick={() => setLineas(actuales => actuales.filter(actual => actual.lote_id !== linea.lote_id))} aria-label={`Quitar ${linea.nombre}, lote ${linea.lote}`}>Quitar</button></td></tr>)}</tbody></table></div>}
          <label>Motivo de la devolución<textarea required maxLength={1000} rows={3} placeholder="Indica por qué se devuelven los medicamentos" value={motivo} onChange={evento => setMotivo(evento.target.value)} /></label>
          <p className="df-nota">Se conservarán los lotes y sus vencimientos. Al confirmar se actualizará el inventario de ambos almacenes.</p>
          <button type="submit" className="fi-primario df-confirmar" disabled={!cantidadesValidas || !origen || !destino || origen === destino || !motivo.trim()}>{guardando ? "Registrando…" : "Registrar devolución"}</button>
        </section></div>
      </fieldset>
    </form>}
  </section>;
}
