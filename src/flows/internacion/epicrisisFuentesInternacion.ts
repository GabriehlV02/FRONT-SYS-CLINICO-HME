import { leerSignosInternacion, type RegistroInternacion, type TomaSignosInternacion } from './registroInternaciones';
import { leerSolicitudesLaboratorio } from '../laboratorio/almacenLaboratorio';
import { ordenarPorFecha, textoEstudios } from './epicrisisEstructura';

export type OrdenEpicrisisInternacion = { pacienteId: string; tipo: string; detalle: string; fecha: string };

function leerDelEpisodio<T extends { pacienteId: string }>(clave: string, id: string): T[] {
  const datos: unknown = JSON.parse(localStorage.getItem(clave) || '[]');
  if (!Array.isArray(datos)) throw new Error('No se pudieron leer los registros clínicos del episodio.');
  return datos.filter((item): item is T => item && item.pacienteId === id);
}

function textoSignos(toma?: TomaSignosInternacion) {
  if (!toma) return '';
  return `${toma.fecha} ${toma.hora}\nPA: ${toma.presionSistolica}/${toma.presionDiastolica} mmHg · FC: ${toma.frecuenciaCardiaca} lpm · FR: ${toma.frecuenciaRespiratoria} rpm · T: ${toma.temperatura} °C · SpO2: ${toma.saturacion}%${toma.observacion ? `\n${toma.observacion}` : ''}`;
}

export function fuentesEpicrisisInternacion(paciente: RegistroInternacion, ordenesActuales: OrdenEpicrisisInternacion[] = []) {
  const signos = leerSignosInternacion(paciente.id);
  const diagnosticos = ordenarPorFecha(leerDelEpisodio<{pacienteId:string;diagnostico:string;fecha:string}>('hme:internacion:diagnosticos-medico-visitante:v1', paciente.id));
  const ordenes = ordenarPorFecha([...leerDelEpisodio<OrdenEpicrisisInternacion>('hme:internacion:ordenes-medico-visitante:v1', paciente.id), ...ordenesActuales.filter(o=>o.pacienteId===paciente.id)]);
  const laboratorios = ordenarPorFecha(leerSolicitudesLaboratorio().filter(s => s.consultaId === `internacion-${paciente.id}` && s.estado !== 'anulado'));
  const resultados = laboratorios.map(s => ({
    tipo: 'laboratorio', fecha: s.fecha,
    detalle: s.estudios.map(e=>`${e.nombre}: ${e.resultados.filter(r=>r.valor).map(r=>`${r.parametro}: ${r.valor} ${r.unidad}`).join('; ') || 'Resultado pendiente'}`).join('\n'),
  }));
  // Las solicitudes con resultados sustituyen el listado de solicitudes de laboratorio.
  const estudios = textoEstudios([...ordenes.filter(o=>!resultados.length||o.tipo!=='laboratorio'), ...resultados]);
  return {
    examenIngreso: paciente.datosPaciente?.examenGeneral || paciente.datosPaciente?.examenFisico || '',
    signosIngreso: textoSignos(signos[0]), signosEgreso: textoSignos(signos.at(-1)),
    diagnosticosIngreso: paciente.motivo || '',
    diagnosticosEgreso: [...new Set(diagnosticos.map(d=>d.diagnostico).filter(Boolean))].join('\n'),
    estudios,
    tratamiento: ordenes.map(o=>`${o.fecha}: ${o.detalle}`).join('\n'),
  };
}
