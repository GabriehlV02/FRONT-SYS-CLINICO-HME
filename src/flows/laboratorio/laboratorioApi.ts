import { apiFetch } from "../../radius/api";
import { leerSesion } from "../../radius/types/sesion";

export async function laboratorioApi<T>(ruta: string, datos?: unknown, metodo = "POST"): Promise<T> {
  const respuesta = await apiFetch("/api/v1/laboratorio" + ruta, {
    method: datos === undefined ? "GET" : metodo,
    headers: { Accept: "application/json" },
    ...(datos === undefined ? {} : { body: JSON.stringify(datos) }),
  });
  const cuerpo = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) {
    const detalle = Object.values(cuerpo.errors || {}).flat().join(" ");
    throw new Error(detalle || cuerpo.message || "No se pudo conectar con Laboratorio. Conserva el formulario e intenta de nuevo.");
  }
  return cuerpo.data as T;
}

export function crearAlmacenRemoto<T>(ruta: string, inicial: T, filtro = "") {
  let datos = structuredClone(inicial);
  let corte = "";
  let error = "";
  let sesion = "";
  let pendiente: Promise<void> | null = null;
  let intervalo: number | undefined;
  let generacion = 0;
  const oyentes = new Set<() => void>();
  const emitir = () => oyentes.forEach(escuchar => escuchar());
  function revisarSesion() {
    const token = leerSesion()?.token || "";
    if (token !== sesion) { sesion = token; corte = ""; datos = structuredClone(inicial); error = ""; generacion++; pendiente = null; }
    return token;
  }
  async function actualizar() {
    if (!revisarSesion()) return;
    if (pendiente) return pendiente;
    const version = generacion;
    const tarea = (async () => {
      try {
        let nuevo: T;
        if (ruta === "/solicitudes") {
          const cambios = new Map<string, { id: string; revision: number; fecha: string }>();
          const desde = corte ? "&desde=" + encodeURIComponent(corte) : "";
          let siguiente = "";
          let pagina = 1, ultima = 1;
          do {
            const respuesta = await apiFetch(`/api/v1/laboratorio/solicitudes?pagina=${pagina}${desde}${filtro}`, { headers: { Accept: "application/json" } });
            const cuerpo = await respuesta.json();
            if (!respuesta.ok) throw new Error(cuerpo.message || "No se pudieron consultar las solicitudes de laboratorio.");
            revisarSesion();
            if (version !== generacion) return;
            if (pagina === 1) siguiente = cuerpo.corte || "";
            for (const orden of cuerpo.data) cambios.set(orden.id, orden);
            ultima = cuerpo.ultimaPagina;
            pagina++;
          } while (pagina <= ultima);
          if (corte && !cambios.size && !error) {
            corte = siguiente;
            return;
          }
          if (corte && Array.isArray(datos)) {
            for (const anterior of datos) {
              if ((cambios.get(anterior.id)?.revision ?? 0) <= anterior.revision) cambios.set(anterior.id, anterior);
            }
          }
          nuevo = [...cambios.values()].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "") || a.id.localeCompare(b.id)) as T;
          corte = siguiente;
        } else nuevo = await laboratorioApi<T>(ruta);
        if (version === generacion) { datos = nuevo; error = ""; emitir(); }
      } catch (causa) {
        if (version === generacion) { error = (causa as Error).message; emitir(); }
        throw causa;
      } finally { if (version === generacion) pendiente = null; }
    })();
    pendiente = tarea;
    return tarea;
  }
  function leer() { revisarSesion(); if (error) throw new Error(error); return structuredClone(datos); }
  function asignar(nuevo: T) { revisarSesion(); if (error) corte = ""; generacion++; pendiente = null; datos = structuredClone(nuevo); error = ""; emitir(); }
  function refrescar() { if (typeof document !== "undefined" && document.hidden) return; void actualizar().catch(() => {}); }
  function suscribir(oyente: () => void) {
    oyentes.add(oyente); refrescar();
    if (intervalo === undefined) { intervalo = window.setInterval(refrescar, 15000); window.addEventListener("focus", refrescar); }
    return () => {
      oyentes.delete(oyente);
      if (!oyentes.size) { window.clearInterval(intervalo); intervalo = undefined; window.removeEventListener("focus", refrescar); }
    };
  }
  return { leer, asignar, suscribir, actualizar };
}
