import Icon from "../componentes/Icono";
import "./PendientesInformesImagenologia.css";
import { useEffect, useState } from "react";
import { apiFetch } from "../api";
import "./ImagenologoView.css";

type Estudio = { id: string; nombres: string; apellido_paterno: string; apellido_materno: string; ci: string; nombre: string; origen?: string; medico_informante_id?: string; medico_informante_nombre?: string; asignado_en?: string; ultimo_recordatorio?: string };
type Pagina = { data: Estudio[]; total: number; last_page: number };
const fecha = (valor?: string) => valor ? new Date(valor).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" }) : "—";
export default function PendientesInformesImagenologia() {
  const [datos, setDatos] = useState<Pagina>({ data: [], total: 0, last_page: 1 });
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const cargar = async () => {
      try {
        const respuesta = await apiFetch("/api/v1/estudios/pendientes-informe?page=" + pagina + "&buscar=" + encodeURIComponent(buscar.trim()), { signal: controller.signal });
        const resultado = await respuesta.json();
        if (!respuesta.ok) throw new Error(resultado.message || "No se pudieron consultar los informes pendientes.");
        if (!controller.signal.aborted) { setDatos(resultado); setError(""); }
      } catch (causa) { if (!controller.signal.aborted) setError(causa instanceof Error ? causa.message : "No se pudieron consultar los pendientes."); }
      finally { if (!controller.signal.aborted) setCargando(false); }
    };
    setCargando(true);
    const espera = window.setTimeout(() => void cargar(), 300);
    const intervalo = window.setInterval(() => void cargar(), 30000);
    return () => { controller.abort(); window.clearTimeout(espera); window.clearInterval(intervalo); };
  }, [buscar, pagina, version]);
  const notificar = async (estudio: Estudio) => {
    if (enviando) return;
    setEnviando(estudio.id); setError(""); setMensaje("");
    try {
      const respuesta = await apiFetch("/api/v1/estudios/" + estudio.id + "/recordatorio", { method: "POST", body: "{}" });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.message || "No se pudo notificar al médico.");
      window.dispatchEvent(new Event("informes:recordatorio"));
      setMensaje("Recordatorio enviado a " + estudio.medico_informante_nombre + "."); setVersion(actual => actual + 1);
    } catch (causa) { setError(causa instanceof Error ? causa.message : "No se pudo notificar."); }
    finally { setEnviando(""); }
  };
  return <section className="imagenologo-vista pendientes-informes" aria-label="Estudios pendientes de informe">
    <header><h2>Pendientes de informe</h2><p>Estudios cargados que todavía requieren el informe del médico asignado. El recordatorio llega a su campana de notificaciones.</p></header>
    <div className="pendientes-herramientas"><label className="imagenologo-busqueda"><Icon name="search" size={18} /><input aria-label="Buscar paciente, CI, estudio o médico" value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(1); }} placeholder="Buscar paciente, CI, estudio o médico…" /></label>
    <span className="pendientes-cantidad">{datos.total} pendientes</span><button className="pendientes-boton" type="button" disabled={cargando} onClick={() => setVersion(actual => actual + 1)}><Icon name="refresh" size={16} /> Actualizar</button></div>
    {error && <p role="alert">{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
    <div className="imagenologo-tabla-contenedor"><table className="imagenologo-tabla"><thead><tr><th>Paciente / CI</th><th>Estudio</th><th>Origen</th><th>Médico asignado</th><th>Asignación</th><th>Último aviso</th><th>Acción</th></tr></thead><tbody>
      {datos.data.map(estudio => <tr key={estudio.id}><td><strong>{[estudio.nombres, estudio.apellido_paterno, estudio.apellido_materno].filter(Boolean).join(" ")}</strong><small className="imagenologo-medico">CI {estudio.ci || "Sin registrar"}</small></td><td>{estudio.nombre}</td><td>{estudio.origen || "—"}</td><td>{estudio.medico_informante_nombre || "Sin médico asignado"}</td><td>{fecha(estudio.asignado_en)}</td><td>{fecha(estudio.ultimo_recordatorio)}</td><td><button type="button" className="pendientes-boton pendientes-notificar" disabled={!!enviando || !estudio.medico_informante_id} onClick={() => void notificar(estudio)}><Icon name="bell" size={16} />{enviando === estudio.id ? "Enviando…" : "Notificar al médico"}</button></td></tr>)}
      {!datos.data.length && <tr><td colSpan={7}>{cargando ? "Cargando…" : "No hay estudios pendientes de informe con estos filtros."}</td></tr>}
    </tbody></table></div>
    <footer className="pendientes-paginacion"><span>{datos.total} pendientes · Página {pagina} de {datos.last_page || 1}</span> <button className="pendientes-boton" type="button" disabled={pagina <= 1} onClick={() => setPagina(actual => actual - 1)}>Anterior</button> <button className="pendientes-boton" type="button" disabled={pagina >= datos.last_page} onClick={() => setPagina(actual => actual + 1)}>Siguiente</button></footer>
  </section>;
}
