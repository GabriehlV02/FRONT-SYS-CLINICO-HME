import { useEffect, useRef, useState } from 'react';
import { itemSeCobraPorHora, type CuentaEmergencia, type EquipoMedicoPendiente, type ItemEmergencia } from './emergenciasApi';
import './EquiposMedicosPaciente.css';

type Horario = { inicio: string; fin: string };
type EdicionHorario = Horario & { revision: number };
type Props = {
  cuenta: CuentaEmergencia;
  catalogo: ItemEmergencia[];
  ocupado: boolean;
  errorCatalogo: string;
  actualizarCatalogo: () => void;
  guardar: (ruta: string, datos: object, mensaje: string) => Promise<boolean>;
};
const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const dinero = (valor: number) => `Bs ${valor.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const horaBolivia = (valor: string) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(valor)).replace(' ', 'T');
const horarioEquipo = (equipo: EquipoMedicoPendiente): Horario => ({ inicio: horaBolivia(equipo.inicio), fin: equipo.fin ? horaBolivia(equipo.fin) : '' });
const fechaIso = (valor: string) => `${valor.length === 16 ? `${valor}:00` : valor}-04:00`;
function validarHorario(horario: Horario): string {
  if (!horario.inicio) return 'Indica la fecha y hora de inicio.';
  const inicio = Date.parse(fechaIso(horario.inicio));
  const fin = horario.fin ? Date.parse(fechaIso(horario.fin)) : null;
  if (!Number.isFinite(inicio) || inicio > Date.now()) return 'El inicio debe ser una fecha y hora válida, hasta el momento actual.';
  if (fin !== null && (!Number.isFinite(fin) || fin <= inicio || fin > Date.now())) return 'El fin debe ser posterior al inicio y no puede estar en el futuro.';
  return '';
}
const horas = (inicio: string, fin: string) => Math.max(1, Math.ceil((Date.parse(fin) - Date.parse(inicio)) / 3_600_000));

export function EquiposMedicosPaciente({ cuenta, catalogo, ocupado, errorCatalogo, actualizarCatalogo, guardar }: Props) {
  const [buscar, setBuscar] = useState('');
  const [ediciones, setEdiciones] = useState<Record<string, EdicionHorario>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardandoHorario, setGuardandoHorario] = useState('');
  const [finalizando, setFinalizando] = useState(false);
  const [errorFinalizar, setErrorFinalizar] = useState('');
  const guardadoEnCurso = useRef(false);
  const finalizacionEnCurso = useRef(false);
  const guardarActual = useRef(guardar);
  useEffect(() => { guardarActual.current = guardar; }, [guardar]);
  const intentos = useRef(new Map<string, string>());
  const pendientes = cuenta.equiposPendientes || [];
  const equipos = catalogo.filter(item => item.tipo === 'servicio' && normalizar(item.tipoServicio || '') === 'equipos medicos');
  const resultados = equipos.filter(item => normalizar(`${item.nombre} ${item.codigo}`).includes(normalizar(buscar))).slice(0, 5);
  const guardarHorario = async (equipo: EquipoMedicoPendiente, horario: EdicionHorario): Promise<boolean> => {
    if (guardadoEnCurso.current) return false;
    const error = validarHorario(horario);
    if (error) { setErrores(actual => ({ ...actual, [equipo.registroId]: error })); return false; }
    guardadoEnCurso.current = true;
    setGuardandoHorario(equipo.registroId);
    try {
      const ok = await guardarActual.current(`/${cuenta.id}/equipos/horario`, { registroId: equipo.registroId, revision: horario.revision, inicio: fechaIso(horario.inicio), fin: horario.fin ? fechaIso(horario.fin) : null }, '');
      if (ok) {
        setEdiciones(actual => {
          const vigente = actual[equipo.registroId];
          if (!vigente) return actual;
          if (vigente !== horario) return { ...actual, [equipo.registroId]: { ...vigente, revision: horario.revision + 1 } };
          const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes;
        });
        setErrores(actual => { const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes; });
      } else {
        setErrores(actual => ({ ...actual, [equipo.registroId]: 'No se guardó el horario. Reintenta o actualiza la atención si cambió en otra sesión.' }));
      }
      return ok;
    } catch {
      setErrores(actual => ({ ...actual, [equipo.registroId]: 'No se pudo guardar el horario. Reintenta antes de finalizar.' }));
      return false;
    } finally { guardadoEnCurso.current = false; setGuardandoHorario(''); }
  };
  useEffect(() => {
    if (ocupado || cuenta.fin || finalizando || guardadoEnCurso.current) return;
    const equipo = pendientes.find(item => ediciones[item.registroId] && !errores[item.registroId] && !validarHorario(ediciones[item.registroId]));
    if (!equipo) return;
    const horario = ediciones[equipo.registroId];
    const timer = window.setTimeout(() => {
      if (!finalizacionEnCurso.current) void guardarHorario(equipo, horario);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [cuenta.id, cuenta.fin, pendientes, ediciones, errores, ocupado, finalizando, guardandoHorario]);
  const cambiar = (equipo: EquipoMedicoPendiente, campo: keyof Horario, valor: string) => {
    setEdiciones(actual => ({ ...actual, [equipo.registroId]: { ...(actual[equipo.registroId] || { ...horarioEquipo(equipo), revision: equipo.revision }), [campo]: valor } }));
    setErrores(actual => { const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes; });
  };
  const agregar = async (item: ItemEmergencia) => {
    if (ocupado || cuenta.fin || finalizacionEnCurso.current || guardadoEnCurso.current) return;
    const registroId = intentos.current.get(item.id) || crypto.randomUUID();
    intentos.current.set(item.id, registroId);
    if (await guardar(`/${cuenta.id}/equipos/preguardar`, { itemId: item.id, registroId }, 'Equipo preguardado.')) {
      intentos.current.delete(item.id);
      setBuscar('');
    }
  };
  const sinFin = pendientes.filter(equipo => equipo.porHora && !(ediciones[equipo.registroId]?.fin ?? equipo.fin)).length;
  const sinGuardar = pendientes.some(equipo => !!ediciones[equipo.registroId]);
  const horarioInvalido = pendientes.some(equipo => equipo.porHora && !!validarHorario(ediciones[equipo.registroId] || horarioEquipo(equipo)));
  const puedeFinalizar = pendientes.length > 0 && !sinFin && !horarioInvalido && !ocupado && !guardandoHorario && !finalizando && !cuenta.fin;
  const finalizar = async () => {
    if (!puedeFinalizar || finalizacionEnCurso.current) return;
    finalizacionEnCurso.current = true; setFinalizando(true); setErrorFinalizar('');
    try {
      const registros: { id: string; revision: number }[] = [];
      for (const equipo of pendientes) {
        const horario = ediciones[equipo.registroId];
        if (horario && !await guardarHorario(equipo, horario)) { setErrorFinalizar(`No se guardó el horario de ${equipo.nombre}. Revisa el mensaje del equipo antes de finalizar.`); return; }
        registros.push({ id: equipo.registroId, revision: horario ? horario.revision + 1 : equipo.revision });
      }
      if (!await guardarActual.current(`/${cuenta.id}/equipos/finalizar`, { registros }, 'Usos finalizados y cargados a la cuenta del paciente.')) setErrorFinalizar('No se pudieron finalizar los usos. Revisa el aviso de la atención y vuelve a intentarlo.');
    } catch { setErrorFinalizar('No se pudo completar el cierre. Actualiza la atención para verificar el estado antes de reintentar.'); }
    finally { finalizacionEnCurso.current = false; setFinalizando(false); }
  };
  const totalPendiente = pendientes.reduce((total, equipo) => {
    const horario = ediciones[equipo.registroId] || horarioEquipo(equipo);
    return total + (!equipo.porHora ? equipo.precio : horario.fin && !validarHorario(horario) ? horas(fechaIso(horario.inicio), fechaIso(horario.fin)) * equipo.precio : 0);
  }, 0);
  const registrados = cuenta.consumos.filter(c => c.equipoUsoFinalizado || normalizar(c.tipoServicio || '') === 'equipos medicos' || equipos.some(e => e.id === (c.itemId || c.id)));
  return <section className="em-equipos-paciente" aria-label="Equipos médicos del paciente">
    {!cuenta.fin && <section className="em-panel">
      <header className="em-panel-titulo"><div><h3>Agregar equipos médicos</h3><small>Se preguardan sin generar cargos hasta finalizar los usos.</small></div><button type="button" disabled={ocupado} onClick={actualizarCatalogo}>Actualizar catálogo</button></header>
      {errorCatalogo && <p className="em-error" role="alert">{errorCatalogo}</p>}
      <label className="em-buscar"><span>Buscar equipo médico</span><input type="search" placeholder="Nombre o código del equipo" value={buscar} onChange={e => setBuscar(e.target.value)} /></label>
      <div className="em-resultados">{resultados.map(item => <button type="button" key={item.id} disabled={ocupado || finalizando || !!guardandoHorario} onClick={() => void agregar(item)}><span><strong>{item.nombre}</strong><small>{item.codigo} · {itemSeCobraPorHora(item) ? 'Por hora' : 'Uso único'}</small></span><b>{dinero(item.precio)} · Agregar</b></button>)}</div>
      {!resultados.length && !errorCatalogo && <p>No hay equipos que coincidan con la búsqueda.</p>}
    </section>}
    <section className="em-panel">
      <header className="em-panel-titulo"><div><h3>Usos preguardados</h3><small>Hora de Bolivia. Una fracción adicional se cobra como otra hora completa.</small></div><b>{pendientes.length} equipos</b></header>
      {!pendientes.length && <p>No hay equipos pendientes de finalizar.</p>}
      <div className="em-equipos-filas">{pendientes.map(equipo => {
        const horario = ediciones[equipo.registroId] || horarioEquipo(equipo);
        const error = errores[equipo.registroId] || (ediciones[equipo.registroId] ? validarHorario(horario) : '');
        const numeroHoras = equipo.porHora && horario.fin && !error ? horas(fechaIso(horario.inicio), fechaIso(horario.fin)) : null;
        return <article className="em-equipo-pendiente" key={equipo.registroId}>
          <div className="em-equipo-identidad"><strong>{equipo.nombre}</strong><small>{dinero(equipo.precio)} / {equipo.porHora ? 'hora' : 'uso'}</small></div>
          {equipo.porHora ? <div className="em-equipo-horarios"><label>Desde<input aria-label={`Desde ${equipo.nombre}`} type="datetime-local" step="1" value={horario.inicio} disabled={!!cuenta.fin || finalizando || guardandoHorario === equipo.registroId} onChange={e => cambiar(equipo, 'inicio', e.target.value)} /></label><label>Hasta<input aria-label={`Hasta ${equipo.nombre}`} type="datetime-local" step="1" value={horario.fin} disabled={!!cuenta.fin || finalizando || guardandoHorario === equipo.registroId} onChange={e => cambiar(equipo, 'fin', e.target.value)} /></label></div> : <span>Uso único · 1 uso</span>}
          <div className="em-equipo-calculo">{equipo.porHora ? numeroHoras !== null ? <><strong>{numeroHoras} {numeroHoras === 1 ? 'hora' : 'horas'}</strong><span>{dinero(numeroHoras * equipo.precio)}</span></> : <span>Falta hora de fin</span> : <strong>{dinero(equipo.precio)}</strong>}</div>
          {!cuenta.fin && <div className="em-equipo-acciones">{equipo.porHora && <button type="button" disabled={ocupado || finalizando || !!guardandoHorario} aria-label={`Registrar fin ahora de ${equipo.nombre}`} onClick={() => cambiar(equipo, "fin", horaBolivia(new Date().toISOString()))}>Registrar fin ahora</button>}<button type="button" disabled={ocupado || finalizando || !!guardandoHorario} aria-label={`Quitar ${equipo.nombre}`} onClick={async () => {
            if (await guardar(`/${cuenta.id}/equipos/quitar`, { registroId: equipo.registroId, revision: equipo.revision }, 'Equipo retirado del preguardado.')) {
              setEdiciones(actual => { const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes; });
            }
          }}>Quitar</button></div>}
          {error ? <p role="alert" className="em-error em-equipo-estado">{error}{errores[equipo.registroId] && <button type="button" disabled={ocupado} onClick={() => setErrores(actual => { const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes; })}>Reintentar guardado</button>} {errores[equipo.registroId] && <button type="button" disabled={ocupado} onClick={() => { setEdiciones(actual => { const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes; }); setErrores(actual => { const siguientes = { ...actual }; delete siguientes[equipo.registroId]; return siguientes; }); }}>Recargar horario</button>}</p> : equipo.porHora && <small className="em-equipo-estado" role="status">{guardandoHorario === equipo.registroId ? 'Guardando horario…' : ediciones[equipo.registroId] ? 'Horario pendiente de guardar' : 'Horario preguardado'}</small>}
        </article>;
      })}</div>
      {!!pendientes.length && <footer className="em-equipos-finalizar"><div><h4>Finalizar usos</h4><p>{sinFin ? `Falta la hora de fin en ${sinFin} ${sinFin === 1 ? 'equipo' : 'equipos'}.` : horarioInvalido ? 'Corrige los horarios señalados antes de finalizar.' : sinGuardar ? 'Al finalizar se guardarán los horarios pendientes.' : 'Los usos están listos para incorporarse a la cuenta del paciente.'}</p><strong>Total de usos completos: {dinero(totalPendiente)}</strong>{errorFinalizar && <p role="alert" className="em-error">{errorFinalizar}</p>}</div><button type="button" className="em-primario" disabled={!puedeFinalizar} onClick={() => void finalizar()}>{finalizando ? "Finalizando…" : sinGuardar ? "Guardar y finalizar usos" : "Finalizar usos"}</button></footer>}
    </section>
    {!!registrados.length && <section className="em-panel"><h3>Usos registrados en la cuenta</h3><div className="em-tabla-scroll"><table><thead><tr><th>Equipo</th><th>Desde</th><th>Hasta</th><th>Cantidad</th><th>Importe</th></tr></thead><tbody>{[...registrados].reverse().map(c => {
      const ms = c.tiempoAcumuladoMs ?? Math.max(0, Date.parse(c.fin || new Date().toISOString()) - Date.parse(c.inicio));
      const cantidad = c.porHora ? c.cobroHorasEnteras ? Math.max(1, Math.ceil(ms / 3_600_000)) : Math.max(.5, Math.ceil(ms / 1_800_000) * .5) : c.cantidad;
      return <tr key={c.registroId}><td>{c.nombre}</td><td>{horaBolivia(c.inicio).replace('T', ' ')}</td><td>{c.fin ? horaBolivia(c.fin).replace('T', ' ') : 'En curso'}</td><td>{cantidad} {c.porHora ? 'h' : 'uso(s)'}</td><td>{dinero(cantidad * c.precio)}{c.porHora && !c.fin && !cuenta.fin && <button type="button" disabled={ocupado} onClick={() => void guardar(`/${cuenta.id}/finalizar-consumo`, { registroId: c.registroId }, 'Uso anterior finalizado.')}>Finalizar contador anterior</button>}</td></tr>;
    })}</tbody></table></div></section>}
  </section>;
}
