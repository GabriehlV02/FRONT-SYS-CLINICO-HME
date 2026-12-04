import { useRef, useState } from 'react';
import Icon from '../../radius/componentes/Icono';
import { apiFetch } from '../../radius/api';
import { InventarioActivos } from '../emergencias/InventarioActivos';
import './InventariosServicios.css';

const servicios = [
  { id: 'triaje-ambulatorio', nombre: 'Consulta ambulatoria' },
  { id: 'emergencias', nombre: 'Emergencias' },
  { id: 'internacion', nombre: 'Internación' },
  { id: 'uci', nombre: 'Terapia intensiva' },
  { id: 'quirofano', nombre: 'Quirófano' },
] as const;

export default function InventariosServicios() {
  const [exportando, setExportando] = useState(false);
  const [error, setError] = useState('');
  const [progreso, setProgreso] = useState('');
  const ocupado = useRef(false);
  const secciones = useRef(new Map<string, HTMLElement>());

  async function exportarTodos() {
    if (ocupado.current) return;
    ocupado.current = true; setExportando(true); setError('');
    try {
      const { crearReporteActivosPdf } = await import('../emergencias/reporteActivosPdf');
      type Activo = Parameters<typeof crearReporteActivosPdf>[0]['activos'][number];
      // Primero se completan todas las consultas; un fallo no produce un reporte parcial.
      const inventarios: { nombre: string; activos: Activo[] }[] = [];
      for (const servicio of servicios) {
        setProgreso(`Consultando ${servicio.nombre}…`);
        const base = servicio.id === 'emergencias' ? '/api/v1/emergencias/activos' : `/api/v1/inventario/${servicio.id}/activos`;
        const activos: Activo[] = [];
        let ultima = 1;
        for (let pagina = 1; pagina <= ultima; pagina++) {
          const respuesta = await apiFetch(`${base}?page=${pagina}`);
          if (!respuesta.ok) throw new Error(`No se pudo consultar ${servicio.nombre}. No se generó el reporte. Intenta nuevamente.`);
          const datos = await respuesta.json() as { data: Activo[]; last_page: number };
          if (!Array.isArray(datos.data) || !Number.isInteger(datos.last_page) || datos.last_page < 1) throw new Error(`La respuesta de ${servicio.nombre} no es válida.`);
          activos.push(...datos.data); ultima = datos.last_page;
        }
        inventarios.push({ nombre: servicio.nombre, activos });
      }
      const logo = new Image();
      await new Promise<void>((resolve, reject) => {
        logo.onload = () => resolve();
        logo.onerror = () => reject(new Error('No se pudo cargar el logo del hospital.'));
        logo.src = '/logo-hospital-reportes.png';
      });
      setProgreso('Preparando reporte de todos los servicios…');
      const fecha = new Date();
      let documento: Awaited<ReturnType<typeof crearReporteActivosPdf>> | undefined;
      for (const inventario of inventarios) {
        if (documento) documento.addPage();
        documento = await crearReporteActivosPdf({ activos: inventario.activos, servicio: inventario.nombre, logo, buscar: '', tipo: '', marca: '', fecha, documento, numerar: false });
      }
      if (documento) {
        const paginas = documento.getNumberOfPages();
        for (let pagina = 1; pagina <= paginas; pagina++) {
          documento.setPage(pagina); documento.setDrawColor(184, 207, 229); documento.line(14, 197, 283, 197);
          documento.setFont('helvetica', 'normal'); documento.setFontSize(8); documento.setTextColor(83, 109, 136);
          documento.text('Hospital María Esperanza · Inventarios por servicio', 14, 202);
          documento.text(`Página ${pagina} de ${paginas}`, 283, 202, { align: 'right' });
        }
        documento.save(`activos-todos-los-servicios-${fecha.toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' })}.pdf`);
      }
    } catch (fallo) { setError(fallo instanceof Error ? fallo.message : 'No se pudo exportar el reporte.'); }
    finally { ocupado.current = false; setExportando(false); setProgreso(''); }
  }

  return <section className="inventarios-servicios">
    <header className="inventarios-servicios-cabecera"><button type="button" onClick={() => void exportarTodos()} disabled={exportando}><Icon name="download" size={18} />{exportando ? 'Exportando…' : 'Exportar todos los servicios PDF'}</button></header>
    {progreso && <p role="status">{progreso}</p>}
    {error && <p role="alert" className="inventarios-servicios-error">{error}</p>}
    <nav className="inventarios-servicios-accesos" aria-label="Ir al inventario del servicio">{servicios.map(servicio => <button type="button" key={servicio.id} onClick={() => secciones.current.get(servicio.id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })}>{servicio.nombre}</button>)}</nav>
    <div className="inventarios-servicios-lista">{servicios.map((servicio, indice) => <section key={servicio.id} ref={elemento => { if (elemento) secciones.current.set(servicio.id, elemento); else secciones.current.delete(servicio.id); }} className="inventario-servicio" aria-label={`Inventario de ${servicio.nombre}`}><header><span>{String(indice + 1).padStart(2, '0')}</span><h3>{servicio.nombre}</h3></header><InventarioActivos areaId={servicio.id} area={servicio.nombre} filasPorPagina={10} ocultarTitulo /></section>)}</div>
  </section>;
}
