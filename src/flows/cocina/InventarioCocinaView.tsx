import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import { dineroCocina, FotoProductoCocina, positivoCocina, respuestaCocina, useInventarioCocina } from "./inventarioCocinaApi";
import "./InventarioCocinaView.css";
import { FotoCocinaSelector } from "./FotoCocinaSelector";

export function InventarioCocinaView() {
  const { productos, error, cargando, actualizar } = useInventarioCocina();
  const [modal, setModal] = useState<"nuevo" | "stock" | null>(null);
  const [form, setForm] = useState({ productoId: "", nombre: "", cantidad: "", compra: "", venta: "" });
  const [foto, setFoto] = useState<File | null>(null);
  const [errorForm, setErrorForm] = useState("");
  const [aviso, setAviso] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [guardando, setGuardando] = useState(false);
  const ocupado = useRef(false);
  const solicitud = useRef(crypto.randomUUID());
  const dialogoRef = useRef<HTMLFormElement>(null);
  const elegida = productos.find(item => String(item.id) === form.productoId);
  const filtrados = productos.filter(item => `${item.nombre} COC-${item.id}`.toLocaleLowerCase("es").includes(busqueda.toLocaleLowerCase("es")));
  const ultima = Math.max(1, Math.ceil(filtrados.length / 10));
  const actual = Math.min(pagina, ultima);
  const abrir = (tipo: "nuevo" | "stock") => { solicitud.current = crypto.randomUUID(); setModal(tipo); setForm({ productoId: "", nombre: "", cantidad: "", compra: "", venta: "" }); setFoto(null); setErrorForm(""); setAviso(""); };
  useEffect(() => {
    if (!modal) return;
    const previo = document.activeElement as HTMLElement | null;
    const estilo = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogoRef.current?.querySelector<HTMLElement>("input,select")?.focus();
    return () => { document.body.style.overflow = estilo; previo?.focus(); };
  }, [modal]);

  return <section className="cocina-inventario">
    <header><div><small>PRODUCTOS EXCLUSIVOS DE COCINA</small><h2>Inventario de cocina</h2><p>Registra tus productos y controla sus existencias y precios.</p></div><div><button type="button" className="cocina-boton-secundario" onClick={() => abrir("stock")} disabled={!productos.length || cargando}><Icon name="package" size={17} /> Cargar stock</button><button type="button" onClick={() => abrir("nuevo")}><Icon name="plus" size={17} /> Nuevo producto</button></div></header>
    <div className="cocina-inventario-barra"><label><Icon name="search" size={17} /><input aria-label="Buscar productos de cocina" placeholder="Buscar por nombre o código" value={busqueda} onChange={evento => { setBusqueda(evento.target.value); setPagina(1); }} /></label><button type="button" className="cocina-boton-secundario" onClick={actualizar} disabled={cargando}>Actualizar</button></div>
    {aviso && <p className="cocina-aviso" role="status">{aviso}</p>}{error && <p className="cocina-error" role="alert">{error}</p>}
    <div className="cocina-tabla-scroll"><table><thead><tr><th>Producto</th><th>Código</th><th>Stock</th><th>Compra unitaria</th><th>Precio de venta</th><th>Estado</th></tr></thead><tbody>{cargando ? <tr><td colSpan={6}>Consultando inventario…</td></tr> : filtrados.slice((actual - 1) * 10, actual * 10).map(item => <tr key={item.id}><td><div className="cocina-producto-nombre"><FotoProductoCocina producto={item} /><strong>{item.nombre}</strong></div></td><td>COC-{item.id}</td><td><strong>{Number(item.stock).toLocaleString("es-BO")}</strong></td><td>{dineroCocina(item.precio_compra)}</td><td><strong>{dineroCocina(item.precio_venta)}</strong></td><td><span className={`cocina-stock-estado ${Number(item.stock) <= 0 ? "agotado" : ""}`}>{Number(item.stock) > 0 ? "Disponible" : "Sin stock"}</span></td></tr>)}{!cargando && !filtrados.length && <tr><td colSpan={6} className="cocina-tabla-vacia">{busqueda ? "No hay productos que coincidan." : "Aún no hay productos registrados. Crea el primero con Nuevo producto."}</td></tr>}</tbody></table></div>
    <footer className="cocina-paginacion"><small>{filtrados.length} productos · 10 por página</small><div><button type="button" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>Anterior</button><span>Página {actual} de {ultima}</span><button type="button" disabled={actual >= ultima} onClick={() => setPagina(actual + 1)}>Siguiente</button></div></footer>
    {modal && createPortal(<div className="cocina-inventario-modal-fondo" onKeyDown={evento => {
      if (evento.key === "Escape" && !guardando) setModal(null);
      if (evento.key === "Tab") { const controles = evento.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input,select"); if (evento.shiftKey && document.activeElement === controles[0]) { evento.preventDefault(); controles[controles.length - 1]?.focus(); } else if (!evento.shiftKey && document.activeElement === controles[controles.length - 1]) { evento.preventDefault(); controles[0]?.focus(); } }
    }}><form className="cocina-inventario-modal" ref={dialogoRef} role="dialog" aria-modal="true" aria-labelledby="cocina-modal-titulo" onSubmit={async evento => {
      evento.preventDefault(); if (ocupado.current) return;
      if ((modal === "nuevo" && !form.nombre.trim()) || (modal === "stock" && !elegida) || !positivoCocina(form.cantidad, 3) || !positivoCocina(form.compra, 2) || !positivoCocina(form.venta, 2)) { setErrorForm("Completa los datos con cantidades y precios mayores a cero. Cantidad: hasta 3 decimales; precios: hasta 2."); return; }
      ocupado.current = true; setGuardando(true); setErrorForm("");
      try {
        let respuesta: Response;
        if (modal === "nuevo") { const body = new FormData(); body.append("solicitud_id", solicitud.current); body.append("nombre", form.nombre.trim()); body.append("cantidad", form.cantidad); body.append("precio_compra", form.compra); body.append("precio_venta", form.venta); if (foto) body.append("foto", foto); respuesta = await apiFetch("/api/v1/cocina/inventario", { method: "POST", body }); }
        else respuesta = await apiFetch(`/api/v1/cocina/inventario/${elegida!.id}/stock`, { method: "POST", body: JSON.stringify({ solicitud_id: solicitud.current, cantidad: form.cantidad, precio_compra: form.compra, precio_venta: form.venta }) });
        await respuestaCocina(respuesta); setAviso(modal === "nuevo" ? "Producto registrado y disponible para vender en Cocina." : "Stock sumado correctamente. Se actualizaron los precios del producto."); setModal(null); actualizar();
      } catch (causa) { setErrorForm((causa as Error).message); }
      finally { ocupado.current = false; setGuardando(false); }
    }}><header><div><small>INVENTARIO DE COCINA</small><h3 id="cocina-modal-titulo">{modal === "nuevo" ? "Registrar nuevo producto" : "Cargar stock"}</h3></div><button type="button" disabled={guardando} onClick={() => setModal(null)} aria-label="Cerrar formulario"><Icon name="close" size={18} /></button></header>
      <fieldset disabled={guardando} className="cocina-inventario-campos">{modal === "nuevo" ? <label className="completo">Nombre del producto *<input required maxLength={180} value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} /></label> : <label className="completo">Producto *<select required value={form.productoId} onChange={e => { const item = productos.find(p => String(p.id) === e.target.value); setForm({ ...form, productoId: e.target.value, venta: item ? Number(item.precio_venta).toFixed(2) : "" }); }}><option value="">Seleccionar producto</option>{productos.map(item => <option key={item.id} value={item.id}>{item.nombre} · Stock {Number(item.stock)}</option>)}</select></label>}
        <label>{modal === "nuevo" ? "Cantidad inicial *" : "Cantidad a agregar *"}<input type="number" inputMode="decimal" min="0.001" max="1000000" step="0.001" required value={form.cantidad} onChange={e => setForm({ ...form, cantidad: e.target.value })} /></label>
        <label>{modal === "nuevo" ? "Precio de compra unitario (Bs) *" : "Precio unitario de esta compra (Bs) *"}<input type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" required value={form.compra} onChange={e => setForm({ ...form, compra: e.target.value })} /></label>
        <label>Precio de venta (Bs) *<input type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" required value={form.venta} onChange={e => setForm({ ...form, venta: e.target.value })} />{elegida && <small>Anterior: {dineroCocina(elegida.precio_venta)}. Puedes conservarlo o cambiarlo.</small>}</label>
        {modal === "nuevo" && <FotoCocinaSelector foto={foto} onChange={setFoto} />}
        {elegida && <p className="cocina-aviso completo">Stock actual: <b>{Number(elegida.stock)}</b> · Después de cargar: <b>{(Number(elegida.stock) + (Number(form.cantidad) > 0 ? Number(form.cantidad) : 0)).toLocaleString("es-BO")}</b></p>}
      </fieldset>{errorForm && <p className="cocina-error" role="alert">{errorForm}</p>}<footer><button type="button" disabled={guardando} onClick={() => setModal(null)}>Cancelar</button><button type="submit" disabled={guardando}>{guardando ? "Guardando…" : modal === "nuevo" ? "Registrar producto" : "Agregar stock"}</button></footer>
    </form></div>, document.body)}
  </section>;
}
