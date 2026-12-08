import { useEffect, useRef, useState } from "react";
import Icon from "../../radius/componentes/Icono";

export function FotoCocinaSelector({ foto, onChange }: { foto: File | null; onChange: (foto: File | null) => void }) {
  const archivo = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [camara, setCamara] = useState(false);
  const [lista, setLista] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!foto) { setPreview(""); return; }
    const url = URL.createObjectURL(foto); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);
  useEffect(() => {
    if (!camara) return;
    let vigente = true;
    setLista(false);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unavailable");
        const medio = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (!vigente) { medio.getTracks().forEach(track => track.stop()); return; }
        stream.current = medio;
        if (video.current) { video.current.srcObject = medio; await video.current.play(); }
      } catch {
        if (vigente) { setError("No se pudo abrir la cámara. Revisa el permiso del navegador o carga una imagen. La cámara requiere HTTPS o localhost."); setCamara(false); }
      }
    })();
    return () => { vigente = false; stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; };
  }, [camara]);
  const elegir = (file: File | null) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) { setError("Elige una imagen JPG, PNG o WEBP de hasta 5 MB."); return; }
    setError(""); onChange(file); setCamara(false);
  };
  return <div className="cocina-foto-selector completo">
    <strong>Foto (opcional)</strong>
    <input ref={archivo} hidden type="file" accept="image/jpeg,image/png,image/webp" aria-label="Seleccionar imagen del producto" onChange={e => { elegir(e.target.files?.[0] || null); e.target.value = ""; }} />
    <div className="cocina-foto-acciones">
      <button type="button" onClick={() => archivo.current?.click()}>Cargar imagen</button>
      <button type="button" onClick={() => { setError(""); setCamara(true); }} disabled={camara}><Icon name="camera" size={18} /> Abrir cámara</button>
      {foto && <button type="button" onClick={() => onChange(null)}>Quitar foto</button>}
    </div>
    {camara && <div className="cocina-foto-camara">
      <video ref={video} autoPlay playsInline muted onLoadedData={() => setLista(true)} aria-label="Vista de la cámara" />
      <div className="cocina-foto-acciones"><button type="button" disabled={!lista} onClick={() => {
        const fuente = video.current; if (!fuente?.videoWidth) return;
        const canvas = document.createElement("canvas"); const escala = Math.min(1, 1600 / Math.max(fuente.videoWidth, fuente.videoHeight));
        canvas.width = Math.round(fuente.videoWidth * escala); canvas.height = Math.round(fuente.videoHeight * escala);
        canvas.getContext("2d")?.drawImage(fuente, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => { if (blob) elegir(new File([blob], "foto-producto.jpg", { type: "image/jpeg" })); else setError("No se pudo capturar la foto. Inténtalo de nuevo."); }, "image/jpeg", 0.85);
      }}>Tomar foto</button><button type="button" onClick={() => setCamara(false)}>Cerrar cámara</button></div>
    </div>}
    {preview && <div className="cocina-foto-preview"><img src={preview} alt="Foto seleccionada del producto" /><small>{foto?.name}</small></div>}
    <small>JPG, PNG o WEBP · máximo 5 MB.</small>
    {error && <p className="cocina-error" role="alert">{error}</p>}
  </div>;
}
