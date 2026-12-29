import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../radius/componentes/Icono';
import { cambiarEstadoOrdenInternacion, type RegistroInternacion, type OrdenMedicaInternacion } from './registroInternaciones';

export function EstadoOrdenInternacionDialogo({ paciente, orden, onCerrar }: { paciente: RegistroInternacion; orden: OrdenMedicaInternacion; onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const base = useRef(paciente);
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { dialogo.current?.showModal(); }, []);
  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (guardando || !motivo.trim()) return;
    setGuardando(true); setError('');
    try { await cambiarEstadoOrdenInternacion(base.current, orden.id, !orden.activa, motivo.trim()); onCerrar(); }
    catch (fallo) { setError(fallo instanceof Error ? fallo.message : 'No se pudo cambiar el estado de la orden.'); }
    finally { setGuardando(false); }
  };
  return createPortal(<dialog ref={dialogo} className="int-orden-estado-modal" aria-labelledby="int-orden-estado-titulo" onCancel={evento => { evento.preventDefault(); if (!guardando) onCerrar(); }}><form onSubmit={guardar}>
    <header><span className={orden.activa ? 'suspender' : 'reactivar'}><Icon name={orden.activa ? 'close' : 'check'} size={22} /></span><div><small>INDICACIONES MÉDICAS</small><h2 id="int-orden-estado-titulo">{orden.activa ? 'Inactivar orden' : 'Reactivar orden'}</h2><p>{paciente.paciente}</p></div><button type="button" aria-label="Cerrar cambio de estado" disabled={guardando} onClick={onCerrar}><Icon name="close" size={18} /></button></header>
    <div className="int-orden-estado-cuerpo"><blockquote>{orden.detalle}</blockquote><p>La orden quedará <strong>{orden.activa ? 'inactiva' : 'activa'}</strong>. Se conservarán la indicación original y sus cambios de estado.</p><label>Motivo del cambio<textarea required autoFocus maxLength={1000} value={motivo} disabled={guardando} onChange={evento => setMotivo(evento.target.value)} placeholder={orden.activa ? 'Describe por qué se suspende esta indicación.' : 'Describe por qué se retoma esta indicación.'} /></label>{error && <p role="alert" className="int-orden-error">{error}</p>}</div>
    <footer><button type="button" disabled={guardando} onClick={onCerrar}>Cancelar</button><button type="submit" disabled={guardando || !motivo.trim()}>{guardando ? 'Guardando…' : orden.activa ? 'Confirmar inactivación' : 'Confirmar reactivación'}</button></footer>
  </form></dialog>, document.body);
}
