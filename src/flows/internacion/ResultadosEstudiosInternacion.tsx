import { useEffect, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import { leerSolicitudesLaboratorio, suscribirLaboratorio } from "../laboratorio/almacenLaboratorio";
import type { RegistroInternacion } from "./registroInternaciones";

type Grupo = "laboratorio" | "imagenologia";
type Resultado = { id: string; grupo: Grupo; fecha: number; nombre: string; detalle: string; recurso?: string };
type Estudio = {
  id: string; paciente_id: string; tipo: string; nombre: string; estado: string;
  realizado_en?: string; informado_en?: string; informe?: string; archivos?: unknown[];
  observaciones_tecnicas?: string;
};
const formato = new Intl.DateTimeFormat("es-BO", { dateStyle: "short", timeStyle: "short", timeZone: "America/La_Paz" });

function instante(valor = "", hora = "00:00:00") {
  const local = valor.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  let iso = local ? [local[3], local[2].padStart(2, "0"), local[1].padStart(2, "0")].join("-") : valor.replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) iso += "T" + hora;
  if (!/(Z|[+-]\d\d:\d\d)$/i.test(iso)) iso += "-04:00";
  return Date.parse(iso);
}

export function ResultadosEstudiosInternacion({ paciente }: { paciente: RegistroInternacion }) {
  const [locales, setLocales] = useState<Resultado[]>([]);
  const [remotos, setRemotos] = useState<Resultado[]>([]);
  const [errorLab, setErrorLab] = useState("");
  const [estadoApi, setEstadoApi] = useState("Consultando estudios…");
  const [errorArchivo, setErrorArchivo] = useState("");
  useEffect(() => {
    const cargar = () => {
      try {
        const solicitudes = leerSolicitudesLaboratorio().filter(s => s.consultaId === "internacion-" + paciente.id && s.estado === "completado");
        setLocales(solicitudes.flatMap(s => s.estudios.map(e => ({
          id: s.id + ":" + e.id, grupo: "laboratorio" as const, nombre: e.nombre,
          fecha: instante(s.finalizadoEn || s.actualizadoEn || s.fecha),
          detalle: e.resultados.map(r => [r.parametro + ": " + r.valor, r.unidad, r.observacion].filter(Boolean).join(" ")).join("\n"),
        }))));
        setErrorLab("");
      } catch { setErrorLab("No se pudieron leer los resultados del laboratorio local."); }
    };
    cargar();
    return suscribirLaboratorio(cargar);
  }, [paciente.id]);
  useEffect(() => {
    if (!paciente.pacienteId) { setEstadoApi("Sin identificador de paciente para consultar los estudios del sistema."); return; }
    const desde = instante(paciente.fechaIngreso || paciente.fecha, paciente.horaIngreso || "00:00:00");
    const hasta = paciente.fechaAlta ? instante(paciente.fechaAlta, "23:59:59.999") : Infinity;
    if (!Number.isFinite(desde) || Number.isNaN(hasta)) { setEstadoApi("Revisa las fechas de esta internación para consultar los estudios."); return; }
    let controlador: AbortController;
    const cargar = async () => {
      controlador?.abort();
      controlador = new AbortController();
      const { signal } = controlador;
      try {
        const respuesta = await apiFetch("/api/v1/pacientes/" + encodeURIComponent(paciente.pacienteId!) + "/estudios", { signal, headers: { Accept: "application/json" } });
        if (!respuesta.ok) throw new Error();
        const { data } = await respuesta.json() as { data: Estudio[] };
        const filas: Resultado[] = [];
        for (const e of data) {
          if (e.paciente_id !== paciente.pacienteId || !["REALIZADO", "INFORMADO", "ENTREGADO"].includes(e.estado)) continue;
          const fecha = instante(e.informado_en || e.realizado_en);
          if (!(fecha >= desde && fecha <= hasta)) continue;
          const recurso = e.informe ? "informe" : e.archivos?.length ? "archivo" : undefined;
          filas.push({ id: e.id, grupo: e.tipo === "LABORATORIO" ? "laboratorio" : "imagenologia", fecha, nombre: e.nombre,
            detalle: e.observaciones_tecnicas || (e.informe ? "Informe disponible" : e.estado.toLowerCase()), recurso });
        }
        if (!signal.aborted) { setRemotos(filas); setEstadoApi(""); }
      } catch { if (!signal.aborted) setEstadoApi("No se pudieron consultar los estudios del sistema."); }
    };
    void cargar();
    window.addEventListener("focus", cargar);
    window.addEventListener("pacientes:actualizados", cargar);
    return () => { controlador?.abort(); window.removeEventListener("focus", cargar); window.removeEventListener("pacientes:actualizados", cargar); };
  }, [paciente.pacienteId, paciente.fechaIngreso, paciente.fecha, paciente.horaIngreso, paciente.fechaAlta]);

  async function descargar(r: Resultado) {
    setErrorArchivo("");
    try {
      const res = await apiFetch("/api/v1/estudios/" + encodeURIComponent(r.id) + "/" + r.recurso);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(blob);
      enlace.download = r.nombre + (blob.type === "application/pdf" ? ".pdf" : "");
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 60000);
    } catch { setErrorArchivo("No se pudo descargar el archivo de " + r.nombre + "."); }
  }
  const filas = [...locales, ...remotos].sort((a, b) => (Number.isFinite(a.fecha) ? a.fecha : Infinity) - (Number.isFinite(b.fecha) ? b.fecha : Infinity) || a.nombre.localeCompare(b.nombre, "es"));
  return <>
    {estadoApi && <p role="status">{estadoApi}</p>}
    {errorArchivo && <p role="alert">{errorArchivo}</p>}
    <div className="internacion-resultados-grid">{(["laboratorio", "imagenologia"] as const).map(grupo => {
      const lab = grupo === "laboratorio";
      const titulo = lab ? "laboratorio" : "imagenología";
      const estudios = filas.filter(r => r.grupo === grupo);
      return <section className={"internacion-resultado-tarjeta " + grupo} key={grupo}>
        <header><span><Icon name={lab ? "lab" : "image"} size={20}/></span><div><h4>Resultados de {titulo}</h4><small>{lab ? "Hematología, bioquímica y otros análisis" : "Radiografías, ecografías y estudios por imagen"}</small></div></header>
        {lab && errorLab && <p role="alert">{errorLab}</p>}
        {estudios.length ? <ol className="internacion-estudios-cronologia">{estudios.map(r => <li key={r.id}>
          <strong>{r.nombre}</strong><small>{Number.isFinite(r.fecha) ? formato.format(r.fecha) : "Fecha sin registrar"}</small>
          <p>{r.detalle}</p>{r.recurso && <button type="button" onClick={() => void descargar(r)}>Descargar {r.recurso}</button>}
        </li>)}</ol> : !estadoApi && !(lab && errorLab) && <div className="internacion-resultado-vacio"><strong>Sin resultados de {titulo}</strong></div>}
      </section>;
    })}</div>
  </>;
}
