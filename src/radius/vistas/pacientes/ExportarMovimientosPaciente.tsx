import { useEffect, useRef, useState, type FormEvent } from "react";
import { fechaISOEnBolivia } from "../../../utils/fechaBolivia";
import { apiFetch } from "../../api";
import Icon from "../../componentes/Icono";
import type { MovimientoPacienteDemo } from "../../datos/almacenDemo";

const formatoFechaHora = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/La_Paz",
});
const moneda = (importe: number) => `Bs ${importe.toFixed(2)}`;
const fechaHoja = (fecha: string) => fecha.split("-").reverse().join("/");

async function descargarReporte(paciente: string, documento: string, desde: string, hasta: string, movimientos: MovimientoPacienteDemo[], signal: AbortSignal) {
  const [{ jsPDF }, { default: autoTable }, respuestaLogo] = await Promise.all([
    import("jspdf"), import("jspdf-autotable"), fetch("/logo-hospital-reportes.png", { signal }),
  ]);
  if (!respuestaLogo.ok) throw new Error("No se pudo cargar el logo del hospital.");
  const logo = new Uint8Array(await respuestaLogo.arrayBuffer());
  signal.throwIfAborted();
  const pdf = new jsPDF();
  const azul: [number, number, number] = [29, 57, 110];
  const resumen = movimientos.reduce((total, movimiento) => {
    total[movimiento.tipo] += Math.round(movimiento.importe * 100);
    return total;
  }, { consumo: 0, pago: 0 });
  pdf.setFontSize(9);
  const identidad = pdf.splitTextToSize([paciente, documento].filter(Boolean).join(" · "), 190) as string[];
  const yTotales = 25 + identidad.length * 4;
  const inicio = yTotales + 5;
  const emitido = formatoFechaHora.format(new Date());
  const imagen = pdf.getImageProperties(logo);
  const escala = Math.min(32 / imagen.width, 13 / imagen.height);
  autoTable(pdf, {
    startY: inicio,
    margin: { top: inicio, bottom: 14, left: 10, right: 10 },
    head: [["Fecha y hora", "Tipo", "Concepto / categoría", "Referencia", "Método de pago", "Importe"]],
    body: movimientos.map(movimiento => [
      formatoFechaHora.format(new Date(movimiento.fecha)),
      movimiento.tipo === "pago" ? "Pago" : "Consumo",
      [movimiento.concepto, movimiento.categoria].filter(Boolean).join("\n"),
      movimiento.referencia || "—",
      movimiento.desglosePagos?.length
        ? movimiento.desglosePagos.map(pago => `${pago.metodo}: ${moneda(pago.importe)}`).join("\n")
        : movimiento.metodoPago || "—",
      moneda(movimiento.importe),
    ]),
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 1.5, overflow: "linebreak", textColor: [54, 72, 96] },
    headStyles: { fillColor: azul, textColor: 255 },
    alternateRowStyles: { fillColor: [244, 247, 251] },
    columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 18 }, 3: { cellWidth: 27 }, 4: { cellWidth: 32 }, 5: { cellWidth: 22, halign: "right" } },
    rowPageBreak: "avoid",
    didDrawPage: () => {
      pdf.setFillColor(...azul);
      pdf.rect(0, 0, 210, 1, "F");
      pdf.addImage(logo, "PNG", 10, 5, imagen.width * escala, imagen.height * escala, "logo-hospital-reportes");
      pdf.setTextColor(...azul);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Reporte de consumos y pagos", 47, 9);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.text(`Período: ${fechaHoja(desde)} al ${fechaHoja(hasta)}`, 47, 15);
      pdf.setFontSize(7);
      pdf.text(`Emitido: ${emitido}`, 200, 8, { align: "right" });
      pdf.setDrawColor(214, 224, 237);
      pdf.line(10, 20, 200, 20);
      pdf.setFontSize(9);
      pdf.text(identidad, 10, 25);
      pdf.text(`Consumido: ${moneda(resumen.consumo / 100)}   |   Pagado: ${moneda(resumen.pago / 100)}`, 10, yTotales);
      pdf.setFontSize(8);
      pdf.text(`Página ${pdf.getCurrentPageInfo().pageNumber}`, 200, 290, { align: "right" });
    },
  });
  pdf.save(`consumos-y-pagos-${desde}-al-${hasta}.pdf`);
}

export default function ExportarMovimientosPaciente({ id, nombre, documento, onCerrar }: {
  id: string; nombre: string; documento: string; onCerrar: () => void;
}) {
  const hoy = fechaISOEnBolivia();
  const [desde, setDesde] = useState(`${hoy.slice(0, 7)}-01`);
  const [hasta, setHasta] = useState(hoy);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const dialogo = useRef<HTMLDialogElement>(null);
  const solicitud = useRef<AbortController | null>(null);
  useEffect(() => {
    const modal = dialogo.current;
    modal?.showModal();
    return () => { solicitud.current?.abort(); modal?.close(); };
  }, []);

  async function exportar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (solicitud.current || !desde || !hasta || desde > hasta) return;
    const controller = new AbortController();
    solicitud.current = controller;
    setOcupado(true);
    setMensaje("");
    try {
      const movimientos = new Map<string, MovimientoPacienteDemo>();
      let ultimaPagina = 1;
      for (let pagina = 1; pagina <= ultimaPagina; pagina++) {
        const respuesta = await apiFetch(`/api/v1/pacientes/${encodeURIComponent(id)}/movimientos?page=${pagina}`, { signal: controller.signal });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.message || "No se pudieron consultar los movimientos del paciente.");
        ultimaPagina = datos.last_page;
        for (const movimiento of datos.data as MovimientoPacienteDemo[]) {
          const fecha = fechaISOEnBolivia(new Date(movimiento.fecha));
          if (fecha >= desde && fecha <= hasta) movimientos.set(movimiento.id, movimiento);
        }
      }
      if (!movimientos.size) {
        setMensaje("No hay consumos ni pagos en el rango seleccionado.");
        return;
      }
      await descargarReporte(nombre, documento, desde, hasta, [...movimientos.values()], controller.signal);
      onCerrar();
    } catch (error) {
      if (!controller.signal.aborted) setMensaje(error instanceof Error ? error.message : "No se pudo exportar el reporte.");
    } finally {
      solicitud.current = null;
      if (!controller.signal.aborted) setOcupado(false);
    }
  }

  return (
    <dialog className="ficha-exportar-movimientos" ref={dialogo} aria-labelledby="ficha-exportar-titulo" onCancel={onCerrar}>
      <form onSubmit={exportar}>
        <header>
          <h3 id="ficha-exportar-titulo">Exportar consumos y pagos</h3>
          <button type="button" aria-label="Cerrar" onClick={onCerrar}><Icon name="close" size={18} /></button>
        </header>
        <div className="ficha-exportar-fechas">
          <label>Desde<input type="date" required max={hasta || undefined} value={desde} disabled={ocupado} onChange={evento => setDesde(evento.target.value)} /></label>
          <label>Hasta<input type="date" required min={desde || undefined} value={hasta} disabled={ocupado} onChange={evento => setHasta(evento.target.value)} /></label>
        </div>
        {mensaje && <p role="status">{mensaje}</p>}
        <footer>
          <button type="button" onClick={onCerrar}>Cancelar</button>
          <button type="submit" className="ficha-exportar-principal" disabled={ocupado || !desde || !hasta || desde > hasta}><Icon name="download" size={16} />{ocupado ? "Preparando PDF…" : "Descargar PDF"}</button>
        </footer>
      </form>
    </dialog>
  );
}
