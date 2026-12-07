import type { EpisodioHistoria } from './ConsultorioView';

// Ejemplos visuales solicitados para esta ficha; no se guardan como atenciones reales.
export function visitasEjemploPaciente(ci: string): EpisodioHistoria[] {
  if (ci.trim() !== '9382286') return [];
  return [
    { id: 'EJEMPLO-CONSULTA-20261207', tipo: 'Consulta médica', fecha: '2026-12-07', hora: '09:30', motivo: 'Consulta general de ejemplo', notas: 'Ejemplo de visita de hoy, 7 de diciembre de 2026.' },
    { id: 'EJEMPLO-RECONSULTA-20261130', tipo: 'Reconsulta', fecha: '2026-11-30', hora: '10:15', motivo: 'Seguimiento de ejemplo', notas: 'Ejemplo de reconsulta de la semana anterior, 30 de noviembre de 2026.' },
    { id: 'EJEMPLO-INTERNACION-20260912', tipo: 'Internación', fecha: '2026-09-12', hora: '14:00', motivo: 'Internación de ejemplo · estancia del 12 al 15 de septiembre', notas: 'Ingreso y alta ficticios para mostrar una estancia hospitalaria en septiembre de 2026.' },
    { id: 'EJEMPLO-CONSULTA-20260818', tipo: 'Consulta médica', fecha: '2026-08-18', hora: '11:00', motivo: 'Consulta previa de ejemplo', notas: 'Ejemplo de consulta anterior, 18 de agosto de 2026.' },
  ].map(visita => ({ ...visita, ejemplo: true, medico: 'Profesional de ejemplo', especialidad: 'Medicina general · ejemplo', enfermedadActual: '', examenFisico: '', antecedentes: '', signosVitales: {}, recetas: [], ordenes: [], resultados: [], reconsultas: [] }));
}
