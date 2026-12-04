import { useEffect, useState } from 'react';
import { apiFetch } from '../../radius/api';
import Icon from '../../radius/componentes/Icono';
import type { SignoVitalConfig } from './ConfiguracionSignosVitalesView';

export type ServicioSignos = { id: string; nombre: string; descripcion: string; signos: string[] };
const url = '/api/v1/configuracion/servicios-signos-vitales';
const claveDemo = 'clinico.triaje.servicios-signos-vitales.v1';
const idsSignosDemo = ['temperatura', 'glicemia', 'frecuenciaCardiaca', 'frecuenciaRespiratoria', 'presionSistolica', 'presionDiastolica', 'saturacionAmbiente', 'oxigeno', 'saturacionOxigeno', 'peso', 'estatura', 'imc'];
const serviciosDemo: ServicioSignos[] = [
  { id: 'consulta-ambulatoria', nombre: 'Servicio de Consulta Ambulatoria', descripcion: 'Signos para consulta externa y agenda médica.', signos: idsSignosDemo },
  { id: 'emergencias', nombre: 'Servicio de Emergencias', descripcion: 'Signos para triaje y atención de urgencias.', signos: idsSignosDemo },
  { id: 'internacion', nombre: 'Servicio de Internación', descripcion: 'Monitoreo de pacientes hospitalizados.', signos: idsSignosDemo },
  { id: 'terapia-intensiva', nombre: 'Servicio de Terapia Intensiva', descripcion: 'Vigilancia clínica de alta frecuencia.', signos: idsSignosDemo },
  { id: 'quirofano', nombre: 'Servicio de Quirófano', descripcion: 'Control pre, intra y postoperatorio.', signos: idsSignosDemo },
];

function leerServiciosDemo(): ServicioSignos[] {
  try {
    const guardados = localStorage.getItem(claveDemo);
    const lista: unknown = guardados ? JSON.parse(guardados) : null; return Array.isArray(lista) && lista.every(x => x && typeof x.nombre === "string" && Array.isArray(x.signos)) ? lista : serviciosDemo;
  } catch {
    return serviciosDemo;
  }
}

export function useServiciosSignosVitales() {
  const [servicios, setServicios] = useState<ServicioSignos[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {

    let controller: AbortController;
    const actualizar = () => {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      apiFetch(url, { signal }).then(async (respuesta) => {
      if (!respuesta.ok) throw new Error('No se pudieron cargar las asignaciones de signos vitales.');
      const resultado = await respuesta.json();
      if (!signal.aborted) { setServicios(resultado.data); setError(''); }
    }).catch((fallo) => { if (!signal.aborted) setError(fallo instanceof Error ? fallo.message : 'No se pudieron cargar las asignaciones.'); })
      .finally(() => { if (!signal.aborted) setCargando(false); });
    };
    actualizar();
    window.addEventListener('signos:asignaciones-actualizadas', actualizar);
    window.addEventListener('focus', actualizar);
    return () => {
      controller?.abort();
      window.removeEventListener('signos:asignaciones-actualizadas', actualizar);
      window.removeEventListener('focus', actualizar);
    };
  }, []);
  async function guardar(id: string, signos: string[]) {

    const respuesta = await apiFetch(`${url}/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ signos }) });
    if (!respuesta.ok) {
      const resultado = await respuesta.json().catch(() => ({}));
      throw new Error(resultado.message || 'No se pudieron guardar las asignaciones.');
    }
    setServicios(actuales => actuales.map(servicio => servicio.id === id ? { ...servicio, signos } : servicio));
    window.dispatchEvent(new Event('signos:asignaciones-actualizadas'));
  }
  return { servicios, cargando, error, guardar };
}

export function useCatalogoSignosVitales(
  configurados: SignoVitalConfig[] | undefined,
  iniciales: SignoVitalConfig[],
) {
  const [signos, setSignos] = useState(configurados ?? iniciales);
  const [cargando, setCargando] = useState(configurados === undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    if (configurados) {
      setSignos(configurados);
      setCargando(false);
      setError("");
      return;
    }

    const controller = new AbortController();
    setCargando(true);
    setError("");
    apiFetch("/api/v1/configuracion/signos-vitales", {
      signal: controller.signal,
    })
      .then(async (respuesta) => {
        if (!respuesta.ok)
          throw new Error("No se pudo cargar el catálogo de signos vitales.");
        const resultado = await respuesta.json();
        if (!controller.signal.aborted) {
          setSignos(resultado.data);
          setError("");
        }
      })
      .catch((fallo) => {
        if (!controller.signal.aborted)
          setError(
            fallo instanceof Error
              ? fallo.message
              : "No se pudo cargar el catálogo de signos vitales.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargando(false);
      });
    return () => controller.abort();
  }, [configurados, iniciales]);

  return { signos, cargando, error };
}

export function ServiciosSignosVitales({ signos, catalogo }: { signos: SignoVitalConfig[]; catalogo: ReturnType<typeof useServiciosSignosVitales> }) {
  const [activo, setActivo] = useState<ServicioSignos | null>(null);
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [mensajeOrden, setMensajeOrden] = useState('');
  const visibles = signos.filter(signo => `${signo.nombre} ${signo.unidad} ${signo.abreviatura}`.toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()));

  async function guardar() {
    if (!activo || guardando) return;
    setGuardando(true); setError('');
    try {
      await catalogo.guardar(activo.id, seleccionados);
      setActivo(null); setMensaje('Asignaciones y orden guardados correctamente.');
    } catch (fallo) { setError(fallo instanceof Error ? fallo.message : 'No se pudieron guardar las asignaciones.'); }
    finally { setGuardando(false); }
  }

  function mover(id: string, cambio: number) {
    const origen = seleccionados.indexOf(id);
    const destino = origen + cambio;
    if (guardando || origen < 0 || destino < 0 || destino >= seleccionados.length) return;
    const orden = [...seleccionados];
    [orden[origen], orden[destino]] = [orden[destino], orden[origen]];
    setSeleccionados(orden);
    setMensajeOrden(`${signos.find(signo => signo.id === id)?.nombre || 'Signo vital'}: posición ${destino + 1} de ${orden.length}.`);
  }

  if (catalogo.cargando) return <p role="status">Cargando servicios y asignaciones…</p>;
  if (catalogo.error) return <p role="alert">{catalogo.error}</p>;
  if (activo) return <section className="config-signos-asignacion">
    <button type="button" className="config-signos-volver" onClick={() => { setActivo(null); setError(''); }} disabled={guardando}><Icon name="chevronLeft" size={16} /> Volver a servicios</button>
    <header className="config-signos-datos-servicio"><div><span>Servicio de atención</span><h2>{activo.nombre}</h2><small>{activo.descripcion}</small></div><b>{seleccionados.length} signos seleccionados</b></header>
    <section className="servicio-signos-editor"><div className="servicio-signos-editor-cabecera"><div><strong>Asigna los signos y su orden de aparición</strong><p>Selecciona los signos y usa las flechas para decidir cómo aparecerán en este servicio.</p></div><button type="button" onClick={() => void guardar()} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button></div>
      <div className="servicio-signos-distribucion"><section aria-label="Signos disponibles">
      <label className="servicio-signos-busqueda"><Icon name="search" size={16} /><input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar signo vital" aria-label="Buscar signo vital" /></label>
      {error && <p role="alert" className="servicio-signos-error">{error}</p>}
      <div className="servicio-signos-opciones">{visibles.map(signo => <label key={signo.id} className="servicio-signos-opcion"><input type="checkbox" disabled={guardando} checked={seleccionados.includes(signo.id)} onChange={e => { setMensajeOrden(''); setSeleccionados(actual => e.target.checked ? [...actual, signo.id] : actual.filter(id => id !== signo.id)); }} /><span><strong>{signo.nombre}</strong><small>{signo.unidad} · {signo.abreviatura}</small></span></label>)}{!visibles.length && <p>No hay signos que coincidan con la búsqueda.</p>}</div>
      </section><section className="servicio-signos-orden" aria-labelledby="signos-orden-titulo"><h3 id="signos-orden-titulo">Orden de aparición</h3><p>El primero de la lista se mostrará primero al registrar los signos vitales.</p>
        <ol>{seleccionados.map((id, indice) => {
          const signo = signos.find(item => item.id === id);
          if (!signo) return null;
          return <li key={id}><b className="servicio-signos-posicion" aria-label={`Posición ${indice + 1}`}>{indice + 1}</b><div><strong>{signo.nombre}</strong><small>{signo.componentes?.length ? `${signo.componentes.length} componentes juntos` : signo.abreviatura}</small></div><div className="servicio-signos-mover"><button type="button" aria-label={`Subir ${signo.nombre}`} disabled={guardando || indice === 0} onClick={() => mover(id, -1)}>↑</button><button type="button" aria-label={`Bajar ${signo.nombre}`} disabled={guardando || indice === seleccionados.length - 1} onClick={() => mover(id, 1)}>↓</button></div></li>;
        })}</ol>
        {!seleccionados.length && <p>Selecciona los signos que necesita este servicio.</p>}
        <p className="servicio-signos-orden-aviso" role="status">{mensajeOrden}</p>
      </section></div>
    </section>
  </section>;
  return <><header><h2>Signos vitales por servicios de atención</h2></header>{mensaje && <p role="status">{mensaje}</p>}<section className="config-signos-lista config-signos-tabla-servicios"><div className="config-signos-tabla"><div className="config-signos-encabezado config-signos-encabezado-servicios"><span>Servicio</span><span>Signos configurados</span><span>Acción</span></div>{catalogo.servicios.map(servicio => <article className="config-signos-fila-servicio" key={servicio.id}><strong>{servicio.nombre}</strong><b>{servicio.signos.filter(id => signos.some(signo => signo.id === id)).length} campos</b><button type="button" className="config-signos-accion-editar" onClick={() => { setActivo(servicio); setSeleccionados(servicio.signos.filter(id => signos.some(signo => signo.id === id))); setBusqueda(''); setMensaje(''); }}><Icon name="edit" size={15} /> Asignar signos</button></article>)}</div></section></>;
}
