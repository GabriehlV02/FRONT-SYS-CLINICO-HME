import { useRef, useState, useSyncExternalStore } from "react";
import { obtenerMovimientosItems, suscribirMovimientosItems } from "./registroUsoItems";
import Icon from "../../radius/componentes/Icono";
import { RegistroConsumoPacientes } from "./RegistroConsumoPacientes";
import { notificar } from "../../radius/componentes/Notificaciones";
import "../emergencias/HistorialDescargosEmergencias.css";

export function HistorialDescargosAmbulatorio({ soloConsumo = false }: { soloConsumo?: boolean }) {
  const movimientos = useSyncExternalStore(suscribirMovimientosItems, obtenerMovimientosItems, obtenerMovimientosItems);
  const [buscar, setBuscar] = useState("");
  const [tipo, setTipo] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [generando, setGenerando] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const filas = movimientos.filter(m => (!soloConsumo || m.tipo === "Utilizado") && (!tipo || m.tipo === tipo) && `${m.item} ${m.codigo} ${m.paciente} ${m.ci} ${m.responsable}`.toLocaleLowerCase("es").includes(buscar.trim().toLocaleLowerCase("es"))).sort((a,b) => b.fechaHora.localeCompare(a.fechaHora));
  const exportar = async () => {
    setGenerando(true);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const pdf = new jsPDF({ orientation: "landscape" });
      pdf.text(soloConsumo ? "Registro de consumo - Triaje ambulatorio" : "Historial de descargos - Triaje ambulatorio", 14, 18);
      pdf.setFontSize(10);
      pdf.text(`Periodo: ${desde || "Inicio"} / ${hasta || "Actualidad"} | Estado: ${tipo || "Todos"}`, 14, 27);
      autoTable(pdf, { startY: 34, head: [["Fecha", "Paciente", "Documento", "Item", "Estado", "Cantidad", "Unidad"]], body: filas.filter(m => (!desde || m.fechaHora.slice(0,10) >= desde) && (!hasta || m.fechaHora.slice(0,10) <= hasta)).map(m => [new Date(m.fechaHora).toLocaleString("es-BO"), m.paciente || "-", m.ci || "-", m.item, m.tipo, String(m.cantidad), m.unidad]), headStyles: { fillColor: [8,126,169] }, styles: { fontSize: 8 } });
      pdf.save(soloConsumo ? "consumo-ambulatorio.pdf" : "descargos-ambulatorio.pdf");
      modal.current?.close();
    } catch { notificar("error", "Reporte", "No se pudo generar el reporte."); }
    finally { setGenerando(false); }
  };
  if (soloConsumo) return <RegistroConsumoPacientes />;
  return <section className="em-historial-descargos" aria-label="Historial de descargos de Triaje ambulatorio">
    <div className="em-historial-descargos-filtros">
      <label>Buscar descargo<input type="search" placeholder="Paciente, documento, código o ítem" value={buscar} onChange={e => setBuscar(e.target.value)} /></label>
      <label>Estado<select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos los estados</option>{Array.from(new Set(movimientos.map(m => m.tipo))).map(t => <option key={t}>{t}</option>)}</select></label>
      <span role="status">{filas.length} descargos</span>
      <button type="button" className="em-descargos-exportar" onClick={() => modal.current?.showModal()}><Icon name="download" size={16} /> Exportar reporte</button>
    </div>
    <div className="em-historial-descargos-tabla"><table><thead><tr><th>Fecha</th><th>Paciente</th><th>Documento</th><th>Ítem</th><th>Estado</th><th>Cantidad</th><th>Unidad</th></tr></thead><tbody>{filas.map(m => <tr key={m.id}><td>{new Date(m.fechaHora).toLocaleString("es-BO")}</td><td>{m.paciente || "—"}</td><td>{m.ci || "—"}</td><td><strong>{m.item}</strong><small>{m.codigo}</small></td><td>{m.tipo}</td><td>{m.cantidad}</td><td>{m.unidad}</td></tr>)}{!filas.length && <tr><td colSpan={7} className="em-descargos-vacio">No hay descargos que coincidan con la búsqueda.</td></tr>}</tbody></table></div>
    <dialog ref={modal} className="em-descargos-reporte-modal" aria-label="Exportar reporte"><form onSubmit={e => { e.preventDefault(); void exportar(); }}><header><h3>Exportar reporte</h3><button type="button" aria-label="Cerrar" onClick={() => modal.current?.close()}>×</button></header><div className="em-descargos-reporte-cuerpo"><label>Estado<select value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Todos los estados</option>{Array.from(new Set(movimientos.map(m => m.tipo))).map(t => <option key={t}>{t}</option>)}</select></label><div className="em-descargos-reporte-fechas"><label>Fecha desde<input type="date" value={desde} max={hasta || undefined} onChange={e => setDesde(e.target.value)} /></label><label>Fecha hasta<input type="date" value={hasta} min={desde || undefined} onChange={e => setHasta(e.target.value)} /></label></div><p>El reporte incluye los registros disponibles en este navegador y respeta la búsqueda seleccionada.</p></div><footer><button type="button" onClick={() => modal.current?.close()}>Cancelar</button><button className="em-primario" disabled={generando} type="submit">{generando ? "Generando…" : "Generar PDF"}</button></footer></form></dialog>
  </section>;
}
