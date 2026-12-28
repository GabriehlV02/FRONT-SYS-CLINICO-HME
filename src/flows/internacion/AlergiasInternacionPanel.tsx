import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../radius/componentes/Icono';
import { guardarAlergiasInternacion, type AlergiasInternacion, type RegistroInternacion } from './registroInternaciones';
import './AlergiasInternacionPanel.css';

const estados = { no_investigado: 'No investigado', sin_alergias: 'Sin alergias conocidas', con_alergias: 'Alergias registradas' };
const gravedades = { desconocida: 'Gravedad no determinada', leve: 'Leve', moderada: 'Moderada', grave: 'Grave' };
const nuevaAlergia = (): AlergiasInternacion['registros'][number] => ({ sustancia: '', reaccion: '', gravedad: 'desconocida' });

export function AlergiasInternacionPanel({ registro, soloLectura = false }: { registro: RegistroInternacion; soloLectura?: boolean }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const base = useRef(registro);
  const [estado, setEstado] = useState<AlergiasInternacion['estado']>('no_investigado');
  const [filas, setFilas] = useState<AlergiasInternacion['registros']>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const actual = registro.alergias?.estado ?? 'no_investigado';
  const anterior = registro.antecedentes?.alergicos?.trim();
  const abrir = () => {
    base.current = registro;
    setEstado(actual);
    setFilas(registro.alergias?.registros.length ? registro.alergias.registros.map(item => ({ ...item })) : [nuevaAlergia()]);
    setError(''); setMensaje('');
    dialogo.current?.showModal();
  };
  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (guardando) return;
    if (estado === 'con_alergias' && (!filas.length || filas.some(item => !item.sustancia.trim() || !item.reaccion.trim()))) {
      setError('Completa la sustancia y la reacción de cada alergia.'); return;
    }
    setGuardando(true); setError('');
    try {
      await guardarAlergiasInternacion(base.current, { estado, registros: estado === 'con_alergias' ? filas.map(item => ({ ...item, sustancia: item.sustancia.trim(), reaccion: item.reaccion.trim() })) : [] });
      setMensaje('Registro de alergias actualizado.'); dialogo.current?.close();
    } catch (fallo) { setError(fallo instanceof Error ? fallo.message : 'No se pudieron guardar las alergias.'); }
    finally { setGuardando(false); }
  };
  const cambiar = (indice: number, cambios: Partial<AlergiasInternacion['registros'][number]>) => setFilas(items => items.map((item, posicion) => posicion === indice ? { ...item, ...cambios } : item));
  return <>
    <section className={`int-alergias int-alergias--${actual}`} aria-label="Alergias del paciente">
      <span className="int-alergias-icono" aria-hidden="true">{actual === 'sin_alergias' ? <Icon name="shieldCheck" size={22} /> : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m10.3 4-8 14a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></svg>}</span>
      <div className="int-alergias-contenido"><div className="int-alergias-titulo"><h3>Alergias</h3><span>{estados[actual]}</span></div>
        {actual === 'con_alergias' ? <ul className="int-alergias-lista">{registro.alergias?.registros.map((item, indice) => <li key={indice}><strong>{item.sustancia}</strong><span>{item.reaccion}</span><b className={`int-alergias-gravedad int-alergias-gravedad--${item.gravedad}`}>{gravedades[item.gravedad]}</b></li>)}</ul> : <p>{actual === 'sin_alergias' ? 'Se registró que el paciente no presenta alergias conocidas.' : 'Pendiente de investigar y registrar por el médico.'}</p>}
        {!registro.alergias && anterior && <p className="int-alergias-anterior"><strong>Antecedente previo:</strong> {anterior} · Pendiente de completar este registro.</p>}
        {registro.alergias?.registradaEn && <small>Actualizado por {registro.alergias.registradaPor || 'Profesional'} · {new Date(registro.alergias.registradaEn).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/La_Paz' })}</small>}
        {mensaje && <small role="status">{mensaje}</small>}
      </div>
      {!soloLectura && <button className="int-alergias-editar" type="button" onClick={abrir} disabled={!registro.compartida}><Icon name="edit" size={16} />{registro.alergias ? 'Actualizar alergias' : 'Registrar alergias'}</button>}
    </section>
    {createPortal(<dialog ref={dialogo} className="int-alergias-modal" aria-labelledby="int-alergias-titulo" onCancel={evento => { if (guardando) evento.preventDefault(); }}>
      <form onSubmit={guardar}>
        <header><span className="int-alergias-modal-icono"><Icon name="shieldCheck" size={24} /></span><div><small>SEGURIDAD DEL PACIENTE</small><h2 id="int-alergias-titulo">Registro de alergias</h2><p>{registro.paciente}</p></div><button type="button" aria-label="Cerrar registro de alergias" disabled={guardando} onClick={() => dialogo.current?.close()}><Icon name="close" size={20} /></button></header>
        <div className="int-alergias-modal-cuerpo">
          <fieldset disabled={guardando}><legend>Estado de las alergias</legend><div className="int-alergias-estados">{(Object.keys(estados) as AlergiasInternacion['estado'][]).map(valor => <label key={valor} className={estado === valor ? 'seleccionado' : ''}><input type="radio" name="estado-alergias" value={valor} checked={estado === valor} onChange={() => setEstado(valor)} />{estados[valor]}</label>)}</div></fieldset>
          {anterior && <p className="int-alergias-referencia"><strong>Antecedente registrado:</strong> {anterior}</p>}
          {estado === 'con_alergias' && <div className="int-alergias-editor"><div className="int-alergias-editor-titulo"><h3>Sustancias y reacciones</h3><span>{filas.length} {filas.length === 1 ? 'registro' : 'registros'}</span></div>{filas.map((item, indice) => <fieldset key={indice} disabled={guardando}><legend>Alergia {indice + 1}</legend><div className="int-alergias-campos"><label>Sustancia<input autoComplete="off" required maxLength={200} value={item.sustancia} onChange={evento => cambiar(indice, { sustancia: evento.target.value })} placeholder="Medicamento, alimento u otra sustancia" /></label><label>Gravedad<select value={item.gravedad} onChange={evento => cambiar(indice, { gravedad: evento.target.value as typeof item.gravedad })}>{Object.entries(gravedades).map(([valor, texto]) => <option value={valor} key={valor}>{texto}</option>)}</select></label><label className="int-alergias-reaccion">Reacción presentada<input autoComplete="off" required maxLength={500} value={item.reaccion} onChange={evento => cambiar(indice, { reaccion: evento.target.value })} placeholder="Describe la reacción referida u observada" /></label></div><button type="button" className="int-alergias-quitar" disabled={filas.length === 1} onClick={() => setFilas(items => items.filter((_, posicion) => posicion !== indice))}>Quitar este registro</button></fieldset>)}<button className="int-alergias-agregar" type="button" disabled={guardando || filas.length >= 30} onClick={() => setFilas(items => [...items, nuevaAlergia()])}><Icon name="plus" size={16} />Agregar otra alergia</button></div>}
          {error && <p role="alert" className="int-alergias-error">{error}</p>}
        </div>
        <footer><button type="button" disabled={guardando} onClick={() => dialogo.current?.close()}>Cancelar</button><button type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar alergias'}</button></footer>
      </form>
    </dialog>, document.body)}
  </>;
}
