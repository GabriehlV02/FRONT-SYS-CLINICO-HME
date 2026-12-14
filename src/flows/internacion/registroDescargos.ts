import type { EpisodioClinico } from "../consultorio/registroHistoria";

export type EstadoDescargo = {
  estado: "pendiente" | "recibido" | "anulado";
  codigo?: string;
  anuladoPor?: string;
  anuladoEn?: string;
  recibidoPor?: string;
  recibidoEn?: string;
};

export type DescargoHistorico = {
  id: string;
  codigo: string;
  estado: "recibido" | "anulado";
  paciente: string;
  ci: string | null;
  medico: string | null;
  fecha: string | null;
  responsable: string | null;
  fechaEstado: string | null;
  medicamentos: { id: string; nombre: string; codigo: string | null; cantidad: string | null; dosis: string | null; frecuencia: string | null; via: string | null }[];
};

export function prepararDescargosHistoricos(episodios: EpisodioClinico[]) {
  const contenido = window.localStorage.getItem("hme:descargos-internacion");
  const estados: Record<string, EstadoDescargo> = contenido ? JSON.parse(contenido) : {};
  if (!estados || typeof estados !== "object" || Array.isArray(estados)) {
    throw new Error("El historial local no tiene un formato válido. Se conserva para su revisión.");
  }
  const registros = new Map<string, DescargoHistorico>();
  for (const episodio of episodios) {
    episodio.recetas.forEach((documento, indice) => {
      const receta = documento.receta;
      if (!receta?.medicamentos.length) return;
      const id = receta.id || `${episodio.episodioId}-${indice}`;
      const estado = estados[id];
      if (estado?.estado !== "recibido" && estado?.estado !== "anulado") return;
      const registro: DescargoHistorico = {
        id, codigo: estado.codigo || `DESC-${encodeURIComponent(id)}`, estado: estado.estado,
        paciente: episodio.paciente.paciente, ci: episodio.paciente.ci || null,
        medico: documento.medico || episodio.medico || null,
        fecha: receta.fecha || documento.fecha || episodio.fecha || null,
        responsable: (estado.estado === "recibido" ? estado.recibidoPor : estado.anuladoPor) || null,
        fechaEstado: (estado.estado === "recibido" ? estado.recibidoEn : estado.anuladoEn) || null,
        medicamentos: receta.medicamentos.map(item => ({
          id: item.id, nombre: item.nombre, codigo: item.codigo || null, cantidad: item.cantidad || null,
          dosis: item.dosis || null, frecuencia: item.frecuencia || null, via: item.via || null,
        })),
      };
      if (registros.has(id) && JSON.stringify(registros.get(id)) !== JSON.stringify(registro)) {
        throw new Error(`Hay registros locales distintos con el mismo identificador: ${id}. Revisa el historial antes de importarlo.`);
      }
      registros.set(id, registro);
    });
  }
  const sinReceta = Object.keys(estados).filter(id => !registros.has(id) && (estados[id]?.estado === "recibido" || estados[id]?.estado === "anulado"));
  return { registros: [...registros.values()], sinReceta };
}
