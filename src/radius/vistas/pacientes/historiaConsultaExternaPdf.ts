import { jsPDF } from 'jspdf';
import autoTable, { type RowInput, type CellInput } from 'jspdf-autotable';
import type { HojaClinicaPdf, SeccionHojaClinica } from './documentosClinicos';

/** Formato de consulta externa con distribución tabular y límite explícito de dos hojas. */
export async function crearHistoriaConsultaExternaPdf(datos:HojaClinicaPdf):Promise<Blob>{
  const imagen=new Image();await new Promise<void>((resolve,reject)=>{imagen.onload=()=>resolve();imagen.onerror=()=>reject(Error('No se pudo cargar el logo institucional.'));imagen.src='/logo-hospital-reportes.png';});
  const canvas=document.createElement('canvas');canvas.width=imagen.naturalWidth;canvas.height=imagen.naturalHeight;const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar el logo.');ctx.drawImage(imagen,0,0);const logo=canvas.toDataURL('image/png');
  const campos=datos.consultaExterna?.identificacion||{};
  const contenido=(titulo:string)=>{const secciones=datos.secciones.filter(s=>s.titulo===titulo);return secciones.flatMap(s=>(Array.isArray(s.contenido)?s.contenido:[s.contenido]).filter(v=>v.trim())).join('\n')||'Sin registrar';};
  const lista=(s:SeccionHojaClinica|undefined)=>s?(Array.isArray(s.contenido)?s.contenido:[s.contenido]).filter(v=>v.trim()):[];
  const formatear=(f:string)=>{const m=f.match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/);return m?`${m[3]}/${m[2]}/${m[1]}${m[4].replace('T',' ')}`:f;};
  for(const fuente of [8.5,8,7.5]){
    const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});const margen=11,ancho=188;let y=34;
    const encabezado=()=>{pdf.setFillColor(24,59,105);pdf.rect(0,0,210,2,'F');const escala=Math.min(39/imagen.naturalWidth,15/imagen.naturalHeight);pdf.addImage(logo,'PNG',margen,6,imagen.naturalWidth*escala,imagen.naturalHeight*escala);pdf.setFont('helvetica','bold');pdf.setFontSize(12);pdf.setTextColor(24,59,105);pdf.text('HISTORIA CLÍNICA DE CONSULTA EXTERNA',199,12,{align:'right'});pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.setTextColor(82,104,125);pdf.text(pdf.splitTextToSize(datos.servicio,135),199,17,{align:'right'});pdf.setDrawColor(24,59,105);pdf.setLineWidth(.45);pdf.line(margen,24,199,24);pdf.setFontSize(6.5);pdf.text(`Paciente: ${datos.paciente} · CI ${datos.ci}`,margen,29);};
    encabezado();
    const tabla=(titulo:string,filas:RowInput[],columnas?:Record<number,{cellWidth?:number}>)=>{
      autoTable(pdf,{startY:y,margin:{top:34,bottom:18,left:margen,right:margen},tableWidth:ancho,theme:'grid',head:[[{content:titulo,colSpan:4}]],body:filas,styles:{font:'helvetica',fontSize:fuente,textColor:[40,61,80],lineColor:[207,219,231],lineWidth:.15,cellPadding:fuente===8.5?2:1.6,overflow:'linebreak',valign:'top'},headStyles:{fillColor:[234,240,247],textColor:[24,59,105],fontStyle:'bold',fontSize:fuente+.1,cellPadding:1.9},columnStyles:columnas||{0:{cellWidth:47},1:{cellWidth:47},2:{cellWidth:47},3:{cellWidth:47}},rowPageBreak:'auto',showHead:'everyPage',didDrawPage:()=>{encabezado();}});
      y=(pdf as jsPDF & {lastAutoTable:{finalY:number}}).lastAutoTable.finalY+3;
    };
    const texto=(etiqueta:string,valor:string):RowInput=>[{content:etiqueta,styles:{fontStyle:'bold',fillColor:[248,250,253]}},{content:valor||'Sin registrar',colSpan:3}];
    const celda=(etiqueta:string,valor:string):CellInput=>({content:`${etiqueta}\n${valor||'Sin registrar'}`});
    tabla('01 · DATOS DE LA ATENCIÓN',[[celda('FECHA Y HORA DE CONSULTA',formatear(datos.fecha)),celda('CIERRE DE CONSULTA',formatear(datos.consultaExterna?.fechaCierre||'')),celda('HISTORIA CLÍNICA',datos.historiaClinica||''),celda('MÉDICO TRATANTE',contenido('Médico tratante'))]]);
    const nacimiento=campos['Fecha de nacimiento']?formatear(campos['Fecha de nacimiento']):'';
    tabla('02 · IDENTIFICACIÓN DEL PACIENTE',[
      [{content:`Nombres y apellidos: ${datos.paciente}`,colSpan:2},{content:`Documento: ${datos.ci}${campos['Complemento CI']?' '+campos['Complemento CI']:''}${campos['Expedido en']?' · '+campos['Expedido en']:''}`,colSpan:2}],
      [celda('FECHA DE NACIMIENTO',nacimiento),celda('EDAD',campos.Edad),celda('SEXO',campos.Sexo),celda('TELÉFONO',campos.Teléfono)],
      [{content:`Dirección: ${campos.Dirección||'Sin registrar'}`,colSpan:2},celda('CIUDAD / LOCALIDAD',campos.Ciudad),celda('DEPARTAMENTO / PAÍS',[campos.Departamento,campos.País].filter(Boolean).join(' / '))],
      [{content:`Responsable: ${campos.Responsable||'Sin registrar'}`,colSpan:2},celda('PARENTESCO',campos.Parentesco),celda('TELÉFONO DEL RESPONSABLE',campos['Teléfono del responsable'])],
    ]);
    tabla('03 · ANAMNESIS',[texto('Motivo de consulta',contenido('Motivo de consulta')),texto('Enfermedad actual',contenido('Enfermedad actual'))]);
    const antecedentes=contenido('Antecedentes');
    tabla('04 · ANTECEDENTES',[texto('Antecedentes registrados',antecedentes)]);
    const vitales=lista(datos.secciones.find(s=>s.titulo==='Signos vitales'));const filasVitales:RowInput[]=[];
    for(let i=0;i<vitales.length;i+=4){const fila:CellInput[]=vitales.slice(i,i+4).map(v=>{const p=v.indexOf(':');return celda(p<0?'Signo vital':v.slice(0,p),p<0?v:v.slice(p+1).trim());});while(fila.length<4)fila.push('');filasVitales.push(fila);}
    tabla('05 · EXAMEN FÍSICO Y SIGNOS VITALES',[texto('Examen físico general',contenido('Examen físico')),...(filasVitales.length?filasVitales:[texto('Signos vitales','Sin registrar')])]);
    const revision=lista(datos.secciones.find(s=>s.titulo==='Revisión por sistemas'));const filasRevision:RowInput[]=[];
    for(let i=0;i<revision.length;i+=2){const fila:CellInput[]=revision.slice(i,i+2).map(v=>({content:v,colSpan:2}));if(fila.length===1)fila.push({content:'',colSpan:2});filasRevision.push(fila);}
    tabla('06 · REVISIÓN POR SISTEMAS',filasRevision.length?filasRevision:[texto('Evaluación por sistemas','Sin registrar')]);
    tabla('07 · DIAGNÓSTICOS Y PLAN',[texto('Diagnósticos / conducta',contenido('Diagnósticos y plan')),texto('Órdenes e indicaciones',contenido('Órdenes médicas')),texto('Evolución / notas',contenido('Notas médicas'))]);
    const conocidos=new Set(['Médico tratante','Motivo de consulta','Enfermedad actual','Antecedentes','Examen físico','Signos vitales','Revisión por sistemas','Diagnósticos y plan','Órdenes médicas','Notas médicas']);
    const extras=datos.secciones.filter(s=>!conocidos.has(s.titulo));if(extras.length)tabla('08 · INFORMACIÓN COMPLEMENTARIA',extras.map(s=>texto(s.titulo,lista(s).join('\n'))));
    const total=pdf.getNumberOfPages();if(total>2)continue;
    for(let p=1;p<=total;p++){pdf.setPage(p);pdf.setDrawColor(185,202,219);pdf.setLineWidth(.2);pdf.line(margen,282,199,282);pdf.setFont('helvetica','normal');pdf.setFontSize(6.5);pdf.setTextColor(87,107,128);pdf.text(`HISTORIA CLÍNICA · ${datos.historiaClinica||datos.ci}`,margen,287);pdf.text(`Página ${p} de ${total}`,199,287,{align:'right'});if(p===total){pdf.setFontSize(6.5);pdf.text('Médico responsable y firma: ______________________________________',margen,278);}}
    pdf.setProperties({title:`Historia clínica de consulta externa - ${datos.paciente}`});return pdf.output('blob');
  }
  throw Error('La historia clínica supera dos hojas incluso con el formato compacto. Revisa la extensión de los textos para generar el documento sin recortar información. Los datos de la atención se conservan.');
}
