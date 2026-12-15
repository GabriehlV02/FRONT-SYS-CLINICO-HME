import { useEffect, useRef, useState } from "react";
import { nombrePaciente, type CuentaEmergencia } from "./emergenciasApi";
import Icon from "../../radius/componentes/Icono";
import "./HistorialDescargosEmergencias.css";

export function HistorialDescargosEmergencias({ cuentas, cargando }: { cuentas: CuentaEmergencia[]; cargando: boolean }) {
  const modalReporte = useRef<HTMLDialogElement>(null);
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("");
  const [reporteAbierto, setReporteAbierto] = useState(false);
  useEffect(() => {
    const modal = modalReporte.current;
    if (!modal) return;
    if (reporteAbierto && !modal.open) modal.showModal();
    if (!reporteAbierto && modal.open) modal.close();
  }, [reporteAbierto]);
  const [parametro, setParametro] = useState("general");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [exportando, setExportando] = useState(false);
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
  const terminos = normalizar(busqueda).trim().split(/\s+/).filter(Boolean);
  const registros = cuentas.flatMap(cuenta => cuenta.consumos.map(consumo => ({ cuenta, consumo })))
    .filter(({ cuenta, consumo }) => (!tipo || consumo.tipo === tipo) && terminos.every(termino => normalizar(`${nombrePaciente(cuenta)} ${cuenta.identidad?.documento || ""} ${consumo.codigo} ${consumo.nombre}`).includes(termino)))
    .sort((a, b) => b.consumo.inicio.localeCompare(a.consumo.inicio));
  const generarReporte = async () => {
    setExportando(true);
    try {
      const inicio = desde ? new Date(`${desde}T00:00:00`) : null;
      const fin = hasta ? new Date(`${hasta}T23:59:59`) : null;
      const filas = registros.filter(({ consumo }) => { const fecha = new Date(consumo.inicio); return (!inicio || fecha >= inicio) && (!fin || fecha <= fin); });
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      pdf.setFillColor(8, 126, 169); pdf.rect(0, 0, 297, 25, "F"); pdf.setTextColor(255, 255, 255); pdf.setFontSize(16); pdf.text("Reporte de descargos · Emergencias", 14, 16);
      pdf.setTextColor(55, 83, 101); pdf.setFontSize(9); pdf.text(`Parámetro: ${parametro} · Período: ${desde || "inicio"} — ${hasta || "hoy"}`, 14, 33);
      autoTable(pdf, { startY: 39, head: [["Fecha", "Paciente", "Documento", "Ítem", "Tipo", "Cantidad", "Unidad"]], body: filas.map(({ cuenta, consumo }) => [new Date(consumo.inicio).toLocaleString("es-BO"), nombrePaciente(cuenta), cuenta.identidad?.documento || "—", consumo.nombre, consumo.tipo === "producto" ? "Producto / insumo" : "Servicio", String(consumo.cantidad), consumo.porHora ? "Por hora" : consumo.unidad || "—"]), theme: "grid", styles: { fontSize: 8, textColor: [45, 76, 96] }, headStyles: { fillColor: [8, 126, 169], textColor: 255 }, margin: { left: 14, right: 14 } });
      pdf.save(`reporte-descargos-${desde || "inicio"}-${hasta || "hoy"}.pdf`); setReporteAbierto(false);
    } finally { setExportando(false); }
  };
  return <section className="em-historial-descargos" aria-label="Historial de descargos">
    <div className="em-historial-descargos-filtros">
      <label>Buscar descargo<input type="search" value={busqueda} onChange={evento => setBusqueda(evento.target.value)} placeholder="Paciente, documento, código o ítem" /></label>
      <label>Tipo<select value={tipo} onChange={evento => setTipo(evento.target.value)}><option value="">Todos los tipos</option><option value="producto">Productos / insumos</option><option value="servicio">Servicios</option></select></label>
      <span role="status">{registros.length} descargos</span><button type="button" className="em-descargos-exportar" onClick={() => setReporteAbierto(true)}><Icon name="download" size={16} /> Exportar reporte</button>
    </div>
    <div className="em-historial-descargos-tabla"><table><caption className="em-descargos-caption">Descargos registrados en las cuentas de Emergencias</caption><thead><tr><th>Fecha</th><th>Paciente</th><th>Documento</th><th>Ítem</th><th>Tipo</th><th>Cantidad</th><th>Unidad</th></tr></thead><tbody>{registros.map(({ cuenta, consumo }) => <tr key={`${cuenta.id}-${consumo.registroId}`}><td>{new Date(consumo.inicio).toLocaleString("es-BO")}</td><td>{nombrePaciente(cuenta)}</td><td>{cuenta.identidad?.documento || "—"}</td><td><strong>{consumo.nombre}</strong><small>{consumo.codigo}</small></td><td>{consumo.tipo === "producto" ? "Producto / insumo" : "Servicio"}</td><td>{consumo.cantidad}</td><td>{consumo.porHora ? "Por hora" : consumo.unidad || "—"}</td></tr>)}{!registros.length && <tr><td colSpan={7} className="em-descargos-vacio">{cargando ? "Cargando descargos…" : "No hay descargos que coincidan con la búsqueda."}</td></tr>}</tbody></table></div>
    <dialog className="em-descargos-reporte-modal" ref={modalReporte} onClose={() => setReporteAbierto(false)} onCancel={() => setReporteAbierto(false)}><form onSubmit={evento => { evento.preventDefault(); void generarReporte(); }}><header><div><h3>Exportar reporte</h3><span>Historial de descargos</span></div><button type="button" aria-label="Cerrar" onClick={() => setReporteAbierto(false)}><Icon name="close" size={18} /></button></header><div className="em-descargos-reporte-cuerpo"><label>Parámetro del reporte<select value={parametro} onChange={evento => setParametro(evento.target.value)}><option value="general">Todos los descargos</option><option value="paciente">Por paciente</option><option value="tipo">Por tipo</option><option value="item">Por ítem</option></select></label><div className="em-descargos-reporte-fechas"><label>Fecha desde<input type="date" value={desde} onChange={evento => setDesde(evento.target.value)} /></label><label>Fecha hasta<input type="date" value={hasta} onChange={evento => setHasta(evento.target.value)} /></label></div><p>El reporte tomará los filtros seleccionados y generará un archivo PDF.</p></div><footer><button type="button" onClick={() => setReporteAbierto(false)}>Cancelar</button><button type="submit" className="em-primario" disabled={exportando}>{exportando ? "Generando…" : "Generar PDF"}</button></footer></form></dialog>
  </section>;
}
