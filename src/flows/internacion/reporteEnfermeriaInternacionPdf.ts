import type { RegistroInternacion, EvolucionEnfermeriaInternacion, RegistroBalanceInternacion, TomaSignosInternacion } from './registroInternaciones';
import type { HojaReporteEmergencia } from '../emergencias/ExportarReporteEmergencia';

export type DatosReporteEnfermeria = {
  paciente: RegistroInternacion;
  evoluciones: EvolucionEnfermeriaInternacion[];
  signos: TomaSignosInternacion[];
  balance: RegistroBalanceInternacion[];
  campos: { id: string; etiqueta: string; unidad: string }[];
  servicio: string;
};
export function filtrarPeriodoReporte<T extends { fecha: string; hora?: string }>(registros: T[], desde: string, hasta: string): T[] {
  const inicio = new Date(desde).getTime(), fin = new Date(hasta).getTime() + 59999;
  if (!Number.isFinite(inicio) || !Number.isFinite(fin) || inicio > fin) throw new Error('Selecciona un rango válido de fecha y hora.');
  const instante = (r: T) => new Date(r.fecha.includes('T') ? r.fecha : `${r.fecha}T${r.hora || '00:00'}:00`).getTime();
  return registros.filter(r => { const t = instante(r); return Number.isFinite(t) && t >= inicio && t <= fin; }).sort((a,b) => instante(a)-instante(b));
}
export const esInsumoRegistrado = (r: EvolucionEnfermeriaInternacion) => /^(Insumo utilizado|Medicamento administrado):/i.test(r.texto.trim());
export async function crearReporteEnfermeriaInternacion(datos: DatosReporteEnfermeria, hojas: HojaReporteEmergencia[], desde: string, hasta: string): Promise<Blob> {
  if (!hojas.length) throw new Error('Selecciona al menos una hoja.');
  const evoluciones = filtrarPeriodoReporte(datos.evoluciones, desde, hasta);
  const signos = filtrarPeriodoReporte(datos.signos, desde, hasta);
  const balances = filtrarPeriodoReporte(datos.balance, desde, hasta);
  const insumos = evoluciones.filter(esInsumoRegistrado);
  const [{jsPDF}, {default:autoTable}] = await Promise.all([import('jspdf'),import('jspdf-autotable')]);
  const pdf = new jsPDF({unit:'mm',format:'a4'});
  let primera = true, logo: string | null = null;
  try { const r = await fetch('/logo-hospital-reportes.png'); if(r.ok) logo = await new Promise<string>((resolve,reject) => {const lector = new FileReader();lector.onload=()=>resolve(String(lector.result));lector.onerror=reject;void r.blob().then(blob=>lector.readAsDataURL(blob),reject);}); } catch { /* Text header remains available. */ }
  const titulos: Record<HojaReporteEmergencia,string> = {signos:'Signos vitales',balance:'Balance hídrico',tratamiento:'Medicación e insumos',enfermeria:'Evoluciones de enfermería'};
  const fecha = (valor: string) => new Date(valor).toLocaleString('es-BO',{dateStyle:'short',timeStyle:'short'});
  const cabecera = (titulo: string) => {
    pdf.setFillColor(18,56,98);pdf.rect(0,0,210,2,'F');
    if(logo) pdf.addImage(logo,'PNG',12,7,43,16);
    else {pdf.setFontSize(10);pdf.setTextColor(18,56,98);pdf.text('HOSPITAL MARÍA ESPERANZA',12,16);}
    pdf.setFont('helvetica','bold');pdf.setFontSize(14);pdf.setTextColor(18,56,98);pdf.text(titulo,62,14);
    pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.text(`Enfermería · ${datos.servicio}`,62,21);
    pdf.setDrawColor(196,218,233);pdf.line(12,28,198,28);
    pdf.setFontSize(9);pdf.setFont('helvetica','bold');pdf.text(pdf.splitTextToSize(datos.paciente.paciente,124),12,34);
    pdf.setFont('helvetica','normal');pdf.setFontSize(8);pdf.text(`CI: ${datos.paciente.ci || 'Sin documento'}`,145,34);
    pdf.text(`Sala ${datos.paciente.sala || '—'} · Cama ${datos.paciente.cama || '—'}`,12,43);
    pdf.text(`${fecha(desde)} — ${fecha(hasta)}`,198,43,{align:'right'});
  };
  const tabla = (titulo: string, head: string[][], body: (string|number)[][]) => autoTable(pdf, {startY:49,head,body:body.length?body:[['Sin registros en el período seleccionado.']],theme:'grid',margin:{top:49,left:12,right:12,bottom:20},styles:{font:'helvetica',fontSize:8,cellPadding:3,textColor:[39,72,98],lineColor:[213,230,241],lineWidth:.15,overflow:'linebreak'},headStyles:{fillColor:[25,70,108],textColor:255,fontStyle:'bold'},alternateRowStyles:{fillColor:[246,250,253]},didDrawPage:()=>cabecera(titulo)});
  for(const hoja of ['signos','balance','tratamiento','enfermeria'] as const) {
    if(!hojas.includes(hoja))continue;
    if(!primera)pdf.addPage();primera=false;
    const titulo=titulos[hoja];cabecera(titulo);
    if(hoja==='signos') {
      if(!signos.length)tabla(titulo,[['Registro']],[]);
      else autoTable(pdf,{startY:49,head:[['Signo vital',...signos.map(r=>`${r.fecha.split('-').reverse().join('/')}\n${r.hora}`)]],body:datos.campos.map(c=>[`${c.etiqueta}${c.unidad?' ('+c.unidad+')':''}`,...signos.map(r=>{const valor=r.valores?.[c.id]??(r as unknown as Record<string,unknown>)[c.id];return valor===undefined||valor===''?'—':String(valor);})]),horizontalPageBreak:true,horizontalPageBreakRepeat:0,margin:{top:49,left:12,right:12,bottom:20},styles:{fontSize:7,cellPadding:2.5,textColor:[39,72,98],lineColor:[213,230,241],lineWidth:.15},headStyles:{fillColor:[25,70,108],textColor:255},columnStyles:{0:{cellWidth:40}},didDrawPage:()=>cabecera(titulo)});
    } else if(hoja==='balance') {
      tabla(titulo,[['Fecha / hora','Movimiento','Detalle','Volumen (ml)','Anotación']],balances.map(r=>[`${r.fecha.split('-').reverse().join('/')} ${r.hora}`,r.tipo==='ingreso'?'Ingreso':'Egreso',r.detalle,r.volumen,r.anotacion||'—']));
      const ingreso=balances.filter(r=>r.tipo==='ingreso').reduce((n,r)=>n+r.volumen,0),egreso=balances.filter(r=>r.tipo==='egreso').reduce((n,r)=>n+r.volumen,0);
      autoTable(pdf,{head:[['Ingresos (ml)','Egresos (ml)','Balance neto (ml)']],body:[[ingreso,egreso,ingreso-egreso]],margin:{left:12,right:12,top:49,bottom:20},styles:{fontSize:9,cellPadding:3},headStyles:{fillColor:[25,70,108]},didDrawPage:()=>cabecera(titulo)});
    } else if(hoja==='tratamiento') tabla(titulo,[['Fecha / hora','Registro de aplicación']],insumos.map(r=>[`${r.fecha.split('-').reverse().join('/')} ${r.hora}`,r.texto]));
    else tabla(titulo,[['Fecha / hora','Evolución']],evoluciones.map(r=>[`${r.fecha.split('-').reverse().join('/')} ${r.hora}`,r.texto]));
  }
  const paginas=pdf.getNumberOfPages();for(let i=1;i<=paginas;i++){pdf.setPage(i);pdf.setFontSize(7);pdf.setTextColor(103,128,147);pdf.text(`${datos.servicio} · Registro de enfermería`,12,289);pdf.text(`Página ${i} de ${paginas}`,198,289,{align:'right'});}
  return pdf.output('blob');
}
