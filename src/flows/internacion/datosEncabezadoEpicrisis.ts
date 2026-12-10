export type DatosEncabezadoEpicrisis = {
  paciente: string; edad: string; historiaClinica: string;
  departamento: string; localidad: string; fechaIngreso: string; fechaEgreso: string; servicio: string;
};

export function fechaHoraEncabezado(valor = '', hora = ''): string {
  if (!valor) return '';
  const iso = valor.replace(/^(\d{2})\/(\d{2})\/(\d{4})/, '$3-$2-$1');
  if (!iso.includes('T')) return hora ? `${iso.slice(0,10)}T${hora}` : iso.slice(0,10);
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(iso)) return iso.slice(0,16);
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const partes = new Intl.DateTimeFormat('en-CA', {timeZone:'America/La_Paz',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(fecha);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(p=>p.type===tipo)?.value||'';
  return `${parte('year')}-${parte('month')}-${parte('day')}T${parte('hour')}:${parte('minute')}`;
}

export function edadEncabezado(nacimiento = '', ingreso = ''): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(nacimiento) || !/^\d{4}-\d{2}-\d{2}/.test(ingreso)) return '';
  const n = nacimiento.slice(0,10), referencia=ingreso.slice(0,10);
  const edad = Number(referencia.slice(0,4))-Number(n.slice(0,4))-(referencia.slice(5)<n.slice(5)?1:0);
  return edad>=0 ? `${edad} ${edad===1?'año':'años'}` : '';
}
