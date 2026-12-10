import { useState } from 'react';

const apartados = [
  { id: 'diagnosticosIngreso', numero: 5, titulo: 'Diagnóstico de ingreso', ayuda: 'Escribe un diagnóstico por línea.', filas: 5 },
  { id: 'evolucion', numero: 6, titulo: 'Evolución hospitalaria', ayuda: 'Redacta la evolución del paciente durante la atención.', filas: 14 },
  { id: 'diagnosticosEgreso', numero: 7, titulo: 'Diagnóstico de egreso', ayuda: 'Escribe un diagnóstico por línea.', filas: 5 },
] as const;

function CampoRedaccion({ episodio, apartado }: {
  episodio: string;
  apartado: typeof apartados[number];
}) {
  const clave = `hme:epicrisis:redaccion:v1:${episodio}:${apartado.id}`;
  const [inicial] = useState(() => {
    try { return { texto: localStorage.getItem(clave) || '', error: '' }; }
    catch { return { texto: '', error: 'No se pudo recuperar el texto guardado. Recarga antes de editar.' }; }
  });
  const [texto, setTexto] = useState(inicial.texto);
  const [error, setError] = useState(inicial.error);

  return <section className="epicrisis-apartado">
    <label className="epicrisis-resumen">
      <span className="epicrisis-titulo"><b>{apartado.numero}</b>{apartado.titulo}</span>
      <textarea rows={apartado.filas} value={texto} disabled={Boolean(inicial.error)}
        placeholder={apartado.ayuda} onChange={evento => {
          const valor = evento.target.value;
          setTexto(valor);
          try {
            localStorage.setItem(clave, valor);
            setError('');
          } catch { setError('No se pudo guardar el texto. Copia su contenido antes de salir.'); }
        }} />
    </label>
    {error && <p role="alert">{error}</p>}
  </section>;
}

export type DiagnosticosEpicrisis = { diagnosticosIngreso:string; diagnosticosEgreso:string };

export function RedaccionEpicrisis({ episodio, diagnosticos }: { episodio: string; diagnosticos?:DiagnosticosEpicrisis }) {
  return <>{apartados.map(apartado => diagnosticos && apartado.id !== 'evolucion' ?
    <section key={apartado.id} className="epicrisis-apartado">
      <h3 className="epicrisis-titulo"><b>{apartado.numero}</b>{apartado.titulo}</h3>
      <p className="epicrisis-hallazgos">{diagnosticos[apartado.id]}</p>
    </section> :
    <CampoRedaccion key={`${episodio}:${apartado.id}`} episodio={episodio} apartado={apartado} />
  )}</>;
}
