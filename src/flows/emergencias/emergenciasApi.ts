import { apiFetch } from "../../radius/api";
import type { EstaturaRegistrada } from "../triaje/estaturaCm";

export type ItemEmergencia = {
  fechaVencimiento?: string | null;
  tipoServicio?: string;
  modalidadCobro?: 'POR_HORA' | 'USO_UNICO' | null;
  id: string;
  codigo: string;
  nombre: string;
  tipo: "servicio" | "producto";
  unidad: string;
  precio: number;
  categoria?: string;
  grupo?: string;
};
export function itemSeCobraPorHora(item: { modalidadCobro?: 'POR_HORA' | 'USO_UNICO' | null; unidad?: string | null }): boolean {
  return item.modalidadCobro ? item.modalidadCobro === 'POR_HORA' : /^(hora|horas|hr|hrs)$/i.test((item.unidad || '').trim());
}
export type OrdenEmergencia = {
  areaDestino?: 'laboratorio' | 'imagenologia';
  estadoSolicitud?: 'pendiente' | 'recibida';
  id: string;
  revision: number;
  fecha: string;
  usuario: string;
  autorTipo?: "medico" | "otro";
  tipo: string;
  titulo: string;
  indicaciones: string;
  dosis: string;
  via: string;
  frecuencia: string;
  duracion: string;
  totalAdministraciones?: number;
  itemId: string;
  porHora: boolean;
  estado: "pendiente" | "en_curso" | "aplicada" | "cancelada";
  aplicaciones: {
    id: string;
    fecha: string;
    usuario: string;
    observacion: string;
    consumoId?: string;
    cantidad?: number;
    cantidadInventario?: number;
    almacenId?: number;
  }[];
  historial: { fecha: string; usuario: string; detalle: string }[];
};
export type CuentaEmergencia = {
  estaturaReutilizable?: EstaturaRegistrada | null;
  pagos?: { id: string; importe: number; descuento: number; fecha: string; anticipo?: boolean; metodos?: { metodo: string; monto: number }[] }[];
  resumenCobro?: { subtotal: number; descuento: number; pagado: number; saldo: number };
  equiposPendientes?: EquipoMedicoPendiente[];
  id: string;
  pacienteId?: string | null;
  cubiculo: string;
  inicio: string;
  fin: string | null;
  revision: number;
  identidad: Record<string, string> | null;
  signos: {
    id: string;
    fecha: string;
    valores: Record<string, string | number>;
    mediciones?: {
      id: string;
      nombre: string;
      unidad: string;
      valor: string | number;
    }[];
    observacion: string;
  }[];
  consumos: (ItemEmergencia & {
    itemId?: string;
    registroId: string;
    cantidad: number;
    porHora: boolean;
    inicio: string;
    fin: string | null;
    tiempoAcumuladoMs?: number;
    ordenId?: string;
    cobroHorasEnteras?: boolean;
    equipoUsoFinalizado?: boolean;
  })[];
  evaluaciones?: {
    id?: string;
    autorId?: string | null;
    autorTipo?: "medico" | "otro";
    revision: number;
    fecha: string;
    usuario: string;
    campos: Record<string, string>;
    historialEdiciones?: { fecha: string; usuario: string; campos: Record<string, string> }[];
    editadoEn?: string;
    editadoPor?: string;
  }[];
  ordenes?: OrdenEmergencia[];
  registrosEnfermeria?: RegistroEnfermeria[];
  balanceHidrico?: { id: string; cuentaId: string; tipo: "ingreso" | "egreso"; volumen: number; detalle: string; anotacion?: string | null; fecha: string; hora: string }[];
  trasladoAmbulancia?: { fecha: string; hora: string; motivo: string; destino: string } | null;
  cierre?: {
    condicionEgreso: "vivo" | "muerto";
    causaEgreso:
      | "hospitalaria"
      | "solicitada"
      | "fuga"
      | "transferencia"
      | "deceso"
      | "internacion";
    observacionEgreso?: string;
    fecha: string;
    usuario: string;
  } | null;
};
export type EquipoMedicoPendiente = ItemEmergencia & {
  itemId: string;
  registroId: string;
  revision: number;
  cantidad: number;
  porHora: boolean;
  inicio: string;
  fin: string | null;
};
export type RegistroEnfermeria = {
  id: string;
  fecha: string;
  hora?: string;
  usuario: string;
  tipo: "cuidado" | "procedimiento" | "insumo" | "medicamento";
  ordenId?: string;
  detalle: string;
  cantidad?: number | null;
  unidad?: string;
  observacion?: string;
};
const lecturasEnCurso = new Map<string, Promise<unknown>>();
const cacheLecturas = new Map<string, { expira: number; valor: unknown }>();
const ttlLecturaMs = 2_000;

function claveLectura(ruta: string) {
  return `emergencias:${ruta || "cuentas"}`;
}

export function invalidarCacheEmergencias() {
  cacheLecturas.clear();
}

async function solicitarEmergencias<T>(ruta = "", body?: object): Promise<T> {

  const respuesta = await apiFetch(
    `/api/emergencias${ruta}`,
    body ? { method: "POST", body: JSON.stringify(body) } : {},
  );
  const contenido = await respuesta.text();
  let datos: unknown = null;
  try {
    datos = contenido ? JSON.parse(contenido) : null;
  } catch {
    if (respuesta.ok)
      throw new Error(
        "El servicio de emergencias devolvió una respuesta no válida.",
      );
  }
  if (!respuesta.ok) {
    const error = datos as { message?: string; errors?: Record<string, string[]> } | null;
    const detalle = error?.errors && Object.values(error.errors).flat().find((mensaje) => typeof mensaje === "string");
    throw new ErrorEmergencias(detalle || error?.message || "El servicio de emergencias no está disponible.", error?.errors);
  }
  if (datos === null)
    throw new Error("El servicio de emergencias respondió sin información.");
  return datos as T;
}

/** Conserva los campos de validación para que la vista pueda reaccionar a cada error. */
export class ErrorEmergencias extends Error {
  constructor(mensaje: string, public readonly errores?: Record<string, string[]>) {
    super(mensaje);
  }
}

/** Comparte solicitudes iguales y conserva lecturas brevemente para evitar recargas duplicadas al navegar. */
export async function apiEmergencias<T>(ruta = "", body?: object): Promise<T> {
  if (body) {
    const resultado = await solicitarEmergencias<T>(ruta, body);
    invalidarCacheEmergencias();
    return resultado;
  }

  const clave = claveLectura(ruta);
  const cacheada = cacheLecturas.get(clave);
  if (cacheada && cacheada.expira > Date.now()) return cacheada.valor as T;
  const pendiente = lecturasEnCurso.get(clave);
  if (pendiente) return pendiente as Promise<T>;

  const solicitud = solicitarEmergencias<T>(ruta)
    .then((valor) => {
      cacheLecturas.set(clave, { valor, expira: Date.now() + ttlLecturaMs });
      return valor;
    })
    .finally(() => lecturasEnCurso.delete(clave));
  lecturasEnCurso.set(clave, solicitud);
  return solicitud;
}
export const nombrePaciente = (c: CuentaEmergencia) =>
  [c.identidad?.nombres, c.identidad?.apellidos].filter(Boolean).join(" ") ||
  "Paciente sin identificar";
export const fechaEmergencia = (v: string) =>
  new Date(v).toLocaleString("es-BO");
export const camposEvaluacion = [
  ["motivoConsulta", "Motivo de consulta"],
  ["enfermedadActual", "Enfermedad actual"],
  ["antecedentesNoPatologicos", "Antecedentes personales no patológicos"],
  ["antecedentesPatologicos", "Antecedentes personales patológicos"],
  ["antecedentesFamiliares", "Antecedentes familiares"],
  ["antecedentesGineco", "Antecedentes ginecoobstétricos"],
  ["examenGeneral", "Examen físico general"],
  ["cabeza", "Examen regional · Cabeza"],
  ["ojos", "Examen regional · Ojos"],
  ["oidos", "Examen regional · Oídos"],
  ["nariz", "Examen regional · Nariz"],
  ["boca", "Examen regional · Boca"],
  ["cuello", "Examen regional · Cuello"],
  ["torax", "Examen regional · Tórax"],
  ["respiratorio", "Examen regional · Respiratorio"],
  ["cardiovascular", "Examen regional · Cardiovascular"],
  ["pulsos", "Examen regional · Pulsos arteriales"],
  ["abdomen", "Examen regional · Abdomen"],
  ["extremidades", "Examen regional · Extremidades"],
  ["genitalesPerine", "Examen regional · Genitales y periné"],
  ["neurologico", "Examen neurológico"],
  [
    "examenesComplementarios",
    "Exámenes complementarios solicitados / revisados",
  ],
  ["impresionDiagnostica", "Impresión diagnóstica"],
  ["tratamiento", "Tratamiento indicado / realizado"],
];
export const camposIdentidad = [
  ["nombres", "Nombres"],
  ["apellidos", "Apellidos"],
  ["documento", "Documento"],
  ["nacimiento", "Fecha de nacimiento"],
  ["sexo", "Sexo"],
  ["procedencia", "Procedencia"],
  ["telefono", "Teléfono"],
  ["direccion", "Dirección"],
  ["profesion", "Profesión / ocupación"],
  ["familiar", "Familiar / acompañante"],
  ["parentesco", "Parentesco"],
  ["referenciaFamiliar", "Número de referencia"],
  ["telefonoFamiliar", "Teléfono del acompañante"],
  ["documentoFamiliar", "Documento del acompañante"],
];
export const tiposOrden = [
  ["medicamento", "Medicamento / receta"],
  ["servicio", "Servicio / procedimiento"],
  ["laboratorio", "Laboratorio"],
  ["imagenologia", "Imagenología"],
  ["internacion", "Internación"],
  ["cuidado", "Cuidado / indicación general"],
];

export function cantidadFacturableEmergencia(consumo: CuentaEmergencia['consumos'][number], ahora = Date.now()): number {
  if (!consumo.porHora) return consumo.cantidad;
  let ms = Math.max(0, consumo.tiempoAcumuladoMs ?? 0);
  if (!consumo.fin) ms += Math.max(0, ahora - Date.parse(consumo.inicio));
  else if (consumo.tiempoAcumuladoMs === undefined) ms = Math.max(0, Date.parse(consumo.fin) - Date.parse(consumo.inicio));
  return consumo.cobroHorasEnteras ? Math.max(1, Math.ceil(ms / 3_600_000)) : Math.max(0.5, Math.ceil(ms / 1_800_000) * 0.5);
}
export function importeConsumoEmergencia(consumo: CuentaEmergencia['consumos'][number], ahora = Date.now()): number {
  return Math.round(consumo.precio * cantidadFacturableEmergencia(consumo, ahora) * 100) / 100;
}
