import { EstadoVencimiento } from "../../ui/components/EstadoVencimiento";
import { claseVencimiento, fechaVencimientoVisible } from "../../ui/components/semaforoMedicamentos";
import { useEffect, useState } from 'react';
import Icon from '../../radius/componentes/Icono';
import { leerSesion } from '../../radius/types/sesion';
import { opcionesInsumos, stockInsumos, type AlmacenInsumos, type StockInsumos } from '../emergencias/insumosEnfermeriaApi';
import type { InsumosReporte } from './reporteInsumosServicios';
import './InventariosServicios.css';
import './InsumosServicios.css';

const servicios = [
  { id: 'triaje-ambulatorio', nombre: 'Consulta ambulatoria' },
  { id: 'emergencias', nombre: 'Emergencias' },
  { id: 'internacion', nombre: 'Internación' },
  { id: 'uci', nombre: 'Terapia intensiva' },
  { id: 'quirofano', nombre: 'Quirófano' },
] as const;
type Inventario = { items: StockInsumos[]; cargando: boolean; error: string };

function TablaServicio({ servicio, almacenes, almacen, onAlmacen, inventario, exportar, exportando, reintentar }: {
  servicio: (typeof servicios)[number]; almacenes: AlmacenInsumos[]; almacen: string; onAlmacen: (id: string) => void;
  inventario: Inventario; exportar: (items: StockInsumos[]) => void; exportando: boolean; reintentar: () => void;
}) {
  const [buscar, setBuscar] = useState(''), [estado, setEstado] = useState('activos'), [pagina, setPagina] = useState(1);
  useEffect(() => setPagina(1), [buscar, estado, almacen]);
  const visibles = inventario.items.filter(item => {
    const activo = item.estado === 'ACTIVO' && item.estado_producto === 'ACTIVO';
    return (estado === 'todos' || (estado === 'activos' ? activo : !activo)) && `${item.nombre} ${item.codigo} ${item.unidad} ${item.familia || ''}`.toLocaleLowerCase().includes(buscar.trim().toLocaleLowerCase());
  });
  const paginas = Math.max(1, Math.ceil(visibles.length / 10)), actual = Math.min(pagina, paginas), inicio = (actual - 1) * 10;
  return <section className="inventario-servicio insumos-servicio" id={`insumos-servicio-${servicio.id}`} aria-label={`Insumos de ${servicio.nombre}`}>
    <header><Icon name="package" size={22} /><h3>{servicio.nombre}</h3><label>Almacén<select value={almacen} onChange={event => onAlmacen(event.target.value)}><option value="">Selecciona un almacén</option>{almacenes.map(item => <option key={item.id} value={item.id}>{item.nombre} · {item.sucursal}</option>)}</select></label></header>
    <div className="insumos-servicio-herramientas"><label>Buscar insumo<input type="search" value={buscar} placeholder="Nombre, código, unidad o familia" onChange={event => setBuscar(event.target.value)} /></label><label>Estado<select value={estado} onChange={event => setEstado(event.target.value)}><option value="activos">Activos</option><option value="inactivos">Inactivos</option><option value="todos">Todos</option></select></label><button type="button" onClick={reintentar} disabled={!almacen || inventario.cargando}><Icon name="refresh" size={17} />Actualizar</button><button type="button" disabled={!almacen || inventario.cargando || !!inventario.error || exportando} onClick={() => exportar(visibles)}><Icon name="download" size={17} />Exportar servicio PDF</button></div>
    <div className="insumos-servicio-tabla" role="region" tabIndex={0} aria-label={`Tabla de insumos de ${servicio.nombre}`} aria-busy={inventario.cargando}><table><thead><tr><th>Insumo</th><th>Código</th><th>Unidad</th><th>Cantidad</th><th>Familia</th><th>Estado vencimiento</th><th>Estado del insumo</th></tr></thead><tbody>{!almacen || inventario.cargando || inventario.error || !visibles.length ? <tr><td colSpan={7} className="insumos-servicio-vacio">{!almacen ? 'Selecciona el almacén correspondiente a este servicio.' : inventario.cargando ? 'Consultando insumos…' : inventario.error || 'No hay insumos con estos filtros.'}</td></tr> : visibles.slice(inicio, inicio + 10).map(item => <tr key={item.id} className={claseVencimiento(item.fechaVencimiento)}><td><strong>{item.nombre}</strong><small>Vence: {fechaVencimientoVisible(item.fechaVencimiento)}</small></td><td>{item.codigo}</td><td>{item.unidad}</td><td><b>{Number(item.cantidad).toLocaleString('es-BO')}</b></td><td>{item.familia || 'Sin familia'}</td><td><EstadoVencimiento fecha={item.fechaVencimiento} /></td><td>{item.estado === 'ACTIVO' && item.estado_producto === 'ACTIVO' ? 'Activo' : 'Inactivo'}</td></tr>)}</tbody></table></div>
    <footer className="insumos-servicio-paginacion"><span>{visibles.length ? inicio + 1 : 0}–{Math.min(inicio + 10, visibles.length)} de {visibles.length} ítems</span><div><small>10 por página</small><button type="button" disabled={actual === 1 || inventario.cargando} onClick={() => setPagina(actual - 1)}>Anterior</button><span>Página {actual} de {paginas}</span><button type="button" disabled={actual === paginas || inventario.cargando} onClick={() => setPagina(actual + 1)}>Siguiente</button></div></footer>
  </section>;
}

export default function InsumosServicios() {
  const clave = `enfermeria:insumos-servicios:${leerSesion()?.usuario.id || 'local'}`;
  const [seleccion, setSeleccion] = useState<Record<string, string>>(() => { try { return JSON.parse(sessionStorage.getItem(clave) || '{}') || {}; } catch { return {}; } });
  const [almacenes, setAlmacenes] = useState<AlmacenInsumos[]>([]), [cargando, setCargando] = useState(true), [error, setError] = useState('');
  const [inventarios, setInventarios] = useState<Record<string, Inventario>>({}), [version, setVersion] = useState(0), [exportando, setExportando] = useState(false), [errorExportar, setErrorExportar] = useState('');
  useEffect(() => {
    let vigente = true; setCargando(true); setError('');
    opcionesInsumos().then(datos => { if (vigente) { setAlmacenes(datos.almacenes); setSeleccion(actual => Object.fromEntries(Object.entries(actual).filter(([, id]) => datos.almacenes.some(a => String(a.id) === id)))); } }).catch(fallo => { if (vigente) setError(fallo.message); }).finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [version]);
  useEffect(() => {
    let vigente = true;
    const ids = [...new Set(Object.values(seleccion))].filter(id => almacenes.some(a => String(a.id) === id));
    setInventarios(Object.fromEntries(ids.map(id => [id, { items: [], cargando: true, error: '' }])));
    for (const id of ids) void stockInsumos(Number(id)).then(datos => { if (vigente) setInventarios(actual => ({ ...actual, [id]: { items: datos.data, cargando: false, error: '' } })); }).catch(fallo => { if (vigente) setInventarios(actual => ({ ...actual, [id]: { items: [], cargando: false, error: fallo.message } })); });
    return () => { vigente = false; };
  }, [seleccion, almacenes, version]);
  function elegir(servicio: string, almacen: string) {
    const nuevo = { ...seleccion, [servicio]: almacen };
    setSeleccion(nuevo); try { sessionStorage.setItem(clave, JSON.stringify(nuevo)); } catch { /* La selección sigue disponible durante esta vista. */ }
  }
  async function exportar(servicio?: (typeof servicios)[number], items?: StockInsumos[]) {
    if (exportando) return;
    setExportando(true); setErrorExportar('');
    try {
      const secciones: InsumosReporte[] = (servicio ? [servicio] : servicios).map(s => {
        const id = seleccion[s.id], almacen = almacenes.find(a => String(a.id) === id), datos = inventarios[id];
        if (!almacen) throw new Error(`Selecciona el almacén de ${s.nombre} antes de exportar.`);
        if (!datos || datos.cargando || datos.error) throw new Error(`No se completó la consulta de ${s.nombre}. Actualiza y vuelve a intentar.`);
        return { servicio: s.nombre, almacen: `${almacen.nombre} · ${almacen.sucursal}`, items: servicio && items ? items : datos.items };
      });
      const logo = new Image(); await new Promise<void>((resolve, reject) => { logo.onload = () => resolve(); logo.onerror = () => reject(new Error('No se pudo cargar el logo del hospital.')); logo.src = '/logo-hospital-reportes.png'; });
      const { crearReporteInsumosServicios } = await import('./reporteInsumosServicios');
      const fecha = new Date(), doc = await crearReporteInsumosServicios(secciones, logo, fecha);
      doc.save(`insumos-${servicio?.id || 'todos-los-servicios'}-${fecha.toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })}.pdf`);
    } catch (fallo) { setErrorExportar(fallo instanceof Error ? fallo.message : 'No se pudo exportar el reporte.'); }
    finally { setExportando(false); }
  }
  if (cargando) return <p role="status">Cargando almacenes de servicios…</p>;
  if (error) return <div role="alert"><p>{error}</p><button type="button" onClick={() => setVersion(v => v + 1)}>Reintentar</button></div>;
  return <section className="inventarios-servicios"><header className="inventarios-servicios-cabecera"><button type="button" onClick={() => void exportar()} disabled={exportando || !almacenes.length}><Icon name="download" size={18} />{exportando ? 'Exportando…' : 'Exportar todos los servicios PDF'}</button></header>
    {errorExportar && <p role="alert" className="inventarios-servicios-error">{errorExportar}</p>}
    {!almacenes.length && <p role="status">No tienes almacenes asignados. Solicita su asignación a Administración para consultar los insumos de cada servicio.</p>}
    <nav className="inventarios-servicios-accesos" aria-label="Ir a los insumos del servicio">{servicios.map(s => <button type="button" key={s.id} onClick={() => document.getElementById(`insumos-servicio-${s.id}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>{s.nombre}</button>)}</nav>
    <div className="inventarios-servicios-lista">{servicios.map(s => <TablaServicio key={s.id} servicio={s} almacenes={almacenes} almacen={seleccion[s.id] || ''} onAlmacen={id => elegir(s.id, id)} inventario={inventarios[seleccion[s.id]] || { items: [], cargando: false, error: '' }} exportar={items => void exportar(s, items)} exportando={exportando} reintentar={() => setVersion(v => v + 1)} />)}</div>
  </section>;
}
