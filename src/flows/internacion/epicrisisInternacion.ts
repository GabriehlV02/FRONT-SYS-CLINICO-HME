export const seccionesEpicrisis = [
  { id: "resumenClinico", titulo: "Resumen del examen clínico", ayuda: "Motivo del ingreso, antecedentes relevantes y cuadro clínico inicial." },
  { id: "examenIngreso", titulo: "Examen físico de ingreso", ayuda: "Estado general y hallazgos del examen al ingresar." },
  { id: "signosIngreso", titulo: "Signos vitales de ingreso", ayuda: "Presión arterial, frecuencia cardíaca y respiratoria, temperatura y saturación, con sus unidades." },
  { id: "examenEgreso", titulo: "Examen físico de egreso", ayuda: "Estado general, hallazgos y condición del paciente al egreso." },
  { id: "signosEgreso", titulo: "Signos vitales de egreso", ayuda: "Registra las mediciones al egreso y sus unidades." },
  { id: "estudios", titulo: "Estudios complementarios", ayuda: "Laboratorios, imágenes y otros estudios relevantes, con fecha y resultados." },
  { id: "diagnosticosIngreso", titulo: "Diagnósticos de ingreso", ayuda: "Diagnósticos establecidos al ingreso. Puedes escribir uno por línea e incluir su código." },
  { id: "evolucion", titulo: "Evolución hospitalaria", ayuda: "Curso clínico, respuesta al tratamiento, procedimientos, interconsultas y complicaciones." },
  { id: "diagnosticosEgreso", titulo: "Diagnósticos de egreso", ayuda: "Diagnóstico principal y diagnósticos secundarios al egreso, con sus códigos si corresponde." },
  { id: "tratamiento", titulo: "Tratamiento médico durante la internación", ayuda: "Medicamentos, dosis, vías, frecuencias, duración y procedimientos realizados." },
  { id: "tratamientoAlta", titulo: "Tratamiento al alta", ayuda: "Indicaciones y medicamentos al alta: dosis, vía, frecuencia y duración." },
  { id: "controles", titulo: "Controles y recomendaciones", ayuda: "Próximos controles, estudios pendientes, cuidados y recomendaciones para el paciente." },
  { id: "signosAlarma", titulo: "Signos de alarma", ayuda: "Situaciones ante las que el paciente debe acudir a evaluación." },
] as const;

export type EpicrisisInternacion = Record<typeof seccionesEpicrisis[number]["id"], string> & {
  localidad: string; provincia: string; departamento: string;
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
