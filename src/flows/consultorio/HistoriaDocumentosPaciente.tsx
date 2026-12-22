import { crearPortadaClinica } from "./portadaClinica";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import { usePacientes } from "../../radius/vistas/pacientes/usePacientes";
import { crearHojaClinicaPdf } from "../../radius/vistas/pacientes/documentosClinicos";
import { numerarHistoriasPorServicio } from "../../utils/numeroHistoriaClinica";
import type { PacienteHistoria } from "./ConsultorioView";
import type { DocumentoEpisodio } from "./registroHistoria";
import { documentoPerteneceAVisita, type DocumentoHistoriaArchivado } from "./documentosHistoriaPaciente";
import "./HistoriaDocumentosPaciente.css";

type Hoja = { id: string; titulo: string; servicio: string; fecha: string; archivo?: DocumentoHistoriaArchivado; documento?: DocumentoEpisodio; medico?: string; historia?: string };

export function HistoriaDocumentosPaciente({ paciente, episodioId, onCerrar }: { paciente: PacienteHistoria; episodioId?: string; onCerrar: () => void }) {
  const { pacientes, cargandoPacientes, errorPacientes } = usePacientes(!paciente.pacienteId);
  const pacienteId = paciente.pacienteId || pacientes.find(item => item.ci.trim() === paciente.ci.trim())?.id;
  const [archivados, setArchivados] = useState<DocumentoHistoriaArchivado[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [recarga, setRecarga] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [seleccion, setSeleccion] = useState("");
  const [url, setUrl] = useState("");
  const [abriendo, setAbriendo] = useState(false);
  const [errorArchivo, setErrorArchivo] = useState("");
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const episodios = paciente.episodios || [];
  const episodio = episodioId ? episodios.find(item => item.id === episodioId) : undefined;
  const numeros = numerarHistoriasPorServicio(paciente.ci, episodios);

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    cerrarRef.current?.focus();
    const desborde = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = desborde; anterior?.focus(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setArchivados([]); setError("");
    if (!pacienteId) { setCargando(false); return; }
    setCargando(true);
    void apiFetch(`/api/v1/pacientes/${encodeURIComponent(pacienteId)}/documentos-clinicos`, { signal: controller.signal })
      .then(async respuesta => {
        if (!respuesta.ok) throw new Error("No se pudieron consultar los documentos de la historia clínica.");
        const resultado = await respuesta.json() as { data: DocumentoHistoriaArchivado[] };
        if (!Array.isArray(resultado.data)) throw new Error("La respuesta de documentos no es válida.");
        if (!controller.signal.aborted) setArchivados(resultado.data.filter(item => item.paciente_id === pacienteId));
      }).catch(causa => { if (!controller.signal.aborted) setError((causa as Error).message); })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [pacienteId, recarga]);

  const hojas = useMemo<Hoja[]>(() => {
    const archivos = archivados.filter(item => !episodioId || Boolean(episodio && documentoPerteneceAVisita(item, episodio))).map(item => ({
      id: `archivo:${item.id}`, titulo: item.titulo || item.nombre_archivo,
      servicio: /emergencia/.test(item.tipo) ? "Emergencias" : /consulta/.test(item.tipo) ? "Consulta" : "Documento clínico",
      fecha: item.created_at, archivo: item,
    }));
    const documentos: Hoja[] = [];
    for (const visita of episodios.filter(item => !item.ejemplo && (!episodioId || item.id === episodioId))) {
      const vistos = new Set<string>();
      for (const doc of [...visita.recetas, ...visita.ordenes, ...visita.resultados, ...visita.reconsultas]) {
        const clave = doc.receta?.id || `${doc.tipo}|${doc.detalle}|${doc.fecha || ""}`;
        if (vistos.has(clave)) continue;
        vistos.add(clave);
        documentos.push({ id: `registrado:${visita.id}:${clave}`, titulo: doc.tipo, fecha: doc.fecha || visita.fecha || "", servicio: visita.tipo, documento: doc, medico: doc.medico || visita.medico, historia: numeros.get(visita.id) });
      }
    }
    return [...archivos, ...documentos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [archivados, paciente.episodios, episodioId]);
  const visibles = hojas.filter(hoja => `${hoja.titulo} ${hoja.servicio} ${hoja.fecha} ${hoja.documento?.detalle || ""}`.toLocaleLowerCase("es").includes(busqueda.trim().toLocaleLowerCase("es")));
  const portada: Hoja = { id: "portada", titulo: "Portada", servicio: "Archivo clínico", fecha: "" };
  const elegida = !seleccion && !busqueda.trim() ? portada : visibles.find(hoja => hoja.id === seleccion) || visibles[0];

  useEffect(() => {
    const controller = new AbortController();
    let vigente = true, creada = "";
    setUrl(""); setErrorArchivo("");
    if (!elegida) { setAbriendo(false); return; }
    setAbriendo(true);
    void (async () => {
      let archivo: Blob;
      if (elegida.id === portada.id) {
        archivo = await crearPortadaClinica(paciente, hojas.length
          ? `${hojas.length} ${hojas.length === 1 ? "hoja clínica disponible" : "hojas clínicas disponibles"}`
          : "Sin hojas clínicas registradas");
      } else if (elegida.archivo) {
        const respuesta = await apiFetch(`/api/v1/documentos-clinicos/${encodeURIComponent(elegida.archivo.id)}/archivo`, { signal: controller.signal });
        if (!respuesta.ok) throw new Error("No se pudo abrir esta hoja clínica.");
        archivo = await respuesta.blob();
      } else {
        const doc = elegida.documento!;
        archivo = await crearHojaClinicaPdf({
          titulo: doc.tipo, servicio: elegida.servicio, paciente: paciente.nombre, ci: paciente.ci,
          historiaClinica: elegida.historia, fecha: elegida.fecha,
          secciones: [
            { titulo: "Médico", contenido: elegida.medico || "Sin registrar" },
            { titulo: doc.tipo, contenido: doc.detalle || "" },
            ...(doc.receta ? [
              { titulo: "Medicamentos", contenido: doc.receta.medicamentos.map(m => `${m.nombre}\nDosis: ${m.dosis}; vía: ${m.via}; frecuencia: ${m.frecuencia}; duración: ${m.duracion}; cantidad: ${m.cantidad}${m.indicaciones ? `\nIndicaciones: ${m.indicaciones}` : ""}`) },
              { titulo: "Indicaciones", contenido: doc.receta.indicaciones },
            ] : []),
            ...(doc.estudios?.length ? [{ titulo: "Estudios", contenido: doc.estudios.map(estudio => estudio.nombre) }] : []),
            ...(doc.datos ? [{ titulo: "Datos registrados", contenido: Object.entries(doc.datos).map(([campo, valor]) => `${campo}: ${valor}`) }] : []),
          ],
        });
      }
      if (!vigente) return;
      creada = URL.createObjectURL(archivo); setUrl(creada);
    })().catch(causa => { if (vigente) setErrorArchivo((causa as Error).message); }).finally(() => { if (vigente) setAbriendo(false); });
    return () => { vigente = false; controller.abort(); if (creada) URL.revokeObjectURL(creada); };
  }, [elegida?.id, recarga, hojas.length, paciente.nombre, paciente.ci, paciente.numeroHistoria, episodioId]);

  return createPortal(<div className="historia-doc-fondo" onKeyDown={evento => {
    if (evento.key === "Escape") onCerrar();
    if (evento.key === "Tab") {
      const controles = evento.currentTarget.querySelectorAll<HTMLElement>("button, input, a[href], iframe");
      if (evento.shiftKey && document.activeElement === controles[0]) { evento.preventDefault(); controles[controles.length - 1]?.focus(); }
      else if (!evento.shiftKey && document.activeElement === controles[controles.length - 1]) { evento.preventDefault(); controles[0]?.focus(); }
    }
  }}>
    <section className="historia-doc-modal" role="dialog" aria-modal="true" aria-labelledby="historia-doc-titulo">
      <header>
        <div>
          <small>HISTORIA CLÍNICA · DOCUMENTOS DE ATENCIÓN</small>
          <h2 id="historia-doc-titulo">
            <span>{paciente.nombre}</span>
            {paciente.ci && <span className="historia-doc-ci">CI {paciente.ci}</span>}
          </h2>
          <p>{episodioId ? numeros.get(episodioId) || "Atención seleccionada" : "Todas las atenciones"}</p>
        </div>
        <button type="button" ref={cerrarRef} onClick={onCerrar} aria-label="Cerrar historia clínica"><Icon name="close" size={20} /></button>
      </header>
      <div className="historia-doc-herramientas"><label><Icon name="search" size={17} /><input aria-label="Buscar documentos de la historia clínica" value={busqueda} onChange={evento => setBusqueda(evento.target.value)} placeholder="Buscar hoja, receta, orden o reporte" /></label><button type="button" onClick={() => setRecarga(valor => valor + 1)}>Actualizar</button>{url && elegida && <a href={url} download={`${elegida.titulo.replace(/[^\p{L}\p{N} -]/gu, "") || "hoja-clinica"}.pdf`}>Descargar hoja</a>}</div>
      {(error || errorPacientes) && <p className="historia-doc-error" role="alert">{error || errorPacientes}</p>}
      <div className="historia-doc-contenido"><aside aria-label="Hojas clínicas disponibles"><strong>{episodioId ? "Hojas de esta atención" : "Documentos del paciente"}</strong><small>{visibles.length} hojas disponibles</small>
        <button type="button" className={elegida?.id === portada.id ? "activa" : ""} onClick={() => { setBusqueda(""); setSeleccion(""); }}>
          <span><Icon name="fileText" size={16} /></span><div><b>Portada</b><small>Identificación del paciente</small></div>
        </button>
        {visibles.map((hoja, indice) => <button key={hoja.id} type="button" className={hoja.id === elegida?.id ? "activa" : ""} onClick={() => setSeleccion(hoja.id)}><span>{String(indice + 1).padStart(2, "0")}</span><div><b>{hoja.titulo}</b><small>{hoja.servicio} · {hoja.fecha.slice(0, 10) || "Sin fecha"}</small></div></button>)}</aside>
        <main>{cargando || (!paciente.pacienteId && cargandoPacientes) ? <p className="historia-doc-vacio" role="status">Consultando documentos…</p> : !elegida ? <div className="historia-doc-vacio"><Icon name="fileText" size={35} /><h3>{busqueda ? "No hay hojas que coincidan" : "Sin hojas clínicas guardadas"}</h3><p>{busqueda ? "Prueba con otro término." : "Aquí aparecerán los documentos guardados durante la atención del paciente."}</p></div> : abriendo ? <p className="historia-doc-vacio" role="status">Abriendo hoja clínica…</p> : errorArchivo ? <p className="historia-doc-error" role="alert">{errorArchivo}</p> : url ? <iframe key={url} src={elegida.id === portada.id ? url + "#view=Fit" : url} title={elegida.titulo} /> : null}</main>
      </div>
    </section>
  </div>, document.body);
}
