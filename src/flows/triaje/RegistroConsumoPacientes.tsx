import { useRef, useState, useSyncExternalStore } from "react";
import { obtenerMovimientosItems, suscribirMovimientosItems, type MovimientoItemAmbulatorio } from "./registroUsoItems";
import { notificar } from "../../radius/componentes/Notificaciones";
import "../emergencias/HistorialDescargosEmergencias.css";

function agrupar(movimientos: MovimientoItemAmbulatorio[]) {
  const grupos = new Map<string, { clave: string; paciente: string; documento: string; registros: MovimientoItemAmbulatorio[] }>();
  for (const m of movimientos) {
    const clave = m.ci?.trim() ? `ci:${m.ci.trim()}` : m.paciente?.trim() ? `nombre:${m.paciente.trim().toLocaleLowerCase("es")}` : `sin-paciente:${m.id}`;
    const grupo = grupos.get(clave) || { clave, paciente: m.paciente || "Sin paciente registrado", documento: m.ci || "—", registros: [] };
    grupo.registros.push(m);
    grupos.set(clave, grupo);
  }
  return [...grupos.values()].map(g => ({ ...g, items: new Set(g.registros.map(m => m.codigo || m.item)).size, total: Math.round(g.registros.reduce((s,m) => s + Number(m.cantidad), 0) * 1000) / 1000 })).sort((a,b) => a.paciente.localeCompare(b.paciente, "es"));
}
export function RegistroConsumoPacientes() {
  const movimientos = useSyncExternalStore(suscribirMovimientosItems, obtenerMovimientosItems, obtenerMovimientosItems);
  const [buscar, setBuscar] = useState("");
  const [detalle, setDetalle] = useState<ReturnType<typeof agrupar>[number] | null>(null);
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const reporte = useRef<HTMLDialogElement>(null);
  const usados = movimientos.filter(m => m.tipo === "Utilizado");
  const grupos = agrupar(usados).filter(g => `${g.paciente} ${g.documento} ${g.registros.map(m => m.item + " " + m.codigo).join(" ")}`.toLocaleLowerCase("es").includes(buscar.trim().toLocaleLowerCase("es")));
  const exportar = async () => {
    setOcupado(true);
    try {
      const permitidos = new Set(grupos.map(g => g.clave));
      const datos = agrupar(usados.filter(m => (!desde || m.fechaHora.slice(0,10) >= desde) && (!hasta || m.fechaHora.slice(0,10) <= hasta))).filter(g => permitidos.has(g.clave));
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const pdf = new jsPDF({ orientation: "landscape" });
      pdf.text("Registro de consumo por paciente", 14, 18);
      pdf.setFontSize(10); pdf.text(`Periodo: ${desde || "Inicio"} / ${hasta || "Actualidad"}`,14,27);
      autoTable(pdf, { startY: 34, head: [["Paciente", "Documento", "Cantidad de items", "Cantidad total utilizada", "Detalle"]], body: datos.map(g => [g.paciente,g.documento,String(g.items),String(g.total),g.registros.map(m => `${m.item}: ${m.cantidad} ${m.unidad}`).join("\n")]), styles: { fontSize: 8 }, headStyles: { fillColor: [22,97,135] } });
      pdf.save("registro-consumo-pacientes.pdf"); reporte.current?.close();
    } catch { notificar("error","Reporte","No se pudo generar el reporte."); } finally { setOcupado(false); }
  };
  return <section className="em-historial-descargos" aria-label="Registro de consumo por paciente">
    <div className="em-historial-descargos-filtros"><label>Buscar consumo<input type="search" placeholder="Paciente, documento, código o ítem" value={buscar} onChange={e => setBuscar(e.target.value)} /></label><span role="status">{grupos.length} pacientes</span><button type="button" className="em-descargos-exportar" onClick={() => reporte.current?.showModal()}>Exportar reporte</button></div>
    <div className="em-historial-descargos-tabla"><table><thead><tr><th>Paciente</th><th>Cantidad de ítems</th><th>Cantidad total utilizada</th><th>Detalle</th></tr></thead><tbody>{grupos.map(g => <tr key={g.clave}><td><strong>{g.paciente}</strong><small>{g.documento}</small></td><td>{g.items}</td><td>{g.total.toLocaleString("es-BO")}</td><td><button type="button" className="em-descargos-exportar" onClick={() => { setDetalle(g); modal.current?.showModal(); }}>Ver detalle</button></td></tr>)}{!grupos.length && <tr><td colSpan={4} className="em-descargos-vacio">No hay consumos registrados para esta búsqueda.</td></tr>}</tbody></table></div>
    <dialog ref={modal} className="em-descargos-reporte-modal" style={{ width: "min(1000px, calc(100vw - 32px))" }} aria-label="Detalle de consumo"><header><div><h3>{detalle?.paciente}</h3><span>{detalle?.documento}</span></div><button type="button" onClick={() => modal.current?.close()}>Cerrar</button></header><div style={{ padding: 20, overflowX: "auto" }}><p>Ítems distintos: {detalle?.items} · Total utilizado: {detalle?.total}</p><table><thead><tr><th>Fecha</th><th>Ítem</th><th>Cantidad</th><th>Unidad</th><th>Responsable</th><th>Observación</th></tr></thead><tbody>{detalle?.registros.map(m => <tr key={m.id}><td>{new Date(m.fechaHora).toLocaleString("es-BO")}</td><td>{m.item}<small>{m.codigo}</small></td><td>{m.cantidad}</td><td>{m.unidad}</td><td>{m.responsable}</td><td>{m.observacion || "—"}</td></tr>)}</tbody></table></div></dialog>
    <dialog ref={reporte} className="em-descargos-reporte-modal" aria-label="Exportar registro de consumo"><form onSubmit={e => { e.preventDefault(); void exportar(); }}><header><h3>Exportar registro de consumo</h3><button type="button" onClick={() => reporte.current?.close()}>Cerrar</button></header><div className="em-descargos-reporte-cuerpo"><div className="em-descargos-reporte-fechas"><label>Desde<input type="date" value={desde} max={hasta || undefined} onChange={e => setDesde(e.target.value)} /></label><label>Hasta<input type="date" value={hasta} min={desde || undefined} onChange={e => setHasta(e.target.value)} /></label></div><p>Incluye los consumos registrados en este navegador, agrupados por paciente. El total suma cantidades; el detalle conserva la unidad de cada ítem.</p></div><footer><button type="submit" className="em-primario" disabled={ocupado}>{ocupado ? "Generando…" : "Generar PDF"}</button></footer></form></dialog>
  </section>;
}
