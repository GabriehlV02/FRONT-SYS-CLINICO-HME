import Icon from '../../radius/componentes/Icono';
import { useEffect, useId, useRef, useState } from 'react';
import { apiFetch } from '../../radius/api';
import './BandejaSolicitudesEstudios.css';

type Solicitud = {
  id: string; paciente: string; ci: string; cubiculo: string; medico: string; titulo: string;
  indicaciones: string; fecha: string; estado: 'pendiente' | 'recibida'; recibidaEn: string | null;
  estudios: { nombre?: string; tipo?: string; contraste?: string; regiones?: string[] }[];
};
type Pagina = { data: Solicitud[]; current_page: number; last_page: number; total: number };
const vacia: Pagina = { data: [], current_page: 1, last_page: 1, total: 0 };
const fecha = (valor: string) => new Date(valor).toLocaleString('es-BO', { timeZone: 'America/La_Paz', dateStyle: 'short', timeStyle: 'short' });

export function BandejaSolicitudesEstudios({ area }: { area: 'laboratorio' | 'imagenologia' }) {
  const [pagina, setPagina] = useState(1);
  const [estado, setEstado] = useState('pendiente');
  const [datos, setDatos] = useState<Pagina>(vacia);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [seleccion, setSeleccion] = useState<Solicitud | null>(null);
  const [guardando, setGuardando] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  useEffect(() => { if (seleccion) dialogo.current?.showModal(); }, [seleccion]);
  useEffect(() => {
    const controller = new AbortController();
    let leyendo = false;
    const cargar = async () => {
      if (leyendo) return;
      leyendo = true;
      try {
        const respuesta = await apiFetch(`/api/emergencias/solicitudes-estudios?area=${area}&estado=${estado}&page=${pagina}`, { signal: controller.signal });
        if (!respuesta.ok) {
          const resultado = await respuesta.json().catch(() => ({}));
          throw new Error(resultado.message || 'No se pudieron cargar las solicitudes de Emergencias.');
        }
        const resultado = await respuesta.json() as Pagina;
        if (!controller.signal.aborted) { setDatos(resultado); setError(''); }
      } catch (causa) { if (!controller.signal.aborted) setError(causa instanceof Error ? causa.message : 'No se pudieron cargar las solicitudes.'); }
      finally { leyendo = false; if (!controller.signal.aborted) setCargando(false); }
    };
    setCargando(true); void cargar();
    const intervalo = window.setInterval(() => void cargar(), 15000);
    return () => { controller.abort(); window.clearInterval(intervalo); };
  }, [area, estado, pagina, version]);
  const recibir = async () => {
    if (!seleccion || guardando) return;
    setGuardando(true); setError('');
    try {
      const respuesta = await apiFetch(`/api/emergencias/solicitudes-estudios/${seleccion.id}/recibir`, { method: 'POST', body: '{}' });
      const resultado = await respuesta.json().catch(() => ({}));
      if (!respuesta.ok) throw new Error(resultado.message || 'No se pudo recibir la solicitud.');
      dialogo.current?.close(); setSeleccion(null); setVersion(actual => actual + 1);
    } catch (causa) { setError(causa instanceof Error ? causa.message : 'No se pudo recibir la solicitud.'); }
    finally { setGuardando(false); }
  };
  return <section className="solicitudes-em-area" data-vacia={!datos.total && !cargando ? 'true' : undefined} data-paginas={datos.last_page} aria-label={`Solicitudes de Emergencias para ${area}`}>
    <header><div><h3><Icon name="ambulance" size={21} />Solicitudes de Emergencias</h3><small>Órdenes médicas enviadas a {area === 'laboratorio' ? 'Laboratorio' : 'Imagenología'}. {area === 'imagenologia' ? 'Los nuevos estudios se cargan a la cuenta de Emergencias y aparecen en la agenda.' : 'Sin cobro automático.'}</small></div><div className="solicitudes-em-filtros"><label>Estado<select value={estado} onChange={e => { setEstado(e.target.value); setPagina(1); }}><option value="pendiente">Pendientes de recibir</option><option value="recibida">Recibidas</option><option value="todas">Todas</option></select></label><button type="button" onClick={() => setVersion(actual => actual + 1)}>Actualizar</button></div></header>
    {!seleccion && error && <p role="alert">{error}</p>}
    {cargando ? <p role="status">Cargando solicitudes…</p> : !datos.data.length ? <div className="solicitudes-em-vacio"><Icon name="clipboardMedical" size={25} /><div><strong>No hay solicitudes con este estado</strong><p>Las solicitudes de Emergencias aparecerán aquí según el estado seleccionado.</p></div></div> : <div className="solicitudes-em-tabla" tabIndex={0} role="region" aria-label="Solicitudes recibidas desde Emergencias"><table><thead><tr><th>Paciente / CI</th><th>Solicitud</th><th>Médico</th><th>Fecha</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{datos.data.map(item => <tr key={item.id}><td><strong>{item.paciente}</strong><small>CI: {item.ci || 'Sin registrar'} · Cubículo {item.cubiculo || 'Sin registrar'}</small></td><td>{item.titulo}</td><td>{item.medico}</td><td>{fecha(item.fecha)}</td><td>{item.estado === 'recibida' ? 'Recibida' : 'Solicitud pendiente'}</td><td><button type="button" onClick={() => { setError(''); setSeleccion(item); }}>Ver solicitud</button></td></tr>)}</tbody></table></div>}
    <footer><span>{datos.total} solicitudes</span><div><button type="button" disabled={pagina <= 1} onClick={() => setPagina(actual => actual - 1)}>Anterior</button><span>Página {pagina} de {datos.last_page || 1}</span><button type="button" disabled={pagina >= datos.last_page} onClick={() => setPagina(actual => actual + 1)}>Siguiente</button></div></footer>
    <dialog ref={dialogo} aria-labelledby={titulo} onCancel={e => { if (guardando) e.preventDefault(); }} onClose={() => setSeleccion(null)}>
      {seleccion && <div><h3 id={titulo}>{seleccion.titulo}</h3><p><strong>{seleccion.paciente}</strong> · CI: {seleccion.ci || 'Sin registrar'}</p><p>Cubículo: {seleccion.cubiculo || 'Sin registrar'} · Solicitante: {seleccion.medico}</p><ul>{seleccion.estudios.map((item, indice) => <li key={indice}>{item.nombre || [item.tipo, item.contraste, item.regiones?.join(', ')].filter(Boolean).join(' · ')}</li>)}</ul><p>{seleccion.indicaciones || 'Sin indicaciones adicionales.'}</p><small>Recibir la solicitud deja constancia de su llegada al área. El estudio sigue pendiente de realización.</small>{error && <p role="alert">{error}</p>}<footer><button type="button" disabled={guardando} onClick={() => dialogo.current?.close()}>Cerrar</button>{seleccion.estado === 'pendiente' && <button type="button" disabled={guardando} onClick={() => void recibir()}>{guardando ? 'Guardando…' : 'Recibir solicitud'}</button>}</footer></div>}
    </dialog>
  </section>;
}
