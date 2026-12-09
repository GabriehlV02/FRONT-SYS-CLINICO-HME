import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../../radius/componentes/Icono';
import './ExportarReporteEmergencia.css';

export const hojasReporteEmergencia = [
  { id: 'signos', nombre: 'Signos vitales' },
  { id: 'balance', nombre: 'Balance hídrico' },
  { id: 'tratamiento', nombre: 'Medicación e insumos' },
  { id: 'enfermeria', nombre: 'Enfermería' },
] as const;
export type HojaReporteEmergencia = typeof hojasReporteEmergencia[number]['id'];

type Props = {
  servicio?: string;
  hojas: HojaReporteEmergencia[];
  onHojas: (hojas: HojaReporteEmergencia[]) => void;
  desde: string; hasta: string;
  onDesde: (valor: string) => void; onHasta: (valor: string) => void;
  ocupado: boolean; error: string;
  pdf: { url: string; nombre: string } | null;
  onCerrar: () => void; onExportar: () => void;
};
export function ExportarReporteEmergencia({ servicio = 'Emergencias', hojas, onHojas, desde, hasta, onDesde, onHasta, ocupado, error, pdf, onCerrar, onExportar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [personalizado, setPersonalizado] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return createPortal(<dialog ref={dialogo} className="em-exportar-turno" aria-labelledby="em-exportar-turno-titulo" onCancel={e => { e.preventDefault(); if (!ocupado) onCerrar(); }}>
    <form onSubmit={e => { e.preventDefault(); if (hojas.length && !ocupado) onExportar(); }}>
      <header><div><span>PDF · {servicio}</span><h2 id="em-exportar-turno-titulo">Exportar reporte</h2></div><button type="button" className="em-exportar-cerrar" aria-label="Cerrar exportación" disabled={ocupado} onClick={onCerrar}><Icon name="close" size={19} /></button></header>
      <div className="em-exportar-cuerpo">
        <fieldset disabled={ocupado} className="em-exportar-modo"><legend>Contenido</legend>
          <label className={!personalizado ? 'seleccionado' : ''}><input type="radio" name="contenido-reporte" checked={!personalizado} onChange={() => {setPersonalizado(false);onHojas(hojasReporteEmergencia.map(h => h.id));}} /><span><strong>Turno completo</strong><small>Las 4 hojas</small></span></label>
          <label className={personalizado ? 'seleccionado' : ''}><input type="radio" name="contenido-reporte" checked={personalizado} onChange={() => setPersonalizado(true)} /><span><strong>Elegir hojas</strong><small>Solo las que necesites</small></span></label>
        </fieldset>
        {personalizado && <fieldset disabled={ocupado} className="em-exportar-hojas"><legend>Hojas a incluir</legend>{hojasReporteEmergencia.map(h => <label className={hojas.includes(h.id) ? 'seleccionado' : ''} key={h.id}><input type="checkbox" checked={hojas.includes(h.id)} onChange={e => onHojas(e.target.checked ? hojasReporteEmergencia.filter(x => x.id === h.id || hojas.includes(x.id)).map(x => x.id) : hojas.filter(id => id !== h.id))} /><span>{h.nombre}</span></label>)}</fieldset>}
        <fieldset disabled={ocupado} className="em-exportar-fechas"><legend>Fecha y hora</legend><label>Desde<input type="datetime-local" required value={desde} max={hasta || undefined} onChange={e => onDesde(e.target.value)} /></label><label>Hasta<input type="datetime-local" required value={hasta} min={desde || undefined} onChange={e => onHasta(e.target.value)} /></label></fieldset>
        {!hojas.length && <p className="em-exportar-aviso" role="status">Selecciona al menos una hoja.</p>}
        {error && <p className="em-exportar-error" role="alert">{error}</p>}
        {pdf && <a className="em-exportar-listo" href={pdf.url} download={pdf.nombre}><Icon name="download" size={17} /> PDF listo · Descargar</a>}
      </div>
      <footer><span aria-live="polite">{hojas.length} de 4 hojas</span><button type="button" disabled={ocupado} onClick={onCerrar}>Cancelar</button><button type="submit" className="em-exportar-generar" disabled={ocupado || !hojas.length}><Icon name="download" size={16} />{ocupado ? 'Generando…' : 'Exportar PDF'}</button></footer>
    </form>
  </dialog>, document.body);
}

