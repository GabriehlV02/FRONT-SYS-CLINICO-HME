import { apiFetch } from '../../radius/api';
import { apiEmergencias, nombrePaciente, type CuentaEmergencia } from '../emergencias/emergenciasApi';
import { leerInternaciones, esPacienteUci } from '../internacion/registroInternaciones';
import { leerCronograma } from '../quirofano/cronogramaQuirofano';
import type { CitaConfirmada } from '../consultorio/AgendaAmbulatoriaView';

export type FilaHistorialServicio = { id: string; paciente: string; ci: string; medico: string; ubicacion: string; fecha: string; hora: string; estado: string; motivo: string };
export const serviciosHistorial = [
  { id: 'consulta', nombre: 'Consulta ambulatoria', fuente: 'Atenciones finalizadas · servidor' },
  { id: 'emergencias', nombre: 'Emergencias', fuente: 'Atenciones cerradas · servidor' },
  { id: 'internacion', nombre: 'Internación', fuente: 'Altas registradas en este navegador' },
  { id: 'uci', nombre: 'Terapia intensiva', fuente: 'Altas registradas en este navegador' },
  { id: 'quirofano', nombre: 'Quirófano', fuente: 'Programación pasada de este navegador; no confirma la realización de la cirugía' },
] as const;
export type ServicioHistorial = (typeof serviciosHistorial)[number];

function fechaHora(valor: string) {
  const fecha = new Date(valor);
  if (!Number.isFinite(fecha.getTime())) return { fecha: '', hora: '' };
  return { fecha: fecha.toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' }), hora: fecha.toLocaleTimeString('es-BO', { timeZone: 'America/La_Paz', hour: '2-digit', minute: '2-digit' }) };
}

export async function cargarHistorialServicio(servicio: ServicioHistorial): Promise<FilaHistorialServicio[]> {
  if (servicio.id === 'consulta') {
    const filas: FilaHistorialServicio[] = [];
    let ultima = 1;
    for (let pagina = 1; pagina <= ultima; pagina++) {
      const respuesta = await apiFetch(`/api/v1/citas/registro-atencion?page=${pagina}`);
      if (!respuesta.ok) throw new Error(respuesta.status === 403 ? 'No tienes permiso para consultar este historial.' : 'No se pudo consultar el historial.');
      const datos = await respuesta.json() as { data: (CitaConfirmada & { motivoConsulta?: string })[]; last_page: number };
      if (!Array.isArray(datos.data) || !Number.isInteger(datos.last_page) || datos.last_page < 1) throw new Error('El servidor devolvió un historial inválido.');
      ultima = datos.last_page;
      filas.push(...datos.data.filter(cita => !!cita.atencionFinalizadaEn).map(cita => ({ id: String(cita.id), paciente: cita.paciente, ci: cita.ci, medico: cita.doctor, ubicacion: cita.consultorio || '', fecha: cita.fecha, hora: cita.hora, estado: 'Finalizada', motivo: cita.motivoConsulta || '' })));
    }
    return filas;
  }
  if (servicio.id === 'emergencias') {
    const datos = await apiEmergencias<{ cuentas: CuentaEmergencia[] }>();
    if (!Array.isArray(datos.cuentas)) throw new Error('El servidor devolvió un historial inválido.');
    return datos.cuentas.filter(cuenta => !!cuenta.fin).map(cuenta => ({ id: cuenta.id, paciente: nombrePaciente(cuenta), ci: cuenta.identidad?.documento || '', medico: '', ubicacion: cuenta.cubiculo, ...fechaHora(cuenta.inicio), estado: 'Cerrada', motivo: cuenta.evaluaciones?.find(e => e.campos.motivoConsulta)?.campos.motivoConsulta || cuenta.cierre?.observacionEgreso || '' }));
  }
  if (servicio.id === 'quirofano') {
    return leerCronograma().filter(cirugia => new Date(`${cirugia.fecha}T${cirugia.hora || '00:00'}:00`) <= new Date()).map(cirugia => ({ id: cirugia.id, paciente: cirugia.paciente, ci: cirugia.ci, medico: cirugia.medico, ubicacion: cirugia.quirofano, fecha: cirugia.fecha, hora: cirugia.hora, estado: 'Programación pasada', motivo: cirugia.tipo }));
  }
  return leerInternaciones().filter(registro => registro.estado === 'alta' && esPacienteUci(registro) === (servicio.id === 'uci')).map(registro => ({ id: registro.id, paciente: registro.paciente, ci: registro.ci, medico: registro.medico, ubicacion: [registro.sala, registro.cama].filter(Boolean).join(' · '), fecha: registro.fechaIngreso || registro.fecha, hora: registro.horaIngreso || '', estado: 'Alta', motivo: registro.motivo || '' }));
}
