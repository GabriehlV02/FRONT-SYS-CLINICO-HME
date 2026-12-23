import type { DocumentoHistoriaArchivado } from "../consultorio/documentosHistoriaPaciente";
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import {
  suscribirEpisodios,
  type DocumentoEpisodio,
  type EpisodioClinico,
} from "../consultorio/registroHistoria";
import type { CitaConfirmada } from "../consultorio/AgendaAmbulatoriaView";
import { apiFetch } from "../../radius/api";
import { crearPdfAtenciones } from "./exportarAtencionesPdf";
import "./RegistroUsoTriajeView.css";
import "./RegistroUsoTriajePaginacion.css";

const fechaISO = (episodio: EpisodioClinico) =>
  episodio.paciente.fecha?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0] ||
  episodio.atendidaEn?.slice(0, 10) ||
  episodio.finalizadaEn?.slice(0, 10) ||
  "";
const fechaVisible = (fecha: string) =>
  fecha
    ? new Date(`${fecha}T12:00:00`).toLocaleDateString("es-BO")
    : "Sin fecha";

type RegistroAtencion = EpisodioClinico & { puedeVerDetalle: boolean };
type CitaAtendida = CitaConfirmada & {
  motivoConsulta: string;
  atencionIniciadaEn: string | null;
  puedeVerDetalle: boolean;
};
type ContenidoAtencion = {
  motivo?: string;
  enfermedadActual?: string;
  examenFisico?: string;
  notas?: string;
  documentos?: Partial<Record<"recetas" | "ordenes" | "resultados" | "reconsultas", DocumentoEpisodio[]>>;
};

const episodioDelServidor = (cita: CitaAtendida): RegistroAtencion => ({
  episodioId: `consulta-${cita.id}`, origenId: `consulta:${cita.id}`, correlativo: Number(cita.id),
  tipo: "Consulta médica", paciente: cita, medico: cita.doctor, fecha: cita.fecha,
  motivo: cita.motivoConsulta || "", enfermedadActual: "", examenFisico: "", antecedentes: "", notas: "",
  signosVitales: {}, recetas: [], ordenes: [], resultados: [], reconsultas: [],
  actualizadoEn: cita.atencionFinalizadaEn || "", atendidaEn: cita.atencionIniciadaEn || undefined,
  finalizadaEn: cita.atencionFinalizadaEn || undefined, puedeVerDetalle: cita.puedeVerDetalle,
});

export function RegistroUsoTriajeView({ medicoForzado }: { medicoForzado?: string } = {}) {
  const [episodios, setEpisodios] = useState<RegistroAtencion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [recarga, setRecarga] = useState(0);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [errorDetalle, setErrorDetalle] = useState("");
  useEffect(() => {
    let controller: AbortController | undefined;
    const actualizar = async () => {
      controller?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      try {
        const registros: CitaAtendida[] = [];
        let paginaServidor = 1;
        let ultimaPagina = 1;
        do {
          const respuesta = await apiFetch(`/api/v1/citas/registro-atencion?page=${paginaServidor}`, { signal });
          if (!respuesta.ok) throw new Error(respuesta.status === 403 ? "No tienes permiso para consultar el registro de atención." : "No se pudo cargar el historial de atenciones. Intenta nuevamente.");
          const resultado = await respuesta.json() as { data: CitaAtendida[]; last_page: number };
          if (!Array.isArray(resultado.data) || !Number.isInteger(resultado.last_page) || resultado.last_page < 1) throw new Error("El servidor devolvió un registro de atención inválido.");
          registros.push(...resultado.data);
          ultimaPagina = resultado.last_page;
          paginaServidor++;
        } while (paginaServidor <= ultimaPagina);
        if (!signal.aborted) {
          setEpisodios(registros.map(episodioDelServidor));
          setErrorCarga("");
        }
      } catch (causa) {
        if (!signal.aborted) {
          setEpisodios([]);
          setErrorCarga(causa instanceof Error ? causa.message : "No se pudo cargar el historial de atenciones.");
        }
      } finally {
        if (!signal.aborted) setCargando(false);
      }
    };
    setCargando(true);
    void actualizar();
    const refrescar = () => void actualizar();
    const desuscribir = suscribirEpisodios(refrescar);
    const intervalo = window.setInterval(refrescar, 30000);
    window.addEventListener("focus", refrescar);
    window.addEventListener("pacientes:actualizados", refrescar);
    return () => {
      controller?.abort();
      desuscribir();
      window.clearInterval(intervalo);
      window.removeEventListener("focus", refrescar);
      window.removeEventListener("pacientes:actualizados", refrescar);
    };
  }, [recarga]);
  const [busqueda, setBusqueda] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [medico, setMedico] = useState("");
  const [especialidad, setEspecialidad] = useState("");
  const [seleccionado, setSeleccionado] = useState<RegistroAtencion | null>(
    null,
  );
  const [exportando, setExportando] = useState(false);
  const [fechaExportarDesde, setFechaExportarDesde] = useState("");
  const [fechaExportarHasta, setFechaExportarHasta] = useState("");
  const [errorExportar, setErrorExportar] = useState("");
  const [pagina, setPagina] = useState(1);
  // El historial asistencial es un registro clínico: solo incluye consultas cerradas.
  const atendidos = useMemo(
    () =>
      episodios
        .filter(
          (episodio) =>
            episodio.tipo === "Consulta médica" &&
            Boolean(episodio.finalizadaEn) &&
            (!medicoForzado || episodio.medico.trim().toLocaleUpperCase("es") === medicoForzado.trim().toLocaleUpperCase("es")),
        )
        .sort((a, b) =>
          `${fechaISO(b)} ${b.paciente.hora || ""}`.localeCompare(
            `${fechaISO(a)} ${a.paciente.hora || ""}`,
          ),
        ),
    [episodios, medicoForzado],
  );
  const medicos = [
    ...new Set(atendidos.map((episodio) => episodio.medico || "No registrado")),
  ].sort();
  const especialidades = [
    ...new Set(
      atendidos.map(
        (episodio) => episodio.paciente.especialidad || "Consulta externa",
      ),
    ),
  ].sort();
  const coincideFiltros = (episodio: EpisodioClinico) =>
    (!medico || (episodio.medico || "No registrado") === medico) &&
    (!especialidad ||
      (episodio.paciente.especialidad || "Consulta externa") === especialidad);
  const filtrados = atendidos.filter((episodio) => {
    const fecha = fechaISO(episodio);
    const coincide =
      `${episodio.paciente.paciente} ${episodio.paciente.ci} ${episodio.medico} ${episodio.paciente.especialidad} ${episodio.motivo}`
        .toLocaleLowerCase("es")
        .includes(busqueda.trim().toLocaleLowerCase("es"));
    return (
      coincide &&
      coincideFiltros(episodio) &&
      (!desde || fecha >= desde) &&
      (!hasta || fecha <= hasta)
    );
  });
  const porPagina = 10;
  useEffect(() => setPagina(1), [busqueda, desde, hasta, medico, especialidad]);
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtrados.slice(
    (paginaActual - 1) * porPagina,
    paginaActual * porPagina,
  );
  const seleccionExportar = atendidos.filter((episodio) => {
    const fecha = fechaISO(episodio);
    return (
      fechaExportarDesde &&
      fechaExportarHasta &&
      fecha >= fechaExportarDesde &&
      fecha <= fechaExportarHasta &&
      coincideFiltros(episodio)
    );
  });
  const exportarPdf = () => {
    if (
      !fechaExportarDesde ||
      !fechaExportarHasta ||
      fechaExportarDesde > fechaExportarHasta
    ) {
      setErrorExportar("Selecciona un rango de fechas válido.");
      return;
    }
    try {
      const archivo = crearPdfAtenciones(
        seleccionExportar,
        fechaExportarDesde,
        fechaExportarHasta,
      );
      const url = URL.createObjectURL(archivo);
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `registro-atencion-${fechaExportarDesde}-a-${fechaExportarHasta}.pdf`;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setExportando(false);
      setErrorExportar("");
    } catch {
      setErrorExportar("No se pudo generar el PDF. Intenta nuevamente.");
    }
  };

  const solicitudDetalle = useRef(0);
  const [errorImpresion, setErrorImpresion] = useState("");

  const imprimirHistoria = async () => {
    if (!seleccionado?.puedeVerDetalle || cargandoDetalle || errorDetalle) return;
    const { id: citaId, pacienteId } = seleccionado.paciente;
    const ventana = window.open("", "_blank");
    if (!ventana) {
      setErrorImpresion("Permite abrir ventanas para ver e imprimir la historia clínica.");
      return;
    }
    ventana.opener = null;
    ventana.document.title = "Historia clínica de consulta externa";
    ventana.document.body.textContent = "Buscando la hoja de consulta ambulatoria…";
    setErrorImpresion("");
    const solicitud = solicitudDetalle.current;
    try {
      if (!pacienteId) throw new Error("La atención no tiene un paciente vinculado.");
      const lista = await apiFetch("/api/v1/pacientes/" + encodeURIComponent(pacienteId) + "/documentos-clinicos");
      if (!lista.ok) throw new Error("No se pudieron consultar los documentos de esta atención.");
      const { data } = await lista.json() as { data: DocumentoHistoriaArchivado[] };
      const hoja = data.filter(d => String(d.paciente_id) === String(pacienteId)
        && String(d.referencia_id) === String(citaId) && d.tipo === "hoja_consulta_ambulatoria")
        .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      if (!hoja) throw new Error("Esta atención no tiene una historia clínica ambulatoria archivada.");
      const archivo = await apiFetch("/api/v1/documentos-clinicos/" + encodeURIComponent(hoja.id) + "/archivo");
      if (!archivo.ok) throw new Error("No se pudo abrir el PDF de la historia clínica.");
      const pdf = await archivo.blob();
      if (await pdf.slice(0, 5).text() !== "%PDF-") throw new Error("El archivo recibido no es un PDF válido.");
      if (ventana.closed) return;
      const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
      ventana.location.replace(url);
      window.setTimeout(() => URL.revokeObjectURL(url), 600000);
    } catch (error) {
      ventana.close();
      if (solicitud === solicitudDetalle.current) setErrorImpresion(error instanceof Error ? error.message : "No se pudo abrir la historia clínica.");
    }
  };
  const verDetalle = async (episodio: RegistroAtencion) => {
    const solicitud = ++solicitudDetalle.current;
    setErrorImpresion("");
    setSeleccionado(episodio);
    setErrorDetalle("");
    setCargandoDetalle(episodio.puedeVerDetalle);
    if (!episodio.puedeVerDetalle) return;
    try {
      const respuesta = await apiFetch(`/api/v1/citas/${encodeURIComponent(episodio.paciente.id)}/atencion`);
      if (!respuesta.ok) throw new Error("No se pudo abrir el detalle clínico. Verifica tus permisos e intenta nuevamente.");
      const resultado = await respuesta.json() as { data: { contenido: ContenidoAtencion } | null };
      if (!resultado.data) throw new Error("La atención ya no está disponible.");
      const contenido = resultado.data.contenido;
      setSeleccionado(actual => actual?.episodioId === episodio.episodioId ? {
        ...actual, motivo: contenido.motivo || actual.motivo, enfermedadActual: contenido.enfermedadActual || "",
        examenFisico: contenido.examenFisico || "", notas: contenido.notas || "",
        recetas: contenido.documentos?.recetas || [], ordenes: contenido.documentos?.ordenes || [],
        resultados: contenido.documentos?.resultados || [], reconsultas: contenido.documentos?.reconsultas || [],
      } : actual);
    } catch (causa) {
      if (solicitud === solicitudDetalle.current) setErrorDetalle(causa instanceof Error ? causa.message : "No se pudo abrir el detalle clínico.");
    } finally {
      if (solicitud === solicitudDetalle.current) setCargandoDetalle(false);
    }
  };

  return (
    <section
      className="registro-atencion"
      aria-labelledby="registro-atencion-titulo"
    >
      <div className="registro-atencion-filtros">
        <label className="registro-atencion-buscar">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar paciente, CI o motivo"
            aria-label="Buscar atenciones"
          />
        </label>
        <label>
          Desde
          <input
            type="date"
            value={desde}
            max={hasta || undefined}
            onChange={(evento) => setDesde(evento.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(evento) => setHasta(evento.target.value)}
          />
        </label>
        {!medicoForzado && (
          <label>
            Médico
            <select
              value={medico}
              onChange={(evento) => setMedico(evento.target.value)}
            >
              <option value="">Todos</option>
              {medicos.map((valor) => (
                <option key={valor} value={valor}>
                  {valor}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Especialidad
          <select
            value={especialidad}
            onChange={(evento) => setEspecialidad(evento.target.value)}
          >
            <option value="">Todas</option>
            {especialidades.map((valor) => (
              <option key={valor} value={valor}>
                {valor}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setFechaExportarDesde(desde);
            setFechaExportarHasta(hasta);
            setErrorExportar("");
            setExportando(true);
          }}
          style={{
            alignSelf: "end",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
            height: 40,
            padding: "0 15px",
            border: 0,
            borderRadius: 8,
            background: "#0788bd",
            color: "#fff",
            fontWeight: 800,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <Icon name="fileText" size={16} /> Exportar en PDF
        </button>
      </div>
      {cargando && <p role="status">Cargando historial de atenciones de todas las fechas…</p>}
      {errorCarga && <p role="alert">{errorCarga} <button type="button" onClick={() => setRecarga(valor => valor + 1)}>Reintentar</button></p>}
      <div className="registro-atencion-desplazamiento" aria-busy={cargando}>
        <table>
          <thead>
            <tr>
              <th>Paciente</th>
              <th>CI</th>
              <th>Médico</th>
              <th>Especialidad</th>
              <th>Consultorio</th>
              <th>Fecha</th>
              <th>Hora</th>
              <th>Estado</th>
              <th>Motivo de consulta</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((episodio) => (
              <tr key={episodio.episodioId}>
                <td>
                  <strong>{episodio.paciente.paciente}</strong>
                </td>
                <td>{episodio.paciente.ci || "Sin documento"}</td>
                <td>{episodio.medico || "No registrado"}</td>
                <td>{episodio.paciente.especialidad || "Consulta externa"}</td>
                <td>{episodio.paciente.consultorio || "Sin asignar"}</td>
                <td>{fechaVisible(fechaISO(episodio))}</td>
                <td>{episodio.paciente.hora || "No registrada"}</td>
                <td>
                  <span className="registro-atencion-estado finalizada">
                    Finalizada
                  </span>
                </td>
                <td className="registro-atencion-motivo">
                  {episodio.motivo || "Sin motivo registrado"}
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => void verDetalle(episodio)}
                  >
                    <Icon name="eye" size={16} /> Ver
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!cargando && !errorCarga && !filtrados.length && (
          <div className="registro-atencion-vacio">
            <Icon name="calendar" size={27} />
            <strong>
              {atendidos.length
                ? "No hay atenciones con estos filtros"
                : "Aún no hay atenciones finalizadas"}
            </strong>
            <span>
              {atendidos.length
                ? "Cambia la búsqueda o los filtros."
                : "Las consultas aparecerán aquí automáticamente al finalizar la atención en Consultorio médico."}
            </span>
          </div>
        )}
      </div>
      {filtrados.length > 0 && (
        <nav
          className="registro-atencion-paginacion"
          aria-label="Paginación del registro"
        >
          <button
            type="button"
            disabled={paginaActual === 1}
            onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
          >
            Anterior
          </button>
          <span>
            Página {paginaActual} de {totalPaginas} · {filtrados.length}{" "}
            registros
          </span>
          <button
            type="button"
            disabled={paginaActual === totalPaginas}
            onClick={() =>
              setPagina((actual) => Math.min(totalPaginas, actual + 1))
            }
          >
            Siguiente
          </button>
        </nav>
      )}
      {exportando && (
        <div
          className="registro-atencion-fondo"
          onMouseDown={() => setExportando(false)}
        >
          <section
            className="registro-atencion-modal registro-atencion-exportar"
            role="dialog"
            aria-modal="true"
            aria-labelledby="registro-atencion-exportar-titulo"
            onMouseDown={(evento) => evento.stopPropagation()}
          >
            <header>
              <div>
                <small>REGISTRO DE ATENCIÓN</small>
                <h3 id="registro-atencion-exportar-titulo">Exportar en PDF</h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar exportación"
                onClick={() => setExportando(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </header>
            <div className="registro-atencion-exportar-cuerpo">
              <p>
                Selecciona el período de las consultas externas que quieres
                incluir.
              </p>
              <div className="registro-atencion-exportar-fechas">
                <label>
                  Desde
                  <input
                    type="date"
                    value={fechaExportarDesde}
                    max={fechaExportarHasta || undefined}
                    onChange={(evento) => {
                      setFechaExportarDesde(evento.target.value);
                      setErrorExportar("");
                    }}
                  />
                </label>
                <label>
                  Hasta
                  <input
                    type="date"
                    value={fechaExportarHasta}
                    min={fechaExportarDesde || undefined}
                    onChange={(evento) => {
                      setFechaExportarHasta(evento.target.value);
                      setErrorExportar("");
                    }}
                  />
                </label>
              </div>
              {fechaExportarDesde &&
                fechaExportarHasta &&
                fechaExportarDesde <= fechaExportarHasta && (
                  <small>
                    {seleccionExportar.length}{" "}
                    {seleccionExportar.length === 1 ? "atención" : "atenciones"}{" "}
                    en el período seleccionado.
                  </small>
                )}
              {errorExportar && (
                <p className="registro-atencion-exportar-error" role="alert">
                  {errorExportar}
                </p>
              )}
            </div>
            <footer>
              <button
                type="button"
                className="registro-atencion-exportar-cancelar"
                onClick={() => setExportando(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  !fechaExportarDesde ||
                  !fechaExportarHasta ||
                  fechaExportarDesde > fechaExportarHasta
                }
                onClick={exportarPdf}
              >
                <Icon name="fileText" size={16} /> Exportar en PDF
              </button>
            </footer>
          </section>
        </div>
      )}
      {seleccionado && (
        <div
          className="registro-atencion-fondo"
          onMouseDown={() => setSeleccionado(null)}
        >
          <section
            className="registro-atencion-modal ficha-consulta"
            role="dialog"
            aria-modal="true"
            aria-labelledby="registro-atencion-detalle"
            onMouseDown={(evento) => evento.stopPropagation()}
          >
            <header>
              <div>
                <small>CONSULTA EXTERNA · {seleccionado.episodioId}</small>
                <h3 id="registro-atencion-detalle">
                  {seleccionado.paciente.paciente}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setSeleccionado(null)}
              >
                <Icon name="close" size={18} />
              </button>
            </header>
            <dl>
              <div>
                <dt>Documento</dt>
                <dd>{seleccionado.paciente.ci || "Sin registro"}</dd>
              </div>
              <div>
                <dt>Médico</dt>
                <dd>{seleccionado.medico}</dd>
              </div>
              <div>
                <dt>Especialidad</dt>
                <dd>
                  {seleccionado.paciente.especialidad || "Consulta externa"}
                </dd>
              </div>
              <div>
                <dt>Fecha y hora</dt>
                <dd>
                  {fechaVisible(fechaISO(seleccionado))} ·{" "}
                  {seleccionado.paciente.hora || "Hora no registrada"}
                </dd>
              </div>
              <div>
                <dt>Motivo de consulta</dt>
                <dd>{seleccionado.motivo || "Sin registro"}</dd>
              </div>
              {!cargandoDetalle && !errorDetalle && seleccionado.puedeVerDetalle && <><div>
                <dt>Enfermedad actual</dt>
                <dd>{seleccionado.enfermedadActual || "Sin registro"}</dd>
              </div>
              <div>
                <dt>Examen físico</dt>
                <dd>{seleccionado.examenFisico || "Sin registro"}</dd>
              </div>
              <div>
                <dt>Notas médicas</dt>
                <dd>{seleccionado.notas || "Sin registro"}</dd>
              </div>
              <div>
                <dt>Indicaciones y órdenes</dt>
                <dd>
                  {seleccionado.recetas.length + seleccionado.ordenes.length}{" "}
                  registradas
                </dd>
              </div></>}
            </dl>
            {cargandoDetalle && <p role="status">Cargando detalle clínico…</p>}
            {errorDetalle && <p role="alert">{errorDetalle}</p>}
            {!seleccionado.puedeVerDetalle && <p>El detalle clínico está reservado al médico asignado y a los administradores.</p>}
            {errorImpresion && <p role="alert">{errorImpresion}</p>}
            <footer>
              {seleccionado.puedeVerDetalle && (
                <button
                  type="button"
                  disabled={cargandoDetalle || Boolean(errorDetalle)}
                  onClick={imprimirHistoria}
                >
                  <Icon name="print" size={17} /> Imprimir historia clínica
                </button>
              )}
              <button type="button" onClick={() => setSeleccionado(null)}>
                Cerrar
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
