import { useState } from "react";
import { leerSesion } from "../../radius/types/sesion";
import { laboratorioApi } from "./laboratorioApi";
import { actualizarCatalogoLaboratorio } from "./catalogoLaboratorio";
import { actualizarSolicitudesLaboratorio } from "./almacenLaboratorio";

export function MigracionLaboratorio() {
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [terminado, setTerminado] = useState(false);
  const catalogo = localStorage.getItem("clinico.laboratorio.catalogo.v1");
  const solicitudes = localStorage.getItem("clinico.laboratorio.solicitudes.v1");
  if ((!catalogo && !solicitudes) || !/admin/i.test(leerSesion()?.usuario.rol || "")) return null;
  async function importar() {
    if (guardando) return;
    setGuardando(true); setError("");
    try {
      const datos = { catalogo: catalogo ? JSON.parse(catalogo) : { categorias: [], tipos: [] }, solicitudes: solicitudes ? JSON.parse(solicitudes) : [] };
      const r = await laboratorioApi<{catalogo:number;solicitudes:number}>("/importacion", datos);
      await Promise.all([actualizarCatalogoLaboratorio(), actualizarSolicitudesLaboratorio()]);
      setTerminado(true); setMensaje(`Importación completada: ${r.catalogo} configuraciones y ${r.solicitudes} órdenes nuevas. La copia del navegador se conservó.`);
    } catch (causa) { setError((causa as Error).message); }
    finally { setGuardando(false); }
  }
  return <div className="lab-muestra-resumen">
    <strong>Datos anteriores de este navegador</strong>
    <p>Ahora Laboratorio utiliza la base de datos compartida. Importa los registros anteriores para consultarlos desde las demás PCs. No se sobrescriben registros del servidor.</p>
    {!terminado && <button type="button" className="lab-boton" disabled={guardando} onClick={() => void importar()}>{guardando ? "Importando…" : "Importar datos de este navegador a la BD"}</button>}
    {mensaje && <p role="status">{mensaje}</p>}{error && <p role="alert">{error}</p>}
  </div>;
}
