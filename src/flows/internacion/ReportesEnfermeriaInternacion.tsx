import { mensajeErrorExportacion } from '../emergencias/mensajeErrorExportacion';
import { useEffect, useRef, useState } from 'react';
import Icon from '../../radius/componentes/Icono';
import { ExportarReporteEmergencia, hojasReporteEmergencia, type HojaReporteEmergencia } from '../emergencias/ExportarReporteEmergencia';
import { intervaloTurno } from '../../utils/turnosEnfermeria';
import { crearReporteEnfermeriaInternacion, esInsumoRegistrado, type DatosReporteEnfermeria } from './reporteEnfermeriaInternacionPdf';
import '../emergencias/ReportesEmergencia.css';
import './ReportesEnfermeriaInternacion.css';

function rangoDelTurno(turno: string) {
  const {inicio,fin}=intervaloTurno(turno);
  const limite=new Date(new Date(fin).getTime()-60000);
  return {desde:inicio,hasta:new Date(limite.getTime()-limite.getTimezoneOffset()*60000).toISOString().slice(0,16)};
}
export function ReportesEnfermeriaInternacion({turno,...datos}: DatosReporteEnfermeria & {turno:string}) {
  const [abierto,setAbierto]=useState(false),[hojas,setHojas]=useState<HojaReporteEmergencia[]>(hojasReporteEmergencia.map(h=>h.id));
  const [rango,setRango]=useState(()=>rangoDelTurno(turno)),[ocupado,setOcupado]=useState(false),[error,setError]=useState('');
  const [pdf,setPdf]=useState<{url:string;nombre:string}|null>(null),bloqueo=useRef(false);
  useEffect(()=>()=>{if(pdf)URL.revokeObjectURL(pdf.url);},[pdf]);
  const insumos=datos.evoluciones.filter(esInsumoRegistrado);
  const actualizarRango=(campo:'desde'|'hasta',valor:string)=>{setRango(r=>({...r,[campo]:valor}));setPdf(null);setError('');};
  async function exportar() {
    if(bloqueo.current)return;bloqueo.current=true;setOcupado(true);setError('');setPdf(null);
    try {
      const blob=await crearReporteEnfermeriaInternacion(datos,hojas,rango.desde,rango.hasta);
      const nombre=`reporte-enfermeria-${rango.desde.slice(0,10)}.pdf`,url=URL.createObjectURL(blob);
      setPdf({url,nombre});const enlace=document.createElement('a');enlace.href=url;enlace.download=nombre;document.body.appendChild(enlace);try{enlace.click();}finally{enlace.remove();}
    } catch(e){setError(mensajeErrorExportacion(e));}
    finally{bloqueo.current=false;setOcupado(false);}
  }
  return <section className="em-panel em-reporte-atencion em-reportes-simple enfermeria-reportes enfermeria-reporte-panel" aria-label="Reportes de enfermería">
    <header className="em-reportes-toolbar"><div className="em-reportes-titulo"><span className="em-reportes-icono" aria-hidden="true"><Icon name="fileText" size={23}/></span><div><h3>Reportes de enfermería</h3><span>{datos.servicio} · Sala {datos.paciente.sala || '—'} · Cama {datos.paciente.cama || '—'}</span></div></div><button type="button" onClick={()=>{setHojas(hojasReporteEmergencia.map(h=>h.id));setError('');setPdf(null);setAbierto(true);}}><Icon name="download" size={17}/> Exportar PDF</button></header>
    <div className="em-reportes-datos enfermeria-reportes-datos"><div className="em-reportes-paciente"><span className="em-reportes-identidad-icono" aria-hidden="true"><Icon name="patient" size={23} /></span><span>Paciente</span><strong>{datos.paciente.paciente}</strong><small>CI {datos.paciente.ci || 'Sin documento'}</small></div><div className="em-reportes-metrica"><strong>{datos.signos.length}</strong><span>Signos vitales</span></div><div className="em-reportes-metrica"><strong>{datos.balance.length}</strong><span>Balance hídrico</span></div><div className="em-reportes-metrica"><strong>{datos.evoluciones.length}</strong><span>Evoluciones</span></div></div>
    <section className="em-reporte-seccion"><header><h4>Medicación e insumos registrados</h4><span className="em-reportes-contador">{insumos.length}</span></header>{insumos.length?<div className="em-reporte-tabla"><table><thead><tr><th>Fecha</th><th>Hora</th><th>Registro</th></tr></thead><tbody>{insumos.slice().sort((a,b)=>`${b.fecha}T${b.hora}`.localeCompare(`${a.fecha}T${a.hora}`)).map(r=><tr key={r.id}><td>{r.fecha.split('-').reverse().join('/')}</td><td>{r.hora}</td><td>{r.texto}</td></tr>)}</tbody></table></div>:<div className="em-reportes-vacio"><span aria-hidden="true"><Icon name="clipboardMedical" size={25}/></span><strong>Sin aplicaciones registradas</strong><small>Los insumos utilizados aparecerán aquí.</small></div>}</section>
    {abierto&&<ExportarReporteEmergencia servicio={datos.servicio} hojas={hojas} onHojas={h=>{setHojas(h);setPdf(null);setError('');}} desde={rango.desde} hasta={rango.hasta} onDesde={v=>actualizarRango('desde',v)} onHasta={v=>actualizarRango('hasta',v)} ocupado={ocupado} error={error} pdf={pdf} onCerrar={()=>setAbierto(false)} onExportar={()=>void exportar()}/>}
  </section>;
}
