import { useEffect, useRef, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import { mensajeErrorCamara, solicitarCamaraMaterial } from "../quirofano/camaraMaterial";
import "./FotoActivoRegistro.css";

function imagenDesdeCanvas(canvas: HTMLCanvasElement): Promise<File> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob) { reject(new Error("No se pudo preparar la fotografía.")); return; }
    if (blob.size > 2 * 1024 * 1024) { reject(new Error("La fotografía supera los 2 MB. Intenta con otra imagen.")); return; }
    resolve(new File([blob], "activo.jpg", { type: "image/jpeg" }));
  }, "image/jpeg", .82));
}

function lienzoCuadrado(origen: CanvasImageSource, ancho: number, alto: number, espejo = false) {
  const lado = Math.min(ancho, alto);
  if (!lado) throw new Error("La imagen todavía no está lista.");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(lado, 1200);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la fotografía.");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (espejo) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
  ctx.drawImage(origen, (ancho - lado) / 2, (alto - lado) / 2, lado, lado, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function FotoActivoRegistro({ valor, onChange, disabled, onOcupado }: {
  valor: File | null; onChange: (foto: File | null) => void; disabled: boolean; onOcupado: (ocupado: boolean) => void;
}) {
  const [preview, setPreview] = useState("");
  const [camaraAbierta, setCamaraAbierta] = useState(false);
  const [revision, setRevision] = useState(0);
  const [lista, setLista] = useState(false);
  const [espejo, setEspejo] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [errorCamara, setErrorCamara] = useState("");
  const archivo = useRef<HTMLInputElement>(null);
  const capturaNativa = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const operacion = useRef(0);
  useEffect(() => () => { operacion.current++; }, []);
  useEffect(() => { onOcupado(procesando || camaraAbierta); }, [procesando, camaraAbierta, onOcupado]);
  useEffect(() => {
    if (!valor) { setPreview(""); return; }
    const url = URL.createObjectURL(valor); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [valor]);
  useEffect(() => {
    if (!camaraAbierta || disabled) return;
    setLista(false); setErrorCamara("");
    if (!navigator.mediaDevices?.getUserMedia) { setErrorCamara(mensajeErrorCamara(null, window.isSecureContext)); return; }
    let activo = true;
    let medio: MediaStream | null = null;
    const elemento = video.current;
    void solicitarCamaraMaterial(navigator.mediaDevices).then(async stream => {
      if (!activo) { stream.getTracks().forEach(p => p.stop()); return; }
      medio = stream;
      setEspejo(stream.getVideoTracks()[0]?.getSettings().facingMode === "user");
      if (elemento) { elemento.srcObject = stream; await elemento.play(); if (activo) setLista(true); }
    }).catch(e => {
      medio?.getTracks().forEach(p => p.stop());
      if (activo) setErrorCamara(mensajeErrorCamara(e, window.isSecureContext));
    });
    return () => { activo = false; medio?.getTracks().forEach(p => p.stop()); if (elemento) elemento.srcObject = null; };
  }, [camaraAbierta, revision, disabled]);
  const cargar = async (f?: File) => {
    if (!f) return;
    const id = ++operacion.current;
    setCamaraAbierta(false); setError(""); setProcesando(true);
    try {
      if (!["image/jpeg", "image/png", "image/webp"].includes(f.type)) throw new Error("Selecciona una imagen JPG, PNG o WebP.");
      if (f.size > 20 * 1024 * 1024) throw new Error("Selecciona una imagen de hasta 20 MB.");
      const bitmap = await createImageBitmap(f, { imageOrientation: "from-image" });
      let canvas: HTMLCanvasElement;
      try { canvas = lienzoCuadrado(bitmap, bitmap.width, bitmap.height); } finally { bitmap.close(); }
      const foto = await imagenDesdeCanvas(canvas);
      if (id === operacion.current) onChange(foto);
    } catch (e) { if (id === operacion.current) setError((e as Error).message); }
    finally { if (id === operacion.current) setProcesando(false); }
  };
  const capturar = async () => {
    if (!lista || procesando || !video.current) return;
    const id = ++operacion.current;
    setProcesando(true); setError("");
    try {
      const v = video.current;
      const foto = await imagenDesdeCanvas(lienzoCuadrado(v, v.videoWidth, v.videoHeight, espejo));
      if (id === operacion.current) { onChange(foto); setCamaraAbierta(false); }
    } catch (e) { if (id === operacion.current) setError((e as Error).message); }
    finally { if (id === operacion.current) setProcesando(false); }
  };
  return <div className="ia-fotografia" aria-labelledby="ia-foto-titulo">
    <div className="ia-foto-encabezado"><span className="ia-foto-emblema"><Icon name="camera" size={20} /></span><div><strong id="ia-foto-titulo">Fotografía del activo</strong><small>Sube una imagen o toma una foto con la cámara.</small></div><span className="ia-foto-opcional">Opcional</span></div>
    <div className="ia-foto-botones">
      <button type="button" disabled={disabled || procesando} onClick={() => archivo.current?.click()}><Icon name="image" size={17} />{valor ? "Cambiar imagen" : "Subir imagen"}</button>
      <button type="button" disabled={disabled || procesando} onClick={() => { setError(""); setErrorCamara(""); setCamaraAbierta(true); }}><Icon name="camera" size={17} />Utilizar cámara</button>
    </div>
    <input ref={archivo} type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Subir fotografía del activo" disabled={disabled || procesando} onChange={e => { void cargar(e.target.files?.[0]); e.currentTarget.value = ""; }} />
    <input ref={capturaNativa} type="file" hidden accept="image/jpeg,image/png,image/webp" capture="environment" aria-label="Tomar fotografía con el dispositivo" disabled={disabled || procesando} onChange={e => { void cargar(e.target.files?.[0]); e.currentTarget.value = ""; }} />
    {camaraAbierta ? <div className="ia-foto-camara">
      {errorCamara && <div className="ia-foto-error" role="status"><strong>No se pudo iniciar la cámara</strong><p>{errorCamara}</p></div>}<div className="ia-foto-visor" hidden={Boolean(errorCamara)}><video ref={video} autoPlay playsInline muted style={{ transform: espejo ? "scaleX(-1)" : undefined }} aria-label="Vista previa de la cámara" /><span className="ia-foto-guia" aria-hidden="true" /></div>
      <div className="ia-foto-controles">{errorCamara ? <><button type="button" onClick={() => setRevision(r => r + 1)}>Reintentar cámara</button><button type="button" onClick={() => capturaNativa.current?.click()}>Tomar foto con el dispositivo</button></> : <><button type="button" aria-pressed={espejo} disabled={!lista || procesando} onClick={() => setEspejo(v => !v)}>{espejo ? "Desactivar espejo" : "Activar espejo"}</button><button type="button" className="ia-foto-capturar" disabled={!lista || procesando} onClick={() => void capturar()}>{procesando ? "Preparando foto…" : lista ? "Capturar foto" : "Preparando cámara…"}</button></>}
      <button type="button" disabled={procesando} onClick={() => setCamaraAbierta(false)}>Cerrar cámara</button></div>
    </div> : preview ? <div className="ia-foto-seleccionada"><img src={preview} alt="Vista previa de la fotografía del activo" /><div><strong>Fotografía lista</strong><span>Se guardará junto con los datos del activo.</span><button type="button" disabled={disabled || procesando} onClick={() => { operacion.current++; onChange(null); setError(""); }}>Quitar imagen</button></div></div> : <div className="ia-foto-vacia"><Icon name="image" size={30} /><strong>{procesando ? "Preparando imagen…" : "Añade una foto del activo"}</strong><span>Centra el equipo dentro del encuadre.</span></div>}
    {error && <p className="ia-foto-error" role="alert">{error}</p>}
    <small className="ia-foto-ayuda">JPG, PNG o WebP. Se ajusta a formato cuadrado y se optimiza para guardar hasta 2 MB.</small>
  </div>;
}
