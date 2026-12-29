import { crearAlmacenRemoto, laboratorioApi } from "./laboratorioApi";
import {
  leerCatalogoLaboratorio,
  tiposLaboratorioActivos,
} from "./catalogoLaboratorio";
import {
  evaluarFormula,
  validarFormula,
  type FormulaLaboratorio,
} from "./formulasLaboratorio";
import type { RangoReferencia } from "./rangosLaboratorio";

export type OrigenLaboratorio = "ambulatorio" | "internacion";
export type EstadoLaboratorio =
  "pendiente" | "en_proceso" | "completado" | "anulado";
export type AdjuntoLaboratorio = {
  id: string;
  nombre: string;
  tipo: string;
  contenido: string;
};
export type ResultadoLaboratorio = {
  id: string;
  parametro: string;
  valor: string;
  unidad: string;
  referencia: string;
  notaReferencia?: string;
  rangoReferencia?: RangoReferencia;
  tipo?: "numero" | "texto";
  parametroId?: string;
  formula?: FormulaLaboratorio;
  observacion?: string;
  registradoEn?: string;
  adjuntos?: AdjuntoLaboratorio[];
};
export type TomaMuestraLaboratorio = {
  id?: string;
  tomadaEn: string;
  registradaEn: string;
  registradoPor: string;
  observaciones: string;
  muestras: { estudioId: string; tipoMuestra: string }[];
};
export type EstudioLaboratorio = {
  sinConfigurar?: boolean;
  tipoMuestra?: string;
  mostrarNotas?: boolean;
  mostrarMetodologia?: boolean;
  id: string;
  nombre: string;
  notas?: string;
  metodologia?: string;
  resultados: ResultadoLaboratorio[];
};
export type SolicitudLaboratorio = {
  historial?: { accion: string; motivo: string; responsable: string; fecha: string }[];
  recursos?: { id: string; lote?: string; vencimiento?: string; equipo: {id:string;nombre:string;codigo:string}|null; insumo: {id:string;nombre:string;unidad:string}|null; cantidad:number|null; fecha:string; registradoPor:string }[];
  revision?: number;
  tomaMuestra?: TomaMuestraLaboratorio;
  fechaResultado?: string;
  id: string;
  pacienteId?: string;
  profesionalId?: string;
  paciente: string;
  ci: string;
  medico: string;
  origen: OrigenLaboratorio;
  consultaId: string;
  fecha: string;
  estado: EstadoLaboratorio;
  estudios: EstudioLaboratorio[];
  observacion: string;
  actualizadoEn: string;
  finalizadoEn?: string;
  registradoPor?: string;
  procedencia?: "recepcion" | "consultorio";
  indicaciones?: string;
  prioridad?: "normal" | "urgente";
  solicitadoPor?: string;
};

const remoto = crearAlmacenRemoto<SolicitudLaboratorio[]>("/solicitudes", []);
export function resultadosPorPaciente(pacienteId: string) {
  return crearAlmacenRemoto<SolicitudLaboratorio[]>("/solicitudes", [], "&pacienteId=" + encodeURIComponent(pacienteId));
}
export const leerSolicitudesLaboratorio = remoto.leer;
export const suscribirLaboratorio = remoto.suscribir;
export const actualizarSolicitudesLaboratorio = remoto.actualizar;
export async function obtenerSolicitudLaboratorio(id: string) {
  return laboratorioApi<SolicitudLaboratorio>("/solicitudes/" + encodeURIComponent(id));
}
export async function revisarOrdenLaboratorio(orden: SolicitudLaboratorio, accion: string, motivo: string) {
  return incorporar(await laboratorioApi<SolicitudLaboratorio>("/solicitudes/" + orden.id + "/revision", { revision: orden.revision, accion, motivo }));
}

export async function registrarRecursosLaboratorio(solicitud: SolicitudLaboratorio, datos: {id:string;equipoId:string;insumoId:string;cantidad:string;lote?:string;vencimiento?:string}) {
  return incorporar(await laboratorioApi<SolicitudLaboratorio>("/solicitudes/" + solicitud.id + "/recursos", {...datos,revision:solicitud.revision}));
}
function incorporar(solicitud: SolicitudLaboratorio) {
  let existentes: SolicitudLaboratorio[] = [];
  try { existentes = remoto.leer(); } catch { /* El servidor confirm? la escritura aunque fallara la ?ltima lectura. */ }
  remoto.asignar([solicitud, ...existentes.filter(s => s.id !== solicitud.id)]);
  return solicitud;
}
export async function crearSolicitudLaboratorio(
  paciente: Pick<SolicitudLaboratorio, "paciente" | "ci" | "medico" | "consultaId" | "pacienteId" | "profesionalId">,
  estudios: { id: string; nombre: string }[],
  origen: OrigenLaboratorio = "ambulatorio",
  detalle: Pick<SolicitudLaboratorio, "procedencia" | "indicaciones" | "prioridad" | "solicitadoPor"> = {},
) {
  return incorporar(await laboratorioApi<SolicitudLaboratorio>("/solicitudes", { ...paciente, ...detalle, id: crypto.randomUUID(), estudios: estudios.map(({id,nombre})=>({id,nombre})), origen }));
}

export function prepararCargaLaboratorio(solicitud: SolicitudLaboratorio): SolicitudLaboratorio {
  const copia = structuredClone(solicitud);
  if (["completado", "anulado"].includes(copia.estado)) return copia;
  const catalogo = leerCatalogoLaboratorio();
  copia.estudios = copia.estudios.map(estudio => {
    const tipo = catalogo.tipos.find(t => t.id === estudio.id);
    return {
      ...estudio,
      tipoMuestra: estudio.tipoMuestra ?? tipo?.tipoMuestra ?? "",
      mostrarNotas: estudio.mostrarNotas ?? tipo?.mostrarNotas ?? Boolean(estudio.notas),
      mostrarMetodologia: estudio.mostrarMetodologia ?? tipo?.mostrarMetodologia ?? Boolean(estudio.metodologia),
    };
  });
  return copia;
}

export function fechaLocalLaboratorio(fecha = new Date()): string {
  return [fecha.getFullYear(), String(fecha.getMonth() + 1).padStart(2, "0"), String(fecha.getDate()).padStart(2, "0")].join("-");
}

export async function registrarTomaMuestraLaboratorio(
  solicitud: SolicitudLaboratorio,
  datos: { tomadaEn: string; observaciones: string; muestras: { estudioId: string; tipoMuestra: string }[] },
  _registradoPor: string,
): Promise<SolicitudLaboratorio> {
  return incorporar(await laboratorioApi<SolicitudLaboratorio>("/solicitudes/" + solicitud.id + "/muestra", { ...datos, revision: solicitud.revision }));
}
export async function guardarResultadosLaboratorio(solicitud: SolicitudLaboratorio, finalizar: boolean, _registradoPor: string) {
  return incorporar(await laboratorioApi<SolicitudLaboratorio>("/solicitudes/" + solicitud.id + "/resultados", {
    revision: solicitud.revision, finalizar, fechaResultado: solicitud.fechaResultado, observacion: solicitud.observacion,
    estudios: solicitud.estudios.map(e => ({ id:e.id, notas:e.notas, metodologia:e.metodologia, resultados:e.resultados.map(r=>({id:r.id,valor:r.valor})) })),
  }, "PUT"));
}

export function calcularResultadosLaboratorio(solicitud: SolicitudLaboratorio) {
  const estudios = structuredClone(solicitud.estudios);
  const errores: Record<string, string> = {};
  const visitados = new Set<string>();
  const visitando = new Set<string>();
  const calcular = (r: ResultadoLaboratorio): number => {
    if (visitando.has(r.id)) throw new Error("Dependencia circular.");
    if (errores[r.id]) throw new Error(errores[r.id]);
    if (r.formula && !visitados.has(r.id)) {
      r.valor = "";
      visitando.add(r.id);
      try {
        validarFormula(r.formula);
        const valores: Record<string, number> = {};
        for (const f of r.formula.fuentes) {
          const estudio = estudios.find((e) => e.id === f.estudioId);
          const fuente = estudio?.resultados.find(
            (p) => p.parametroId === f.parametroId,
          );
          if (!fuente)
            throw new Error(
              `Falta el estudio o parámetro de origen para ${f.variable} en esta solicitud.`,
            );
          if (fuente.unidad !== f.unidad)
            throw new Error(
              `Revisa la unidad del origen ${f.variable}: debe ser ${f.unidad || "sin unidad"}.`,
            );
          valores[f.variable] = calcular(fuente);
        }
        if (
          r.formula.limite &&
          valores[r.formula.limite.variable] >= r.formula.limite.maximoExclusivo
        )
          throw new Error(
            `Fuera del límite de cálculo: ${r.formula.limite.variable} debe ser menor que ${r.formula.limite.maximoExclusivo}.`,
          );
        const valor = evaluarFormula(r.formula.expresion, valores).valor;
        if (!Number.isFinite(valor))
          throw new Error("Cálculo inválido o división por cero.");
        r.valor = valor.toFixed(r.formula.decimales);
      } catch (e) {
        errores[r.id] = (e as Error).message;
        throw e;
      } finally {
        visitando.delete(r.id);
        visitados.add(r.id);
      }
    }
    if (r.formula) return Number(r.valor);
    const texto = r.valor.trim().replace(",", ".");
    if (
      !texto ||
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(texto) ||
      !Number.isFinite(Number(texto))
    )
      throw new Error(
        `Completa un resultado numérico válido para ${r.parametro}.`,
      );
    return Number(texto);
  };
  for (const e of estudios)
    for (const r of e.resultados)
      if (r.formula) {
        try {
          calcular(r);
        } catch {
          /* El aviso acompaña al resultado pendiente. */
        }
      }
  return { estudios, errores };
}

export function actualizarReferenciasLaboratorio(
  solicitud: SolicitudLaboratorio,
) {
  if (["completado", "anulado"].includes(solicitud.estado))
    throw new Error(
      "Las referencias de resultados finalizados o anulados son de solo lectura.",
    );
  const catalogo = leerCatalogoLaboratorio();
  let encontrados = 0;
  const estudios = solicitud.estudios.map((e) => {
    const tipo = catalogo.tipos.find((t) => t.id === e.id);
    return {
      ...e,
      resultados: e.resultados.map((r) => {
        const p = tipo?.parametros.find((p) =>
          r.parametroId ? p.id === r.parametroId : p.nombre === r.parametro,
        );
        if (!p) return r;
        if (r.unidad !== p.unidad)
          throw new Error(
            `La unidad de ${r.parametro} cambió en la configuración. Revisa el estudio antes de actualizar sus referencias.`,
          );
        encontrados++;
        return {
          ...r,
          referencia: p.referencia,
          notaReferencia: p.notaReferencia,
          rangoReferencia: p.rangoReferencia
            ? structuredClone(p.rangoReferencia)
            : undefined,
        };
      }),
    };
  });
  if (!encontrados)
    throw new Error(
      "No se encontraron parámetros de esta solicitud en Configuración de laboratorios.",
    );
  return { ...solicitud, estudios };
}
