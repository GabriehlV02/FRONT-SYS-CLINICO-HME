import { jsPDF } from 'jspdf';
export type ComplementosConsulta = { paciente:string; ci:string; fecha:string; medico:string; receta:string[]; laboratorio:string[]; imagenologia:string[]; sinClasificar:string[] };

export async function crearPdfDocumentosConsulta(historia:Blob, datos:ComplementosConsulta):Promise<Blob>{
  const imagen=new Image();
  await new Promise<void>((resolve,reject)=>{imagen.onload=()=>resolve();imagen.onerror=()=>reject(Error('No se pudo cargar el logo institucional.'));imagen.src='/logo-hospital-reportes.png';});
  const canvas=document.createElement('canvas');canvas.width=imagen.naturalWidth;canvas.height=imagen.naturalHeight;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar el logo.');ctx.drawImage(imagen,0,0);const logo=canvas.toDataURL('image/png');
  const crearMediaCarta=(titulo:string,secciones:{titulo:string;lineas:string[]}[])=>{
    const pdf=new jsPDF({unit:'mm',format:[139.7,215.9],orientation:'portrait'});const margen=10,ancho=119.7;let y=0;
    const encabezado=()=>{
      pdf.setFillColor(24,59,105);pdf.rect(0,0,139.7,2,'F');
      const escala=Math.min(42/imagen.naturalWidth,17/imagen.naturalHeight);
      pdf.addImage(logo,'PNG',margen,9,imagen.naturalWidth*escala,imagen.naturalHeight*escala);
      pdf.setFont('helvetica','bold');pdf.setFontSize(7);pdf.setTextColor(105,123,144);pdf.text('CONSULTA AMBULATORIA',margen,34);
      pdf.setFontSize(14);pdf.setTextColor(24,59,105);pdf.text(titulo,margen,41);pdf.setDrawColor(24,59,105);pdf.setLineWidth(.5);pdf.line(margen,45,129.7,45);
      y=52;
      const campo=(etiqueta:string,valor:string)=>{pdf.setFont('helvetica','bold');pdf.setFontSize(6.5);pdf.setTextColor(103,125,148);pdf.text(etiqueta,margen,y);y+=4;pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(39,65,88);const lineas=pdf.splitTextToSize(valor||'Sin registrar',ancho) as string[];pdf.text(lineas,margen,y);y+=lineas.length*4+5;};
      campo('PACIENTE',datos.paciente);campo('CI / DOCUMENTO',datos.ci);campo('FECHA',datos.fecha);campo('MÉDICO',datos.medico);
      pdf.setDrawColor(211,222,232);pdf.setLineWidth(.2);pdf.line(margen,y-2,129.7,y-2);y+=4;
    };
    const espacio=(alto:number)=>{if(y+alto>185){pdf.addPage([139.7,215.9],'portrait');encabezado();}};
    encabezado();
    for(const seccion of secciones){espacio(15);pdf.setFillColor(237,242,248);pdf.roundedRect(margen,y-3,ancho,8,1,1,'F');pdf.setFont('helvetica','bold');pdf.setFontSize(9);pdf.setTextColor(24,59,105);pdf.text(seccion.titulo,margen+3,y+2);y+=12;
      for(const texto of seccion.lineas.length?seccion.lineas:['Sin registros.']){pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(42,65,87);const lineas=pdf.splitTextToSize(texto,ancho-4) as string[];for(const linea of lineas){espacio(5);pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.setTextColor(42,65,87);pdf.text(linea,margen+2,y);y+=4.4;}y+=4;}
      y+=3;
    }
    for(let p=1;p<=pdf.getNumberOfPages();p++){pdf.setPage(p);pdf.setDrawColor(123,143,164);pdf.line(67,197,129.7,197);pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.setTextColor(95,117,138);pdf.text('Firma y sello del médico',98,201,{align:'center'});pdf.setFontSize(6.5);pdf.text(`${p} / ${pdf.getNumberOfPages()}`,margen,205);}
    return pdf.output('arraybuffer');
  };
  const { PDFDocument, rgb } = await import('pdf-lib');
  const receta=await PDFDocument.load(crearMediaCarta('Receta médica',[{titulo:'Medicamentos e indicaciones',lineas:datos.receta}]));
  const ordenes=await PDFDocument.load(crearMediaCarta('Órdenes de estudios',[{titulo:'Laboratorio',lineas:datos.laboratorio},{titulo:'Imagenología',lineas:datos.imagenologia},...(datos.sinClasificar.length?[{titulo:'Órdenes por clasificar',lineas:datos.sinClasificar}]:[])]));
  const resultado=await PDFDocument.load(await historia.arrayBuffer());
  const cantidad=Math.max(receta.getPageCount(),ordenes.getPageCount());
  for(let i=0;i<cantidad;i++){
    const pagina=resultado.addPage([792,612]);
    if(i<receta.getPageCount()){const [hoja]=await resultado.embedPages([receta.getPage(i)]);pagina.drawPage(hoja,{x:0,y:0,width:396,height:612});}
    if(i<ordenes.getPageCount()){const [hoja]=await resultado.embedPages([ordenes.getPage(i)]);pagina.drawPage(hoja,{x:396,y:0,width:396,height:612});}
    pagina.drawLine({start:{x:396,y:20},end:{x:396,y:592},color:rgb(.76,.81,.87),thickness:.5,dashArray:[3,3]});
  }
  resultado.setTitle(`Documentos de consulta - ${datos.paciente}`);
  return new Blob([new Uint8Array(await resultado.save())],{type:'application/pdf'});
}
