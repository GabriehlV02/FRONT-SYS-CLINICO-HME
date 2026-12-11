import { useState, type ReactNode } from 'react';

const apartados = [
  { id: 'diagnosticosIngreso', numero: 5, titulo: 'Diagnóstico de ingreso', ayuda: 'Escribe un diagnóstico por línea.', filas: 5 },
  { id: 'evolucion', numero: 6, titulo: 'Evolución hospitalaria', ayuda: 'Redacta la evolución del paciente durante la atención.', filas: 14 },
  { id: 'diagnosticosEgreso', numero: 7, titulo: 'Diagnóstico de egreso', ayuda: 'Escribe un diagnóstico por línea.', filas: 5 },
] as const;

const alta = { id: 'tratamientoAlta', numero: 9, titulo: 'Tratamiento de alta', ayuda: 'Redacta las indicaciones de tratamiento al alta.', filas: 10 } as const;

const notaTratamiento = { id: 'notaTratamiento', numero: 8, titulo: 'Tratamiento médico', ayuda: 'Añade observaciones sobre el tratamiento recibido.', filas: 5 } as const;

function CampoRedaccion({ episodio, apartado, children }: {
  episodio: string;
  apartado: typeof apartados[number] | typeof alta | typeof notaTratamiento;
  children?: ReactNode;
}) {
  const clave = `hme:epicrisis:redaccion:v1:${episodio}:${apartado.id}`;
  const [inicial] = useState(() => {
    try { return { texto: localStorage.getItem(clave) || '', error: '' }; }
    catch { return { texto: '', error: 'No se pudo recuperar el texto guardado. Recarga antes de editar.' }; }
  });
  const [texto, setTexto] = useState(inicial.texto);
  const [error, setError] = useState(inicial.error);
  const conBotones = episodio.startsWith('internacion:');
  const [editando, setEditando] = useState(!conBotones);
  function guardar(valor: string) {
    try {
      localStorage.setItem(clave, valor);
      setError('');
      return true;
    } catch {
      setError('No se pudo guardar el texto. Copia su contenido antes de salir.');
      return false;
    }
  }

  return <section className="epicrisis-apartado">
    <div className="epicrisis-resumen">
      <span className="epicrisis-titulo"><b>{apartado.numero}</b>{apartado.titulo}</span>
      {children}
      {editando ? <textarea aria-label={apartado.titulo} autoFocus={conBotones} rows={apartado.filas} value={texto} disabled={Boolean(inicial.error)}
        placeholder={apartado.ayuda} onChange={evento => {
          const valor = evento.target.value;
          setTexto(valor);
          guardar(valor);
        }} /> : texto && <p className="epicrisis-hallazgos">{texto}</p>}
      {conBotones && <button style={{justifySelf:'start'}} type="button" disabled={Boolean(inicial.error)}
        aria-label={`${editando ? 'Guardar' : texto ? 'Editar' : 'Completar'}: ${apartado.titulo}`}
        onClick={() => {
          if (!editando) setEditando(true);
          else if (guardar(texto)) setEditando(false);
        }}>{editando ? 'Guardar' : texto ? 'Editar' : apartado.id === 'notaTratamiento' ? 'Añadir observación' : 'Completar'}</button>}
    </div>
    {error && <p role="alert">{error}</p>}
  </section>;
}

type CampoDiagnosticoEpicrisis = 'diagnosticosIngreso'|'diagnosticosEgreso';
export type DiagnosticosEpicrisis = {
  diagnosticosIngreso:string;
  diagnosticosEgreso:string;
  editar?:(campo:CampoDiagnosticoEpicrisis)=>void;
  editando?:CampoDiagnosticoEpicrisis|null;
  editores?:Partial<Record<CampoDiagnosticoEpicrisis,ReactNode>>;
};

export function RedaccionEpicrisis({ episodio, diagnosticos, tratamiento }: { tratamiento:string[]; episodio: string; diagnosticos?:DiagnosticosEpicrisis }) {
  const ordenes = tratamiento.length ? <ol>{tratamiento.map((texto,i)=><li className="epicrisis-hallazgos" key={i}>{texto}</li>)}</ol> : <p>Sin órdenes ni indicaciones médicas registradas.</p>;
  return <>{apartados.map(apartado => diagnosticos && apartado.id !== 'evolucion' ?
    <section key={apartado.id} className="epicrisis-apartado">
      <h3 className="epicrisis-titulo"><b>{apartado.numero}</b>{apartado.titulo}</h3>
      <p className="epicrisis-hallazgos">{diagnosticos[apartado.id]}</p>
      {diagnosticos.editar && <button type="button" onClick={()=>diagnosticos.editar?.(apartado.id)}>{diagnosticos.editando===apartado.id?'Cerrar edición':`Editar ${apartado.titulo.toLowerCase()}`}</button>}
      {diagnosticos.editores?.[apartado.id]}
    </section> :
    <CampoRedaccion key={`${episodio}:${apartado.id}`} episodio={episodio} apartado={apartado} />
  )}
    {episodio.startsWith('internacion:') ? <CampoRedaccion key={`${episodio}:tratamiento`} episodio={episodio} apartado={notaTratamiento}>{ordenes}</CampoRedaccion> : <section className="epicrisis-apartado">
      <h3 className="epicrisis-titulo"><b>8</b>Tratamiento médico</h3>
      {ordenes}
    </section>}
    <CampoRedaccion key={episodio} episodio={episodio} apartado={alta}/>
  </>;
}
