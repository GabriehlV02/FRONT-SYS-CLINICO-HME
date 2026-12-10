/** Estructura institucional compartida por Emergencias e Internación. */
export const estructuraEpicrisis = [
  { id: 'resumenClinico', titulo: 'Resumen del examen clínico', ayuda: 'Redacta el motivo de ingreso, antecedentes relevantes y resumen del cuadro clínico.' },
  { id: 'examenIngreso', titulo: 'Examen físico de ingreso', ayuda: 'Revisa el examen físico registrado y la primera toma de signos vitales del episodio.' },
  { id: 'examenEgreso', titulo: 'Examen físico de egreso', ayuda: 'Redacta el estado físico al egreso. Se incluye la última toma de signos vitales registrada por enfermería o medicina.' },
  { id: 'estudios', titulo: 'Estudios complementarios', ayuda: 'Laboratorios primero e imagenología después; cada grupo en orden cronológico. Incluye fecha, resultado y observaciones.' },
  { id: 'diagnosticosIngreso', titulo: 'Diagnóstico de ingreso', ayuda: 'Listado de diagnósticos establecidos al ingreso, con código cuando esté disponible.' },
  { id: 'evolucion', titulo: 'Evolución hospitalaria', ayuda: 'Redacta la evolución completa: curso clínico, respuesta al tratamiento, procedimientos y complicaciones.' },
  { id: 'diagnosticosEgreso', titulo: 'Diagnóstico de egreso', ayuda: 'Listado de diagnósticos al egreso, con código cuando esté disponible.' },
  { id: 'tratamiento', titulo: 'Tratamiento médico', ayuda: 'Revisa las órdenes e indicaciones médicas del episodio, con dosis, vía, frecuencia y duración.' },
  { id: 'tratamientoAlta', titulo: 'Tratamiento de alta', ayuda: 'Redacta el tratamiento al alta, indicaciones, controles, recomendaciones y signos de alarma.' },
] as const;

/** Conserva el contenido de borradores anteriores dentro de los nueve apartados. */
export function contenidoEpicrisis(datos: Record<string, string>, id: string): string {
  const principal = datos[id] || '';
  if (id === 'examenIngreso' || id === 'examenEgreso') {
    const signos = datos[id === 'examenIngreso' ? 'signosIngreso' : 'signosEgreso'];
    return [principal, signos ? `Signos vitales: ${signos}` : ''].filter(Boolean).join('\n');
  }
  if (id === 'estudios') return [principal, datos.observacionesImagenologia ? `Observaciones de imagenología: ${datos.observacionesImagenologia}` : ''].filter(Boolean).join('\n');
  if (id === 'tratamientoAlta') return [principal, datos.controles ? `Controles y recomendaciones: ${datos.controles}` : '', datos.signosAlarma ? `Signos de alarma: ${datos.signosAlarma}` : ''].filter(Boolean).join('\n');
  return principal;
}

export function ordenarPorFecha<T extends { fecha: string }>(registros: readonly T[]): T[] {
  const fecha = (valor: string) => {
    const normalizada = valor.replace(/^(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1');
    return Date.parse(normalizada) || 0;
  };
  return [...registros].sort((a, b) => fecha(a.fecha) - fecha(b.fecha));
}

export function textoEstudios(ordenes: readonly { fecha: string; tipo: string; titulo?: string; detalle?: string; indicaciones?: string; areaDestino?: string; estado?: string }[]) {
  return ['laboratorio', 'imagenologia'].map(tipo => {
    const items = ordenarPorFecha(ordenes.filter(o => (o.areaDestino || o.tipo) === tipo && o.estado !== 'cancelada'));
    if (!items.length) return '';
    return `${tipo === 'laboratorio' ? 'LABORATORIOS' : 'IMAGENOLOGÍA'}\n${items.map(o => `${o.fecha}: ${[o.titulo || o.detalle, o.indicaciones].filter(Boolean).join(' · ')}`).join('\n')}`;
  }).filter(Boolean).join('\n\n');
}
