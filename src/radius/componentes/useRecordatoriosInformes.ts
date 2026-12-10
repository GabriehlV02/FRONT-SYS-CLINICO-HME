import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../api";
export type RecordatorioInforme = { id: string; titulo: string; mensaje: string; fecha: string };
export function useRecordatoriosInformes(token: string | undefined, onNuevos: () => void) {
  const [recordatorios, setRecordatorios] = useState<RecordatorioInforme[]>([]);
  const alRecibir = useRef(onNuevos);
  useEffect(() => { alRecibir.current = onNuevos; }, [onNuevos]);
  useEffect(() => {
    setRecordatorios([]);
    if (!token) return;
    const controller = new AbortController();
    let leyendo = false;
    let primeraLectura = true;
    let anteriores = new Set<string>();
    const cargar = async () => {
      if (leyendo || controller.signal.aborted) return;
      leyendo = true;
      try {
        const respuesta = await apiFetch("/api/v1/estudios/recordatorios", { signal: controller.signal });
        if (!respuesta.ok) return;
        const datos = await respuesta.json() as { data: RecordatorioInforme[] };
        if (controller.signal.aborted) return;
        const claves = datos.data.map(item => item.id + ":" + item.fecha);
        const hayNuevos = !primeraLectura && claves.some(clave => !anteriores.has(clave));
        anteriores = new Set(claves); primeraLectura = false;
        setRecordatorios(datos.data);
        if (hayNuevos) alRecibir.current();
      } catch { /* Se reintenta automáticamente al recuperar conexión. */ }
      finally { leyendo = false; }
    };
    void cargar();
    const intervalo = window.setInterval(() => void cargar(), 5000);
    window.addEventListener("focus", cargar);
    window.addEventListener("online", cargar);
    window.addEventListener("informes:recordatorio", cargar);
    return () => { controller.abort(); window.clearInterval(intervalo); window.removeEventListener("focus", cargar); window.removeEventListener("online", cargar); window.removeEventListener("informes:recordatorio", cargar); };
  }, [token]);
  return recordatorios;
}
