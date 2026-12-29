import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../../radius/api';
import Icon, { type IconName } from '../../radius/componentes/Icono';
import './AlmacenInternoView.css';

type Tipo = 'objeto' | 'equipo' | 'insumo' | 'higiene' | 'limpieza' | 'otro';
const tipos: Record<Tipo, { nombre: string; ejemplo: string; icono: IconName }> = {
  objeto: { nombre: 'Objeto', ejemplo: 'Lámpara, recipiente, mobiliario', icono: 'package' },
  equipo: { nombre: 'Equipo', ejemplo: 'Aparato, herramienta eléctrica', icono: 'settings' },
  insumo: { nombre: 'Insumo', ejemplo: 'Material de uso diario', icono: 'package' },
  higiene: { nombre: 'Higiene personal', ejemplo: 'Shampoo, dentífrico, jabón', icono: 'users' },
  limpieza: { nombre: 'Limpieza', ejemplo: 'Detergente, desinfectante', icono: 'warehouse' },
  otro: { nombre: 'Otro artículo', ejemplo: 'Otros materiales del hospital', icono: 'plus' },
};
const campos: Record<string, { nombre: string; ejemplo: string }> = {
  material: { nombre: 'Material', ejemplo: 'Plástico, metal, vidrio…' },
  color: { nombre: 'Color', ejemplo: 'Blanco…' },
  dimensiones: { nombre: 'Dimensiones', ejemplo: 'Alto × ancho × profundidad' },
  modelo: { nombre: 'Modelo', ejemplo: 'Modelo del equipo' },
  serie: { nombre: 'Número de serie', ejemplo: 'Identificador del equipo' },
  potencia: { nombre: 'Potencia', ejemplo: '12 W' },
  voltaje: { nombre: 'Voltaje', ejemplo: '220 V' },
  medida: { nombre: 'Medida o tamaño', ejemplo: 'Mediano, 10 cm…' },
  presentacion: { nombre: 'Presentación', ejemplo: 'Frasco, tubo, paquete…' },
  contenido: { nombre: 'Contenido por unidad', ejemplo: '500 ml, 90 g…' },
};
type Opcion = { id: string; nombre: string };
type Almacen = { id: number; nombre: string; sucursal: string; tipos_item: string[] | string };
type Opciones = { unidades: Opcion[]; almacenes: Almacen[]; tipos: Record<Tipo, string[]> };
type Articulo = {
  id: number; nombre: string; tipo: Tipo | null; tipo_base: 'PRODUCTO' | 'INSUMO'; marca: string; barras: string | null; descripcion: string | null;
  unidad_id: string; unidad: string; cantidad: number; vencimiento: string | null; version: string;
  controla_vencimiento: boolean; controla_lote: boolean; caracteristicas: Record<string, string>;
};
const ruta = '/api/v1/almacen-interno';
async function consultar<T>(path: string, opciones?: RequestInit): Promise<T> {
  const r = await apiFetch(ruta + path, { ...opciones, headers: { Accept: 'application/json', ...opciones?.headers } });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(String(Object.values(datos.errors ?? {}).flat()[0] ?? datos.message ?? 'No se pudo completar la operación.'));
  return datos;
}
const fecha = (valor: string) => new Date(valor + 'T12:00:00').toLocaleDateString('es-BO');
const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');

export function AlmacenInternoView() {
  const [opciones, setOpciones] = useState<Opciones | null>(null);
  const [almacen, setAlmacen] = useState('');
  const [items, setItems] = useState<Articulo[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [tipo, setTipo] = useState('');
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [cargando, setCargando] = useState(true);
  const [revision, setRevision] = useState(0);
  const [revisionOpciones, setRevisionOpciones] = useState(0);
  const [registro, setRegistro] = useState<Articulo | 'nuevo' | null>(null);
  const [detalle, setDetalle] = useState<Articulo | null>(null);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const controlador = new AbortController();
    setError('');
    consultar<Opciones>('/opciones', { signal: controlador.signal }).then(d => {
      if (controlador.signal.aborted) return;
      setOpciones(d);
      setAlmacen(actual => actual || String(d.almacenes[0]?.id ?? ''));
      if (!d.almacenes.length) setCargando(false);
    }).catch(e => { if (!controlador.signal.aborted) { setError(e.message); setCargando(false); } });
    return () => controlador.abort();
  }, [revisionOpciones]);
  useEffect(() => {
    if (!almacen) return;
    const controlador = new AbortController();
    setCargando(true); setItems([]); setError('');
    consultar<{ data: Articulo[] }>('/items?almacen=' + almacen, { signal: controlador.signal }).then(d => {
      if (!controlador.signal.aborted) setItems(d.data);
    }).catch(e => { if (!controlador.signal.aborted) setError(e.message); })
      .finally(() => { if (!controlador.signal.aborted) setCargando(false); });
    return () => controlador.abort();
  }, [almacen, revision]);
  useEffect(() => { setPagina(1); }, [almacen, busqueda, tipo]);

  const palabras = normalizar(busqueda).trim().split(/\s+/).filter(Boolean);
  const filtrados = items.filter(i => (!tipo || (tipo === 'sin-clasificar' ? !i.tipo : i.tipo === tipo)) && palabras.every(p => normalizar(`${i.nombre} ${i.marca} ${i.barras ?? ''} ${Object.values(i.caracteristicas).join(' ')}`).includes(p)));
  const paginas = Math.max(1, Math.ceil(filtrados.length / 12));
  const actual = Math.min(pagina, paginas);
  const seleccion = opciones?.almacenes.find(a => String(a.id) === almacen);
  return <section className="almacen-interno">
    <header className="ai-cabecera"><span className="ai-emblema"><Icon name="warehouse" size={27} /></span><div><h2>Almacén interno</h2><p>Objetos, equipos y materiales para el hospital</p></div><button className="ai-primario" disabled={!opciones || !almacen || cargando} onClick={() => { setAviso(''); setRegistro('nuevo'); }}><Icon name="plus" size={17} /> Registrar artículo</button></header>
    <div className="ai-herramientas">
      <label>Almacén<select value={almacen} disabled={!opciones} onChange={e => { setAlmacen(e.target.value); setAviso(''); }}><option value="">Seleccionar almacén</option>{opciones?.almacenes.map(a => <option key={a.id} value={a.id}>{a.sucursal} · {a.nombre}</option>)}</select></label>
      <label className="ai-busqueda">Buscar artículo<span><Icon name="search" size={17} /><input type="search" placeholder="Nombre, marca, código o características" value={busqueda} onChange={e => setBusqueda(e.target.value)} /></span></label>
      <label>Tipo<select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos los tipos</option>{Object.entries(tipos).map(([id, t]) => <option key={id} value={id}>{t.nombre}</option>)}<option value="sin-clasificar">Sin clasificar</option></select></label>
      <button className="ai-secundario" disabled={cargando} onClick={() => opciones ? setRevision(n => n + 1) : setRevisionOpciones(n => n + 1)} aria-label="Actualizar inventario"><Icon name="refresh" size={17} /> Actualizar</button>
    </div>
    {error && <p className="ai-error" role="alert">{error}</p>}{aviso && <p className="ai-exito" role="status">{aviso}</p>}
    {opciones && !opciones.almacenes.length && <p className="ai-nota">No tienes almacenes activos disponibles. Configura un almacén que admita productos o insumos.</p>}
    <section className="ai-inventario"><header><div><h3>Artículos en existencia</h3><span>{seleccion?.nombre ?? 'Selecciona un almacén'}</span></div><div className="ai-conteos"><span><b>{items.length}</b> artículos</span><span><b>{items.filter(i => i.cantidad > 0).length}</b> con stock</span><span><b>{items.filter(i => i.controla_vencimiento).length}</b> con vencimiento</span></div></header>
      <div className="ai-tabla-scroll"><table><thead><tr><th scope="col">Artículo</th><th scope="col">Tipo</th><th scope="col">Existencia</th><th scope="col">Características</th><th scope="col">Vencimiento</th><th scope="col">Acciones</th></tr></thead><tbody>
        {cargando || !filtrados.length ? <tr><td colSpan={6}><div className="ai-vacio"><Icon name={cargando ? 'refresh' : 'package'} size={32} /><strong>{cargando ? 'Cargando inventario…' : error ? 'No se pudo cargar el inventario' : items.length ? 'No hay coincidencias' : 'Comienza el inventario de este almacén'}</strong><p>{error ? 'Pulsa Actualizar para volver a intentarlo.' : items.length ? 'Prueba con otro nombre o tipo de artículo.' : 'Registra el primer artículo y sus existencias iniciales.'}</p>{!cargando && !error && !!items.length && <button className="ai-secundario" onClick={() => { setBusqueda(''); setTipo(''); }}>Limpiar filtros</button>}</div></td></tr> : filtrados.slice((actual - 1) * 12, actual * 12).map(i => <tr key={i.id}>
          <td><strong>{i.nombre}</strong><small>{i.marca || 'Sin marca'} · {i.barras || 'ITM-' + String(i.id).padStart(6, '0')}</small></td>
          <td><span className="ai-etiqueta">{i.tipo ? tipos[i.tipo]?.nombre ?? i.tipo : 'Sin clasificar'}</span></td>
          <td><b className={i.cantidad > 0 ? 'ai-stock' : 'ai-sin-stock'}>{i.cantidad.toLocaleString('es-BO')}</b><small>{i.unidad}</small></td>
          <td><span className="ai-caracteristicas-resumen">{Object.entries(i.caracteristicas).slice(0, 2).map(([clave, valor]) => `${campos[clave]?.nombre ?? clave}: ${valor}`).join(' · ') || 'Sin características registradas'}</span></td>
          <td>{i.vencimiento ? <span className="ai-etiqueta ai-fecha">{fecha(i.vencimiento)}</span> : <span className="ai-texto-suave">{i.controla_vencimiento ? 'Sin fecha registrada' : 'No aplica'}</span>}</td>
          <td><div className="ai-acciones"><button className="ai-secundario" onClick={() => setDetalle(i)} aria-label={'Ver ' + i.nombre}><Icon name="eye" size={16} /> Ver</button><button className="ai-secundario" onClick={() => setRegistro(i)} aria-label={'Editar ' + i.nombre}><Icon name="edit" size={16} /> Editar</button></div></td>
        </tr>)}
      </tbody></table></div>
      <footer><span>{filtrados.length} {filtrados.length === 1 ? 'artículo' : 'artículos'}</span>{paginas > 1 && <div><button className="ai-secundario" disabled={actual === 1} onClick={() => setPagina(actual - 1)}>Anterior</button><span>{actual} de {paginas}</span><button className="ai-secundario" disabled={actual === paginas} onClick={() => setPagina(actual + 1)}>Siguiente</button></div>}</footer>
    </section>
    {registro && opciones && <RegistroArticulo key={registro === 'nuevo' ? 'nuevo' : registro.id} item={registro === 'nuevo' ? undefined : registro} opciones={opciones} almacenInicial={almacen} onCerrar={() => setRegistro(null)} onGuardado={destino => { if (destino) setAlmacen(destino); setRegistro(null); setRevision(n => n + 1); setAviso('Artículo guardado correctamente.'); }} />}
    {detalle && <DetalleArticulo item={detalle} onCerrar={() => setDetalle(null)} />}
  </section>;
}

function RegistroArticulo({ item, opciones, almacenInicial, onCerrar, onGuardado }: { item?: Articulo; opciones: Opciones; almacenInicial: string; onCerrar: () => void; onGuardado: (destino?: string) => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [tipo, setTipo] = useState<Tipo>(item?.tipo ?? (item?.tipo_base === 'INSUMO' ? 'insumo' : 'objeto'));
  const [vencimiento, setVencimiento] = useState(item?.controla_vencimiento ?? false);
  const [lote, setLote] = useState(item?.controla_lote ?? false);
  const [caracteristicas, setCaracteristicas] = useState<Record<string, string>>(item?.caracteristicas ?? {});
  const [almacen, setAlmacen] = useState(almacenInicial);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const bloqueo = useRef(false);
  const solicitud = useRef({ datos: '', id: '' });
  const esConsumible = !['objeto', 'equipo'].includes(tipo);
  const camposTipo = opciones.tipos[tipo] ?? [];
  const admiteTipo = (id: string) => !item || (['objeto', 'equipo'].includes(id) ? 'PRODUCTO' : 'INSUMO') === item.tipo_base;
  const admision = esConsumible ? 'Insumos' : 'Productos';
  const almacenes = opciones.almacenes.filter(a => {
    const lista: string[] = typeof a.tipos_item === 'string' ? JSON.parse(a.tipos_item) : a.tipos_item;
    return lista.includes(admision);
  });
  useEffect(() => { modal.current?.showModal(); }, []);
  function cambiarTipo(nuevo: Tipo) {
    setTipo(nuevo); setError('');
    const consume = !['objeto', 'equipo'].includes(nuevo);
    setVencimiento(nuevo === 'higiene' || nuevo === 'limpieza');
    setLote(false);
    setCaracteristicas(actual => Object.fromEntries(Object.entries(actual).filter(([k]) => opciones.tipos[nuevo]?.includes(k))));
    const categoria = consume ? 'Insumos' : 'Productos';
    const compatibles = opciones.almacenes.filter(a => (typeof a.tipos_item === 'string' ? JSON.parse(a.tipos_item) : a.tipos_item).includes(categoria));
    if (!compatibles.some(a => String(a.id) === almacen)) setAlmacen(String(compatibles[0]?.id ?? ''));
  }
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (bloqueo.current) return;
    const f = new FormData(e.currentTarget);
    const cuerpo = {
      tipo, nombre: String(f.get('nombre') ?? '').trim(), marca: f.get('marca'), barras: f.get('barras'), descripcion: f.get('descripcion'),
      unidad_id: item?.unidad_id ?? f.get('unidad'), controla_vencimiento: esConsumible && vencimiento, controla_lote: esConsumible && lote,
      caracteristicas: Object.fromEntries(Object.entries(caracteristicas).filter(([k, v]) => camposTipo.includes(k) && v.trim())),
      ...(item ? { version: item.version } : { almacen: Number(almacen), cantidad: f.get('cantidad'), costo: f.get('costo') || null,
        ...(esConsumible && vencimiento ? { vence: f.get('vence') } : {}), ...(esConsumible && lote ? { lote: String(f.get('lote') ?? '').trim() } : {}) }),
    };
    const datos = JSON.stringify(cuerpo);
    if (solicitud.current.datos !== datos) solicitud.current = { datos, id: crypto.randomUUID() };
    bloqueo.current = true; setOcupado(true); setError('');
    try {
      await consultar('/items' + (item ? '/' + item.id : ''), { method: item ? 'PUT' : 'POST', body: JSON.stringify(item ? cuerpo : { ...cuerpo, solicitud: solicitud.current.id }) });
      onGuardado(item ? undefined : almacen);
    } catch (e) { setError((e as Error).message); }
    finally { bloqueo.current = false; setOcupado(false); }
  }
  return createPortal(<dialog ref={modal} className="ai-modal ai-registro" aria-labelledby="ai-registro-titulo" onCancel={e => { e.preventDefault(); if (!ocupado) onCerrar(); }}>
    <header><span className="ai-emblema"><Icon name="package" size={23} /></span><div><h2 id="ai-registro-titulo">{item ? 'Editar artículo' : 'Registrar artículo'}</h2><p>Almacén interno del hospital</p></div><button type="button" disabled={ocupado} aria-label="Cerrar registro" onClick={onCerrar}><Icon name="close" size={21} /></button></header>
    <form onSubmit={guardar}><div className="ai-formulario"><fieldset disabled={ocupado}><legend>1. Tipo de artículo</legend><p className="ai-ayuda">{item ? 'Los tipos disponibles conservan la clasificación de las existencias registradas.' : 'Selecciona el tipo para ver los campos que corresponden.'}</p><div className="ai-tipos">{Object.entries(tipos).map(([id, t]) => <label key={id} className={tipo === id ? 'activo' : ''}><input type="radio" name="tipo" value={id} disabled={!admiteTipo(id)} checked={tipo === id} onChange={() => cambiarTipo(id as Tipo)} /><Icon name={t.icono} size={20} /><span><strong>{t.nombre}</strong><small>{t.ejemplo}</small></span></label>)}</div></fieldset>
      <fieldset disabled={ocupado}><legend>2. Datos del artículo</legend><div className="ai-campos">
        <label className="ai-ancho">Nombre del artículo<input name="nombre" required maxLength={150} defaultValue={item?.nombre ?? ''} placeholder={tipo === 'higiene' ? 'Ej. Shampoo de uso diario' : tipo === 'equipo' ? 'Ej. Lámpara de escritorio LED' : 'Ej. Lámpara, recipiente, material…'} /></label>
        <label>Unidad de medida<select name="unidad" required disabled={!!item} defaultValue={item?.unidad_id ?? ''}><option value="">Seleccionar unidad</option>{opciones.unidades.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</select></label>
        <label><span className="ai-etiqueta-campo">Marca <small>Opcional</small></span><input name="marca" maxLength={100} defaultValue={item?.marca ?? ''} /></label>
        <label><span className="ai-etiqueta-campo">Código de barras <small>Opcional</small></span><input name="barras" maxLength={100} defaultValue={item?.barras ?? ''} /></label>
        <label className="ai-ancho"><span className="ai-etiqueta-campo">Descripción u observaciones <small>Opcional</small></span><textarea name="descripcion" maxLength={1000} rows={2} defaultValue={item?.descripcion ?? ''} placeholder="Uso, cuidados u otros datos del artículo" /></label>
      </div></fieldset>
      <fieldset disabled={ocupado}><legend>Características <span>Opcionales</span></legend><div className="ai-campos">{camposTipo.map(c => <label key={c}>{campos[c]?.nombre ?? c}<input maxLength={150} value={caracteristicas[c] ?? ''} onChange={e => setCaracteristicas(actual => ({ ...actual, [c]: e.target.value }))} placeholder={campos[c]?.ejemplo} /></label>)}</div>{tipo === 'equipo' && <p className="ai-ayuda">Si indicas un número de serie, registra una unidad por equipo.</p>}</fieldset>
      {esConsumible && <fieldset disabled={ocupado}><legend>Control del artículo</legend><div className="ai-controles"><label><input type="checkbox" checked={vencimiento} onChange={e => setVencimiento(e.target.checked)} /><span><strong>Tiene vencimiento</strong><small>Para artículos que caducan</small></span></label><label><input type="checkbox" checked={lote} onChange={e => setLote(e.target.checked)} /><span><strong>Controlar por lote</strong><small>Si el fabricante identifica lotes</small></span></label></div>{item && <p className="ai-ayuda">Las fechas y existencias ya registradas se conservan al editar.</p>}</fieldset>}
      {!item && <fieldset disabled={ocupado}><legend>3. Existencias iniciales</legend><div className="ai-campos">
        <label className="ai-ancho">Almacén de destino<select required value={almacen} onChange={e => setAlmacen(e.target.value)}><option value="">Seleccionar almacén</option>{almacenes.map(a => <option key={a.id} value={a.id}>{a.sucursal} · {a.nombre}</option>)}</select></label>
        <label>Cantidad<input name="cantidad" type="number" required min={tipo === 'equipo' && caracteristicas.serie?.trim() ? '1' : '0.001'} max={tipo === 'equipo' && caracteristicas.serie?.trim() ? '1' : '99999999'} step="0.001" defaultValue="1" /></label>
        <label><span className="ai-etiqueta-campo">Costo unitario (Bs) <small>Opcional</small></span><input name="costo" type="number" min="0" max="99999999" step="0.0001" placeholder="0.00" /></label>
        {esConsumible && vencimiento && <label>Fecha de vencimiento<input name="vence" type="date" required /></label>}
        {esConsumible && lote && <label>Número de lote<input name="lote" required maxLength={80} /></label>}
      </div>{!almacenes.length && <p className="ai-error">No hay un almacén que admita {admision.toLocaleLowerCase('es')}. Habilítalo en la configuración de almacenes.</p>}</fieldset>}
      {error && <p className="ai-error" role="alert">{error}</p>}
    </div><footer><button type="button" className="ai-secundario" disabled={ocupado} onClick={onCerrar}>Cancelar</button><button className="ai-primario" type="submit" disabled={ocupado || (!item && !almacenes.some(a => String(a.id) === almacen))}>{ocupado ? 'Guardando…' : item ? 'Guardar cambios' : 'Registrar artículo'}</button></footer></form>
  </dialog>, document.body);
}

function DetalleArticulo({ item, onCerrar }: { item: Articulo; onCerrar: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => { modal.current?.showModal(); }, []);
  const dato = (nombre: string, valor: string) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>;
  return createPortal(<dialog ref={modal} className="ai-modal ai-detalle" aria-labelledby="ai-detalle-titulo" onCancel={e => { e.preventDefault(); onCerrar(); }}><header><span className="ai-emblema"><Icon name="package" size={24} /></span><div><h2 id="ai-detalle-titulo">{item.nombre}</h2><p>{item.tipo ? tipos[item.tipo]?.nombre : 'Artículo sin clasificar'}</p></div><button onClick={onCerrar} aria-label="Cerrar detalle"><Icon name="close" size={21} /></button></header><div className="ai-formulario"><div className="ai-detalle-stock"><strong>{item.cantidad.toLocaleString('es-BO')} <small>{item.unidad}</small></strong><span>Existencia en el almacén seleccionado</span></div><dl>{dato('Marca', item.marca || 'No registrada')}{dato('Código', item.barras || 'ITM-' + String(item.id).padStart(6, '0'))}{dato('Descripción', item.descripcion || 'No registrada')}{Object.entries(item.caracteristicas).map(([k, v]) => dato(campos[k]?.nombre ?? k, v))}{dato('Próximo vencimiento', item.vencimiento ? fecha(item.vencimiento) : item.controla_vencimiento ? 'Sin fecha registrada' : 'No aplica')}{dato('Control por lote', item.controla_lote ? 'Activado' : 'Desactivado')}</dl></div><footer><button className="ai-secundario" onClick={onCerrar}>Cerrar</button></footer></dialog>, document.body);
}
