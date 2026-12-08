import { useEffect, useRef, useState } from 'react';
import { fechaEmergencia, type CuentaEmergencia } from './emergenciasApi';
import './IndicacionesMedicasEmergencia.css';

type Linea = { id: string; texto: string };
type Props = {
  cuenta: CuentaEmergencia;
  ocupado: boolean;
  guardar: (ruta: string, datos: object, mensaje: string) => Promise<boolean>;
  onBorradorChange: (hayBorrador: boolean) => void;
};
const nuevaLinea = (): Linea => ({ id: crypto.randomUUID(), texto: '' });

export function IndicacionesMedicasEmergencia({ cuenta, ocupado, guardar, onBorradorChange }: Props) {
  const clave = `hme:emergencias:indicaciones-medicas:${cuenta.id}`;
  const [lineas, setLineas] = useState<Linea[]>(() => {
    try {
      const guardadas: unknown = JSON.parse(sessionStorage.getItem(clave) || 'null');
      if (Array.isArray(guardadas)) {
        const validas = guardadas.filter((l): l is Linea => l && typeof l.id === 'string' && typeof l.texto === 'string').slice(0, 20);
        if (validas.length) return validas;
      }
    } catch { /* El borrador es opcional si el almacenamiento no está disponible. */ }
    return [nuevaLinea()];
  });
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');
  const enCurso = useRef(false);
  const hayBorrador = lineas.some(l => l.texto.trim());
  useEffect(() => {
    onBorradorChange(hayBorrador);
    try {
      if (hayBorrador) sessionStorage.setItem(clave, JSON.stringify(lineas));
      else sessionStorage.removeItem(clave);
    } catch { /* No impide enviar las indicaciones si el almacenamiento está deshabilitado. */ }
  }, [lineas, clave, hayBorrador, onBorradorChange]);
  const registradas = (cuenta.ordenes || []).filter(o => o.tipo === 'cuidado');
  return <section className="em-panel em-indicaciones-medicas" aria-labelledby="em-indicaciones-medicas-titulo">
    <header className="em-panel-titulo"><div><h3 id="em-indicaciones-medicas-titulo">Indicaciones médicas</h3><small>Indicaciones generales para el cuidado del paciente. Se envían a Enfermería.</small></div><b>{registradas.length} registradas</b></header>
    <div className={`em-indicaciones-columnas${cuenta.fin ? ' em-indicaciones-solo-historial' : ''}`}>
    {!cuenta.fin && <div className="em-indicaciones-editor"><h4>Nueva indicación</h4><form onSubmit={async evento => {
      evento.preventDefault(); if (enCurso.current || ocupado) return;
      const pendientes = lineas.filter(l => l.texto.trim());
      if (!pendientes.length) { setAviso('Escribe al menos una indicación.'); return; }
      enCurso.current = true; setEnviando(true); setAviso(''); let guardadas = 0;
      try {
        for (const linea of pendientes) {
          const texto = linea.texto.trim();
          if (!await guardar(`/${cuenta.id}/orden`, { id: linea.id, tipo: 'cuidado', titulo: texto.slice(0, 200), indicaciones: texto, itemId: '', porHora: false }, 'Indicación médica enviada a Enfermería.')) {
            setAviso(`Se guardaron ${guardadas} indicaciones. Las restantes siguen en el formulario para reintentar.`); return;
          }
          guardadas++;
          setLineas(actuales => actuales.filter(l => l.id !== linea.id));
        }
        setLineas([nuevaLinea()]); setAviso(`${guardadas} indicación(es) enviada(s) a Enfermería.`);
      } finally { enCurso.current = false; setEnviando(false); }
    }}>
      <div className="em-indicaciones-borradores-scroll" role="region" aria-label="Indicaciones por guardar" tabIndex={0}>
      {lineas.map((linea, indice) => <div key={linea.id} className="em-indicacion-linea"><label htmlFor={`indicacion-${linea.id}`}>Indicación {indice + 1}<textarea id={`indicacion-${linea.id}`} rows={2} maxLength={5000} value={linea.texto} disabled={enviando || ocupado} placeholder="Escribe la indicación médica" onChange={e => setLineas(actuales => actuales.map(l => l.id === linea.id ? { ...l, texto: e.target.value } : l))} /></label>{lineas.length > 1 && <button type="button" aria-label={`Quitar indicación ${indice + 1}`} disabled={enviando || ocupado} onClick={() => setLineas(actuales => actuales.filter(l => l.id !== linea.id))}>Quitar</button>}</div>)}
      </div>
      <div className="em-indicaciones-acciones"><button type="button" disabled={enviando || ocupado || lineas.length >= 20} onClick={() => setLineas(actuales => [...actuales, nuevaLinea()])}>+ Añadir indicación</button><button className="em-primario" disabled={enviando || ocupado || !hayBorrador}>{enviando ? 'Enviando…' : 'Guardar indicaciones'}</button></div>
    </form>
    {aviso && <p role="status">{aviso}</p>}
    </div>}
    <div className="em-indicaciones-registros"><h4>Indicaciones registradas</h4>
      <div className="em-indicaciones-scroll" role="region" aria-label="Historial de indicaciones médicas" tabIndex={0}>
        {registradas.length ? <ol className="em-indicaciones-historial">{[...registradas].reverse().map(o => <li key={o.id}><p>{o.indicaciones || o.titulo}</p><small>{fechaEmergencia(o.fecha)} · {o.usuario} · {o.estado === 'cancelada' ? 'Suspendida' : o.estado === 'aplicada' ? 'Cumplimiento registrado' : 'Pendiente'}</small></li>)}</ol> : <p className="em-vacio">Aún no hay indicaciones registradas.</p>}
      </div>
    </div>
    </div>
  </section>;
}
