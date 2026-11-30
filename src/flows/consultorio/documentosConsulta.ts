import type { DocumentoEpisodio } from "./registroHistoria";

export type DocumentosConsulta = {
  recetas: DocumentoEpisodio[];
  ordenes: DocumentoEpisodio[];
  resultados: DocumentoEpisodio[];
  reconsultas: DocumentoEpisodio[];
};

export const documentosConsultaVacios = (): DocumentosConsulta => ({
  recetas: [], ordenes: [], resultados: [], reconsultas: [],
});

export function reunirDocumentosConsulta(
  guardados: Partial<DocumentosConsulta> | undefined,
  locales: Partial<DocumentosConsulta> | undefined,
): DocumentosConsulta {
  const resultado = documentosConsultaVacios();
  for (const grupo of Object.keys(resultado) as (keyof DocumentosConsulta)[]) {
    const documentos = new Map<string, DocumentoEpisodio>();
    for (const documento of [...(locales?.[grupo] ?? []), ...(guardados?.[grupo] ?? [])]) {
      const clave = documento.receta?.id || `${documento.tipo}:${documento.detalle}:${documento.fecha ?? ""}`;
      documentos.set(clave, documento);
    }
    resultado[grupo] = [...documentos.values()];
  }
  return resultado;
}
