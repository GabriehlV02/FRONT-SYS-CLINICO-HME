import { useRef, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import { PagoCocina, condicionCocinaInicial } from "./PagoCocina";
import { dineroCocina, FotoProductoCocina, positivoCocina, respuestaCocina, useInventarioCocina } from "./inventarioCocinaApi";
import "./InventarioCocinaView.css";

type Linea = { id: number; nombre: string; cantidad: string; precio: number; stock: number };
export function CajaCocinaView() {
  const { productos, cargando, error, actualizar } = useInventarioCocina();
  const [buscar, setBuscar] = useState("");
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [condicion, setCondicion] = useState(condicionCocinaInicial);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [errorVenta, setErrorVenta] = useState("");
  const ocupado = useRef(false);
  const solicitud = useRef(crypto.randomUUID());
  const intento = useRef<string | null>(null);
  const total = lineas.reduce((suma, linea) => suma + Math.round((Number(linea.cantidad) || 0) * linea.precio * 100), 0) / 100;
  const validas = lineas.length > 0 && lineas.every(linea => positivoCocina(linea.cantidad, 3) && Number(linea.cantidad) <= linea.stock);
  const cambiarCarrito = (siguientes: Linea[]) => { setLineas(siguientes); setErrorVenta(""); };
  return <section className="cocina-caja-propia">
    <div className="cocina-catalogo-propio"><header><div><small>VENTAS DE COCINA</small><h2>Productos del inventario de cocina</h2><p>Solo se venden productos registrados en este inventario.</p></div><button type="button" disabled={cargando || guardando} onClick={actualizar}>Actualizar</button></header>
      <label className="cocina-busqueda"><Icon name="search" size={18} /><input aria-label="Buscar producto para vender" placeholder="Buscar producto" value={buscar} onChange={e => setBuscar(e.target.value)} /></label>
      {error && <p className="cocina-error" role="alert">{error}</p>}{cargando && <p role="status">Consultando productos…</p>}
      <div className="cocina-productos-venta">{productos.filter(item => item.nombre.toLocaleLowerCase("es").includes(buscar.toLocaleLowerCase("es"))).map(item => <article key={item.id}><FotoProductoCocina producto={item} /><h3>{item.nombre}</h3><small>Stock: {Number(item.stock).toLocaleString("es-BO")}</small><strong>{dineroCocina(item.precio_venta)}</strong><button type="button" disabled={guardando || Number(item.stock) <= 0 || Number(item.stock) <= (Number(lineas.find(l => l.id === item.id)?.cantidad) || 0)} onClick={() => {
        const actual = lineas.find(linea => linea.id === item.id);
        cambiarCarrito(actual ? lineas.map(linea => linea.id === item.id ? { ...linea, cantidad: String(Math.round((Number(linea.cantidad || 0) + Math.min(1, Number(item.stock) - Number(linea.cantidad || 0))) * 1000) / 1000) } : linea) : [...lineas, { id: item.id, nombre: item.nombre, cantidad: String(Math.min(1, Number(item.stock))), precio: Number(item.precio_venta), stock: Number(item.stock) }]);
      }}><Icon name="plus" size={16} /> Agregar</button></article>)}</div>
      {!cargando && !productos.length && <p className="cocina-tabla-vacia">Registra productos en Inventario de cocina para comenzar a vender.</p>}
    </div>
    <aside className="cocina-carrito-propio"><header><h2>Venta de cocina</h2><span>{lineas.length} productos</span></header>
      {lineas.length ? lineas.map(linea => <div className="cocina-linea-venta" key={linea.id}><div><strong>{linea.nombre}</strong><small>{dineroCocina(linea.precio)} por unidad · disponible {linea.stock}</small></div><label>Cantidad<input aria-label={`Cantidad de ${linea.nombre}`} type="number" min="0.001" step="0.001" max={linea.stock} value={linea.cantidad} disabled={guardando} onChange={e => cambiarCarrito(lineas.map(item => item.id === linea.id ? { ...item, cantidad: e.target.value } : item))} /></label><b>{dineroCocina(Math.round((Number(linea.cantidad) || 0) * linea.precio * 100) / 100)}</b><button type="button" aria-label={`Quitar ${linea.nombre}`} disabled={guardando} onClick={() => cambiarCarrito(lineas.filter(item => item.id !== linea.id))}><Icon name="close" size={16} /></button></div>) : <p className="cocina-tabla-vacia">Agrega productos para registrar una venta.</p>}
      <button type="button" className="cocina-boton-secundario" disabled={guardando || !lineas.length || cargando} onClick={() => {
        cambiarCarrito(lineas.map(linea => { const item = productos.find(p => p.id === linea.id); return item ? { ...linea, precio: Number(item.precio_venta), stock: Number(item.stock) } : { ...linea, stock: 0 }; }));
        setMensaje("Precios y existencias del carrito actualizados. Revisa las cantidades antes de registrar.");
      }}>Actualizar precios y stock del carrito</button>
      <PagoCocina valor={condicion} onChange={setCondicion} total={total} disabled={guardando} />
      {!validas && lineas.length > 0 && <p className="cocina-error">La cantidad debe ser positiva y no superar el stock disponible.</p>}
      {mensaje && <p className="cocina-aviso" role="status">{mensaje}</p>}{errorVenta && <p className="cocina-error" role="alert">{errorVenta}</p>}
      <button type="button" className="cocina-confirmar-venta" disabled={guardando || !validas || total <= 0 || (condicion.aCuenta && !condicion.usuarioId)} onClick={async () => {
        if (ocupado.current || !validas) return;
        const cuerpo = { a_cuenta: condicion.aCuenta, ...(condicion.aCuenta ? { usuario_deudor_id: condicion.usuarioId } : { metodo: condicion.metodo }), detalles: lineas.map(linea => ({ producto_id: linea.id, cantidad: Number(linea.cantidad), precio_unitario: linea.precio })) };
        const huella = JSON.stringify(cuerpo);
        if (intento.current && intento.current !== huella) solicitud.current = crypto.randomUUID();
        intento.current = huella; ocupado.current = true; setGuardando(true); setMensaje(""); setErrorVenta("");
        try {
          const resultado = await respuestaCocina<{ data: { codigo: string; total: string | number; nombre_personal?: string } }>(await apiFetch("/api/v1/cocina/ventas-propias", { method: "POST", body: JSON.stringify({ solicitud_id: solicitud.current, ...cuerpo }) }));
          setMensaje(`${resultado.data.codigo}: venta registrada ${condicion.aCuenta ? `a cuenta de ${resultado.data.nombre_personal}` : "y pagada"} por ${dineroCocina(resultado.data.total)}.`);
          setLineas([]); setCondicion(condicionCocinaInicial); intento.current = null; solicitud.current = crypto.randomUUID(); actualizar();
        } catch (causa) { setErrorVenta((causa as Error).message); actualizar(); }
        finally { ocupado.current = false; setGuardando(false); }
      }}>{guardando ? "Registrando…" : "Registrar venta"}</button>
    </aside>
  </section>;
}
