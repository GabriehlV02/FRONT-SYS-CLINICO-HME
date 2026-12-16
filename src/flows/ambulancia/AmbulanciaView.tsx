import { fechaISOEnBolivia } from "../../utils/fechaBolivia";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AvisoTemporal } from "../../radius/componentes/AvisoTemporal";
import Icon from "../../radius/componentes/Icono";
import { usePacientes } from "../../radius/vistas/pacientes/usePacientes";
import { pacienteParaVista } from "../../radius/vistas/pacientes/pacientesApi";
import type { PacienteDemo } from "../../radius/datos/almacenDemo";
import { InsumosEnfermeriaPanel } from "../emergencias/InsumosEnfermeriaPanel";
import { InventarioActivos } from "../emergencias/InventarioActivos";
import "./AmbulanciaView.css";
import "./AmbulanciaLayout.css";

type Vista = "traslados" | "insumos" | "activos";
type Estado = "Programado" | "En curso" | "Finalizado" | "Cancelado";
type SolicitudAmbulancia = {
  cuentaId: string;
  paciente: string;
  ci: string;
  fecha: string;
  hora: string;
  motivo: string;
  destino: string;
};
type Traslado = {
  id: number;
  solicitudId?: string;
  fecha: string;
  paciente: string;
  origen: string;
  destino: string;
  tipo: string;
  responsable: string;
  estado: Estado;
  kilometrajeInicial: number;
  kilometrajeFinal?: number;
};
type Insumo = {
  id: number;
  nombre: string;
  categoria: string;
  cantidad: number;
  minimo: number;
  unidad: string;
  vence?: string;
};
type Carga = {
  id: number;
  fecha: string;
  litros: number;
  importe: number;
  kilometraje: number;
  proveedor: string;
};
type DatosAmbulancia = {
  traslados: Traslado[];
  insumos: Insumo[];
  cargas: Carga[];
  kilometrajeActual: number;
};

const STORAGE_KEY = "clinico-ambulancia-v1";
const REQUESTS_KEY = "hme:emergencias:traslados-ambulancia:v1";
const hoy = () => fechaISOEnBolivia();
const inicial: DatosAmbulancia = {
  traslados: [],
  insumos: [
    {
      id: 1,
      nombre: "Oxigeno medicinal",
      categoria: "Emergencia",
      cantidad: 2,
      minimo: 2,
      unidad: "balones",
    },
    {
      id: 2,
      nombre: "Guantes descartables",
      categoria: "Proteccion",
      cantidad: 18,
      minimo: 20,
      unidad: "pares",
    },
    {
      id: 3,
      nombre: "Gasas esteriles",
      categoria: "Curacion",
      cantidad: 40,
      minimo: 30,
      unidad: "unidades",
    },
  ] as Insumo[],
  cargas: [] as Carga[],
  kilometrajeActual: 0,
};

function leerDatos(): DatosAmbulancia {
  try {
    return {
      ...inicial,
      ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"),
    };
  } catch {
    return inicial;
  }
}

export function AmbulanciaView() {
  const [vista, setVista] = useState<Vista>("traslados");
  const [datos, setDatos] = useState(leerDatos);
  const [solicitudes, setSolicitudes] = useState<SolicitudAmbulancia[]>([]);
  const [solicitudSeleccionada, setSolicitudSeleccionada] =
    useState<SolicitudAmbulancia | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [filtroTipo, setFiltroTipo] = useState("Todos");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [modalProgramacionAbierto, setModalProgramacionAbierto] = useState(false);
  const [aviso, setAviso] = useState("");
  const [formulario, setFormulario] = useState({
    fecha: hoy(),
    paciente: "",
    origen: "Hospital Maria Esperanza",
    destino: "",
    tipo: "Traslado asistencial",
    responsable: "",
    kilometrajeInicial: "",
  });
  const [pacienteSeleccionado, setPacienteSeleccionado] =
    useState<PacienteDemo | null>(null);
  const {
    pacientes: fichasPacientes,
    cargandoPacientes,
    errorPacientes,
  } = usePacientes();
  const pacientesRegistrados = useMemo(
    () => fichasPacientes.map(pacienteParaVista),
    [fichasPacientes],
  );
  const coincidenciasPacientes = useMemo(() => {
    const consulta = formulario.paciente
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!consulta) return [];
    return pacientesRegistrados
      .filter((paciente) =>
        consulta.split(/\s+/).every((parte) =>
          `${paciente.nombres} ${paciente.primerApellido} ${paciente.segundoApellido} ${paciente.numeroDocumento}`
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .includes(parte),
        ),
      )
      .slice(0, 8);
  }, [formulario.paciente, pacientesRegistrados]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(datos));
  }, [datos]);
  useEffect(() => {
    const leerSolicitudes = () => {
      try {
        const guardadas = JSON.parse(
          localStorage.getItem(REQUESTS_KEY) || "{}",
        ) as Record<string, { fecha?: string; hora?: string; motivo?: string; destino?: string; paciente?: string; ci?: string }>;
        const idsRegistrados = new Set(
          leerDatos().traslados.map((traslado) => String(traslado.solicitudId || "")),
        );
        const pendientes = Object.entries(guardadas)
          .filter(([cuentaId]) => !idsRegistrados.has(cuentaId))
          .map(([cuentaId, solicitud]) => ({
            cuentaId,
            paciente: solicitud.paciente || `Paciente de Emergencias · ${cuentaId}`,
            ci: solicitud.ci || "",
            fecha: solicitud.fecha || hoy(),
            hora: solicitud.hora || "",
            motivo: solicitud.motivo || "Traslado solicitado desde Emergencias",
            destino: solicitud.destino || "",
          }));
        setSolicitudes(pendientes);
      } catch {
        setSolicitudes([]);
      }
    };
    leerSolicitudes();
    window.addEventListener("storage", leerSolicitudes);
    window.addEventListener("focus", leerSolicitudes);
    return () => {
      window.removeEventListener("storage", leerSolicitudes);
      window.removeEventListener("focus", leerSolicitudes);
    };
  }, []);
  useEffect(() => {
    const refrescarSolicitudes = () => {
      try {
        const guardadas = JSON.parse(
          localStorage.getItem(REQUESTS_KEY) || "{}",
        ) as Record<string, { fecha?: string; hora?: string; motivo?: string; destino?: string; paciente?: string; ci?: string }>;
        const pendientes = Object.entries(guardadas).map(([cuentaId, solicitud]) => ({
          cuentaId,
          paciente: solicitud.paciente || `Paciente de Emergencias · ${cuentaId}`,
          ci: solicitud.ci || "",
          fecha: solicitud.fecha || hoy(),
          hora: solicitud.hora || "",
          motivo: solicitud.motivo || "Traslado solicitado desde Emergencias",
          destino: solicitud.destino || "",
        }));
        setSolicitudes((actuales) => {
          const actualizadas = pendientes.filter((item) =>
            !leerDatos().traslados.some((traslado) => String(traslado.solicitudId || "") === item.cuentaId),
          );
          return JSON.stringify(actuales) === JSON.stringify(actualizadas) ? actuales : actualizadas;
        });
      } catch {
        setSolicitudes([]);
      }
    };
    const intervalo = window.setInterval(refrescarSolicitudes, 500);
    return () => window.clearInterval(intervalo);
  }, []);
  const historial = useMemo(
    () =>
      datos.traslados
        .filter((item) => {
          const consulta = busqueda.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
          const contenido = `${item.paciente} ${item.origen} ${item.destino} ${item.responsable} ${item.tipo} ${item.estado}`
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
          return (!consulta || contenido.includes(consulta))
            && (filtroEstado === "Todos" || item.estado === filtroEstado)
            && (filtroTipo === "Todos" || item.tipo === filtroTipo)
            && (!fechaDesde || item.fecha >= fechaDesde)
            && (!fechaHasta || item.fecha <= fechaHasta);
        })
        .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha)),
    [datos.traslados, busqueda, filtroEstado, filtroTipo, fechaDesde, fechaHasta],
  );
  const exportarHistorialPdf = async () => {
    if (!historial.length) {
      setAviso("No hay traslados para exportar con los filtros seleccionados.");
      return;
    }
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    pdf.setFontSize(16);
    pdf.setTextColor(23, 62, 97);
    pdf.text("Historial de transporte de pacientes", 14, 17);
    pdf.setFontSize(9);
    pdf.setTextColor(90, 116, 137);
    pdf.text(`Registros: ${historial.length} · Periodo: ${fechaDesde || "inicio"} a ${fechaHasta || "hoy"}`, 14, 24);
    autoTable(pdf, {
      startY: 30,
      head: [["Fecha", "Paciente", "Tipo", "Origen", "Destino", "Responsable", "Estado"]],
      body: historial.map((item) => [item.fecha, item.paciente, item.tipo, item.origen, item.destino, item.responsable, item.estado]),
      styles: { fontSize: 8, cellPadding: 3, textColor: [36, 74, 102] },
      headStyles: { fillColor: [8, 127, 189], textColor: 255 },
      alternateRowStyles: { fillColor: [242, 249, 253] },
    });
    pdf.save(`historial-ambulancia-${hoy()}.pdf`);
  };
  const cambiarTraslado = (id: number, estado: Estado) =>
    setDatos((actual) => ({
      ...actual,
      traslados: actual.traslados.map((item) =>
        item.id === id
          ? {
              ...item,
              estado,
              kilometrajeFinal:
                estado === "Finalizado"
                  ? actual.kilometrajeActual
                  : item.kilometrajeFinal,
            }
          : item,
      ),
    }));

  const registrarTraslado = (evento: FormEvent) => {
    evento.preventDefault();
    if (!pacienteSeleccionado && !solicitudSeleccionada) {
      setAviso(
        "Busca y selecciona un paciente registrado antes de registrar el traslado.",
      );
      return;
    }
    if (!formulario.origen.trim() || !formulario.destino.trim() || !formulario.responsable.trim()) {
      setAviso("Completa origen, destino y responsable para registrar el traslado.");
      return;
    }
    const km = Number(formulario.kilometrajeInicial || datos.kilometrajeActual);
    setDatos((actual) => ({
      ...actual,
      kilometrajeActual: Math.max(actual.kilometrajeActual, km),
      traslados: [
        {
          id: Date.now(),
          ...formulario,
          paciente: solicitudSeleccionada?.paciente || formulario.paciente.trim(),
          solicitudId: solicitudSeleccionada?.cuentaId,
          fecha: formulario.fecha,
          origen: formulario.origen.trim(),
          destino: formulario.destino.trim(),
          tipo: solicitudSeleccionada ? "Traslado solicitado desde Emergencias" : formulario.tipo,
          responsable: formulario.responsable.trim(),
          kilometrajeInicial: km,
          estado: "Programado",
        },
        ...actual.traslados,
      ],
    }));
    if (solicitudSeleccionada) {
      try {
        const guardadas = JSON.parse(localStorage.getItem(REQUESTS_KEY) || "{}") as Record<string, unknown>;
        delete guardadas[solicitudSeleccionada.cuentaId];
        localStorage.setItem(REQUESTS_KEY, JSON.stringify(guardadas));
      } catch {
        // La salida queda registrada aunque la cola compartida no se pueda leer.
      }
      setSolicitudes((actuales) => actuales.filter((item) => item.cuentaId !== solicitudSeleccionada.cuentaId));
      setSolicitudSeleccionada(null);
    }
    setFormulario({
      fecha: hoy(),
      paciente: "",
      origen: "Hospital Maria Esperanza",
      destino: "",
      tipo: "Traslado asistencial",
      responsable: "",
      kilometrajeInicial: "",
    });
    setPacienteSeleccionado(null);
    setModalProgramacionAbierto(false);
    setAviso("Traslado registrado y listo para ser despachado.");
  };
  return (
    <section className="ambulancia-vista">
      <nav className="ambulancia-nav" aria-label="Funciones de ambulancia">
        <button
          className={vista === "traslados" ? "activo" : ""}
          onClick={() => setVista("traslados")}
        >
          <Icon name="ambulance" size={17} /> Transporte de pacientes
        </button>
        <button type="button" className={vista === "insumos" ? "activo" : ""} aria-current={vista === "insumos" ? "page" : undefined} onClick={() => setVista("insumos")}>
          <Icon name="package" size={17} /> Almacén de insumos
        </button>
        <button type="button" className={vista === "activos" ? "activo" : ""} aria-current={vista === "activos" ? "page" : undefined} onClick={() => setVista("activos")}>
          <Icon name="asset" size={17} /> Inventario de activos
        </button>
      </nav>
      {vista === "insumos" && <InsumosEnfermeriaPanel titulo="Almacén de insumos" contexto="ambulancia" ocultarTitulo />}
      {vista === "activos" && <InventarioActivos area="Ambulancia" areaId="ambulancia" />}
      {aviso && !modalProgramacionAbierto &&
        (/registrad[oa]|agregado/i.test(aviso) ? (
          <AvisoTemporal mensaje={aviso} />
        ) : (
          <div className="ambulancia-aviso" role="alert">
            {aviso}
            <button onClick={() => setAviso("")} aria-label="Cerrar aviso">
              ×
            </button>
          </div>
        ))}

      {vista === "traslados" && modalProgramacionAbierto && (
        <div className="ambulancia-modal-fondo" onKeyDown={evento => {
          if (evento.key === "Escape") setModalProgramacionAbierto(false);
        }}>
          <section className="ambulancia-modal" role="dialog" aria-modal="true" aria-labelledby="ambulancia-modal-titulo">
            <header>
              <h3 id="ambulancia-modal-titulo">Registrar transporte</h3>
              <button type="button" aria-label="Cerrar" onClick={() => setModalProgramacionAbierto(false)}>×</button>
            </header>
            <form className="ambulancia-formulario" onSubmit={registrarTraslado}>
              {solicitudes.length > 0 && <label>Solicitud de Emergencias (opcional)
                <select value={solicitudSeleccionada?.cuentaId ?? ""} onChange={evento => {
                  const solicitud = solicitudes.find(item => item.cuentaId === evento.target.value) ?? null;
                  setSolicitudSeleccionada(solicitud);
                  setPacienteSeleccionado(null);
                  setFormulario(actual => ({ ...actual, paciente: solicitud?.paciente ?? "", fecha: solicitud?.fecha || hoy(), destino: solicitud?.destino ?? "" }));
                }}>
                  <option value="">Seleccionar solicitud</option>
                  {solicitudes.map(item => <option key={item.cuentaId} value={item.cuentaId}>{item.paciente} · {item.fecha}</option>)}
                </select>
              </label>}
              <label>Paciente
                <input autoFocus required readOnly={!!solicitudSeleccionada} value={formulario.paciente} onChange={evento => {
                  setPacienteSeleccionado(null);
                  setFormulario(actual => ({ ...actual, paciente: evento.target.value }));
                }} />
              </label>
              {!solicitudSeleccionada && !pacienteSeleccionado && formulario.paciente.trim() && (
                <div className="ambulancia-modal-pacientes">
                  {coincidenciasPacientes.map(paciente => {
                    const nombre = [paciente.nombres, paciente.primerApellido, paciente.segundoApellido].filter(Boolean).join(" ");
                    return <button type="button" key={paciente.numeroDocumento + nombre} onClick={() => {
                      setPacienteSeleccionado(paciente);
                      setFormulario(actual => ({ ...actual, paciente: nombre }));
                    }}>{nombre} · {paciente.numeroDocumento}</button>;
                  })}
                  {!coincidenciasPacientes.length && <p>{cargandoPacientes ? "Buscando pacientes…" : errorPacientes ? "No se pudo consultar a los pacientes." : "No se encontraron pacientes."}</p>}
                </div>
              )}
              <label>Fecha<input type="date" required value={formulario.fecha} onChange={e => setFormulario({ ...formulario, fecha: e.target.value })} /></label>
              <label>Origen<input required value={formulario.origen} onChange={e => setFormulario({ ...formulario, origen: e.target.value })} /></label>
              <label>Destino<input required value={formulario.destino} onChange={e => setFormulario({ ...formulario, destino: e.target.value })} /></label>
              <label>Tipo de traslado<input required value={formulario.tipo} onChange={e => setFormulario({ ...formulario, tipo: e.target.value })} /></label>
              <label>Responsable<input required value={formulario.responsable} onChange={e => setFormulario({ ...formulario, responsable: e.target.value })} /></label>
              <label>Kilometraje inicial<input type="number" min="0" value={formulario.kilometrajeInicial} onChange={e => setFormulario({ ...formulario, kilometrajeInicial: e.target.value })} /></label>
              {aviso && <p role="alert">{aviso}</p>}
              <button className="ambulancia-primario" type="submit">Guardar transporte</button>
            </form>
          </section>
        </div>
      )}

      {vista === "traslados" && (
        <section className="ambulancia-panel">
          <header className="ambulancia-panel-busqueda">
            <div>
              <span>TRASLADOS REGISTRADOS</span>
              <h3>Historial de transporte de pacientes</h3>
            </div>
            <button type="button" className="ambulancia-primario" onClick={() => { setAviso(""); setModalProgramacionAbierto(true); }}><Icon name="plus" size={16} /> Registrar transporte</button>
          </header>
          <div className="ambulancia-filtros-historial">
            <label className="ambulancia-busqueda-historial"><Icon name="search" size={17} /><input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar paciente, origen, destino o responsable" /></label>
            <label><span>Estado</span><select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}><option>Todos</option><option>Programado</option><option>Cancelado</option><option>En curso</option><option>Finalizado</option></select></label>
            <label><span>Tipo de traslado</span><select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}><option>Todos</option>{[...new Set(datos.traslados.map((item) => item.tipo))].map((tipo) => <option key={tipo}>{tipo}</option>)}</select></label>
            <label><span>Desde</span><input type="date" value={fechaDesde} max={fechaHasta || undefined} onChange={(e) => setFechaDesde(e.target.value)} /></label>
            <label><span>Hasta</span><input type="date" value={fechaHasta} min={fechaDesde || undefined} onChange={(e) => setFechaHasta(e.target.value)} /></label>
            <button type="button" className="ambulancia-exportar-pdf" onClick={() => void exportarHistorialPdf()}><Icon name="download" size={16} /> Exportar PDF</button>
          </div>
          <div className="ambulancia-tabla">
            <div className="ambulancia-fila encabezado">
              <span>Fecha</span>
              <span>Paciente y tipo</span>
              <span>Ruta</span>
              <span>Responsable</span>
              <span>Estado</span>
            </div>
            {historial.length === 0 ? (
              <p className="ambulancia-vacio">
                {datos.traslados.length ? "No hay transportes con estos filtros." : "Aún no hay transportes registrados."}
              </p>
            ) : (
              historial.map((item) => (
                <div className="ambulancia-fila" key={item.id}>
                  <span>{item.fecha}</span>
                  <span>
                    <strong>{item.paciente}</strong>
                    <small>{item.tipo}</small>
                  </span>
                  <span>
                    {item.origen} → {item.destino}
                  </span>
                  <span>{item.responsable}</span>
                  <span
                    className={`estado ${item.estado.toLowerCase().replace(" ", "-")}`}
                  >
                    {item.estado}
                    {item.estado === "Programado" && <button type="button" onClick={() => cambiarTraslado(item.id, "En curso")}>Iniciar</button>}
                    {item.estado === "En curso" && <button type="button" onClick={() => cambiarTraslado(item.id, "Finalizado")}>Finalizar</button>}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      )}

    </section>
  );
}
