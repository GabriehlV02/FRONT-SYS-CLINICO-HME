import { useEffect, useState } from "react";
import { apiFetch } from "../../api";

export type EstudioOrthanc = { id: string; patientName: string; patientIdDicom: string; descripcion: string; fechaEstudio: string; studyInstanceUid: string; cantidadSeries: number };
const fecha = (valor: string) => /^\d{8}$/.test(valor) ? `${valor.slice(6, 8)}/${valor.slice(4, 6)}/${valor.slice(0, 4)}` : "Sin fecha";

export default function BuscadorEstudioOrthanc({ seleccionado, onSeleccionar, deshabilitado }: {
  seleccionado: EstudioOrthanc | null; onSeleccionar: (estudio: EstudioOrthanc | null) => void; deshabilitado: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<EstudioOrthanc[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setCargando(true); setError("");
    const termino = busqueda.trim();
    if (termino.length === 1) { setResultados([]); setCargando(false); return () => controller.abort(); }
    const temporizador = window.setTimeout(async () => {
      try {
        const respuesta = await apiFetch(`/api/orthanc/estudios/buscar?q=${encodeURIComponent(termino)}`, { signal: controller.signal, headers: { Accept: "application/json" } });
        if (!respuesta.ok) throw new Error("No se pudo consultar Orthanc. Reintenta la búsqueda.");
        const datos = await respuesta.json();
        if (!Array.isArray(datos.data)) throw new Error("La respuesta de Orthanc no está disponible.");
        if (!controller.signal.aborted) setResultados(datos.data.slice(0, 5));
      } catch (causa) { if (!controller.signal.aborted) { setResultados([]); setError(causa instanceof Error ? causa.message : "No se pudo consultar Orthanc."); } }
      finally { if (!controller.signal.aborted) setCargando(false); }
    }, termino ? 350 : 0);
    return () => { window.clearTimeout(temporizador); controller.abort(); };
  }, [busqueda, revision]);
  return <div className="carga-orthanc">
    <label>Buscar estudio en Orthanc<input type="search" value={busqueda} disabled={deshabilitado} placeholder="Paciente, documento, descripción, acceso o UID" onChange={evento => { setBusqueda(evento.target.value); onSeleccionar(null); }} /></label>
    <p>{busqueda.trim() ? "Hasta 5 coincidencias. Escribe más datos para afinar la búsqueda." : "Últimos 5 estudios recibidos en Orthanc. Busca para encontrar otros."}</p>
    {cargando ? <p role="status">Buscando estudios…</p> : error ? <p role="alert" className="carga-estudio-error">{error} <button type="button" disabled={deshabilitado} onClick={() => setRevision(actual => actual + 1)}>Reintentar</button></p> : <ul aria-label="Estudios encontrados" className="carga-orthanc-resultados">{resultados.map(item => <li key={item.id}><button type="button" disabled={deshabilitado} aria-pressed={seleccionado?.id === item.id} onClick={() => onSeleccionar(item)}><strong>{item.patientName || "Sin nombre DICOM"}</strong><span>{item.descripcion || "Estudio DICOM"}</span><small>Documento: {item.patientIdDicom || "Sin documento"} · {fecha(item.fechaEstudio)} · {item.cantidadSeries} series</small>{seleccionado?.id === item.id && <em>Seleccionado</em>}</button></li>)}</ul>}
    {!cargando && !error && !resultados.length && <p role="status">{busqueda.trim().length === 1 ? "Escribe al menos 2 caracteres." : "No se encontraron estudios. Prueba con el documento o el nombre del paciente."}</p>}
    {seleccionado && <p className="carga-orthanc-seleccion">Se vinculará <strong>{seleccionado.descripcion || "Estudio DICOM"}</strong> de <strong>{seleccionado.patientName}</strong> al paciente de esta solicitud.</p>}
  </div>;
}
