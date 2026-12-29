import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { apiFetch } from "../api";
import type { EstudioDemo } from "../datos/almacenDemo";
import { crearHojaClinicaPdf } from "./pacientes/documentosClinicos";
import Icon from "../../ui/components/Icon";
import "../../ui/components/HorizontalSubvistaNav.css";
import "./ImagenologoView.css";

const VistaRayosX = lazy(() => import("./visor-rayos-x/VistaRayosX"));

type EstudioPendiente = {
  id: string;
  codigo: string;
  nombre: string;
  tipo: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  ci: string;
  realizado_en: string;
  medico_informante_nombre?: string;
  asignado_en?: string;
  origen?: string | null;
};

const fecha = (valor?: string) =>
  valor
    ? new Date(valor).toLocaleString("es-BO", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Fecha no disponible";

const leerJson = async (respuesta: Response): Promise<Record<string, unknown>> => {
  const contenido = await respuesta.text();
  if (!contenido.trim()) return {};
  try {
    return JSON.parse(contenido) as Record<string, unknown>;
  } catch {
    return {};
  }
};

export default function ImagenologoView() {
  const [estudios, setEstudios] = useState<EstudioPendiente[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [cargandoLista, setCargandoLista] = useState(true);
  const [subvista, setSubvista] = useState<"pendientes" | "realizados">("pendientes");
  const [realizados, setRealizados] = useState<EstudioPendiente[]>([]);
  const [estudioAbierto, setEstudioAbierto] = useState<EstudioPendiente | null>(null);
  const [reporte, setReporte] = useState("");
  const [generando, setGenerando] = useState(false);
  const [documentoFinal, setDocumentoFinal] = useState<Blob | null>(null);
  const [urlDocumento, setUrlDocumento] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!documentoFinal) { setUrlDocumento(""); return; }
    const url = URL.createObjectURL(documentoFinal);
    setUrlDocumento(url);
    return () => URL.revokeObjectURL(url);
  }, [documentoFinal]);
  const estudioParaVisor = useMemo<EstudioDemo | undefined>(() => estudioAbierto ? ({
    id: estudioAbierto.id, pacienteId: estudioAbierto.ci,
    paciente: [estudioAbierto.nombres, estudioAbierto.apellido_paterno, estudioAbierto.apellido_materno].filter(Boolean).join(" "),
    titulo: estudioAbierto.nombre,
    categoria: estudioAbierto.tipo === "TOMOGRAFIA" ? "Tomografía" : ["ECOGRAFIA", "ECOCARDIOGRAMA"].includes(estudioAbierto.tipo) ? "Ecografía" : "Radiografía",
    descripcion: estudioAbierto.codigo, nombreArchivo: estudioAbierto.codigo, mime: "", creadaEn: estudioAbierto.realizado_en,
  }) : undefined, [estudioAbierto]);

  useEffect(() => {
    let activo = true;
    const actualizar = async () => {
      try {
        const respuesta = await apiFetch("/api/v1/estudios/interpretaciones", {
          headers: { Accept: "application/json" },
        });
        const resultado = await leerJson(respuesta);
        if (!respuesta.ok) throw new Error(typeof resultado.message === "string" ? resultado.message : "No se pudieron cargar los estudios.");
        if (activo) setEstudios(Array.isArray(resultado.data) ? resultado.data as EstudioPendiente[] : []);
        const respuestaRealizados = await apiFetch("/api/v1/estudios/interpretaciones/realizadas", { headers: { Accept: "application/json" } });
        const resultadoRealizados = await leerJson(respuestaRealizados);
        if (!respuestaRealizados.ok) throw new Error(typeof resultadoRealizados.message === "string" ? resultadoRealizados.message : "No se pudieron cargar los informes realizados.");
        if (activo) setRealizados(Array.isArray(resultadoRealizados.data) ? resultadoRealizados.data as EstudioPendiente[] : []);
        setError("");
      } catch (causa) {
        if (activo) setError(causa instanceof Error ? causa.message : "No se pudieron cargar los estudios.");
      } finally {
        if (activo) setCargandoLista(false);
      }
    };
    actualizar();
    window.addEventListener("focus", actualizar);
    window.addEventListener("pacientes:actualizados", actualizar);
    return () => {
      activo = false;
      window.removeEventListener("focus", actualizar);
      window.removeEventListener("pacientes:actualizados", actualizar);
    };
  }, []);

  const buscarCoincidencia = (estudio: EstudioPendiente) =>
    `${estudio.nombres} ${estudio.apellido_paterno} ${estudio.apellido_materno} ${estudio.ci} ${estudio.nombre}`
      .toLocaleLowerCase("es")
      .includes(busqueda.trim().toLocaleLowerCase("es"));
  const pendientes = useMemo(
    () =>
      estudios
        .filter(buscarCoincidencia)
        .sort((a, b) => a.realizado_en.localeCompare(b.realizado_en)),
    [estudios, busqueda],
  );
  const realizadosVisibles = useMemo(() => realizados.filter(buscarCoincidencia), [realizados, busqueda]);

  const abrirEstudio = (estudio: EstudioPendiente) => {
    setReporte("");
    setDocumentoFinal(null);
    setError("");
    setEstudioAbierto(estudio);
  };

  const cerrarEstudio = () => {
    if (cargando || generando) return;
    if (reporte.trim() && !window.confirm("Hay un reporte sin guardar. ¿Quieres salir y descartar el texto?")) return;
    setEstudioAbierto(null);
    setReporte("");
    setDocumentoFinal(null);
  };

  useEffect(() => {
    if (!estudioAbierto || !reporte.trim()) return;
    const proteger = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = ""; };
    window.addEventListener("beforeunload", proteger);
    return () => window.removeEventListener("beforeunload", proteger);
  }, [estudioAbierto, reporte]);

  const insertarSeccion = (titulo: string) => {
    const campo = editor.current;
    if (!campo) return;
    const inicio = campo.selectionStart;
    const fin = campo.selectionEnd;
    const texto = `${inicio ? "\n\n" : ""}${titulo.toLocaleUpperCase("es")}:\n`;
    setReporte(actual => actual.slice(0, inicio) + texto + actual.slice(fin));
    requestAnimationFrame(() => { campo.focus(); campo.setSelectionRange(inicio + texto.length, inicio + texto.length); });
  };

  const generarReporte = async () => {
    if (!estudioAbierto || !estudioParaVisor || !reporte.trim() || generando || cargando) return;
    setGenerando(true);
    setError("");
    try {
      const archivo = await crearHojaClinicaPdf({
        institucional: true,
        titulo: "INFORME DE IMAGENOLOGÍA",
        servicio: "Imagenología",
        paciente: estudioParaVisor.paciente,
        ci: estudioAbierto.ci,
        fecha: fecha(new Date().toISOString()),
        secciones: [
          { titulo: "Médico tratante", contenido: estudioAbierto.medico_informante_nombre || "Sin registrar" },
          { titulo: "Estudio", contenido: [estudioAbierto.nombre, `Código: ${estudioAbierto.codigo}`, `Fecha del estudio: ${fecha(estudioAbierto.realizado_en)}`] },
          { titulo: "Reporte médico", contenido: reporte.trim() },
        ],
      });
      setDocumentoFinal(archivo);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo generar el reporte.");
    } finally {
      setGenerando(false);
    }
  };

  const confirmarReporte = async () => {
    if (!estudioAbierto || !documentoFinal || cargando) return;
    try {
      await guardarInforme(estudioAbierto, new File([documentoFinal], `informe-${estudioAbierto.codigo.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`, { type: "application/pdf" }));
      setReporte("");
      setDocumentoFinal(null);
      setEstudioAbierto(null);
      setSubvista("realizados");
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo guardar el informe. Puedes volver a intentarlo.");
    }
  };

  const cargarInforme = async (
    estudio: EstudioPendiente,
    evento: ChangeEvent<HTMLInputElement>,
  ) => {
    if (cargando) return;
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    if (
      !["application/pdf", "image/jpeg", "image/png"].includes(archivo.type) &&
      !/\.(pdf|jpe?g|png)$/i.test(archivo.name)
    ) {
      setError("Sube el informe en formato PDF, JPG o PNG.");
      return;
    }
    if (archivo.size > 20 * 1024 * 1024) {
      setError("El informe no debe superar 20 MB.");
      return;
    }
    try {
      await guardarInforme(estudio, archivo);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo guardar la interpretación.");
    }
  };

  const guardarInforme = async (estudio: EstudioPendiente, archivo: File) => {
    setError("");
    setCargando(estudio.id);
    try {
      const formulario = new FormData();
      formulario.append("archivo", archivo);
      const respuesta = await apiFetch(`/api/v1/estudios/${estudio.id}/informe`, {
        method: "POST",
        body: formulario,
        headers: { Accept: "application/json" },
      });
      const resultado = await leerJson(respuesta);
      if (!respuesta.ok) throw new Error(typeof resultado.message === "string" ? resultado.message : "No se pudo guardar la interpretación.");
      setEstudios((actuales) => actuales.filter((actual) => actual.id !== estudio.id));
      setRealizados((actuales) => [estudio, ...actuales.filter((actual) => actual.id !== estudio.id)]);
      window.dispatchEvent(new Event("pacientes:actualizados"));
    } finally {
      setCargando(null);
    }
  };

  const abrirInforme = async (estudio: EstudioPendiente) => {
    setError("");
    try {
      const respuesta = await apiFetch(`/api/v1/estudios/${estudio.id}/informe`);
      if (!respuesta.ok) throw new Error("No se pudo abrir el informe médico.");
      const url = URL.createObjectURL(await respuesta.blob());
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : "No se pudo abrir el informe médico.");
    }
  };

  if (estudioAbierto && estudioParaVisor) return <main className="imagenologo-visor-asignado">
    <header className="imagenologo-contexto-estudio">
      <button className="imagenologo-volver" type="button" disabled={generando || Boolean(cargando)} onClick={cerrarEstudio}><Icon name="chevronLeft" size={17} /><span>Estudios asignados</span></button>
      <div className="imagenologo-contexto-paciente"><i aria-hidden="true"><Icon name="patient" size={21} /></i><div><small>INFORME DE ESTUDIO</small><strong>{estudioParaVisor.paciente}</strong><span>{estudioAbierto.nombre}</span></div></div>
      <span className="imagenologo-contexto-ci"><small>DOCUMENTO / CI</small><strong>{estudioAbierto.ci || "Sin registrar"}</strong></span>
    </header>
    {error && <p className="imagenologo-error" role="alert">{error}</p>}
    <div className={subvista === "pendientes" ? "imagenologo-estacion-reporte" : ""}>
      <section className="imagenologo-estudio-panel" aria-label="Visualizador del estudio">
        <Suspense fallback={<p role="status">Abriendo visualizador…</p>}><VistaRayosX modalidad={estudioParaVisor.categoria as "Radiografía" | "Tomografía" | "Ecografía"} estudioAsignado={estudioParaVisor} /></Suspense>
      </section>
      {subvista === "pendientes" && <section className="imagenologo-reporte-panel" aria-labelledby="titulo-reporte">
        <header><div className="imagenologo-editor-titulo"><i><Icon name={documentoFinal ? "check" : "edit"} size={20} /></i><div><small>{documentoFinal ? "PASO 2 DE 2 · REVISIÓN" : "PASO 1 DE 2 · REDACCIÓN"}</small><h2 id="titulo-reporte">{documentoFinal ? "Reporte finalizado" : "Reporte del estudio"}</h2></div></div><span className="imagenologo-editor-estado">{documentoFinal ? "Por confirmar" : "En edición"}</span></header>
        {documentoFinal ? <>
          <p className="imagenologo-editor-ayuda">Revisa el documento con formato institucional antes de guardarlo en el estudio.</p>
          {urlDocumento && <iframe className="imagenologo-preview-pdf" src={urlDocumento} title="Vista previa del reporte final con formato institucional" />}
          <footer><button type="button" disabled={Boolean(cargando)} onClick={() => { setDocumentoFinal(null); setError(""); }}>← Seguir editando</button><div><a className="imagenologo-descargar" href={urlDocumento || undefined} download="reporte-imagenologia.pdf">Descargar PDF</a><button className="imagenologo-guardar-reporte" type="button" disabled={Boolean(cargando)} onClick={() => void confirmarReporte()}>{cargando ? "Guardando…" : "Confirmar y guardar"}</button></div></footer>
        </> : <>
          <div className="imagenologo-editor-contexto"><Icon name="userCheck" size={16} /><span>Médico asignado<strong>{estudioAbierto.medico_informante_nombre || "Sin registrar"}</strong></span></div>
          <div className="imagenologo-editor-cuerpo">
            <div className="imagenologo-editor-utilidades"><label htmlFor="texto-reporte">Redactar informe</label><span>Insertar sección</span></div>
            <div className="imagenologo-editor-secciones" role="group" aria-label="Insertar título de sección en el reporte">{["Técnica", "Hallazgos", "Conclusiones", "Recomendaciones"].map(titulo => <button key={titulo} type="button" disabled={generando} onClick={() => insertarSeccion(titulo)}><Icon name="plus" size={12} />{titulo}</button>)}</div>
            <textarea ref={editor} id="texto-reporte" value={reporte} disabled={generando} onChange={evento => setReporte(evento.target.value)} placeholder="Escribe tu reporte aquí…\n\nDescribe los hallazgos del estudio y tus conclusiones. Puedes usar los botones de arriba para organizar el texto." />
            <div className="imagenologo-editor-metricas"><span>{reporte.trim() ? reporte.trim().split(/\s+/).length : 0} palabras</span><span>{reporte.length.toLocaleString("es-BO")} caracteres</span></div>
          </div>
          <footer><p>El formato institucional se aplicará al finalizar.<small>El texto aún no está guardado.</small></p><button className="imagenologo-guardar-reporte" type="button" disabled={!reporte.trim() || generando} onClick={() => void generarReporte()}>{generando ? "Preparando documento…" : "Finalizar reporte"}<Icon name="arrowRight" size={16} /></button></footer>
        </>}
      </section>}
    </div>
  </main>;

  return (
    <main className="imagenologo-vista">
      <div className="subvistas-carrusel imagenologo-navegacion"><nav className="subvistas-nav imagenologo-subvistas" aria-label="Informes de imagenología" role="tablist">
        {(["pendientes", "realizados"] as const).map((vista) => (
          <button
            key={vista}
            id={`imagenologo-tab-${vista}`}
            type="button"
            role="tab"
            aria-selected={subvista === vista}
            aria-controls="imagenologo-panel"
            tabIndex={subvista === vista ? 0 : -1}
            className={subvista === vista ? "activo" : ""}
            onClick={() => setSubvista(vista)}
            onKeyDown={(evento) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(evento.key)) return;
              evento.preventDefault();
              const siguiente = evento.key === "Home" ? "pendientes" : evento.key === "End" ? "realizados" : vista === "pendientes" ? "realizados" : "pendientes";
              setSubvista(siguiente);
              document.getElementById(`imagenologo-tab-${siguiente}`)?.focus();
            }}
          >
            <i aria-hidden="true"><Icon name={vista === "pendientes" ? "fileText" : "check"} size={16} /></i>
            {vista === "pendientes" ? "Pendientes de informe" : "Informados"} <b className="imagenologo-subvista-conteo">{vista === "pendientes" ? pendientes.length : realizadosVisibles.length}</b>
          </button>
        ))}
      </nav></div>

      {error && (
        <p className="imagenologo-error" role="alert">
          {error}
        </p>
      )}

      <label className="imagenologo-busqueda">
        <span aria-hidden="true">⌕</span>
        <input
          value={busqueda}
          onChange={(evento) => setBusqueda(evento.target.value)}
          placeholder="Buscar paciente, CI o estudio"
        />
      </label>

      <div className="imagenologo-tabla-contenedor" id="imagenologo-panel" role="tabpanel" aria-labelledby={`imagenologo-tab-${subvista}`}>
        <table className="imagenologo-tabla" aria-label={subvista === "pendientes" ? "Tabla de informes pendientes" : "Tabla de informes realizados"}>
          <thead>
            <tr><th>Paciente</th><th>CI</th><th>Estudio / médico asignado</th><th>Tipo</th><th>Fecha de asignación</th><th>Estado</th><th>Acciones</th></tr>
          </thead>
          <tbody>
            {(subvista === "pendientes" ? pendientes : realizadosVisibles).map((estudio) => (
              <tr key={estudio.id}>
                <td className="imagenologo-tabla-paciente">{[estudio.nombres, estudio.apellido_paterno, estudio.apellido_materno].filter(Boolean).join(" ")}</td>
                <td>{estudio.ci || "—"}</td>
                <td>{estudio.nombre}<small className="imagenologo-medico">{estudio.medico_informante_nombre}</small></td>
                <td>{estudio.tipo}</td>
                <td>{fecha(estudio.asignado_en || estudio.realizado_en)}</td>
                <td><span className={`imagenologo-estado ${subvista}`}>{subvista === "pendientes" ? "Pendiente de informe" : "Informado"}</span></td>
                <td>
                  <div className="imagenologo-acciones">
                    <button className="imagenologo-ver" type="button" disabled={Boolean(cargando)} aria-label={`${subvista === "pendientes" ? "Realizar reporte" : "Ver estudio"} de ${estudio.nombre} para ${estudio.nombres} ${estudio.apellido_paterno}`} onClick={() => abrirEstudio(estudio)}>{subvista === "pendientes" ? "Realizar reporte" : "Ver estudio"}</button>
                    {subvista === "pendientes" ? (
                      <label className="imagenologo-subir" aria-disabled={Boolean(cargando)}>
                        {cargando === estudio.id ? "Guardando…" : "Cargar informe"}
                        <input type="file" aria-label={`Cargar informe de ${estudio.nombre} para ${estudio.nombres} ${estudio.apellido_paterno}`} accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" disabled={Boolean(cargando)} onChange={(evento) => void cargarInforme(estudio, evento)} />
                      </label>
                    ) : (
                      <button className="imagenologo-ver-informe" type="button" aria-label={`Ver informe de ${estudio.nombre} para ${estudio.nombres} ${estudio.apellido_paterno}`} onClick={() => void abrirInforme(estudio)}>Ver informe</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {!(subvista === "pendientes" ? pendientes : realizadosVisibles).length && (
              <tr className="imagenologo-tabla-vacia">
                <td colSpan={7}>{cargandoLista ? "Cargando informes…" : busqueda ? "No hay informes que coincidan con la búsqueda." : subvista === "pendientes" ? "No tienes estudios asignados pendientes de informe." : "Todavía no hay estudios informados."}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );

}
