import { estructuraEpicrisis } from './epicrisisEstructura';
export const seccionesEpicrisis = estructuraEpicrisis;

export type EpicrisisInternacion = Record<typeof seccionesEpicrisis[number]["id"], string> & {
  localidad: string; provincia: string; departamento: string;
  signosIngreso: string; signosEgreso: string; controles: string; signosAlarma: string; observacionesImagenologia: string;
  horaIngreso: string; horaEgreso: string;
  fechaIngreso: string; fechaEgreso: string; servicioEgreso: string;
  fechaDocumento: string; horaDocumento: string; medico: string; matricula: string;
};
type EpicrisisGuardada = { internacionId: string; ci: string; datos: EpicrisisInternacion; guardadaEn: string };
const clave = (id: string) => `hme:internacion:epicrisis:v1:${encodeURIComponent(id)}`;

export function cargarEpicrisis(id: string, ci: string): EpicrisisGuardada | null {
  const texto = window.localStorage.getItem(clave(id));
  if (!texto) return null;
  const registro = JSON.parse(texto) as EpicrisisGuardada;
  if (registro.internacionId !== id || registro.ci !== ci || !registro.datos || typeof registro.datos !== "object") {
    throw new Error("La epicrisis guardada no corresponde a esta internación y documento.");
  }
  return registro;
}

export function guardarEpicrisis(id: string, ci: string, datos: EpicrisisInternacion): EpicrisisGuardada {
  const registro = { internacionId: id, ci, datos, guardadaEn: new Date().toISOString() };
  window.localStorage.setItem(clave(id), JSON.stringify(registro));
  return registro;
}
