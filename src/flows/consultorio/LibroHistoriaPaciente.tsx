import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../../radius/api';
import { usePacientes } from '../../radius/vistas/pacientes/usePacientes';
import { crearHojaClinicaPdf } from '../../radius/vistas/pacientes/documentosClinicos';
import { numerarHistoriasPorServicio } from '../../utils/numeroHistoriaClinica';
import { documentoPerteneceAVisita, type DocumentoHistoriaArchivado } from './documentosHistoriaPaciente';
import type { PacienteHistoria } from './ConsultorioView';
import './LibroHistoriaPaciente.css';

type Capitulo = { titulo: string; pagina: number; fecha: string };
export function LibroHistoriaPaciente({ paciente, onCerrar }: { paciente: PacienteHistoria; onCerrar: () => void }) {
  const { pacientes, cargandoPacientes, errorPacientes } = usePacientes(!paciente.pacienteId);
  const pacienteId = paciente.pacienteId || pacientes.find(p => p.ci.trim() === paciente.ci.trim())?.id;
  const [url,setUrl] = useState(''), [error,setError] = useState(''), [cargando,setCargando] = useState(true);
  const [indice,setIndice] = useState<Capitulo[]>([]), [paginas,setPaginas] = useState(0), [pagina,setPagina] = useState(1), [recarga,setRecarga] = useState(0);
  const cerrar = useRef<HTMLButtonElement>(null), dialogo = useRef<HTMLElement>(null);
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null, overflow = document.body.style.overflow;
    document.body.style.overflow='hidden';cerrar.current?.focus();
    return () => {document.body.style.overflow=overflow;anterior?.focus();};
  },[]);
  useEffect(() => {
    const controller = new AbortController(); let vigente=true, objeto='';
    setCargando(true);setError('');setUrl('');setIndice([]);setPaginas(0);setPagina(1);
    if (!pacienteId) {setCargando(cargandoPacientes);return () => controller.abort();}
    void (async () => {
      const respuesta = await apiFetch(`/api/v1/pacientes/${encodeURIComponent(pacienteId)}/documentos-clinicos`,{signal:controller.signal});
      if(!respuesta.ok)throw Error('No se pudieron consultar todos los documentos del paciente.');
      const resultado=await respuesta.json() as {data:DocumentoHistoriaArchivado[]};
      if(!Array.isArray(resultado.data))throw Error('La lista de documentos no es válida.');
      const archivos=resultado.data.filter(d=>d.paciente_id===pacienteId).sort((a,b)=>a.created_at.localeCompare(b.created_at));
      const visitas=[...(paciente.episodios||[])].filter(v=>!v.ejemplo).sort((a,b)=>(a.fecha||'').localeCompare(b.fecha||''));
      if(!archivos.length&&!visitas.length){setCargando(false);return;}
      const {PDFDocument}=await import('pdf-lib');
      const libro=await PDFDocument.create(), capitulos:Capitulo[]=[], numeros=numerarHistoriasPorServicio(paciente.ci,visitas);
      const agregar=async(blob:Blob,titulo:string,fecha:string)=>{
        if(controller.signal.aborted)throw new DOMException('Cancelado','AbortError');
        const origen=await PDFDocument.load(await blob.arrayBuffer());
        capitulos.push({titulo,fecha,pagina:libro.getPageCount()+1});
        const hojas=await libro.copyPages(origen,origen.getPageIndices());hojas.forEach(h=>libro.addPage(h));
      };
      const portada=await crearHojaClinicaPdf({titulo:'EXPEDIENTE CLÍNICO',servicio:'Archivo del paciente',paciente:paciente.nombre,ci:paciente.ci,historiaClinica:paciente.numeroHistoria,fecha:new Intl.DateTimeFormat('en-CA',{timeZone:'America/La_Paz'}).format(new Date()),secciones:[{titulo:'Contenido del expediente',contenido:[`${visitas.length} historias de atención registradas`,`${archivos.length} documentos clínicos archivados`,'Historias y documentos ordenados de más antiguos a más recientes.','Las visitas de ejemplo no forman parte del expediente clínico.']}]});
      await agregar(portada,'Portada','');
      const usados=new Set<string>();
      const agregarArchivo=async(d:DocumentoHistoriaArchivado)=>{
        const r=await apiFetch(`/api/v1/documentos-clinicos/${encodeURIComponent(d.id)}/archivo`,{signal:controller.signal});
        if(!r.ok)throw Error(`No se pudo incluir «${d.titulo||d.nombre_archivo}». Reintenta para obtener el expediente completo.`);
        const blob=await r.blob();
        try {await agregar(blob,d.titulo||d.nombre_archivo,d.created_at.slice(0,10));}
        catch(e){if(controller.signal.aborted)throw e;throw Error(`No se pudo incorporar el PDF «${d.titulo||d.nombre_archivo}». El expediente no se generó para evitar omitir documentos.`);}
        usados.add(d.id);
      };
      for(const visita of visitas){
        const titulo=`${numeros.get(visita.id)||'Historia clínica'} · ${visita.tipo}`;
        const documentos=[...visita.recetas,...visita.ordenes,...visita.resultados,...visita.reconsultas];
        const hoja=await crearHojaClinicaPdf({titulo:'HISTORIA CLÍNICA',servicio:visita.tipo,paciente:paciente.nombre,ci:paciente.ci,historiaClinica:numeros.get(visita.id),fecha:visita.fecha||'',secciones:[
          {titulo:'Atención',contenido:[`Médico: ${visita.medico||'Sin registrar'}`,`Especialidad: ${visita.especialidad||'Sin registrar'}`,`Motivo: ${visita.motivo||'Sin registrar'}`]},
          ...[['Enfermedad actual',visita.enfermedadActual],['Antecedentes',visita.antecedentes],['Examen físico',visita.examenFisico],['Notas',visita.notas]].map(([titulo,contenido])=>({titulo,contenido:contenido||'Sin registrar'})),
          {titulo:'Signos vitales',contenido:Object.entries(visita.signosVitales||{}).map(([k,v])=>`${k}: ${v}`)},
          ...documentos.map(d=>({titulo:d.tipo,contenido:[d.detalle||'',...(d.receta?.medicamentos||[]).map(m=>`${m.nombre} · Dosis: ${m.dosis}; vía: ${m.via}; frecuencia: ${m.frecuencia}; duración: ${m.duracion}; cantidad: ${m.cantidad}. ${m.indicaciones||''}`),...(d.receta?.indicaciones?[d.receta.indicaciones]:[]),...(d.estudios||[]).map(e=>e.nombre),...Object.entries(d.datos||{}).map(([k,v])=>`${k}: ${v}`)]})),
        ]});
        await agregar(hoja,titulo,visita.fecha||'');
        for(const d of archivos.filter(a=>!usados.has(a.id)&&documentoPerteneceAVisita(a,visita)))await agregarArchivo(d);
      }
      for(const d of archivos.filter(a=>!usados.has(a.id)))await agregarArchivo(d);
      libro.setTitle(`Expediente clínico - ${paciente.nombre}`);
      const bytes=await libro.save();
      if(!vigente)return;
      objeto=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/pdf'}));setUrl(objeto);setIndice(capitulos);setPaginas(libro.getPageCount());
    })().catch(e=>{if(vigente&&!controller.signal.aborted)setError((e as Error).message);}).finally(()=>{if(vigente)setCargando(false);});
    return()=>{vigente=false;controller.abort();if(objeto)URL.revokeObjectURL(objeto);};
  },[pacienteId,cargandoPacientes,paciente,recarga]);
  return createPortal(<div className="libro-paciente-fondo" onKeyDown={e=>{
    if(e.key==='Escape')onCerrar();
    if(e.key==='Tab'){const elementos=dialogo.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], iframe');if(!elementos?.length)return;const primero=elementos[0],ultimo=elementos[elementos.length-1];if(e.shiftKey&&document.activeElement===primero){e.preventDefault();ultimo.focus();}else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primero.focus();}}
  }}><section ref={dialogo} className="libro-paciente" role="dialog" aria-modal="true" aria-labelledby="libro-paciente-titulo">
    <header><div><small>ARCHIVO CLÍNICO · EXPEDIENTE COMPLETO</small><h2 id="libro-paciente-titulo">{paciente.nombre}</h2><p>CI {paciente.ci} · {paciente.numeroHistoria}</p></div><button ref={cerrar} onClick={onCerrar} aria-label="Cerrar file del paciente">×</button></header>
    <div className="libro-barra"><span><b>File del paciente</b><small>{cargando?'Preparando el libro…':`${paginas} páginas · ${Math.max(0,indice.length-1)} historias y documentos`}</small></span><button disabled={cargando} onClick={()=>setRecarga(n=>n+1)}>Actualizar</button>{url&&<a href={url} download={`Expediente-${paciente.ci.replace(/[^\w-]/g,'')}.pdf`}>↓ Descargar expediente PDF</a>}</div>
    <div className="libro-cuerpo"><aside aria-label="Índice del expediente"><h3>Índice del libro</h3><p>Historias y documentos del paciente</p>{indice.map((c,i)=><button key={`${c.pagina}-${i}`} className={pagina>=c.pagina&&pagina<(indice[i+1]?.pagina||paginas+1)?'activo':''} onClick={()=>setPagina(c.pagina)}><span>{String(i+1).padStart(2,'0')}</span><div><b>{c.titulo}</b><small>{c.fecha.slice(0,10)||'Expediente'} · Pág. {c.pagina}</small></div></button>)}</aside>
      <main>{cargando?<p className="libro-mensaje" role="status">Reuniendo todas las historias y documentos…</p>:error||errorPacientes?<p className="libro-mensaje libro-error" role="alert">{error||errorPacientes}</p>:url?<div className="libro-hojas"><iframe key={`${url}-${pagina}`} src={`${url}#page=${pagina}&view=FitH&toolbar=1`} title={`Expediente clínico de ${paciente.nombre}, página ${pagina}`}/></div>:<div className="libro-mensaje"><h3>Sin historias clínicas guardadas</h3><p>Las historias y documentos creados para este paciente aparecerán aquí. Las visitas de ejemplo no se incluyen.</p></div>}</main></div>
    <footer><span>Expediente en orden cronológico</span><nav aria-label="Páginas del expediente"><button disabled={!url||pagina<=1} onClick={()=>setPagina(n=>n-1)}>← Anterior</button><b>Página {paginas?pagina:0} de {paginas}</b><button disabled={!url||pagina>=paginas} onClick={()=>setPagina(n=>n+1)}>Siguiente →</button></nav></footer>
  </section></div>,document.body);
}
