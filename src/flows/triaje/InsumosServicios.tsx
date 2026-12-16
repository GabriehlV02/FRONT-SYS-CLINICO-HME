import { useEffect, useState } from 'react';
import Icon from '../../radius/componentes/Icono';
import { almacenesServicios, guardarAlmacenServicio, type AlmacenInsumos } from '../emergencias/insumosEnfermeriaApi';
import './InsumosServicios.css';

const iconosServicio = { ambulancia: "ambulance", "triaje-ambulatorio": "stethoscope", emergencias: "ambulance", internacion: "bed", uci: "heartbeat", quirofano: "stethoscope" } as const;

const servicios = [
  { id: 'ambulancia', nombre: 'Ambulancia' },
  { id: 'triaje-ambulatorio', nombre: 'Consulta ambulatoria' },
  { id: 'emergencias', nombre: 'Emergencias' },
  { id: 'internacion', nombre: 'Internación' },
  { id: 'uci', nombre: 'Terapia intensiva' },
  { id: 'quirofano', nombre: 'Quirófano' },
] as const;

export default function InsumosServicios() {

  const [seleccion, setSeleccion] = useState<Record<string, string>>({});
  const [borradores, setBorradores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [errorGuardar, setErrorGuardar] = useState("");
  const idServicio = (area: string) => area === "uci" ? "terapia-intensiva" : area === "triaje-ambulatorio" ? "consulta-ambulatoria" : area;
  const [almacenes, setAlmacenes] = useState<AlmacenInsumos[]>([]), [cargando, setCargando] = useState(true), [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let vigente = true; setCargando(true); setError('');
    almacenesServicios().then(datos => {
      if (!vigente) return;
      const seleccionGuardada = Object.fromEntries(datos.servicios.map(servicio => [servicio.id, String(servicio.almacen_id ?? "")]));
      setAlmacenes(datos.almacenes);
      setSeleccion(seleccionGuardada);
      setBorradores(seleccionGuardada);
    }).catch(fallo => { if (vigente) setError(fallo.message); }).finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [version]);
  async function guardar(area: (typeof servicios)[number]) {
    const servicio = idServicio(area.id);
    setGuardando(servicio);
    setMensaje("");
    setErrorGuardar("");
    const almacen = borradores[servicio] || "";
    try {
      await guardarAlmacenServicio(servicio, almacen ? Number(almacen) : null);
      setSeleccion(actual => ({ ...actual, [servicio]: almacen }));
      const asignado = almacenes.find(opcion => String(opcion.id) === almacen);
      setMensaje(asignado
        ? `Se asignó ${asignado.nombre} (${asignado.sucursal}) a ${area.nombre}.`
        : `Se quitó la asignación de almacén de ${area.nombre}.`);
    } catch (fallo) {
      setErrorGuardar(fallo instanceof Error ? fallo.message : "No se pudo guardar el almacén.");
    } finally {
      setGuardando("");
    }
  }
  if (cargando) return <p role="status">Cargando almacenes de servicios…</p>;
  if (error) return <div role="alert"><p>{error}</p><button type="button" onClick={() => setVersion(v => v + 1)}>Reintentar</button></div>;
  return (
    <section className="almacenes-servicio" aria-labelledby="almacenes-servicio-titulo">
      <header className="almacenes-servicio-cabecera">
        <span className="almacenes-servicio-icono" aria-hidden="true"><Icon name="package" size={22} /></span>
        <div>
          <h2 id="almacenes-servicio-titulo">Almacenes por servicio</h2>
          <p>Elige el almacén que usará cada servicio para gestionar sus insumos.</p>
        </div>
      </header>
      <div role="status" className={mensaje ? 'almacenes-servicio-aviso' : undefined}>
        {mensaje && <><span aria-hidden="true"><Icon name="check" size={18} /></span><span><strong>Asignación actualizada</strong>{mensaje}</span></>}
      </div>
      {errorGuardar && <p role="alert" className="almacenes-servicio-error">{errorGuardar}</p>}
      <ul className="almacenes-servicio-lista">
        {servicios.map(servicio => {
          const id = idServicio(servicio.id);
          const valor = borradores[id] || "";
          const disponible = almacenes.some(almacen => String(almacen.id) === valor);
          const cambiado = valor !== (seleccion[id] || "");
          const estado = cambiado ? "pendiente" : disponible ? "asignado" : "sin-asignar";
          return (
            <li key={id} className="almacenes-servicio-fila" data-servicio={servicio.id}>
              <div className="almacenes-servicio-identidad">
                <span className="almacenes-servicio-icono-area" aria-hidden="true"><Icon name={iconosServicio[servicio.id]} size={19} /></span>
                <strong>{servicio.nombre}</strong>
              </div>
              <label>
                Almacén
                <select aria-label={`Almacén de ${servicio.nombre}`} value={valor} disabled={Boolean(guardando)} onChange={evento => {
                  setMensaje("");
                  setErrorGuardar("");
                  setBorradores(actual => ({ ...actual, [id]: evento.target.value }));
                }}>
                  <option value="">Sin asignar</option>
                  {valor && !disponible && <option value={valor} disabled>Almacén no disponible</option>}
                  {almacenes.map(almacen => <option key={almacen.id} value={almacen.id}>{almacen.sucursal} · {almacen.nombre}</option>)}
                </select>
              </label>
              <div className="almacenes-servicio-acciones">
                <span className="almacenes-servicio-estado" data-estado={estado}>
                  {cambiado ? "Cambios sin guardar" : disponible ? "Asignado" : valor ? "Almacén no disponible" : "Sin asignar"}
                </span>
                <button type="button" aria-label={`Guardar almacén de ${servicio.nombre}`} disabled={Boolean(guardando) || !cambiado} onClick={() => void guardar(servicio)}>
                  {guardando === id ? "Guardando…" : "Guardar"}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
