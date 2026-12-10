import type { OrdenEmergencia } from './emergenciasApi.ts';
import { ordenarPorFecha } from '../internacion/epicrisisEstructura.ts';

const tipos: Record<string, string> = {
  medicamento: 'Medicamento / receta',
  servicio: 'Servicio / procedimiento',
  laboratorio: 'Laboratorio',
  imagenologia: 'Imagenología',
  internacion: 'Internación',
  cuidado: 'Cuidado / indicación general',
};
const estados: Record<OrdenEmergencia['estado'], string> = {
  pendiente: 'Pendiente de aplicación',
  en_curso: 'Servicio en curso',
  aplicada: 'Aplicación registrada',
  cancelada: 'Suspendida',
};

export function tratamientoEpicrisisEmergencia(ordenes: readonly OrdenEmergencia[]): string[] {
  return ordenarPorFecha(ordenes.filter(orden =>
    !['laboratorio', 'imagenologia'].includes(orden.areaDestino || orden.tipo),
  )).map(orden => [
    orden.fecha ? new Date(orden.fecha).toLocaleString('es-BO') : '',
    tipos[orden.tipo] || 'Orden médica',
    orden.tipo === 'cuidado' ? orden.indicaciones || orden.titulo : orden.titulo,
    orden.tipo !== 'cuidado' && orden.indicaciones ? `Indicaciones: ${orden.indicaciones}` : '',
    orden.dosis ? `Dosis: ${orden.dosis}` : '',
    orden.via ? `Vía: ${orden.via}` : '',
    orden.frecuencia ? `Frecuencia: ${orden.frecuencia}` : '',
    orden.duracion ? `Duración: ${orden.duracion}` : '',
    `Estado: ${estados[orden.estado]}`,
  ].filter(Boolean).join(' · '));
}
