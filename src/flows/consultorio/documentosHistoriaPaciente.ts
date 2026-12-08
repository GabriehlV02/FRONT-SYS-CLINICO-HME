import type { EpisodioHistoria } from "./ConsultorioView";

export type DocumentoHistoriaArchivado = {
  id: string; paciente_id: string; emergencia_id?: string | null; referencia_id?: string | null;
  tipo: string; titulo: string; nombre_archivo: string; mime: string; created_at: string;
};

/** La fecha o el servicio por sí solos no identifican una atención. */
export function documentoPerteneceAVisita(documento: DocumentoHistoriaArchivado, episodio: EpisodioHistoria): boolean {
  if (episodio.ejemplo) return false;
  const referencias = new Set([episodio.id, episodio.origenId, episodio.referenciaId].filter(Boolean));
  if (episodio.origenId?.startsWith("consulta:")) referencias.add(episodio.origenId.split(":")[1]);
  if (episodio.origenId?.startsWith("emergencia:")) referencias.add(episodio.origenId.slice("emergencia:".length));
  return Boolean((documento.referencia_id && referencias.has(documento.referencia_id)) || (documento.emergencia_id && referencias.has(documento.emergencia_id)));
}
