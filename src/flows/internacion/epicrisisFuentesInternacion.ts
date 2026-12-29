import { leerSignosInternacion, type RegistroInternacion, type TomaSignosInternacion } from './registroInternaciones';
import { leerSolicitudesLaboratorio } from '../laboratorio/almacenLaboratorio';
import { ordenarPorFecha, textoEstudios } from './epicrisisEstructura';

export type OrdenEpicrisisInternacion = { id?:number|string; pacienteId: string; tipo: string; detalle: string; fecha: string; activa?: boolean; historial?: { activa: boolean; fecha: string; motivo: string }[] };

function leerDelEpisodio<T extends { pacienteId: string }>(clave: string, id: string): T[] {
  const datos: unknown = JSON.parse(localStorage.getItem(clave) || '[]');
  if (!Array.isArray(datos)) throw new Error('No se pudieron leer los registros clínicos del episodio.');
  return datos.filter((item): item is T => item && item.pacienteId === id);
}

export function textoSignos(toma?: TomaSignosInternacion) {
  if (!toma) return '';
  return `${toma.fecha} ${toma.hora}\nPA: ${toma.presionSistolica}/${toma.presionDiastolica} mmHg · FC: ${toma.frecuenciaCardiaca} lpm · FR: ${toma.frecuenciaRespiratoria} rpm · T: ${toma.temperatura} °C · SpO2: ${toma.saturacion}%${toma.observacion ? `\n${toma.observacion}` : ''}`;
}

export function fuentesEpicrisisInternacion(paciente: RegistroInternacion, ordenesActuales: OrdenEpicrisisInternacion[] = []) {
  const signos = leerSignosInternacion(paciente.id);
  const diagnosticos = ordenarPorFecha(leerDelEpisodio<{pacienteId:string;diagnostico:string;fecha:string}>('hme:internacion:diagnosticos-medico-visitante:v1', paciente.id));
  const ordenes = ordenesTratamiento(paciente.id, ordenesActuales);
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
    tratamiento: ordenes.map(o=>`${o.fecha}: ${o.detalle}${o.activa === undefined ? '' : ` [${o.activa ? 'ACTIVA' : 'INACTIVA'}]`}${o.historial?.slice(1).map(c=>`\n  ${new Date(c.fecha).toLocaleString('es-BO')}: ${c.activa ? 'Reactivada' : 'Inactivada'} · ${c.motivo}`).join('') || ''}`).join('\n'),
  };
}

export function estudiosInternacion(id:string, actuales:OrdenEpicrisisInternacion[]) {
  const visitantes=leerDelEpisodio<OrdenEpicrisisInternacion>('hme:internacion:ordenes-medico-visitante:v1',id);
  const ordenes=[...visitantes,...actuales.filter(o=>o.pacienteId===id)].map(o=>({
    id:String(o.id ?? JSON.stringify([o.fecha,o.tipo,o.detalle])),tipo:o.tipo,fecha:o.fecha,nombre:o.detalle,
  }));
  const solicitudes=leerSolicitudesLaboratorio().filter(s=>s.consultaId===`internacion-${id}` && s.estado!=='anulado');
  return [...ordenes,...solicitudes.flatMap(s=>s.estudios.map(e=>({
    id:`lab:${s.id}:${e.id}`,tipo:'laboratorio',fecha:s.fecha,nombre:e.nombre,
    resultado:e.resultados.filter(r=>r.valor).map(r=>`${r.parametro}: ${r.valor} ${r.unidad || ''}`.trim()).join('; '),
  })))];
}
export function ordenesTratamiento(id:string, ordenesActuales:OrdenEpicrisisInternacion[]) {
  return ordenarPorFecha([...leerDelEpisodio<OrdenEpicrisisInternacion>('hme:internacion:ordenes-medico-visitante:v1', id), ...ordenesActuales.filter(o=>o.pacienteId===id)]);
}
