import './InformacionExamenLaboratorio.css';
export function InformacionExamenLaboratorio({ examen }: { examen: { notas?: string; metodologia?: string } }) {
  if (!examen.notas && !examen.metodologia) return null;
  return <dl className="lab-informacion-examen">
    {examen.notas && <div><dt>Notas</dt><dd>{examen.notas}</dd></div>}
    {examen.metodologia && <div><dt>Metodología</dt><dd>{examen.metodologia}</dd></div>}
  </dl>;
}
