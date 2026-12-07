/** Identifica la historia de un paciente dentro del servicio de la atención. */
export function letraServicioHistoria(servicio: string): string | null {
  const tipo = servicio.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  const letra = /terapia intensiva|cuidados intensivos|\buci\b/.test(tipo) ? 't'
    : /internacion|hospitalizacion/.test(tipo) ? 'i'
    : /emergencia/.test(tipo) ? 'e'
    : /cirugia|quirofano/.test(tipo) ? 'q'
    : /consulta|ambulatoria/.test(tipo) ? 'c' : null;
  return letra;
}

export function numeroHistoriaClinica(ci: string, servicio: string, correlativo = 1): string | null {
  const letra = letraServicioHistoria(servicio), documento = ci.trim();
  return documento && letra && Number.isInteger(correlativo) && correlativo > 0 ? `${documento}-${letra.toUpperCase()}${correlativo}` : null;
}

/** Numera por fecha dentro de cada servicio, antes de aplicar filtros de pantalla. */
export function numerarHistoriasPorServicio(ci: string, episodios: readonly { id: string; tipo: string; fecha?: string; hora?: string }[]): Map<string, string> {
  const normalizarFecha = (fecha = '') => {
    if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) return fecha.slice(0, 10);
    const partes = fecha.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return partes ? `${partes[3]}-${partes[2].padStart(2, '0')}-${partes[1].padStart(2, '0')}` : '9999-12-31';
  };
  const ordenados = [...episodios].sort((a, b) => `${normalizarFecha(a.fecha)} ${a.hora || '00:00'}`.localeCompare(`${normalizarFecha(b.fecha)} ${b.hora || '00:00'}`) || a.id.localeCompare(b.id));
  const contadores = new Map<string, number>(), numeros = new Map<string, string>();
  for (const episodio of ordenados) {
    const letra = letraServicioHistoria(episodio.tipo);
    if (!letra || numeros.has(episodio.id)) continue;
    const correlativo = (contadores.get(letra) || 0) + 1;
    contadores.set(letra, correlativo);
    const numero = numeroHistoriaClinica(ci, episodio.tipo, correlativo);
    if (numero) numeros.set(episodio.id, numero);
  }
  return numeros;
}
