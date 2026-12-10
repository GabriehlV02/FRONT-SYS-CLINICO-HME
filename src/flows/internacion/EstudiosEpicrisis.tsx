import { useState } from 'react';
import { ordenarPorFecha } from './epicrisisEstructura';

export type EstudioEpicrisis = { id:string; tipo:string; fecha:string; nombre:string; resultado?:string };

function ObservacionImagen({clave}:{clave:string}) {
  const [texto,setTexto] = useState(()=>{try { return localStorage.getItem(clave) || ''; } catch { return ''; }});
  const [error,setError] = useState(false);
  return <label className="epicrisis-observacion">Observación de imagenología
    <textarea rows={3} value={texto} onChange={e=>{
      const valor=e.target.value;
      setTexto(valor);
      try {localStorage.setItem(clave,valor);setError(false);} catch {setError(true);}
    }}/>
    {error && <span role="alert">No se pudo guardar la observación en este navegador.</span>}
  </label>;
}

export function EstudiosEpicrisis({episodio,estudios}:{episodio:string;estudios:EstudioEpicrisis[]}) {
  return <section className="epicrisis-apartado" aria-label="Estudios complementarios">
    <h3 className="epicrisis-titulo"><b>4</b>Estudios complementarios</h3>
    {(['laboratorio','imagenologia'] as const).map(tipo=>{
      const grupo=ordenarPorFecha(estudios.filter(e=>e.tipo===tipo));
      const titulo=tipo==='laboratorio'?'Laboratorio':'Imagenología';
      return <div key={tipo} className="epicrisis-estudios-grupo"><h4>{titulo}</h4>
        {grupo.length===0 && <p>Sin estudios solicitados.</p>}
        {grupo.map(e=>{
          const fecha=e.fecha.replace(/^(\d{4})-(\d\d)-(\d\d).*$/,'$3/$2/$1').split(',')[0];
          return <article key={e.id} className="epicrisis-hallazgos"><strong>{titulo} {fecha}</strong> · {e.nombre}
            <div>{e.resultado || 'Resultado pendiente'}</div>
            {tipo==='imagenologia' && <ObservacionImagen clave={`hme:epicrisis:imagen:v1:${episodio}:${e.id}`}/>}
          </article>;
        })}
      </div>;
    })}
  </section>;
}
