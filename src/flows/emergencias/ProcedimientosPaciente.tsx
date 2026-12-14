import { useEffect, useId, useRef, useState } from 'react';
import { apiFetch } from '../../radius/api';
import Icon from '../../radius/componentes/Icono';
import { ErrorEmergencias } from './emergenciasApi';
import './ProcedimientosPaciente.css';

type Procedimiento = {
  id: number; codigo: string; nombre: string; descripcion: string; precio: number; precioServicio: number; version: string;
  insumos: { itemId: number; nombre: string; cantidad: number; precioUnitario: number }[];
};
type Almacen = { id: number; nombre: string };
type Props = {
  busquedaExterna?: string;
  cuentaId: string; almacen: Almacen | null; ocupado?: boolean;
  onCargar: (datos: { procedimientoId: number; almacenId: number; solicitudId: string; version: string }) => Promise<boolean>;
};
const dinero = (valor: number) => `Bs ${valor.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function ProcedimientosPaciente({ busquedaExterna, cuentaId, almacen, onCargar, ocupado = false }: Props) {
  const [busquedaLocal, setBuscar] = useState('');
  const buscar = busquedaExterna ?? busquedaLocal;
  const [resultados, setResultados] = useState<Procedimiento[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [errorStock, setErrorStock] = useState('');
  const [seleccion, setSeleccion] = useState<{ procedimiento: Procedimiento; almacen: Almacen } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const intentos = useRef(new Map<string, string>());
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  useEffect(() => {
    setBuscar(''); setResultados([]); setSeleccion(null); setErrorStock(''); intentos.current.clear();
  }, [cuentaId]);
  useEffect(() => {
    if (seleccion) dialogo.current?.showModal();
  }, [seleccion]);
  useEffect(() => {
    if (buscar.trim().length < 2) { setResultados([]); setCargando(false); setError(''); return; }
    const controller = new AbortController();
    setResultados([]); setError(''); setCargando(true);
    const tiempo = window.setTimeout(async () => {
      try {
        const respuesta = await apiFetch(`/api/emergencias/procedimientos?buscar=${encodeURIComponent(buscar.trim())}`, { signal: controller.signal });
        if (!respuesta.ok) throw new Error('No se pudieron buscar los procedimientos. Intenta nuevamente.');
        const datos = await respuesta.json() as { data: Procedimiento[] };
        if (!controller.signal.aborted) setResultados(datos.data);
      } catch (causa) {
        if (!controller.signal.aborted) setError(causa instanceof Error ? causa.message : 'No se pudieron buscar los procedimientos.');
      } finally { if (!controller.signal.aborted) setCargando(false); }
    }, 300);
    return () => { controller.abort(); window.clearTimeout(tiempo); };
  }, [buscar]);
  const cargar = async () => {
    if (!seleccion || enCurso.current || ocupado) return;
    const clave = `${cuentaId}:${seleccion.almacen.id}:${seleccion.procedimiento.id}:${seleccion.procedimiento.version}`;
    const solicitudId = intentos.current.get(clave) || crypto.randomUUID();
    intentos.current.set(clave, solicitudId);
    enCurso.current = true; setGuardando(true); setError(''); setErrorStock('');
    try {
      if (await onCargar({ procedimientoId: seleccion.procedimiento.id, almacenId: seleccion.almacen.id, solicitudId, version: seleccion.procedimiento.version })) {
        intentos.current.delete(clave); dialogo.current?.close(); setSeleccion(null); setBuscar('');
        window.dispatchEvent(new Event('enfermeria:stock-actualizado'));
      } else { setError('No se pudo cargar el procedimiento. Revisa el aviso de stock o permisos antes de reintentar.'); }
    } catch (causa) {
      const mensajeStock = causa instanceof ErrorEmergencias ? causa.errores?.stock?.[0] : undefined;
      if (mensajeStock) {
        dialogo.current?.close();
        setSeleccion(null);
        setErrorStock(mensajeStock);
      } else {
        setError(causa instanceof Error ? causa.message : 'No se pudo cargar el procedimiento.');
      }
    }
    finally { enCurso.current = false; setGuardando(false); }
  };
  return <section className="em-panel em-procedimientos-paciente">
    {busquedaExterna === undefined ? <><h3><Icon name="clipboardMedical" size={18} /> Procedimientos</h3>
    <label><span>Buscar procedimiento</span><input value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Nombre o código del procedimiento" autoComplete="off" /></label>
    <small>{almacen ? `Almacén: ${almacen.nombre}` : 'Selecciona un almacén en Insumos de enfermería.'}</small></> : buscar.trim().length >= 2 && <h4>Procedimientos</h4>}
    <div aria-live="polite">{cargando ? <p>Buscando…</p> : buscar.trim().length >= 2 && !resultados.length ? <p>No hay procedimientos que coincidan.</p> : null}</div>
    {errorStock && <div className="em-procedimiento-aviso-stock" role="alert"><strong>Stock insuficiente</strong><p>{errorStock}</p></div>}
    {!seleccion && error && <p role="alert">{error}</p>}
    {!!resultados.length && <ul className="em-procedimientos-resultados">{resultados.map(item => <li key={item.id}><div><strong>{item.nombre}</strong><small>{item.codigo} · {item.insumos.length} insumos · {dinero(item.precio)}</small></div><button type="button" disabled={!almacen || ocupado || !item.insumos.length} onClick={() => { if (almacen) { setError(''); setErrorStock(''); setSeleccion({ procedimiento: item, almacen }); } }}>Cargar</button>{!item.insumos.length && <small>Sin insumos configurados</small>}</li>)}</ul>}
    <dialog ref={dialogo} className="em-procedimiento-dialogo" onCancel={evento => { if (guardando) evento.preventDefault(); }} onClose={() => { if (!enCurso.current) setSeleccion(null); }} aria-labelledby={titulo}>
      {seleccion && <div><h3 id={titulo}>Cargar {seleccion.procedimiento.nombre}</h3><p>Se descontarán estos insumos de <strong>{seleccion.almacen.nombre}</strong>:</p>
        <ul>{seleccion.procedimiento.insumos.map(item => <li key={item.itemId}>{item.cantidad} × {item.nombre} · {dinero(item.cantidad * item.precioUnitario)}</li>)}</ul>
        <p>Servicio: {dinero(seleccion.procedimiento.precioServicio)}</p><p><strong>Total a la cuenta: {dinero(seleccion.procedimiento.precio)}</strong></p>
        <small>Se verificará el stock vigente de todo el paquete antes de realizar el cargo.</small>
        {error && <p role="alert">{error}</p>}
        <footer><button type="button" disabled={guardando} onClick={() => dialogo.current?.close()}>Cancelar</button><button type="button" disabled={guardando || ocupado} onClick={() => void cargar()}>{guardando ? 'Cargando…' : 'Cargar a la cuenta'}</button></footer>
      </div>}
    </dialog>
  </section>;
}
