import { useEffect, useRef, useState } from 'react';
import { RevisionConsulta } from '../consultorio/RevisionConsulta';
import { textoExamenFisicoRevision } from '../emergencias/examenFisicoEpicrisis';
import { guardarSignosInternacion } from './registroInternaciones';
import { fechaISOEnBolivia } from '../../utils/fechaBolivia';

const mediciones = [
  ['frecuenciaCardiaca','Frecuencia cardíaca','lpm'],
  ['frecuenciaRespiratoria','Frecuencia respiratoria','rpm'],
  ['temperatura','Temperatura','°C'], ['saturacion','Saturación','%'],
  ['presionSistolica','Presión sistólica','mmHg'], ['presionDiastolica','Presión diastólica','mmHg'],
] as const;

export function CompletarEpicrisis({tipo, episodio, guardarExamen, cerrar}: {
  tipo:'examen'|'signos'; episodio:string;
  guardarExamen:(revision:Record<string,string>)=>Promise<void>; cerrar:()=>void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [revision,setRevision] = useState<Record<string,string>>({});
  const [error,setError] = useState('');
  const [ocupado,setOcupado] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return <dialog ref={dialogo} className="epicrisis-completar" aria-labelledby="epicrisis-completar-titulo"
    onCancel={e=>{e.preventDefault(); if(!ocupado) cerrar();}}>
    <header><h2 id="epicrisis-completar-titulo">{tipo==='examen'?'Completar examen físico':'Completar signos vitales'}</h2>
      <button type="button" aria-label="Cerrar ventana" disabled={ocupado} onClick={cerrar}>×</button></header>
    <form onSubmit={async e=>{
      e.preventDefault();
      if(ocupado) return;
      const datos=new FormData(e.currentTarget);
      setOcupado(true); setError('');
      try {
        if(tipo==='examen'){
          if(!textoExamenFisicoRevision(revision)) throw Error('Marca un sistema como normal o describe un hallazgo.');
          await guardarExamen(revision);
        } else {
          const numero=(id:string)=>Number(datos.get(id));
          guardarSignosInternacion(episodio, {
            fecha:String(datos.get('fecha')), hora:String(datos.get('hora')),
            temperatura:numero('temperatura'), saturacion:numero('saturacion'),
            presionSistolica:numero('presionSistolica'), presionDiastolica:numero('presionDiastolica'),
            frecuenciaCardiaca:numero('frecuenciaCardiaca'), frecuenciaRespiratoria:numero('frecuenciaRespiratoria'),
          });
        }
        cerrar();
      } catch(causa) { setError(causa instanceof Error?causa.message:'No se pudo guardar el registro.'); }
      finally { setOcupado(false); }
    }}>
      {tipo==='examen'?<RevisionConsulta abierta pacienteId={episodio} cerrada={ocupado} onChange={setRevision}/>:
        <div className="epicrisis-mediciones">
          <label>Fecha de medición<input required name="fecha" type="date" defaultValue={fechaISOEnBolivia()}/></label>
          <label>Hora de medición<input required name="hora" type="time" defaultValue={new Date().toLocaleTimeString('es-BO',{timeZone:'America/La_Paz',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})}/></label>
          {mediciones.map(([id,titulo,unidad])=><label key={id}>{titulo} ({unidad})<input required name={id} type="number" step="any"/></label>)}
        </div>}
      {error&&<p role="alert">{error}</p>}
      <footer><button type="button" disabled={ocupado} onClick={cerrar}>Cancelar</button>
        <button type="submit" disabled={ocupado}>{ocupado?'Guardando…':'Guardar registro'}</button></footer>
    </form>
  </dialog>;
}
