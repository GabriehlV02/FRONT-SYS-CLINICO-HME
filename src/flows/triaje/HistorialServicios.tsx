import { useEffect, useState } from 'react';
import Icon from '../../radius/componentes/Icono';
import { cargarHistorialServicio, serviciosHistorial, type FilaHistorialServicio, type ServicioHistorial } from './historialServiciosDatos';
import './InventariosServicios.css';
import './InsumosServicios.css';
import './HistorialServicios.css';

type Filtro = { buscar: string; desde: string; hasta: string };
type Historial = { filas: FilaHistorialServicio[]; cargando: boolean; error: string };
const vacio: Filtro = { buscar: '', desde: '', hasta: '' };
function filtrar(filas: FilaHistorialServicio[], filtro: Filtro) {
  if (filtro.desde && filtro.hasta && filtro.desde > filtro.hasta) return [];
  return filas.filter(f => (!filtro.desde || f.fecha >= filtro.desde) && (!filtro.hasta || f.fecha <= filtro.hasta) && `${f.paciente} ${f.ci} ${f.medico} ${f.ubicacion} ${f.motivo}`.toLocaleLowerCase().includes(filtro.buscar.trim().toLocaleLowerCase())).sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));
}

function TablaHistorial({ servicio, historial, filtro, onFiltro, onExportar, exportando, onActualizar }: {
  servicio: ServicioHistorial; historial: Historial; filtro: Filtro; onFiltro: (filtro: Filtro) => void; onExportar: () => void; exportando: boolean; onActualizar: () => void;
}) {
  const [pagina, setPagina] = useState(1);
  useEffect(() => setPagina(1), [filtro]);
  const visibles = filtrar(historial.filas, filtro), paginas = Math.max(1, Math.ceil(visibles.length / 10)), actual = Math.min(pagina, paginas), inicio = (actual - 1) * 10;
  const fechasInvalidas = !!filtro.desde && !!filtro.hasta && filtro.desde > filtro.hasta;
  return <section className="inventario-servicio insumos-servicio historial-servicio" id={`historial-servicio-${servicio.id}`} aria-label={`Historial de ${servicio.nombre}`}>
    <header className="historial-servicio-cabecera">
      <div className="historial-servicio-icono"><Icon name="clipboardMedical" size={21} aria-hidden="true" /></div>
      <div>
        <h3>{servicio.nombre}</h3>
        <p>{servicio.fuente.replace(' · servidor', '')}</p>
      </div>
    </header>
    <div className="insumos-servicio-herramientas"><label>Buscar atención<input type="search" placeholder="Paciente, CI, médico o motivo" value={filtro.buscar} onChange={event => onFiltro({ ...filtro, buscar: event.target.value })} /></label><label>Desde<input type="date" value={filtro.desde} onChange={event => onFiltro({ ...filtro, desde: event.target.value })} /></label><label>Hasta<input type="date" min={filtro.desde} value={filtro.hasta} onChange={event => onFiltro({ ...filtro, hasta: event.target.value })} /></label><button type="button" onClick={onActualizar} disabled={historial.cargando}><Icon name="refresh" size={17} />Actualizar</button><button type="button" disabled={exportando || historial.cargando || !!historial.error || fechasInvalidas} onClick={onExportar}><Icon name="download" size={17} />Exportar servicio PDF</button></div>
    {fechasInvalidas && <p role="alert" className="inventarios-servicios-error">La fecha Desde debe ser anterior o igual a Hasta.</p>}
    {historial.error && <p role="alert" className="inventarios-servicios-error">{historial.error}</p>}
    <div className="insumos-servicio-tabla" role="region" tabIndex={0} aria-label={`Tabla de atención de ${servicio.nombre}`} aria-busy={historial.cargando}><table><thead><tr><th scope="col">Paciente</th><th scope="col">CI</th><th scope="col">Médico</th><th scope="col">Ubicación</th><th scope="col">Fecha</th><th scope="col">Hora</th><th scope="col">Estado</th><th scope="col">Motivo</th></tr></thead><tbody>{historial.cargando || historial.error || !visibles.length ? <tr><td colSpan={8} className="insumos-servicio-vacio">{historial.cargando ? 'Consultando historial…' : historial.error ? 'No se pudo consultar este servicio. Pulsa Actualizar para reintentar.' : 'No hay registros con estos filtros.'}</td></tr> : visibles.slice(inicio, inicio + 10).map(fila => <tr key={fila.id}><td><strong>{fila.paciente || 'Sin identificar'}</strong></td><td>{fila.ci || 'Sin registro'}</td><td>{fila.medico || 'Sin registro'}</td><td>{fila.ubicacion || 'Sin registro'}</td><td>{fila.fecha ? new Date(`${fila.fecha}T12:00:00`).toLocaleDateString('es-BO') : 'Sin fecha'}</td><td>{fila.hora || '—'}</td><td><span className="historial-estado" data-programada={fila.estado === 'Programación pasada'}>{fila.estado}</span></td><td>{fila.motivo || 'Sin registro'}</td></tr>)}</tbody></table></div>
    <footer className="insumos-servicio-paginacion"><span>{visibles.length ? inicio + 1 : 0}–{Math.min(inicio + 10, visibles.length)} de {visibles.length} atenciones</span><div><small>10 por página</small><button type="button" disabled={actual === 1 || historial.cargando} onClick={() => setPagina(actual - 1)}>Anterior</button><span>Página {actual} de {paginas}</span><button type="button" disabled={actual === paginas || historial.cargando} onClick={() => setPagina(actual + 1)}>Siguiente</button></div></footer>
  </section>;
}

export default function HistorialServicios() {
  const [historiales, setHistoriales] = useState<Record<string, Historial>>({}), [filtros, setFiltros] = useState<Record<string, Filtro>>({});
  const [version, setVersion] = useState(0), [exportando, setExportando] = useState(false), [errorExportar, setErrorExportar] = useState('');
  useEffect(() => {
    let vigente = true;
    for (const servicio of serviciosHistorial) {
      setHistoriales(actual => ({ ...actual, [servicio.id]: { filas: [], cargando: true, error: '' } }));
      void cargarHistorialServicio(servicio).then(filas => { if (vigente) setHistoriales(actual => ({ ...actual, [servicio.id]: { filas, cargando: false, error: '' } })); }).catch(fallo => { if (vigente) setHistoriales(actual => ({ ...actual, [servicio.id]: { filas: [], cargando: false, error: fallo instanceof Error ? fallo.message : 'No se pudo consultar el servicio.' } })); });
    }
    const actualizar = () => setVersion(v => v + 1);
    window.addEventListener('focus', actualizar); window.addEventListener('storage', actualizar); window.addEventListener('internacion:actualizada', actualizar);
    return () => { vigente = false; window.removeEventListener('focus', actualizar); window.removeEventListener('storage', actualizar); window.removeEventListener('internacion:actualizada', actualizar); };
  }, [version]);

  async function exportar(servicio?: ServicioHistorial) {
    if (exportando) return;
    setExportando(true); setErrorExportar('');
    try {
      const secciones = (servicio ? [servicio] : serviciosHistorial).map(s => {
        const historial = historiales[s.id], filtro = filtros[s.id] || vacio;
        if (!historial || historial.cargando || historial.error) throw new Error(`No se completó la consulta de ${s.nombre}. Actualiza y vuelve a intentar.`);
        if (filtro.desde && filtro.hasta && filtro.desde > filtro.hasta) throw new Error(`Corrige las fechas de ${s.nombre} antes de exportar.`);
        return { servicio: s, filas: filtrar(historial.filas, filtro) };
      });
      const logo = new Image(); await new Promise<void>((resolve, reject) => { logo.onload = () => resolve(); logo.onerror = () => reject(new Error('No se pudo cargar el logo del hospital.')); logo.src = '/logo-hospital-reportes.png'; });
      const { crearReporteHistorialServicios } = await import('./reporteHistorialServicios');
      const fecha = new Date(), doc = await crearReporteHistorialServicios(secciones, logo, fecha);
      doc.save(`historial-${servicio?.id || 'todos-los-servicios'}-${fecha.toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })}.pdf`);
    } catch (fallo) { setErrorExportar(fallo instanceof Error ? fallo.message : 'No se pudo exportar el historial.'); }
    finally { setExportando(false); }
  }

  return <section className="inventarios-servicios historial-servicios" aria-label="Historial de atención"><header className="inventarios-servicios-cabecera"><button type="button" disabled={exportando} onClick={() => void exportar()}><Icon name="download" size={18} />{exportando ? 'Exportando…' : 'Exportar todos los servicios PDF'}</button></header>
    {errorExportar && <p role="alert" className="inventarios-servicios-error">{errorExportar}</p>}
    <nav className="inventarios-servicios-accesos" aria-label="Ir al historial del servicio">{serviciosHistorial.map(s => <button key={s.id} type="button" onClick={() => document.getElementById(`historial-servicio-${s.id}`)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })}>{s.nombre}</button>)}</nav>
    <div className="inventarios-servicios-lista">{serviciosHistorial.map(s => <TablaHistorial key={s.id} servicio={s} historial={historiales[s.id] || { filas: [], cargando: true, error: '' }} filtro={filtros[s.id] || vacio} onFiltro={filtro => setFiltros(actual => ({ ...actual, [s.id]: filtro }))} onExportar={() => void exportar(s)} exportando={exportando} onActualizar={() => setVersion(v => v + 1)} />)}</div>
  </section>;
}
