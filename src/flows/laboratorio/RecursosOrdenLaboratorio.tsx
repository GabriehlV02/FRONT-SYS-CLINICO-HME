import { useEffect, useState } from "react";
import { registrarRecursosLaboratorio, type SolicitudLaboratorio } from "./almacenLaboratorio";
import { leerAlmacenTecnico, suscribirAlmacenTecnico, type AlmacenTecnicoLaboratorio } from "./almacenTecnicoLaboratorio";

export function RecursosOrdenLaboratorio({ orden }: { orden: SolicitudLaboratorio }) {
  const [almacen, setAlmacen] = useState<AlmacenTecnicoLaboratorio>({revision:0,equipos:[],insumos:[],asociaciones:[],solicitudesStock:[]});
  const [equipoId,setEquipoId] = useState("");
  const [insumoId,setInsumoId] = useState("");
  const [lote,setLote] = useState("");
  const [vencimiento,setVencimiento] = useState("");
  const [cantidad,setCantidad] = useState("1");
  const [registroId,setRegistroId] = useState(()=>crypto.randomUUID());
  const [error,setError] = useState("");
  const [guardando,setGuardando] = useState(false);
  useEffect(()=>{ const cargar=()=>{try{setAlmacen(leerAlmacenTecnico());setError("");}catch(causa){setError((causa as Error).message);}};cargar();return suscribirAlmacenTecnico(cargar);},[]);
  return <section><h4>Uso registrado en esta orden</h4>
    {!(orden.recursos?.length) && <p>Sin recursos registrados.</p>}
    {orden.recursos?.map(r=><article key={r.id}><div><strong>{r.equipo?.nombre}</strong>{r.insumo && <p>{r.insumo.nombre}: {r.cantidad} {r.insumo.unidad}{r.lote && " · Lote " + r.lote}{r.vencimiento && " · Vence " + r.vencimiento}</p>}<small>{new Date(r.fecha).toLocaleString("es-BO")} · {r.registradoPor}</small></div></article>)}
    {orden.estado !== "anulado" && <form onSubmit={async e=>{
      e.preventDefault(); if(guardando) return; setGuardando(true);setError("");
      try{await registrarRecursosLaboratorio(orden,{id:registroId,equipoId,insumoId,cantidad,lote:insumoId?lote.trim():"",vencimiento:insumoId?vencimiento:""});setLote("");setVencimiento("");setEquipoId("");setInsumoId("");setRegistroId(crypto.randomUUID());}
      catch(causa){setError((causa as Error).message);}finally{setGuardando(false);}
    }}>
      <label>Equipo<select value={equipoId} onChange={e=>setEquipoId(e.target.value)}><option value="">Sin equipo</option>{almacen.equipos.map(i=><option key={i.id} value={i.id}>{i.nombre}</option>)}</select></label>
      <label>Insumo<select value={insumoId} onChange={e=>setInsumoId(e.target.value)}><option value="">Sin insumo</option>{almacen.insumos.map(i=><option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}</select></label>
      {insumoId && <label>Cantidad utilizada<input type="number" required min="0.01" max="100000" step="0.01" value={cantidad} onChange={e=>setCantidad(e.target.value)} /></label>}
      {insumoId && <><label>Lote<input maxLength={100} value={lote} onChange={e=>setLote(e.target.value)} /></label>
        <label>Vencimiento<input type="date" value={vencimiento} onChange={e=>setVencimiento(e.target.value)} /></label></>}
      <button type="submit" disabled={guardando || (!equipoId && !insumoId)}>{guardando ? "Guardando…" : "Registrar consumo"}</button>
    </form>}{error && <p role="alert">{error}</p>}
  </section>;
}
