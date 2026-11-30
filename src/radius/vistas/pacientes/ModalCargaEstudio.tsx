import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "../../api";
import { etiquetaProfesional, useProfesionales } from "../../profesionales";
import type { EstudioPaciente } from "./useEstudiosPacientes";
import BuscadorEstudioOrthanc, { type EstudioOrthanc } from "./BuscadorEstudioOrthanc";
import "./ModalCargaEstudio.css";

export default function ModalCargaEstudio({ estudios, onCerrar, onGuardado }: {
  estudios: EstudioPaciente[]; onCerrar: () => void; onGuardado: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const { medicos, errorProfesionales } = useProfesionales();
  const disponibles = medicos.filter(medico => medico.usuario_id);
  const [estudioId, setEstudioId] = useState(estudios[0]?.id || "");
  const [busquedaMedico, setBusquedaMedico] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [origen, setOrigen] = useState<"orthanc" | "local">("orthanc");
  const [dicom, setDicom] = useState<EstudioOrthanc | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const medico = disponibles.find(item => etiquetaProfesional(item) === busquedaMedico);
  const estudio = estudios.find(item => item.id === estudioId);
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    dialogo.current?.showModal(); document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; anterior?.focus(); };
  }, []);
  const guardar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (!estudio || !medico || (origen === "orthanc" ? !dicom : !archivo) || guardando) return;
    if (archivo && archivo.size > 64 * 1024 * 1024) { setError("El estudio no debe superar 64 MB."); return; }
    setGuardando(true); setError("");
    try {
      const datos = new FormData();
      if (origen === "orthanc" && dicom) datos.append("orthanc_id", dicom.id);
      else if (archivo) datos.append("archivo", archivo);
      datos.append("medico_informante_id", medico.id);
      const respuesta = await apiFetch(`/api/v1/estudios/${estudio.id}/archivo`, { method: "POST", body: datos, headers: { Accept: "application/json" } });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(Object.values(resultado.errors || {}).flat().join(" ") || resultado.message || "No se pudo guardar el estudio.");
      window.dispatchEvent(new Event("pacientes:actualizados")); onGuardado();
    } catch (causa) { setError(causa instanceof Error ? causa.message : "No se pudo guardar el estudio. Reintenta."); }
    finally { setGuardando(false); }
  };
  return createPortal(<dialog ref={dialogo} className="carga-estudio-modal" aria-labelledby="carga-estudio-titulo" onCancel={evento => { evento.preventDefault(); if (!guardando) onCerrar(); }}>
    <header><div><h2 id="carga-estudio-titulo">Cargar estudio</h2><p>{estudio ? [estudio.nombres, estudio.apellido_paterno, estudio.apellido_materno].filter(Boolean).join(" ") : "Selecciona un estudio solicitado"}</p></div><button type="button" aria-label="Cerrar" disabled={guardando} onClick={onCerrar}>×</button></header>
    <form onSubmit={guardar}>
      <div className="carga-estudio-campos">
        <label>Estudio solicitado<select value={estudioId} disabled={guardando} onChange={evento => setEstudioId(evento.target.value)}>{estudios.map(item => <option key={item.id} value={item.id}>{item.nombre} · {new Date(item.solicitado_en).toLocaleDateString("es-BO")}</option>)}</select></label>
        {estudio?.indicaciones && <p className="carga-estudio-indicaciones">{estudio.indicaciones}</p>}
        <section><h3>Médico responsable del informe</h3><label>Buscar médico<input autoComplete="off" list="medicos-informantes" placeholder="Escribe el nombre del médico" value={busquedaMedico} disabled={guardando} onChange={evento => setBusquedaMedico(evento.target.value)} required /></label><datalist id="medicos-informantes">{disponibles.map(item => <option key={item.id} value={etiquetaProfesional(item)} />)}</datalist><p>{medico ? `Asignado a ${medico.nombre}. Podrá verlo en Estudios asignados.` : "Selecciona un médico de la lista. Debe tener una cuenta de usuario vinculada y activa."}</p></section>
        <section><h3>Estudio para informar</h3><div className="carga-estudio-origen" role="group" aria-label="Origen del estudio">{(["orthanc", "local"] as const).map(valor => <button key={valor} type="button" disabled={guardando} aria-pressed={origen === valor} onClick={() => { setOrigen(valor); setArchivo(null); setDicom(null); setError(""); }}>{valor === "orthanc" ? "Buscar en Orthanc" : "Subir desde esta PC"}</button>)}</div>
          {origen === "orthanc" ? <BuscadorEstudioOrthanc seleccionado={dicom} onSeleccionar={setDicom} deshabilitado={guardando} /> : <><label className="carga-estudio-archivo">Seleccionar archivo<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.dcm,.dicom,.zip,.rar" disabled={guardando} required onChange={evento => setArchivo(evento.target.files?.[0] || null)} /></label><p>{archivo ? `${archivo.name} · ${(archivo.size / 1024 / 1024).toFixed(1)} MB` : "PDF, imágenes, DICOM o archivo ZIP/RAR. Máximo 64 MB."}</p></>}
        </section>
        {(error || errorProfesionales) && <p className="carga-estudio-error" role="alert">{error || errorProfesionales}</p>}
        {!estudios.length && <p role="status">No hay estudios pendientes para este paciente.</p>}
      </div>
      <footer><button type="button" disabled={guardando} onClick={onCerrar}>Cancelar</button><button className="carga-estudio-guardar" disabled={guardando || (origen === "orthanc" ? !dicom : !archivo) || !medico || !estudio || Boolean(errorProfesionales)}>{guardando ? "Guardando estudio…" : "Guardar y asignar"}</button></footer>
    </form>
  </dialog>, document.body);
}
