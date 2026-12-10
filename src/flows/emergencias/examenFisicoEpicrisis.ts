const sistemas = [
  ['general', 'Estado general'], ['cabeza', 'Cabeza y cuello'],
  ['respiratorio', 'Sistema respiratorio'], ['cardiovascular', 'Sistema cardiovascular'],
  ['digestivo', 'Sistema digestivo'], ['genitourinario', 'Sistema genitourinario'],
  ['neurologico', 'Sistema neurológico'], ['musculoesqueletico', 'Sistema musculoesquelético'],
  ['piel', 'Piel y tejidos blandos'],
] as const;

/** Convierte únicamente los hallazgos guardados; un campo vacío no implica normalidad. */
export function textoExamenFisicoRevision(revision: Record<string, string> | null): string {
  return sistemas.flatMap(([id, nombre]) => {
    const valor = revision?.[id]?.trim();
    if (!valor || valor === 'Negativo') return [];
    let descripcion = valor;
    try {
      const registro: unknown = JSON.parse(valor);
      if (registro && typeof registro === 'object' && !Array.isArray(registro)) {
        const datos = registro as Record<string, unknown>;
        const estados = Array.isArray(datos.estados) ? datos.estados.filter((e): e is string => typeof e === 'string' && Boolean(e.trim())) : [];
        const normal = estados.length === 1 && estados[0] === 'Estable';
        descripcion = [normal ? 'Normal' : estados.join(', '), typeof datos.detalle === 'string' ? datos.detalle.trim() : ''].filter(Boolean).join('. ');
      }
    } catch { /* Compatibilidad con descripciones guardadas como texto simple. */ }
    return descripcion ? [`${nombre}: ${descripcion}`] : [];
  }).join('\n');
}
