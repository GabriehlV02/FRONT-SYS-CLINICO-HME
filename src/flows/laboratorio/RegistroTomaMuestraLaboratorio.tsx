import { useState, type FormEvent } from "react";
import { fechaLocalLaboratorio, registrarTomaMuestraLaboratorio, type SolicitudLaboratorio } from "./almacenLaboratorio";
import { leerSesion } from "../../radius/types/sesion";

export function RegistroTomaMuestraLaboratorio({ solicitud, onRegistrada, onModificado, onCerrar }: {
  solicitud: SolicitudLaboratorio;
  onRegistrada: (solicitud: SolicitudLaboratorio) => void;
  onModificado: (valor: boolean) => void;
  onCerrar: () => void;
}) {
  const localAhora = () => { const ahora = new Date(); return fechaLocalLaboratorio(ahora) + "T" + String(ahora.getHours()).padStart(2, "0") + ":" + String(ahora.getMinutes()).padStart(2, "0"); };
  const [tomadaEn, setTomadaEn] = useState(localAhora);
  const [muestras, setMuestras] = useState(solicitud.estudios.map(e => ({ estudioId: e.id, tipoMuestra: e.tipoMuestra || "" })));
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const usuario = leerSesion()?.usuario.nombre || "Usuario local";
  async function guardar(evento: FormEvent) {
    evento.preventDefault();
    if (guardando) return;
    setGuardando(true);
    try {
      const nueva = await registrarTomaMuestraLaboratorio(solicitud, { tomadaEn: new Date(tomadaEn).toISOString(), observaciones, muestras }, usuario);
      onRegistrada(nueva);
    } catch (causa) { setError((causa as Error).message); } finally { setGuardando(false); }
  }
  return <aside className="lab-detalle panel lab-carga lab-registro-muestra" aria-label="Registro de toma de muestra">
    <header><div><h3>1. Registrar toma de muestra</h3><p>{solicitud.paciente}</p><small>CI {solicitud.ci}</small></div><button type="button" className="lab-cerrar" aria-label="Cerrar toma de muestra" onClick={onCerrar}>×</button></header>
    <p className="lab-ayuda">Primero registra la toma de las muestras. Después podrás cargar los resultados de esta orden.</p>
    <form onSubmit={guardar}>
      <div className="lab-muestra-datos"><label>Fecha y hora de la toma<input type="datetime-local" required value={tomadaEn} max={localAhora()} onChange={e => { setTomadaEn(e.target.value); onModificado(true); }} /></label><div><strong>Registrado por</strong><p>{usuario}</p></div></div>
      <fieldset className="lab-estudio"><legend>Estudios y muestras tomadas</legend>
        {solicitud.estudios.map(estudio => <label key={estudio.id} className="lab-muestra-estudio">{estudio.nombre}<input aria-label={"Tipo de muestra de " + estudio.nombre} required maxLength={120} placeholder="Tipo de muestra tomada" value={muestras.find(m => m.estudioId === estudio.id)?.tipoMuestra || ""} onChange={e => { setMuestras(actual => actual.map(m => m.estudioId === estudio.id ? { ...m, tipoMuestra: e.target.value } : m)); onModificado(true); }} /></label>)}
      </fieldset>
      <label className="lab-observacion">Observaciones de la toma<textarea maxLength={2000} value={observaciones} onChange={e => { setObservaciones(e.target.value); onModificado(true); }} placeholder="Observaciones de las muestras tomadas" /></label>
      {error && <p role="alert" className="lab-error">{error}</p>}
      <footer className="lab-acciones"><button type="button" className="lab-boton" onClick={onCerrar}>Cancelar</button><button type="submit" disabled={guardando} className="lab-boton principal">Guardar toma de muestra y cargar resultados</button></footer>
    </form>
  </aside>;
}
