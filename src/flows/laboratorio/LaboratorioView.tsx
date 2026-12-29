import { MigracionLaboratorio } from "./MigracionLaboratorio";
import { RegistroTomaMuestraLaboratorio } from "./RegistroTomaMuestraLaboratorio";
import { describirReferencia } from "./rangosLaboratorio";
import { InformacionExamenLaboratorio } from "./InformacionExamenLaboratorio";
import { AvisoTemporal } from "../../radius/componentes/AvisoTemporal";
import { useEffect, useMemo, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import {
  guardarResultadosLaboratorio,
  revisarOrdenLaboratorio,
  prepararCargaLaboratorio,
  fechaLocalLaboratorio,
  leerSolicitudesLaboratorio,
  obtenerSolicitudLaboratorio,
  suscribirLaboratorio,
  calcularResultadosLaboratorio,
  type EstadoLaboratorio,
  type OrigenLaboratorio,
  type ResultadoLaboratorio,
  type SolicitudLaboratorio,
} from "./almacenLaboratorio";
import "./LaboratorioView.css";
import "./CargaResultados.css";
import "./FilasResultados.css";
import "./EstadoAnulado.css";
import { EstadoReferenciaLaboratorio } from "./EstadoReferenciaLaboratorio";
import { leerSesion } from "../../radius/types/sesion";
import { ModalResultadosLaboratorio } from "./ModalResultadosLaboratorio";
import { BandejaSolicitudesEstudios } from '../emergencias/BandejaSolicitudesEstudios';
import './LaboratorioAmbulatorioVisual.css';

const etiquetas: Record<EstadoLaboratorio, string> = {
  pendiente: "Pendiente",
  en_proceso: "En proceso",
  completado: "Terminado",
  anulado: "Anulado",
};
const fecha = (valor: string) =>
  new Date(valor).toLocaleString("es-BO", {
    dateStyle: "short",
    timeStyle: "short",
  });

export function LaboratorioView({ origen, emergencias = false }: { origen: OrigenLaboratorio; emergencias?: boolean }) {
  const usuario = leerSesion()?.usuario;
  const administrador = /admin/i.test(usuario?.rol ?? "");
  const puedeInformar = administrador || (usuario?.permisos as string[] | undefined)?.includes("laboratorio.informar") === true;
  const [solicitudes, setSolicitudes] = useState<SolicitudLaboratorio[]>([]);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [revision, setRevision] = useState<{orden: SolicitudLaboratorio; accion: string} | null>(null);
  const [motivo, setMotivo] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<
    "pendientes" | "todos" | EstadoLaboratorio
  >("pendientes");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [ordenCargaId, setOrdenCargaId] = useState<string | null>(null);
  const [modificado, setModificado] = useState(false);

  useEffect(() => {
    const cargar = () => {
      try {
        const datos = leerSolicitudesLaboratorio();
        setSolicitudes(datos);
        setError("");
      } catch {
        setError(
          "No se pudieron consultar las solicitudes del servidor. Revisa la conexión.",
        );
      }
    };
    cargar();
    return suscribirLaboratorio(cargar);
  }, [origen]);

  const delOrigen = useMemo(
    () =>
      solicitudes.filter((s) => s.origen === origen && s.consultaId.startsWith("emergencia-") === emergencias),
    [solicitudes, origen, emergencias],
  );
  const [limite, setLimite] = useState(50);
  useEffect(() => setLimite(50), [busqueda, desde, hasta, filtro, origen, emergencias]);
  const visibles = delOrigen.filter((s) => {
    const dia = new Date(s.fecha).toLocaleDateString("en-CA");
    return (
      `${s.paciente} ${s.ci} ${s.medico} ${s.estudios.map((e) => e.nombre).join(" ")}`
        .toLocaleLowerCase()
        .includes(busqueda.trim().toLocaleLowerCase()) &&
      (filtro === "todos" ||
        (filtro === "pendientes"
          ? !["completado", "anulado"].includes(s.estado)
          : s.estado === filtro)) &&
      (!desde || dia >= desde) &&
      (!hasta || dia <= hasta)
    );
  });
  const todas = solicitudes;
  const solicitud = todas.find((s) => s.id === seleccionado);
  const ordenCarga = todas.find((s) => s.id === ordenCargaId);
  const elegir = (id: string | null) => {
    if (
      modificado &&
      !window.confirm(
        "Hay resultados sin guardar. ¿Quieres salir y descartar esos cambios?",
      )
    )
      return;
    setSeleccionado(id);
    setOrdenCargaId(id);
    setModificado(false);
    setMensaje("");
  };

  return (
    <section
      className={`laboratorio-vista lab-asistencial ${origen === 'ambulatorio' ? 'lab-ambulatorios' : ''}`}
      aria-label={`Laboratorio ${emergencias ? "de emergencias" : origen === "ambulatorio" ? "ambulatorio" : "de internación"}`}
    >
      <MigracionLaboratorio />
      {revision && <form className="lab-revision" onSubmit={async e => {
        e.preventDefault();
        if (procesando) return;
        setProcesando(true);
        try {
          await revisarOrdenLaboratorio(revision.orden, revision.accion, motivo.trim());
          setRevision(null); setMotivo(""); setError("");
        } catch (causa) { setError((causa as Error).message); }
        finally { setProcesando(false); }
      }}>
        <strong>{revision.orden.paciente} · {revision.orden.ci}</strong>
        <p>{revision.accion === "corregir" ? "El informe dejará de estar publicado hasta finalizar la corrección." : revision.accion === "rechazar_muestra" ? "La muestra y sus resultados quedarán archivados. Se requerirá otra toma." : "La orden quedará anulada. Esta acción no revierte el cobro."}</p>
        <label>Motivo<input required minLength={5} maxLength={1000} value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
        <button className="lab-boton" disabled={procesando || motivo.trim().length < 5}>Confirmar</button>
        <button className="lab-boton" type="button" disabled={procesando} onClick={() => setRevision(null)}>Cancelar</button>
      </form>}
      <header className="lab-cabecera">
        <div className="lab-cabecera-identidad">
          <span className="lab-cabecera-emblema" aria-hidden="true"><Icon name="lab" size={27} /></span><div>
          <h2>
            Laboratorio ·{" "}
            {emergencias ? "Emergencias" : origen === "ambulatorio" ? "Ambulatorios" : "Internados"}
          </h2>
          <p>Solicitudes, estudios y resultados de {emergencias ? 'emergencias' : origen === 'ambulatorio' ? 'consulta ambulatoria' : 'internación'}.</p>
          </div>
        </div>
        <span className="lab-total-solicitudes"><Icon name="fileText" size={16} />{delOrigen.length} {delOrigen.length === 1 ? 'solicitud' : 'solicitudes'}</span>
      </header>
      <nav className="lab-resumen" aria-label="Estado de las solicitudes">
        {(
          [
            "pendientes",
            "en_proceso",
            "completado",
            "anulado",
            "todos",
          ] as const
        ).map((id) => {
          const cantidad =
            id === "todos"
              ? delOrigen.length
              : delOrigen.filter((s) =>
                  id === "pendientes"
                    ? !["completado", "anulado"].includes(s.estado)
                    : s.estado === id,
                ).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={filtro === id}
              className={filtro === id ? "activo" : ""}
              onClick={() => setFiltro(id)}
            >
              <i className="lab-resumen-icono" aria-hidden="true"><Icon name={id === 'pendientes' ? 'clipboardMedical' : id === 'en_proceso' ? 'lab' : id === 'completado' ? 'check' : id === 'anulado' ? 'close' : 'fileText'} size={17} /></i>
              <span>
                {id === "todos"
                  ? "Todas las solicitudes"
                  : id === "pendientes"
                    ? "Por completar"
                    : etiquetas[id]}
              </span>
              <strong>{cantidad}</strong>
            </button>
          );
        })}
      </nav>
      <div className="lab-filtros">
        <label className="lab-busqueda"><span className="lab-busqueda-etiqueta">Buscar solicitud</span><span className="lab-busqueda-campo">
          <Icon name="search" size={18} />
          <input
            aria-label="Buscar solicitudes de laboratorio"
            placeholder="Paciente, CI, médico o estudio"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          </span>
        </label>
        <label>
          Estado
          <select
            value={filtro}
            onChange={(e) => setFiltro(e.target.value as typeof filtro)}
          >
            <option value="pendientes">Por completar</option>
            <option value="pendiente">Pendiente</option>
            <option value="en_proceso">En proceso</option>
            <option value="completado">Terminado</option>
            <option value="anulado">Anulado</option>
            <option value="todos">Todos</option>
          </select>
        </label>
        <label>
          Desde
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => setHasta(e.target.value)}
          />
        </label>
        {(busqueda || desde || hasta || filtro !== 'pendientes') && <button type="button" className="lab-limpiar-filtros" onClick={() => { setBusqueda(''); setDesde(''); setHasta(''); setFiltro('pendientes'); }}><Icon name="close" size={15} />Limpiar filtros</button>}
      </div>
      {error && (
        <p className="lab-error" role="alert">
          {error}
        </p>
      )}
      {mensaje && <AvisoTemporal mensaje={mensaje} />}
      <div className="lab-tablero">
        <section className="lab-bandeja panel">
          <header>
            <h3><Icon name="clipboardMedical" size={19} />Solicitudes de laboratorio</h3>
            <span>
              {visibles.length}{" "}
              {visibles.length === 1 ? "solicitud" : "solicitudes"}
            </span>
          </header>
          <div className="lab-tabla-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Paciente</th>
                  <th scope="col">Solicitud / médico</th>
                  <th scope="col">Estudios</th>
                  <th scope="col">Estado</th>
                  <th scope="col">
                    <span className="lab-sr">Acción</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.slice(0, limite).map((s) => (
                  <tr
                    key={s.id}
                    className={seleccionado === s.id ? "seleccionada" : ""}
                  >
                    <td><div className="lab-paciente-identidad"><span aria-hidden="true"><Icon name="patient" size={19} /></span><div>
                      <strong>{s.paciente}</strong>
                      <small>CI {s.ci}</small>
                      {s.estudios.some(e => e.sinConfigurar) && <small>Requiere configuración del examen</small>}
                      {s.prioridad === "urgente" && <strong>Urgente</strong>}
                      {s.tomaMuestra?.id && <small>Muestra {s.tomaMuestra.id.slice(0,8).toUpperCase()}</small>}
                      {s.historial?.map(evento => <small key={evento.fecha}>{evento.accion.replace("_"," ")} · {evento.responsable} · {fecha(evento.fecha)} · {evento.motivo}</small>)}
                    </div></div></td>
                    <td>
                      <time>{fecha(s.fecha)}</time>
                      <small>{s.medico || "Sin médico registrado"}</small>
                    </td>
                    <td>
                      <strong>
                        {s.estudios.length}{" "}
                        {s.estudios.length === 1 ? "estudio" : "estudios"}
                      </strong>
                      <small>
                        {s.estudios.map((e) => e.nombre).join(" · ")}
                      </small>
                    </td>
                    <td>
                      <span className={`lab-estado ${s.estado}`}>
                        {etiquetas[s.estado]}
                      </span>
                    </td>
                    <td>
                      <button
                        className="lab-boton"
                        type="button"
                        onClick={() => elegir(s.id)}
                      >
                        {s.estado === "completado"
                          ? "Ver resultados"
                          : !puedeInformar || s.estado === "anulado" ? "Ver orden" : s.tomaMuestra ? "Asignar resultados" : "Registrar toma de muestra"}
                      </button>
                      {s.estado !== "anulado" && administrador && (
                        <select aria-label={"Revisar orden de " + s.paciente} value="" onChange={e => {
                          if (!e.target.value) return;
                          setRevision({orden:s,accion:e.target.value}); setMotivo("");
                          window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>(".lab-revision input")?.focus());
                        }}>
                          <option value="">Revisar orden</option>
                          {s.estado === "completado" && <option value="corregir">Corregir informe</option>}
                          {s.estado === "en_proceso" && s.tomaMuestra && <option value="rechazar_muestra">Rechazar muestra</option>}
                          <option value="anular">Anular orden</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {visibles.length > limite && <button type="button" className="lab-boton" onClick={() => setLimite(actual => actual + 50)}>Mostrar más órdenes ({limite} de {visibles.length})</button>}
          {!visibles.length && (
            <div className="lab-vacio">
              <Icon name="lab" size={30} />
              <strong>
                {delOrigen.length
                  ? "No hay solicitudes con estos filtros"
                  : "No hay solicitudes de laboratorio"}
              </strong>
              <p>
                {delOrigen.length
                  ? "Cambia el estado o la búsqueda para ver otras solicitudes."
                  : emergencias ? "Recibe la solicitud de Emergencias para procesarla aquí." : origen === "ambulatorio"
                    ? "Aquí aparecerán los estudios habilitados por Caja."
                    : "Aquí aparecerán las solicitudes enviadas desde Internación."}
              </p>
            </div>
          )}
        </section>
        {solicitud && ordenCarga && (
          <ModalResultadosLaboratorio
            ordenActual={ordenCarga}
            seleccionada={solicitud}
            solicitudes={todas}
            onElegir={(id) => {
              if (todas.some(s => s.id === id && (ordenCarga.pacienteId ? s.pacienteId === ordenCarga.pacienteId : !s.pacienteId && s.ci === ordenCarga.ci)))
                setSeleccionado(id);
            }}
            onCerrar={() => elegir(null)}
            mensaje={mensaje}
            editorActual={
              <EditorResultados
                key={ordenCarga.id}
                solicitud={ordenCarga}
                soloLectura={!puedeInformar}
                onCerrar={() => elegir(null)}
                onModificado={setModificado}
                onGuardado={(texto) => {
                  setModificado(false);
                  setMensaje(texto);
                }}
              />
            }
            editorHistorial={
              solicitud.id !== ordenCarga.id ? (
                <EditorResultados
                  key={`${solicitud.id}-${solicitud.actualizadoEn}`}
                  solicitud={solicitud}
                  soloLectura                  onCerrar={() => elegir(null)}
                  onModificado={() => {}}
                  onGuardado={() => {}}
                />
              ) : null
            }
          />
        )}
      </div>
      {emergencias && <BandejaSolicitudesEstudios area="laboratorio" />}
    </section>
  );
}

// Captura de resultados por parámetros, con referencia y cálculo automático.
function EditorResultados({
  solicitud,
  soloLectura = false,  onCerrar,
  onModificado,
  onGuardado,
}: {
  solicitud: SolicitudLaboratorio;
  soloLectura?: boolean;
  onCerrar: () => void;
  onModificado: (valor: boolean) => void;
  onGuardado: (mensaje: string) => void;}) {
  const [borrador, setBorrador] = useState(() => {
    const copia = prepararCargaLaboratorio(solicitud);
    copia.fechaResultado ||= copia.finalizadoEn ? fechaLocalLaboratorio(new Date(copia.finalizadoEn)) : !soloLectura && !["completado", "anulado"].includes(copia.estado) ? fechaLocalLaboratorio() : undefined;
    return copia;
  });
  const [modificadoLocal, setModificadoLocal] = useState(false);
  const [guardadoConFecha, setGuardadoConFecha] = useState(Boolean(solicitud.fechaResultado || solicitud.finalizadoEn));
  const [descargando, setDescargando] = useState(false);
  const calculos = useMemo(
    () => calcularResultadosLaboratorio(borrador),
    [borrador],
  );
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [estudioSeleccionado, setEstudioSeleccionado] = useState(solicitud.estudios[0]?.id || "");
  const estudioActivo = calculos.estudios.find(e => e.id === estudioSeleccionado) || calculos.estudios[0];
  const panelEstudioId = "parametros-orden-" + solicitud.id;
  const finalizado = borrador.estado === "completado";
  const lectura = soloLectura || finalizado || borrador.estado === "anulado";
  const totalParametros = calculos.estudios.reduce(
    (total, e) => total + e.resultados.length,
    0,
  );
  const completados = calculos.estudios.reduce(
    (total, e) => total + e.resultados.filter((r) => r.valor.trim()).length,
    0,
  );
  const modificar = (nuevo: SolicitudLaboratorio) => {
    setBorrador({
      ...nuevo,
      estudios: calcularResultadosLaboratorio(nuevo).estudios,
    });
    onModificado(true);
    setModificadoLocal(true);
    setError("");
  };
  const cambiar = (
    estudioId: string,
    resultadoId: string,
    campo: keyof ResultadoLaboratorio,
    valor: string,
  ) =>
    modificar({
      ...borrador,
      estudios: borrador.estudios.map((e) =>
        e.id !== estudioId
          ? e
          : {
              ...e,
              resultados: e.resultados.map((r) =>
                r.id !== resultadoId ? r : { ...r, [campo]: valor },
              ),
            },
      ),
    });
  const guardar = async (finalizar: boolean) => {
    if (lectura || guardando) return;
    setGuardando(true);
    try {
      const vigente = { ...borrador, estudios: calculos.estudios };
      if (finalizar) {
        const conError = vigente.estudios.find(e => e.resultados.some(r => calculos.errores[r.id]));
        if (conError) {
          setEstudioSeleccionado(conError.id);
          throw new Error("Revisa los avisos de las fórmulas de " + conError.nombre + " antes de finalizar.");
        }
        const incompleto = vigente.estudios.find(e => !e.resultados.length || e.resultados.some(r => !r.parametro.trim() || !r.valor.trim()));
        if (incompleto) {
          setEstudioSeleccionado(incompleto.id);
          throw new Error("Completa todos los parámetros de " + incompleto.nombre + " antes de finalizar la orden.");
        }
      }
      const nuevo: SolicitudLaboratorio = await guardarResultadosLaboratorio(
            vigente,
            finalizar,
            leerSesion()?.usuario.nombre || "Usuario local",
          );

      setBorrador(nuevo);
      setModificadoLocal(false);
      setGuardadoConFecha(true);
      setError("");
      onGuardado(
        finalizar
            ? "Resultados finalizados. Ya están disponibles en el consultorio."
            : "Borrador guardado. La solicitud sigue en proceso.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally { setGuardando(false); }
  };
  async function descargarReporte() {
    setDescargando(true);
    try {
      const guardada = await obtenerSolicitudLaboratorio(borrador.id);
      if (!guardada || (!guardada.fechaResultado && !guardada.finalizadoEn)) throw new Error("Guarda los resultados con su fecha antes de generar el reporte.");
      if (guardada.revision !== borrador.revision) throw new Error("La orden cambió. Vuelve a abrirla para revisar el reporte actualizado.");
      const { crearPdfResultadosLaboratorio } = await import("./reporteResultadosLaboratorio");
      const blob = await crearPdfResultadosLaboratorio(guardada);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement("a"); enlace.href = url; enlace.download = "resultados-laboratorio-" + guardada.id.slice(0, 8) + ".pdf";
      document.body.appendChild(enlace); enlace.click(); enlace.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (causa) { setError((causa as Error).message); }
    finally { setDescargando(false); }
  }
  if (!lectura && !borrador.tomaMuestra) return <RegistroTomaMuestraLaboratorio solicitud={borrador} onCerrar={onCerrar} onModificado={onModificado}
    onRegistrada={nueva => { setBorrador({ ...prepararCargaLaboratorio(nueva), fechaResultado: fechaLocalLaboratorio() }); setModificadoLocal(false); onModificado(false); onGuardado("Toma de muestra registrada. Ya puedes cargar los resultados."); }} />;
  return (
    <aside
      className="lab-detalle panel lab-carga"
      aria-label={`Resultados de ${borrador.paciente}`}
    >
      <header>
        <div>
          <h3>
            {lectura
              ? finalizado
                ? "Resultados finalizados"
                : "Resultados de la orden"
              : "Asignar resultados"}
          </h3>
          <p>{borrador.paciente}</p>
          <small>
            CI {borrador.ci} · {borrador.medico}
          </small>
        </div>
        <button
          type="button"
          className="lab-cerrar"
          aria-label="Cerrar resultados"
          onClick={onCerrar}
        >
          ×
        </button>
      </header>
      <p className="lab-detalle-fecha">
        Solicitado {fecha(borrador.fecha)}{" "}
        <span className={`lab-estado ${borrador.estado}`}>
          {etiquetas[borrador.estado]}
        </span>
      </p>
      {borrador.procedencia === "recepcion" && (
        <p className="lab-ayuda">
          Origen: Recepción · Registrado por{" "}
          {borrador.solicitadoPor || "Recepción"} · Prioridad:{" "}
          <strong>
            {borrador.prioridad === "urgente" ? "Urgente" : "Normal"}
          </strong>
        </p>
      )}
      {borrador.indicaciones && (
        <p className="lab-ayuda">
          <strong>Diagnóstico / indicaciones:</strong> {borrador.indicaciones}
        </p>
      )}
      {!lectura && (
        <p className="lab-ayuda">
          Completa los resultados. Las unidades y referencias ya están
          configuradas.
        </p>
      )}
      <div className="lab-muestra-resumen">
        {borrador.tomaMuestra ? <><strong>Muestra tomada: {fecha(borrador.tomaMuestra.tomadaEn)}</strong><span>Registrada por {borrador.tomaMuestra.registradoPor}</span>{borrador.tomaMuestra.observaciones && <p>{borrador.tomaMuestra.observaciones}</p>}</> : <span>Orden anterior sin registro de toma de muestra.</span>}
      </div>
      <div className="lab-carga-progreso">
        <div>
          <strong>
            {completados} de {totalParametros} resultados
          </strong>
          <span>
            {totalParametros === completados
              ? "Carga completa"
              : "Por completar"}
          </span>
        </div>
        <progress
          aria-label="Progreso de carga de resultados"
          value={completados}
          max={totalParametros || 1}
        />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar(true);
        }}
      >
        <div className="lab-estudios-area">
          <nav className="lab-estudios-selector" aria-label="Estudios de la orden">
            <h4>Estudios <span>{calculos.estudios.length}</span></h4>
            <div className="lab-estudios-lista">
              {calculos.estudios.map(estudio => {
                const cargados = estudio.resultados.filter(r => r.valor.trim()).length;
                const tieneError = estudio.resultados.some(r => calculos.errores[r.id]);
                const completo = estudio.resultados.length > 0 && cargados === estudio.resultados.length && !tieneError;
                return <button key={estudio.id} type="button" className={estudio.id === estudioActivo?.id ? "activo" : ""}
                  aria-pressed={estudio.id === estudioActivo?.id} aria-controls={panelEstudioId} onClick={() => setEstudioSeleccionado(estudio.id)}>
                  <span className="lab-estudios-nombre">{estudio.nombre}</span>
                  <span className="lab-estudios-avance">{cargados} de {estudio.resultados.length} {estudio.resultados.length === 1 ? "resultado" : "resultados"}</span>
                  <span className={"lab-estudios-situacion " + (tieneError ? "aviso" : completo ? "completo" : "pendiente")}>
                    {tieneError ? "Revisar cálculo" : completo ? "Completo" : "Por completar"}
                  </span>
                </button>;
              })}
            </div>
          </nav>
          <section id={panelEstudioId} className="lab-estudio-contenido" aria-label={estudioActivo ? "Parámetros de " + estudioActivo.nombre : "Parámetros del estudio"}>
        {calculos.estudios.filter(e => e.id === estudioActivo?.id).map((estudio) => (
          <fieldset key={estudio.id} className="lab-estudio" disabled={lectura}>
            <legend>
              <Icon name="lab" size={16} />
              {estudio.nombre}
              <span>
                {estudio.resultados.length}{" "}
                {estudio.resultados.length === 1 ? "parámetro" : "parámetros"}
              </span>
            </legend>
            <div className="lab-carga-columnas" aria-hidden="true">
              <span>Parámetro</span>
              <span>Resultado</span>
              <span>Estado de referencia</span>
            </div>
            {estudio.resultados.map((r) => (
              <div className="lab-parametro lab-carga-fila" key={r.id}>
                <div className="lab-carga-identidad">
                  <strong>{r.parametro}</strong>
                  <small id={"referencia-" + borrador.id + "-" + r.id} className="lab-carga-referencia"><span>Referencia:</span> {describirReferencia(r.referencia, r.rangoReferencia, r.unidad)}</small>
                  {r.formula && (
                    <span className="lab-carga-calculado">
                      <Icon name="sparkles" size={12} /> Calculado
                    </span>
                  )}
                </div>
                <label className="lab-carga-entrada">
                  <span className="lab-sr">
                    {r.formula
                      ? "Resultado calculado"
                      : r.tipo === "numero"
                        ? "Resultado numérico"
                        : "Resultado"}
                  </span>
                  <span
                    className={`lab-carga-control ${r.formula ? "automatico" : ""}`}
                  >
                    <input
                      className="lab-carga-valor"
                      aria-label={r.parametro + " de " + estudio.nombre}
                      aria-describedby={"referencia-" + borrador.id + "-" + r.id + " tipo-" + borrador.id + "-" + r.id}
                      readOnly={lectura || !!r.formula}
                      inputMode={r.tipo === "numero" ? "decimal" : undefined}
                      value={r.valor}
                      required
                      placeholder={r.formula ? "Cálculo automático" : r.tipo === "numero" ? "Número, ej. 0,9" : r.tipo === "texto" ? "Escribe el resultado" : "Ingresar valor"}
                      onChange={(e) =>
                        cambiar(estudio.id, r.id, "valor", e.target.value)
                      }
                    />
                    <span aria-hidden="true" className="lab-carga-unidad-valor">
                      {r.unidad || "—"}
                    </span>
                  </span>
                  <small id={"tipo-" + borrador.id + "-" + r.id} className="lab-carga-tipo">
                    {r.formula ? "Se calcula automáticamente" : r.tipo === "numero" ? "Número entero o decimal" : r.tipo === "texto" ? "Texto / resultado cualitativo" : "Resultado del análisis"}
                  </small>
                </label>
                <EstadoReferenciaLaboratorio resultado={r} />
                {calculos.errores[r.id] && (
                  <p
                    className="lab-formula-estado lab-carga-error-calculo"
                    role="status"
                  >
                    {calculos.errores[r.id]}
                  </p>
                )}
              </div>
            ))}
            {lectura ? <InformacionExamenLaboratorio examen={estudio} /> : (
              <div className="lab-estudio-textos">
                {estudio.mostrarNotas && <label className="lab-observacion">
                  Notas
                  <textarea aria-label={"Notas de " + estudio.nombre} maxLength={2000} value={estudio.notas || ""}
                    placeholder="Notas de este estudio"
                    onChange={e => modificar({ ...borrador, estudios: borrador.estudios.map(actual => actual.id === estudio.id ? { ...actual, notas: e.target.value } : actual) })} />
                </label>}
                {estudio.mostrarMetodologia && <label className="lab-observacion">
                  Metodología
                  <textarea aria-label={"Metodología de " + estudio.nombre} maxLength={2000} value={estudio.metodologia || ""}
                    placeholder="Metodología utilizada en este estudio"
                    onChange={e => modificar({ ...borrador, estudios: borrador.estudios.map(actual => actual.id === estudio.id ? { ...actual, metodologia: e.target.value } : actual) })} />
                </label>}
              </div>
            )}
          </fieldset>
        ))}
          </section>
        </div>
        <label className="lab-observacion">
          Observaciones
          <textarea
            value={borrador.observacion}
            readOnly={lectura}
            onChange={(e) =>
              modificar({ ...borrador, observacion: e.target.value })
            }
            placeholder="Observaciones del resultado"
          />
        </label>
        <div className="lab-resultados-fecha">
          <label>Fecha del resultado<input type="date" required={!lectura} readOnly={lectura} value={borrador.fechaResultado || ""} max={fechaLocalLaboratorio()} min={borrador.tomaMuestra ? fechaLocalLaboratorio(new Date(borrador.tomaMuestra.tomadaEn)) : undefined} onChange={e => modificar({ ...borrador, fechaResultado: e.target.value })} /></label>
          <button className="lab-boton" type="button" disabled={!finalizado || descargando || modificadoLocal || !guardadoConFecha} title={modificadoLocal || !guardadoConFecha ? "Guarda los resultados con su fecha para generar el reporte" : "Descargar el reporte guardado con su fecha"} onClick={() => void descargarReporte()}>{descargando ? "Generando PDF…" : "Descargar reporte PDF"}</button>
        </div>
        {error && (
          <p role="alert" className="lab-error">
            {error}
          </p>
        )}
        {lectura ? (
          <p className="lab-finalizado">
            <Icon name="check" size={16} />{" "}
            {finalizado ? (
              <>
                Registrado por {borrador.registradoPor}
                {borrador.finalizadoEn && ` · ${fecha(borrador.finalizadoEn)}`}
              </>
            ) : (
              "Orden anterior · Solo lectura"
            )}
          </p>
        ) : (
          <footer className="lab-acciones">
            <button
              className="lab-boton"
              type="button"
              disabled={guardando} onClick={() => void guardar(false)}
            >
              Guardar borrador
            </button>
            <button className="lab-boton principal" type="submit" disabled={guardando}>
              Finalizar resultados
            </button>
          </footer>
        )}
      </form>
    </aside>
  );
}
