import { TablaEvolucionSignos } from "../emergencias/TablaEvolucionSignos";
import type { CampoGrafica } from "../emergencias/datosGraficaSigno";
import type { TomaSignosInternacion } from "./registroInternaciones";

const campos = [["temperatura", "Temperatura", "°C"], ["glicemia", "Glicemia capilar", "mg/dL"], ["frecuenciaCardiaca", "Frecuencia cardíaca", "P/min"], ["frecuenciaRespiratoria", "Frecuencia respiratoria", "Res/min"], ["presionSistolica", "Presión sistólica", "mmHg"], ["presionDiastolica", "Presión diastólica", "mmHg"], ["saturacion", "Saturación ambiente", "%"], ["oxigeno", "Oxígeno", "L"], ["saturacionOxigeno", "Saturación con oxígeno", "%"], ["peso", "Peso", "kg"], ["estatura", "Estatura", "cm"], ["imc", "IMC", "kg/m²"]] as const;
const camposRegistroSignos = campos.map(([id, etiqueta, unidad]) => ({ id, etiqueta, unidad }));

export function camposHistorialSignos(configurados: readonly (CampoGrafica & { unidad: string })[]) {
  return [...new Map([...camposRegistroSignos, ...configurados].map(campo => [campo.id, campo])).values()];
}

export function EvolucionSignosInternacion({ nacimiento, campos, signos }: {
  nacimiento: string;
  campos: readonly CampoGrafica[];
  signos: TomaSignosInternacion[];
}) {
  const camposEvolucion = campos.filter(campo => campo.id !== "estatura" || signos.some(toma => toma.valores?.estatura));
  return (
    <TablaEvolucionSignos
      nacimiento={nacimiento} campos={camposEvolucion}
      mediciones={signos.map((toma) => ({
        id: toma.id,
        fecha: toma.fecha + "T" + toma.hora,
        observacion: toma.observacion,
        valores: toma.valores ?? {
          temperatura: toma.temperatura,
          frecuenciaCardiaca: toma.frecuenciaCardiaca,
          frecuenciaRespiratoria: toma.frecuenciaRespiratoria,
          saturacion: toma.saturacion,
          presionSistolica: toma.presionSistolica,
          presionDiastolica: toma.presionDiastolica,
        },
      }))}
    />
  );
}
