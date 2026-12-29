import { VencimientoMedicamento } from "../../ui/components/VencimientoMedicamento";
import { EstadoVencimiento } from "../../ui/components/EstadoVencimiento";
import { fechaVencimientoVisible } from "../../ui/components/semaforoMedicamentos";
import { claseVencimiento } from "../../ui/components/semaforoMedicamentos";
import { createPortal } from "react-dom";
import "./TriajeEmergenciasView.css";
import "./InsumosEnfermeriaPanel.css";
import Icon from "../../radius/componentes/Icono";
import "./HistorialDescargosEmergencias.css";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { notificar } from "../../radius/componentes/Notificaciones";
import { inventarioIdeal, guardarInventarioIdeal, type InventarioIdeal } from "./insumosEnfermeriaApi";
import { opcionesInsumos, stockInsumos, solicitudesInsumos, enviarSolicitudInsumos, type ItemInsumos, type OpcionesInsumos, type StockInsumos, type SolicitudInsumos } from "./insumosEnfermeriaApi";

type InsumosEnfermeriaPanelProps = {
  administrarInventario?: boolean;
  pacienteSolicitud?: string;
  requerirMotivoUso?: boolean;
  busquedaExterna?: string;
  onAlmacenSeleccionado?: (almacen: { id: number; nombre: string } | null) => void;
  soloBuscador?: boolean;
  onUtilizar?: (item: ItemInsumos, cantidad: number, almacenId: number, solicitudId: string, motivo?: string) => Promise<boolean>;
  silenciarAlmacenNoAsignado?: boolean;
  titulo?: string;
  ocultarTitulo?: boolean;
  accionesEn?: HTMLElement | null;
  contexto?: string;
  controlStock?: boolean;
};

export function InsumosEnfermeriaPanel({ administrarInventario = false, pacienteSolicitud, requerirMotivoUso = false, busquedaExterna, onAlmacenSeleccionado, onUtilizar, soloBuscador = false, silenciarAlmacenNoAsignado = false, ocultarTitulo = false, accionesEn, controlStock = false, titulo = "Insumos de enfermería", contexto = "emergencias" }: InsumosEnfermeriaPanelProps = {}) {
  const modalInventario = useRef<HTMLDialogElement>(null);
  const [listadoIdeal, setListadoIdeal] = useState<InventarioIdeal[]>([]);
  const [itemIdeal, setItemIdeal] = useState("");
  const [stockIdeal, setStockIdeal] = useState("");
  const [guardandoIdeal, setGuardandoIdeal] = useState(false);
  const [errorIdeal, setErrorIdeal] = useState("");
  const abrirInventario = async () => {
    setErrorIdeal(""); setItemIdeal(""); setStockIdeal(""); setListadoIdeal([]);
    setGuardandoIdeal(true);
    modalInventario.current?.showModal();
    try { setListadoIdeal((await inventarioIdeal(contexto)).data); }
    catch (fallo) { setErrorIdeal(fallo instanceof Error ? fallo.message : "No se pudo cargar el listado."); }
    finally { setGuardandoIdeal(false); }
  };
  const registrarIdeal = async (evento: FormEvent) => {
    evento.preventDefault();
    if (guardandoIdeal) return;
    setGuardandoIdeal(true); setErrorIdeal("");
    try {
      await guardarInventarioIdeal(contexto, Number(itemIdeal), Number(stockIdeal));
      setListadoIdeal((await inventarioIdeal(contexto)).data);
      setItemIdeal(""); setStockIdeal("");
      notificar("exito", "Inventario registrado", "El listado y stock ideal se guardaron sin modificar las existencias.");
    } catch (fallo) { setErrorIdeal(fallo instanceof Error ? fallo.message : "No se pudo guardar el listado."); }
    finally { setGuardandoIdeal(false); }
  };
  const [subvistaAlmacen, setSubvistaAlmacen] = useState<"insumos" | "historial">("insumos");
  const [buscarHistorial, setBuscarHistorial] = useState("");
  const reporteModal = useRef<HTMLDialogElement>(null);
  const [reporteDesde, setReporteDesde] = useState("");
  const [reporteHasta, setReporteHasta] = useState("");
  const [fechaReporte, setFechaReporte] = useState("solicitud");
  const [generandoReporte, setGenerandoReporte] = useState(false);
  const [exportandoInventario, setExportandoInventario] = useState(false);
  const [estadoHistorial, setEstadoHistorial] = useState("");
  const mostrarHistorial = contexto === "internacion" && subvistaAlmacen === "historial";
  const [opciones, setOpciones] = useState<OpcionesInsumos>({ almacenes: [], catalogo: [] });
  const [almacen, setAlmacen] = useState("");
  useEffect(() => {
    const elegido = opciones.almacenes.find(item => String(item.id) === almacen);
    onAlmacenSeleccionado?.(elegido ? { id: elegido.id, nombre: `${elegido.sucursal} · ${elegido.nombre}` } : null);
  }, [almacen, opciones.almacenes, onAlmacenSeleccionado]);
  const [estado, setEstado] = useState("activos");
  const [buscarStock, setBuscarStock] = useState("");
  useEffect(() => {
    if (busquedaExterna !== undefined) {
      setBuscarStock(busquedaExterna.trim().length >= 2 ? busquedaExterna : "");
      setSugerenciasAbiertas(busquedaExterna.trim().length >= 2);
    }
  }, [busquedaExterna]);
  const [paginaStock, setPaginaStock] = useState(1);
  const [sugerenciasAbiertas, setSugerenciasAbiertas] = useState(false);
  const buscadorStock = useRef<HTMLDivElement>(null);
  const [seleccionado, setSeleccionado] = useState<ItemInsumos | null>(null);
  const [cantidadUso, setCantidadUso] = useState("1");
  const [motivoUso, setMotivoUso] = useState("");
  const [errorUso, setErrorUso] = useState("");
  const modalUso = useRef<HTMLDialogElement>(null);
  const tituloUso = useId();
  const usoEnCurso = useRef(false);
  const [utilizando, setUtilizando] = useState<number | null>(null);
  const intentosUso = useRef(new Map<number, string>());
  const [stock, setStock] = useState<StockInsumos[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudInsumos[]>([]);
  const [cargando, setCargando] = useState(true), [error, setError] = useState(""), [version, setVersion] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const idSolicitud = useRef(crypto.randomUUID());
  const [lineas, setLineas] = useState<{ item_id: string; cantidad: string }[]>([]);
  const [observacion, setObservacion] = useState(""), [enviando, setEnviando] = useState(false), [errorSolicitud, setErrorSolicitud] = useState("");
  const servicioSolicitud = ({ ambulancia: "Ambulancia", emergencias: "Emergencias", "triaje-ambulatorio": "Triaje y signos vitales", internacion: "Internación", uci: "Terapia intensiva (UCI)", quirofano: "Quirófano" } as Record<string, string>)[contexto] || contexto;
  useEffect(() => {
    if (seleccionado) modalUso.current?.showModal();
  }, [seleccionado]);
  useEffect(() => {
    if (!sugerenciasAbiertas || busquedaExterna !== undefined) return;
    const cerrarFuera = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !buscadorStock.current?.contains(evento.target)) setSugerenciasAbiertas(false);
    };
    document.addEventListener("pointerdown", cerrarFuera);
    return () => document.removeEventListener("pointerdown", cerrarFuera);
  }, [sugerenciasAbiertas, busquedaExterna]);
  useEffect(() => {
    let vigente = true;
    setCargando(true);
    void opcionesInsumos(contexto).then((datos) => {
      if (!vigente) return;
      setOpciones(datos);
      if (!silenciarAlmacenNoAsignado && !datos.almacenes.length) {
        notificar("advertencia", "Almacén de servicio no disponible", "Verifica la asignación del servicio y tu acceso al almacén.");
      }
      setAlmacen((actual) => datos.almacenes.some((a) => String(a.id) === actual) ? actual : datos.almacenes.length === 1 ? String(datos.almacenes[0].id) : "");
      setError("");
    }).catch((fallo: Error) => { if (vigente) setError(fallo.message); }).finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [contexto, version, silenciarAlmacenNoAsignado]);
  useEffect(() => {
    setStock([]);
    setSolicitudes([]);
    if (!almacen) return;
    let vigente = true, leyendo = false;
    const cargar = async () => {
      if (leyendo) return;
      leyendo = true;
      try {
        const [existencias, pedidos] = await Promise.all([stockInsumos(Number(almacen), contexto), solicitudesInsumos()]);
        if (vigente) { setStock(existencias.data); setSolicitudes(pedidos.data); setError(""); }
      } catch (fallo) { if (vigente) setError(fallo instanceof Error ? fallo.message : "No se pudo actualizar el stock."); }
      finally { leyendo = false; if (vigente) setCargando(false); }
    };
    setCargando(true);
    void cargar();
    const timer = window.setInterval(cargar, 5000);
    window.addEventListener("enfermeria:stock-actualizado", cargar);
    window.addEventListener("storage", cargar);
    return () => { vigente = false; window.clearInterval(timer); window.removeEventListener("enfermeria:stock-actualizado", cargar); window.removeEventListener("storage", cargar); };
  }, [almacen, contexto, version]);
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
  const [filtroStock, setFiltroStock] = useState("todos");
  const filtrarStock = (existencias: StockInsumos[]) => existencias.filter((item) =>
    (item.estado === "ACTIVO" && item.estado_producto === "ACTIVO") === (estado === "activos") &&
    (!controlStock || filtroStock === "todos" || (filtroStock === "vencidos" ? Number(item.cantidadVencida ?? 0) > 0 : Number(item.cantidadVendible ?? item.cantidad) <= 0)) &&
    normalizar(`${item.nombre} ${item.codigo || ""} ${item.unidad}`).includes(normalizar(buscarStock)),
  );
  const visibles = filtrarStock(stock);
  const filasPorPagina = 10;
  const totalItems = almacen && !error ? visibles.length : 0;
  const paginasStock = Math.max(1, Math.ceil(totalItems / filasPorPagina));
  const paginaActualStock = Math.min(paginaStock, paginasStock);
  const inicioStock = (paginaActualStock - 1) * filasPorPagina;
  const itemsPagina = visibles.slice(inicioStock, inicioStock + filasPorPagina);
  useEffect(() => { setPaginaStock(1); }, [buscarStock, estado, almacen, filtroStock]);
  const resultadosBusqueda = buscarStock.trim()
    ? (controlStock ? visibles : opciones.catalogo).filter((item) =>
        normalizar(`${item.nombre} ${item.codigo || ""} ${item.unidad}`).includes(normalizar(buscarStock)) &&
        (estado === "activos" ? !stock.some((existencia) => existencia.id === item.id) || visibles.some((existencia) => existencia.id === item.id) : visibles.some((existencia) => existencia.id === item.id)),
      )
    : [];
  const resultadosSolicitud = busqueda.trim()
    ? opciones.catalogo.filter((item) =>
        normalizar(`${item.nombre} ${item.codigo || ""} ${item.unidad}`).includes(normalizar(busqueda)) &&
        !lineas.some((linea) => Number(linea.item_id) === item.id),
      ).slice(0, 8)
    : [];
  const pedidosAlmacen = solicitudes.filter((pedido) => Number(pedido.almacen_destino_id) === Number(almacen));
  const pedidosHistorial = pedidosAlmacen.filter(pedido =>
    (!estadoHistorial || pedido.estado === estadoHistorial) &&
    normalizar(`${pedido.servicio || ""} ${pedido.solicitante || ""} ${pedido.detalles.map(detalle => detalle.nombre).join(" ")}`).includes(normalizar(buscarHistorial)),
  );
  const exportarInventario = async () => {
    if (exportandoInventario || cargando || error) return;
    if (!almacen && opciones.almacenes.length) {
      notificar("advertencia", "Exportar inventario", "Selecciona el almacén que deseas exportar.");
      return;
    }
    setExportandoInventario(true);
    try {
      const actuales = almacen ? filtrarStock((await stockInsumos(Number(almacen), contexto)).data) : [];
      const destino = opciones.almacenes.find(item => String(item.id) === almacen);
      const { crearReporteInsumosPdf } = await import('./reporteInsumosPdf');
      const fecha = new Date();
      const pdf = await crearReporteInsumosPdf({
        insumos: actuales, servicio: servicioSolicitud, almacen: destino?.nombre || almacen || 'Sin almacén asignado',
        sucursal: destino?.sucursal || '—', controlStock, fecha,
        filtros: `Estado: ${estado === 'activos' ? 'Activos' : 'Inactivos'} · Búsqueda: ${buscarStock.trim() || 'Todas'}${controlStock ? ` · Existencias: ${filtroStock === 'todos' ? 'Todas' : filtroStock === 'vencidos' ? 'Con unidades vencidas' : 'Sin unidades utilizables'}` : ''}`,
      });
      pdf.save(`inventario-insumos-${contexto}-${almacen || 'sin-almacen'}-${fecha.toLocaleDateString('sv-SE', { timeZone: 'America/La_Paz' })}.pdf`);
    } catch {
      notificar("error", "Exportar inventario", "No se pudo generar el inventario. Intenta nuevamente.");
    } finally {
      setExportandoInventario(false);
    }
  };
  const abrir = () => {
    idSolicitud.current = crypto.randomUUID(); setLineas([]); setObservacion("");   setBusqueda(""); setErrorSolicitud(""); modal.current?.showModal();
    if (!almacen && !silenciarAlmacenNoAsignado) {
      notificar("advertencia", "Falta el almacén de destino", "Puedes preparar la lista. Para enviarla, solicita a Administración que te asigne un almacén.");
    }
    if (!cargando && !opciones.catalogo.length) {
      notificar("advertencia", "Catálogo sin insumos", "No hay insumos disponibles en el catálogo para solicitar.");
    }
  };
  const exportarHistorial = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (reporteDesde && reporteHasta && reporteDesde > reporteHasta) {
      notificar("advertencia", "Fechas incorrectas", "La fecha desde debe ser anterior o igual a la fecha hasta.");
      return;
    }
    setGenerandoReporte(true);
    try {
      const filas = pedidosHistorial.filter(pedido => {
        const fecha = fechaReporte === "dispensacion" ? pedido.dispensado_en : pedido.created_at;
        if (!fecha) return false;
        const dia = new Date(fecha).toLocaleDateString("sv-SE");
        return (!reporteDesde || dia >= reporteDesde) && (!reporteHasta || dia <= reporteHasta);
      });
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const pdf = new jsPDF({ orientation: "landscape" });
      pdf.setFontSize(16);
      pdf.text("Historial de descargos - Internacion", 14, 18);
      pdf.setFontSize(10);
      pdf.text(`Periodo: ${reporteDesde || "Inicio"} / ${reporteHasta || "Actualidad"} | Fecha: ${fechaReporte} | Estado: ${estadoHistorial || "Todos"}`, 14, 27);
      autoTable(pdf, { startY: 34, head: [["Solicitud", "Servicio", "Solicitante", "Insumos", "Estado", "Dispensacion"]], body: filas.map(pedido => [new Date(pedido.created_at).toLocaleString("es-BO"), pedido.servicio || "-", pedido.solicitante || "-", pedido.detalles.map(detalle => `${detalle.nombre} (${detalle.cantidad})`).join(", "), pedido.estado, pedido.dispensado_en ? new Date(pedido.dispensado_en).toLocaleString("es-BO") : "-"]), styles: { fontSize: 8 }, headStyles: { fillColor: [8, 126, 169] } });
      pdf.save("descargos-internacion.pdf");
      reporteModal.current?.close();
    } catch {
      notificar("error", "Reporte", "No se pudo generar el reporte.");
    } finally {
      setGenerandoReporte(false);
    }
  };
  const agregarSeleccionado = (item: ItemInsumos) => {
    setSugerenciasAbiertas(false);
    setSeleccionado(item);
    setCantidadUso("1");
    setMotivoUso("");
    setErrorUso("");
    setBuscarStock("");
  };
  const agregarASolicitud = (item: ItemInsumos) => {
    if (lineas.length >= 30) return;
    setLineas((actuales) => actuales.some((linea) => Number(linea.item_id) === item.id)
      ? actuales
      : [...actuales, { item_id: String(item.id), cantidad: "1" }]);
    setBusqueda("");
    setErrorSolicitud("");
  };
  const utilizarSeleccionado = async (item: ItemInsumos, cantidad: string) => {
    if (usoEnCurso.current) return;
    if (requerirMotivoUso && !motivoUso.trim()) {
      setErrorUso("Indica el motivo de uso antes de registrar el consumo.");
      return;
    }
    const cantidadNumerica = Number(cantidad);
    if (!Number.isFinite(cantidadNumerica) || cantidadNumerica <= 0) {
      setErrorUso("Escribe una cantidad mayor que cero.");
      return;
    }
    if (!onUtilizar) {
      setErrorUso("Abre los insumos desde la atención del paciente para registrar su uso.");
      return;
    }
    if (!almacen) {
      setErrorUso("Selecciona un almacén autorizado para descontar el insumo.");
      return;
    }
    const solicitudId = intentosUso.current.get(item.id) || crypto.randomUUID();
    intentosUso.current.set(item.id, solicitudId);
    usoEnCurso.current = true;
    setErrorUso("");
    setUtilizando(item.id);
    try {
      if (await onUtilizar(item, cantidadNumerica, Number(almacen), solicitudId, requerirMotivoUso ? motivoUso.trim() : undefined)) {
        intentosUso.current.delete(item.id);
        modalUso.current?.close();
        window.dispatchEvent(new Event("enfermeria:stock-actualizado"));
      } else { setErrorUso("No se pudo registrar el uso. Revisa el aviso e intenta nuevamente."); }
    } catch (fallo) {
      setErrorUso(fallo instanceof Error ? fallo.message : "No se pudo registrar el uso. Intenta nuevamente.");
    } finally {
      usoEnCurso.current = false;
      setUtilizando(null);
    }
  };
  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true); setErrorSolicitud("");
    try {
      if (!almacen || !servicioSolicitud.trim() || !lineas.length || lineas.some((linea) => !linea.item_id || !Number.isFinite(Number(linea.cantidad)) || Number(linea.cantidad) <= 0) || new Set(lineas.map((linea) => linea.item_id)).size !== lineas.length) throw new Error("Indica el servicio y agrega al menos un insumo con cantidad válida.");
      const pacientes = pacienteSolicitud?.trim() ? [pacienteSolicitud.trim()] : [];
      await enviarSolicitudInsumos({ id: idSolicitud.current, almacen_destino_id: Number(almacen), area: contexto, servicio: servicioSolicitud.trim(), pacientes, detalles: lineas.map((linea) => ({ item_id: Number(linea.item_id), cantidad: Number(linea.cantidad) })), observacion });
      modal.current?.close(); setVersion((actual) => actual + 1);
      notificar("exito", "Solicitud enviada a Farmacia", "Las cantidades se sumarán a tu almacén cuando Farmacia confirme la dispensación.");
    } catch (fallo) { setErrorSolicitud(fallo instanceof Error ? fallo.message : "No se pudo enviar la solicitud."); }
    finally { setEnviando(false); }
  };
  return (
    <section className={`em-panel em-insumos-enfermeria ${contexto === "internacion" ? "em-insumos-internacion" : ""} ${titulo === "Almacén de insumos" ? "em-insumos-almacen" : ""}`} aria-label={ocultarTitulo || contexto === "internacion" ? titulo : undefined} aria-labelledby={ocultarTitulo || contexto === "internacion" ? undefined : "em-insumos-enfermeria-titulo"}>
      {accionesEn && !controlStock && createPortal(<button type="button" className="em-insumos-actualizar" disabled={cargando} onClick={() => setVersion(v => v + 1)}><Icon name="refresh" size={16} />{cargando ? "Actualizando…" : "Reintentar"}</button>, accionesEn)}
      {!ocultarTitulo && contexto !== "internacion" && <header className="em-panel-titulo">
        <div>
          <h3 id="em-insumos-enfermeria-titulo"><Icon name="package" size={22} />{titulo}</h3>
          {titulo === "Almacén de insumos" && <button type="button" className="em-insumos-actualizar" disabled={cargando} onClick={() => setVersion(v => v + 1)}><Icon name="refresh" size={16} />{cargando ? "Actualizando…" : "Reintentar"}</button>}
        </div>
      </header>}
      {contexto === "internacion" && <div className="em-insumos-subvistas-fila"><nav className="em-insumos-subvistas" aria-label="Secciones del almacén de insumos">
        <button type="button" aria-current={!mostrarHistorial ? "page" : undefined} onClick={() => setSubvistaAlmacen("insumos")}><Icon name="package" size={17} /> Insumos</button>
        <button type="button" aria-current={mostrarHistorial ? "page" : undefined} onClick={() => setSubvistaAlmacen("historial")}><Icon name="fileText" size={17} /> Historial de descargos</button>
      </nav>{titulo !== "Almacén de insumos" && <button type="button" className="em-insumos-actualizar" disabled={cargando} onClick={() => setVersion(v => v + 1)}><Icon name="refresh" size={16} />{cargando ? "Actualizando…" : "Reintentar"}</button>}</div>}
      {!mostrarHistorial && <>
      <div className="em-insumos-enfermeria-herramientas">
        {opciones.almacenes.length > 1 && <label className="em-insumos-filtro">Almacén
          <select value={almacen} onChange={(evento) => setAlmacen(evento.target.value)}>
            <option value="">Seleccionar almacén</option>
            {opciones.almacenes.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.nombre} · {opcion.sucursal}</option>)}
          </select>
        </label>}
        <div className="em-insumos-buscar-contenedor" ref={buscadorStock}
          onBlur={(evento) => { if (busquedaExterna === undefined && !evento.currentTarget.contains(evento.relatedTarget)) setSugerenciasAbiertas(false); }}
          onKeyDown={(evento) => { if (evento.key === "Escape") { evento.preventDefault(); evento.stopPropagation(); setSugerenciasAbiertas(false); } }}>
          {busquedaExterna === undefined && <label className="em-insumos-buscar">
            <span><Icon name="search" size={16} /><input type="search" aria-label="Buscar insumo" value={buscarStock} onFocus={() => setSugerenciasAbiertas(true)} onClick={() => setSugerenciasAbiertas(true)} onChange={(evento) => { setBuscarStock(evento.target.value); setSugerenciasAbiertas(true); }} placeholder="Nombre, código o unidad" /></span>
          </label>}
          {sugerenciasAbiertas && !!resultadosBusqueda.length && (
            <>
            {busquedaExterna !== undefined && <h4>Insumos</h4>}
            <div className="em-insumos-resultados" role="listbox" aria-label="Resultados de insumos">
              {resultadosBusqueda.slice(0, 8).map((item) => (
                <button className={claseVencimiento(item.fechaVencimiento)} key={item.id} type="button" role="option" aria-selected="false" onClick={() => agregarSeleccionado(item)}>
                  <span><strong>{item.nombre}</strong><small>Código: {item.codigo || "Sin código"} · Unidad: {item.unidad}</small><VencimientoMedicamento fecha={item.fechaVencimiento} /></span>
                  <b>Seleccionar</b>
                </button>
              ))}
            </div>
            </>
          )}
          {sugerenciasAbiertas && buscarStock.trim() && !resultadosBusqueda.length && (
            <div className="em-insumos-resultados em-insumos-resultados-vacio" role="status"><strong>{cargando ? "Consultando insumos…" : error ? "No se pudo consultar el catálogo" : "No se encontraron coincidencias"}</strong><span>{cargando ? "Espera un momento mientras se cargan los resultados." : error ? "Utiliza Reintentar para volver a consultar los insumos." : <>No hay resultados para “{buscarStock.trim()}”. Prueba otro nombre, código o unidad, o revisa el filtro.</>}</span></div>
          )}
        </div>
        {!soloBuscador && <label className="em-insumos-filtro">
          <select aria-label="Filtrar insumos por estado" value={estado} onChange={(evento) => setEstado(evento.target.value)}>
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
          </select>
        </label>}
        {controlStock && <label className="em-insumos-filtro">Existencias
          <select value={filtroStock} onChange={evento => setFiltroStock(evento.target.value)}>
            <option value="todos">Todas</option>
            <option value="sin-disponibles">Sin unidades utilizables</option>
            <option value="vencidos">Con unidades vencidas</option>
          </select>
        </label>}
        {!soloBuscador && <button type="button" className="em-insumos-exportar" onClick={exportarInventario} disabled={exportandoInventario || cargando || !!error} title={!almacen && !opciones.almacenes.length ? "Exportar reporte sin almacén asignado" : !almacen ? "Selecciona un almacén para exportar" : "Exportar todos los insumos que coinciden con los filtros, de todas las páginas"}>
          <Icon name="download" size={16} /> {exportandoInventario ? "Exportando…" : "Exportar inventario"}
        </button>}
        {!soloBuscador && administrarInventario && opciones.puedeRegistrarInventario && <button type="button" className="em-insumos-exportar" onClick={abrirInventario} disabled={cargando}><Icon name="plus" size={16} /> Registrar inventario</button>}
        {!soloBuscador && !controlStock && <button type="button" className="em-primario" onClick={abrir}>
          <Icon name="package" size={16} /> Solicitar descargo
        </button>}
      </div>
      {error && <p role="alert" className="em-error">{error} <button type="button" onClick={() => setVersion((actual) => actual + 1)}>Reintentar</button></p>}
      {cargando && <p role="status">Cargando insumos…</p>}
      {!soloBuscador && <>
      <div className="em-insumos-tabla-scroll" role="region" aria-label="Existencias del almacén de insumos" tabIndex={0} aria-busy={cargando}>
        <table className="em-insumos-tabla em-insumos-tabla-existencias">
          <caption className="em-insumos-tabla-caption">Ítems y cantidades del almacén seleccionado</caption>
          <thead><tr><th scope="col">Ítem</th><th scope="col">Código</th><th scope="col">{controlStock ? "Cantidad utilizable" : "Cantidad"}</th><th scope="col">Familia</th><th scope="col">Estado vencimiento</th><th scope="col">Acciones</th></tr></thead>
          <tbody>
            {cargando || error || !almacen || !visibles.length ? <tr><td colSpan={6}><div className="em-insumos-tabla-vacia"><Icon name="package" size={30} /><strong>{cargando ? "Cargando insumos…" : error ? "No se pudieron consultar las existencias" : !almacen ? "Selecciona un almacén asignado para consultar sus insumos" : buscarStock.trim() ? "No hay insumos que coincidan con la búsqueda" : "No hay insumos disponibles con este filtro"}</strong></div></td></tr> : itemsPagina.map(item => <tr key={item.id} className={claseVencimiento(item.fechaVencimiento)}>
              <td><strong>{item.nombre}</strong><small>Vence: {fechaVencimientoVisible(item.fechaVencimiento)}</small>{Number(item.cantidadVencida || 0) > 0 && <span className="med-vencimiento med-vencimiento--azul">{Number(item.cantidadVencida)} unidad(es) vencidas · separar / retirar</span>}</td>
              <td className="em-insumos-tabla-codigo">{item.codigo || "Sin código"}</td>
              <td><span className="em-insumos-tabla-cantidad">{Number(controlStock ? item.cantidadVendible ?? item.cantidad : item.cantidad).toLocaleString("es-BO", { maximumFractionDigits: 3 })}</span> <small>{item.unidad}</small></td>
              <td>{item.familia || "Sin familia"}</td>
              <td><EstadoVencimiento fecha={item.fechaVencimiento} /></td>
              <td><button type="button" className="em-insumos-tabla-accion" onClick={() => agregarSeleccionado(item)}><Icon name={onUtilizar ? "package" : "eye"} size={16} />{onUtilizar ? "Utilizar" : "Ver detalle"}</button></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <nav className="em-insumos-paginacion" aria-label="Paginación de insumos de enfermería">
        <span role="status">{cargando ? "Consultando insumos…" : `${totalItems ? inicioStock + 1 : 0}–${Math.min(inicioStock + filasPorPagina, totalItems)} de ${totalItems} ítems`}</span>
        <div>
          <small>10 por página</small>
          <button type="button" aria-label="Página anterior de insumos" disabled={cargando || paginaActualStock <= 1} onClick={() => setPaginaStock(paginaActualStock - 1)}><Icon name="chevronLeft" size={16} /> Anterior</button>
          <span>Página {paginaActualStock} de {paginasStock}</span>
          <button type="button" aria-label="Página siguiente de insumos" disabled={cargando || paginaActualStock >= paginasStock} onClick={() => setPaginaStock(paginaActualStock + 1)}>Siguiente <Icon name="chevronRight" size={16} /></button>
        </div>
      </nav>
      {titulo === "Almacén de insumos" && <footer className="em-insumos-resumen"><span>{cargando ? "Consultando insumos…" : !almacen ? "Sin almacén seleccionado" : `${visibles.length} ${visibles.length === 1 ? "ítem disponible" : "ítems disponibles"}`}</span>{almacen && <span>{opciones.almacenes.find(a => String(a.id) === almacen)?.nombre}</span>}</footer>}
      </>}
      </>}
      {mostrarHistorial && <section aria-label="Historial de descargos">
        <div className="em-insumos-enfermeria-herramientas">
          {opciones.almacenes.length > 1 && <label className="em-insumos-filtro">Almacén<select value={almacen} onChange={evento => setAlmacen(evento.target.value)}><option value="">Seleccionar almacén</option>{opciones.almacenes.map(opcion => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}</select></label>}
          <label className="em-insumos-buscar em-historial-buscar">Buscar descargo<span><Icon name="search" size={16} /><input type="search" value={buscarHistorial} onChange={evento => setBuscarHistorial(evento.target.value)} placeholder="Insumo, servicio o solicitante" /></span></label>
          <label className="em-insumos-filtro">Estado<select value={estadoHistorial} onChange={evento => setEstadoHistorial(evento.target.value)}><option value="">Todos los estados</option><option value="pendiente">Pendiente</option><option value="dispensada">Dispensada</option><option value="anulada">Anulada</option></select></label>
        </div>
        {error && <p role="alert" className="em-error">{error}</p>}
        <div className="em-insumos-tabla-scroll" role="region" aria-label="Descargos solicitados a Farmacia" tabIndex={0} aria-busy={cargando}>
          <table className="em-insumos-tabla em-historial-descargos-tabla">
            <caption className="em-insumos-tabla-caption">Solicitudes de descargo del almacén seleccionado y su estado en Farmacia</caption>
            <thead><tr><th scope="col">Fecha de solicitud</th><th scope="col">Servicio</th><th scope="col">Solicitante</th><th scope="col">Insumos solicitados</th><th scope="col">Estado</th><th scope="col">Fecha de dispensación</th></tr></thead>
            <tbody>
              {cargando || error || !almacen || !pedidosHistorial.length ? <tr><td colSpan={6}><div className="em-insumos-tabla-vacia"><Icon name="fileText" size={28} /><strong>{cargando ? "Cargando historial…" : error ? "No se pudo consultar el historial" : !almacen ? "Selecciona un almacén asignado para consultar sus descargos" : buscarHistorial || estadoHistorial ? "No hay descargos que coincidan con los filtros" : "Todavía no hay solicitudes de descargo en este almacén"}</strong></div></td></tr> : pedidosHistorial.map(pedido => <tr key={pedido.id}>
                <td>{new Date(pedido.created_at).toLocaleString("es-BO")}</td>
                <td>{pedido.servicio || "Sin especificar"}</td>
                <td>{pedido.solicitante || "Sin registro"}</td>
                <td>{pedido.detalles.map(detalle => <div key={detalle.item_id}><strong>{detalle.nombre}</strong><small>{Number(detalle.cantidad).toLocaleString("es-BO")} {detalle.unidad}</small></div>)}</td>
                <td><span className={`em-descargo-estado em-descargo-${pedido.estado}`}>{pedido.estado === "pendiente" ? "Pendiente" : pedido.estado === "anulada" ? "Anulada" : "Dispensada"}</span></td>
                <td>{pedido.dispensado_en ? new Date(pedido.dispensado_en).toLocaleString("es-BO") : "—"}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <footer className="em-insumos-resumen"><span>{pedidosHistorial.length} solicitudes{solicitudes.length >= 200 ? " · Últimas 200 solicitudes disponibles" : ""}</span><button type="button" className="em-descargos-exportar" disabled={cargando || !!error || !almacen} onClick={() => reporteModal.current?.showModal()}><Icon name="download" size={16} /> Exportar reporte</button></footer>
        <dialog ref={reporteModal} className="em-descargos-reporte-modal" aria-label="Exportar historial de descargos">
          <form onSubmit={exportarHistorial}>
            <header><h3>Exportar reporte</h3><button type="button" aria-label="Cerrar" onClick={() => reporteModal.current?.close()}><Icon name="close" size={18} /></button></header>
            <div className="em-descargos-reporte-cuerpo">
              <label>Parámetro de fecha<select value={fechaReporte} onChange={e => setFechaReporte(e.target.value)}><option value="solicitud">Fecha de solicitud</option><option value="dispensacion">Fecha de dispensación</option></select></label>
              <div className="em-descargos-reporte-fechas"><label>Fecha desde<input type="date" value={reporteDesde} onChange={e => setReporteDesde(e.target.value)} max={reporteHasta || undefined} /></label><label>Fecha hasta<input type="date" value={reporteHasta} onChange={e => setReporteHasta(e.target.value)} min={reporteDesde || undefined} /></label></div>
              <p>Se aplicarán el almacén, la búsqueda y el estado seleccionados. Incluye las solicitudes cargadas en el historial (hasta 200).</p>
            </div>
            <footer><button type="button" onClick={() => reporteModal.current?.close()}>Cancelar</button><button type="submit" className="em-primario" disabled={generandoReporte}>{generandoReporte ? "Generando…" : "Generar PDF"}</button></footer>
          </form>
        </dialog>
      </section>}
      {administrarInventario && opciones.puedeRegistrarInventario && <dialog ref={modalInventario} className="em-insumos-solicitud-modal em-inventario-ideal-modal" aria-label="Registrar inventario del servicio" onCancel={evento => { if (guardandoIdeal) evento.preventDefault(); }}>
        <form onSubmit={registrarIdeal}>
          <header><div><h3>Registrar inventario</h3><p>{servicioSolicitud} · Listado de insumos y stock ideal</p></div><button type="button" aria-label="Cerrar inventario" disabled={guardandoIdeal} onClick={() => modalInventario.current?.close()}><Icon name="close" size={18} /></button></header>
          <p>Define qué insumos debe tener el servicio. Las existencias se reciben mediante descargos de Farmacia.</p>
          <label>Insumo<select required value={itemIdeal} disabled={guardandoIdeal} onChange={evento => { setItemIdeal(evento.target.value); const actual = listadoIdeal.find(item => item.item_id === Number(evento.target.value)); setStockIdeal(actual ? String(actual.stock_ideal) : ""); }}><option value="">Seleccionar insumo del catálogo</option>{opciones.catalogo.map(item => <option key={item.id} value={item.id}>{item.nombre} · {item.codigo || "Sin código"} · {item.unidad}</option>)}</select></label>
          <label>Stock ideal<input type="number" required min="0.001" max="100000000" step="0.001" value={stockIdeal} disabled={guardandoIdeal} onChange={evento => setStockIdeal(evento.target.value)} /></label>
          {errorIdeal && <p role="alert" className="em-error">{errorIdeal}</p>}
          <footer><button type="button" disabled={guardandoIdeal} onClick={() => modalInventario.current?.close()}>Cerrar</button><button type="submit" className="em-primario" disabled={guardandoIdeal || !itemIdeal || !stockIdeal}>{guardandoIdeal ? "Guardando…" : "Guardar insumo y stock ideal"}</button></footer>
          <h4>Insumos definidos para el servicio</h4>
          {listadoIdeal.length ? <table><thead><tr><th>Insumo</th><th>Stock ideal</th><th>Acción</th></tr></thead><tbody>{listadoIdeal.map(item => <tr key={item.item_id}><td>{item.nombre}</td><td>{Number(item.stock_ideal).toLocaleString("es-BO")}</td><td><button type="button" disabled={guardandoIdeal} onClick={() => { setItemIdeal(String(item.item_id)); setStockIdeal(String(item.stock_ideal)); }}>Editar</button></td></tr>)}</tbody></table> : <p>{guardandoIdeal ? "Cargando listado…" : "Todavía no se definieron insumos para este servicio."}</p>}
        </form>
      </dialog>}
      <dialog ref={modalUso} className="em-insumos-solicitud-modal em-insumos-uso-modal" aria-labelledby={tituloUso}
        onCancel={(evento) => { if (usoEnCurso.current) evento.preventDefault(); }}
        onClose={() => { setSeleccionado(null); setErrorUso(""); }}>
        {seleccionado && <form onSubmit={(evento) => { evento.preventDefault(); void utilizarSeleccionado(seleccionado, cantidadUso); }}>
          <header><div><h3 id={tituloUso}>{requerirMotivoUso ? "Registrar uso" : "Aplicar insumo"}</h3><p>{requerirMotivoUso ? "Indica la cantidad y el motivo de uso en este paciente." : "Revisa la información e indica la cantidad a utilizar."}</p></div><button type="button" aria-label="Cerrar ventana" disabled={utilizando !== null} onClick={() => modalUso.current?.close()}>×</button></header>
          <div className="em-insumos-uso-producto"><Icon name="package" size={24} /><div><span>Insumo seleccionado</span><strong>{seleccionado.nombre}</strong></div></div>
          <dl className="em-insumos-uso-datos"><div><dt>Código</dt><dd>{seleccionado.codigo || "Sin código"}</dd></div><div><dt>Unidad</dt><dd>{seleccionado.unidad}</dd></div><div><dt>Almacén</dt><dd>{opciones.almacenes.find((opcion) => String(opcion.id) === almacen)?.nombre || "Sin almacén asignado"}</dd></div><div><dt>Stock disponible</dt><dd>{!almacen || cargando || error ? "No disponible" : `${stock.find((item) => item.id === seleccionado.id)?.cantidad ?? 0} ${seleccionado.unidad}`}</dd></div></dl>
          <label>Cantidad a utilizar ({seleccionado.unidad})<input autoFocus required type="number" inputMode="decimal" min="0.001" step="0.001" value={cantidadUso} disabled={utilizando !== null} onChange={(evento) => { setCantidadUso(evento.target.value); setErrorUso(""); }} /></label>
          {requerirMotivoUso && <label>Motivo de uso<textarea required maxLength={900} rows={3} value={motivoUso} disabled={utilizando !== null} onChange={evento => { setMotivoUso(evento.target.value); setErrorUso(""); }} placeholder="Indica por qué se utiliza en este paciente" /></label>}
          {!onUtilizar && <p className="em-insumos-solicitud-aviso">Abre la atención de un paciente para aplicar este insumo.</p>}
          {!almacen && <p className="em-insumos-solicitud-aviso">Necesitas un almacén asignado para aplicar el insumo.</p>}
          {errorUso && <p role="alert" className="em-error">{errorUso}</p>}
          <footer><button type="button" disabled={utilizando !== null} onClick={() => modalUso.current?.close()}>Cancelar</button><button type="submit" className="em-primario" disabled={utilizando !== null || !onUtilizar || !almacen}>{utilizando !== null ? "Registrando…" : requerirMotivoUso ? "Registrar uso" : "Aplicar"}</button></footer>
        </form>}
      </dialog>
      {!soloBuscador && contexto !== "internacion" && !!pedidosAlmacen.length && <details className="em-insumos-solicitudes"><summary>Solicitudes a Farmacia · {pedidosAlmacen.filter((pedido) => pedido.estado === "pendiente").length} pendientes</summary>
        {pedidosAlmacen.map((pedido) => <article key={pedido.id}><div><strong>{pedido.detalles.map((detalle) => `${detalle.nombre} (${detalle.cantidad} ${detalle.unidad})`).join(", ")}</strong><small>{new Date(pedido.created_at).toLocaleString("es-BO")}</small></div><span>{pedido.estado === "pendiente" ? "Pendiente de Farmacia" : "Dispensada"}</span></article>)}
      </details>}
      <dialog ref={modal} className="em-insumos-solicitud-modal em-insumos-pedido" aria-label="Solicitar descargo a Farmacia" onCancel={(evento) => { if (enviando) evento.preventDefault(); }}>
        <form onSubmit={enviar}>
          <header className="em-insumos-pedido-cabecera"><span className="em-insumos-pedido-icono"><Icon name="package" size={23} /></span><div><h3>Solicitar descargo a Farmacia</h3>{almacen && <p>Destino: {opciones.almacenes.find((a) => String(a.id) === almacen)?.nombre}</p>}</div><button type="button" disabled={enviando} aria-label="Cerrar solicitud" onClick={() => modal.current?.close()}><Icon name="close" size={18} /></button></header>
          <div className="em-insumos-pedido-cuerpo">
          <div className="em-insumos-solicitud-contexto"><label>Servicio solicitante<input readOnly value={servicioSolicitud} /></label>{pacienteSolicitud && <label>Paciente<input readOnly value={pacienteSolicitud} /></label>}</div>
          <div className="em-insumos-solicitud-buscador">
            <label htmlFor="em-insumos-solicitud-busqueda">Buscar insumos para agregar</label>
            <div className="em-insumos-solicitud-campo-busqueda"><Icon name="search" size={17} /><input id="em-insumos-solicitud-busqueda" type="search" disabled={enviando || lineas.length >= 30 || !opciones.catalogo.length} value={busqueda} onChange={(evento) => setBusqueda(evento.target.value)} placeholder="Escribe el nombre, código o unidad" /></div>
            {!!resultadosSolicitud.length && <div className="em-insumos-solicitud-resultados" role="listbox" aria-label="Resultados para agregar a la solicitud">
              {resultadosSolicitud.map((item) => <button className={claseVencimiento(item.fechaVencimiento)} key={item.id} type="button" role="option" aria-selected="false" disabled={enviando} onClick={() => agregarASolicitud(item)}>
                <span><strong>{item.nombre}</strong><small>{item.codigo || "Sin código"} · {item.unidad}</small><VencimientoMedicamento fecha={item.fechaVencimiento} /></span><b>+ Agregar</b>
              </button>)}
            </div>}
            {busqueda.trim() && !resultadosSolicitud.length && <p className="em-insumos-solicitud-sin-resultados">{lineas.length >= 30 ? "La solicitud permite hasta 30 insumos." : "No hay insumos disponibles que coincidan con la búsqueda."}</p>}
          </div>
          <section className="em-insumos-solicitud-seleccionados" aria-label="Insumos seleccionados">
            <header><h4>Insumos solicitados</h4><small>{lineas.length} de 30 seleccionados</small></header>
            {lineas.length ? <div className="em-insumos-solicitud-lineas">{lineas.map((linea) => {
              const item = opciones.catalogo.find((opcion) => String(opcion.id) === linea.item_id);
              if (!item) return null;
              return <article key={linea.item_id}>
                <div className="em-insumos-solicitud-producto"><strong>{item.nombre}</strong><small>{item.codigo || "Sin código"} · {item.unidad}</small></div>
                <label>Cantidad<input required disabled={enviando} type="number" min="0.001" max="100000" step="0.001" value={linea.cantidad} aria-label={`Cantidad de ${item.nombre}`} onChange={(evento) => setLineas((actuales) => actuales.map((actual) => actual.item_id === linea.item_id ? { ...actual, cantidad: evento.target.value } : actual))} /></label>
                <button type="button" disabled={enviando} aria-label={`Quitar ${item.nombre}`} onClick={() => setLineas((actuales) => actuales.filter((actual) => actual.item_id !== linea.item_id))}>Quitar</button>
              </article>;
            })}</div> : <div className="em-insumos-solicitud-lista-vacia"><Icon name="package" size={25} /><strong>Aún no agregaste insumos</strong><span>Busca un insumo y elige “Agregar” para indicar la cantidad que necesitas.</span></div>}
          </section>
          <label>Observación<textarea maxLength={1000} disabled={enviando} value={observacion} onChange={(evento) => setObservacion(evento.target.value)} placeholder="Motivo de la reposición (opcional)" /></label>
          <p className="em-insumos-pedido-nota">La solicitud quedará pendiente. El stock se actualizará cuando Farmacia dispense los insumos.</p>
          {errorSolicitud && <p role="alert" className="em-error">{errorSolicitud}</p>}
          </div>
          <footer><button type="button" disabled={enviando} onClick={() => modal.current?.close()}>Cancelar</button><button type="submit" className="em-primario" disabled={enviando || !almacen || !servicioSolicitud.trim() || !lineas.length || !opciones.catalogo.length}>{enviando ? "Enviando…" : "Enviar solicitud"}</button></footer>
        </form>
      </dialog>
    </section>
  );
}
