import { jsPDF } from 'jspdf';
import type { HojaClinicaPdf, SeccionHojaClinica } from './documentosClinicos';

/** Hoja ambulatoria compacta; pagina el texto extenso sin omitir información. */
export async function crearHojaClinicaCompacta(datos:HojaClinicaPdf):Promise<Blob>{
  const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
  const margen=12,ancho=186,limite=269;let y=0;
  const imagen=new Image();await new Promise<void>((resolve,reject)=>{imagen.onload=()=>resolve();imagen.onerror=()=>reject(Error('No se pudo cargar el logo institucional.'));imagen.src='/logo-hospital-reportes.png';});
  const canvas=document.createElement('canvas');canvas.width=imagen.naturalWidth;canvas.height=imagen.naturalHeight;const ctx=canvas.getContext('2d');if(!ctx)throw Error('No se pudo preparar el logo.');ctx.drawImage(imagen,0,0);const logo=canvas.toDataURL('image/png');
  const medico=datos.secciones.find(s=>s.titulo==='Médico tratante')?.contenido||'';
  const texto=(valor:string,tamano=8.3,negrita=false)=>{pdf.setFont('helvetica',negrita?'bold':'normal');pdf.setFontSize(tamano);pdf.setTextColor(38,59,79);return valor;};
  const lineas=(valor:string,anchoCelda:number,tamano=8.3)=>{texto('',tamano);return pdf.splitTextToSize(valor,anchoCelda) as string[];};
  const valores=(s:SeccionHojaClinica)=>(Array.isArray(s.contenido)?s.contenido:[s.contenido]).map(v=>v.trim()).filter(Boolean);
  const encabezado=()=>{
    pdf.setFillColor(24,59,105);pdf.rect(0,0,210,2,'F');const escala=Math.min(43/imagen.naturalWidth,15/imagen.naturalHeight);pdf.addImage(logo,'PNG',margen,7,imagen.naturalWidth*escala,imagen.naturalHeight*escala);
    texto('',13,true);pdf.setTextColor(24,59,105);const titulo=lineas(datos.titulo,ancho-51,12);texto('',12,true);pdf.text(titulo,margen+51,11);texto('',7);const servicio=lineas(datos.servicio,ancho-51,7);pdf.text(servicio,margen+51,12+titulo.length*4.5);y=Math.max(25,15+titulo.length*4.5+servicio.length*3.2);
    pdf.setDrawColor(24,59,105);pdf.setLineWidth(.45);pdf.line(margen,y,198,y);y+=4;
    const celdas=[['PACIENTE',datos.paciente],['CI / HISTORIA',`${datos.ci} · ${datos.historiaClinica||'Sin registrar'}`],['FECHA Y HORA',datos.fecha],['MÉDICO TRATANTE',Array.isArray(medico)?medico.join(' · '):medico||'Sin registrar']];
    for(let i=0;i<celdas.length;i+=2){const par=celdas.slice(i,i+2).map(([k,v])=>({k,lineas:lineas(v,ancho/2-8,8.2)}));const alto=Math.max(11,...par.map(p=>7+p.lineas.length*3.5));par.forEach((c,j)=>{const x=margen+j*ancho/2;pdf.setFillColor(246,248,251);pdf.setDrawColor(215,225,235);pdf.setLineWidth(.2);pdf.rect(x,y,ancho/2,alto,'FD');texto('',6.2,true);pdf.setTextColor(101,121,141);pdf.text(c.k,x+3,y+3.4);texto('',8.2);pdf.text(c.lineas,x+3,y+7.3);});y+=alto;}
    y+=5;
  };
  const nueva=()=>{pdf.addPage();encabezado();};
  const espacio=(altura:number)=>{if(y+altura>limite)nueva();};
  const titulo=(nombre:string,x=margen,w=ancho)=>{pdf.setFillColor(235,240,247);pdf.roundedRect(x,y,w,6,1,1,'F');texto('',8.3,true);pdf.setTextColor(24,59,105);pdf.text(nombre,x+3,y+4.2);};
  const bloque=(s:SeccionHojaClinica)=>{const contenido=(valores(s).length?valores(s):['Sin registrar']).flatMap(v=>lineas(v,ancho-6));espacio(14);titulo(s.titulo);y+=10;for(const l of contenido){if(y+3.8>limite){nueva();titulo(`${s.titulo} (continuación)`);y+=10;}texto('');if(l==='Sin registrar')pdf.setTextColor(121,136,151);pdf.text(l,margen+3,y);y+=3.8;}y+=3;};
  const tabla=(s:SeccionHojaClinica,columnas:number)=>{const items=valores(s);if(!items.length){bloque(s);return;}const anchoCelda=ancho/columnas;espacio(21);titulo(s.titulo);y+=8;
    for(let i=0;i<items.length;i+=columnas){const celdas=items.slice(i,i+columnas).map(v=>{const pos=v.indexOf(':');return {etiqueta:pos<0?'Registro':v.slice(0,pos),valor:pos<0?v:v.slice(pos+1).trim()};});
      // Los comentarios extensos se conservan en bloques paginables.
      if(celdas.some(c=>lineas(c.valor,anchoCelda-6).length>10)){for(const c of celdas)bloque({titulo:c.etiqueta,contenido:c.valor});continue;}
      const preparadas=celdas.map(c=>({...c,etiquetas:lineas(c.etiqueta,anchoCelda-6,6.5),valores:lineas(c.valor,anchoCelda-6,8)}));const altura=Math.max(11,...preparadas.map(c=>4+c.etiquetas.length*2.8+c.valores.length*3.5));
      if(y+altura>limite){nueva();titulo(`${s.titulo} (continuación)`);y+=8;}
      preparadas.forEach((c,j)=>{const x=margen+j*anchoCelda;pdf.setDrawColor(215,225,235);pdf.setFillColor(i/columnas%2===0?248:255,i/columnas%2===0?250:255,i/columnas%2===0?253:255);pdf.setLineWidth(.2);pdf.rect(x,y,anchoCelda,altura,'FD');texto('',6.5,true);pdf.setTextColor(93,114,135);pdf.text(c.etiquetas,x+3,y+3.3);texto('',8);pdf.text(c.valores,x+3,y+4.2+c.etiquetas.length*2.8);});y+=altura;
    }y+=4;
  };
  const pareja=(a:SeccionHojaClinica,b:SeccionHojaClinica)=>{const listas=[a,b].map(s=>(valores(s).length?valores(s):['Sin registrar']).flatMap(v=>lineas(v,ancho/2-9)));const alto=10+Math.max(...listas.map(l=>l.length))*3.8+3;if(alto>40){bloque(a);bloque(b);return;}espacio(alto);[a,b].forEach((s,j)=>{const x=margen+j*(ancho/2+2);titulo(s.titulo,x,ancho/2-2);texto('');pdf.text(listas[j],x+3,y+10);});y+=alto;};
  encabezado();
  const secciones=datos.secciones.filter(s=>s.titulo!=='Médico tratante');const usadas=new Set<SeccionHojaClinica>();
  for(const nombres of [['Motivo de consulta','Enfermedad actual'],['Antecedentes','Examen físico']]){const a=secciones.find(s=>s.titulo===nombres[0]),b=secciones.find(s=>s.titulo===nombres[1]);if(a&&b){pareja(a,b);usadas.add(a);usadas.add(b);}}
  for(const s of secciones.filter(s=>!usadas.has(s))){if(s.formato==='ficha')tabla(s,4);else if(s.titulo==='Revisión por sistemas')tabla(s,2);else bloque(s);}
  const total=pdf.getNumberOfPages();for(let i=1;i<=total;i++){pdf.setPage(i);pdf.setDrawColor(191,207,222);pdf.setLineWidth(.2);pdf.line(margen,283,198,283);texto('',6.5);pdf.setTextColor(103,123,142);pdf.text(`${datos.historiaClinica||datos.ci} · ${datos.titulo}`,margen,288);pdf.text(`${i} / ${total}`,198,288,{align:'right'});if(i===total){pdf.setDrawColor(123,143,163);pdf.line(137,276,198,276);texto('',7);pdf.text('Firma y sello del médico',167.5,280,{align:'center'});}}
  return pdf.output('blob');
}
