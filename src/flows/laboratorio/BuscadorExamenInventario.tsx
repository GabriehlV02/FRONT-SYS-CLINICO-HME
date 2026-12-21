import { useEffect, useId, useState } from "react";
import { apiFetch } from "../../radius/api";

export type ExamenInventario = { id: string; codigo: string; nombre: string; tipo: string; tipoServicio?: string; precio?: number | string | null };
const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
export const esExamenLaboratorio = (item: ExamenInventario) => item.tipo === "servicio" && ["laboratorio", "laboratorios"].includes(normalizar(item.tipoServicio ?? ""));

export function BuscadorExamenInventario({ valor, onSeleccionar, onLimpiar }: {
  valor: { inventarioId?: string; codigo: string; nombre: string };
  onSeleccionar: (item: ExamenInventario) => void;
  onLimpiar: () => void;
}) {
  const id = useId();
  const [items, setItems] = useState<ExamenInventario[]>([]);
  const [texto, setTexto] = useState(valor.nombre ? `${valor.codigo} · ${valor.nombre}` : "");
  const [abierto, setAbierto] = useState(false);
  const [indice, setIndice] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setCargando(true); setError("");
    apiFetch("/api/catalogo", { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async r => { const datos = await r.json(); if (!r.ok) throw new Error(datos.message || "No se pudo cargar el inventario."); return datos.data as ExamenInventario[]; })
      .then(datos => { if (!controller.signal.aborted) setItems(datos.filter(esExamenLaboratorio)); })
      .catch(e => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [intento]);
  const terminos = valor.nombre && texto === `${valor.codigo} · ${valor.nombre}` ? [] : normalizar(texto).split(/\s+/).filter(Boolean);
  const coincidencias = items.filter(item => terminos.every(t => normalizar(`${item.codigo} ${item.nombre} ${item.tipoServicio ?? ""}`).includes(t))).slice(0, 30);
  const elegir = (item: ExamenInventario) => { setTexto(`${item.codigo} · ${item.nombre}`); setAbierto(false); setIndice(0); onSeleccionar(item); };
  return <div className="lab-examen-inventario">
    <label htmlFor={id}>Buscar examen en inventario</label>
    <input id={id} autoFocus role="combobox" aria-expanded={abierto} aria-controls={`${id}-lista`} aria-autocomplete="list" aria-describedby={`${id}-ayuda`}
      aria-activedescendant={abierto && coincidencias[indice] ? `${id}-opcion-${indice}` : undefined}
      value={texto} placeholder="Buscar por código o nombre registrado" autoComplete="off"
      onFocus={() => { setAbierto(true); setIndice(0); }}
      onBlur={() => setAbierto(false)}
      onChange={e => { setTexto(e.target.value); setIndice(0); setAbierto(true); onLimpiar(); }}
      onKeyDown={e => {
        if (e.key === "ArrowDown") { e.preventDefault(); setAbierto(true); setIndice(actual => Math.min(actual + 1, Math.max(0, coincidencias.length - 1))); }
        if (e.key === "ArrowUp") { e.preventDefault(); setIndice(actual => Math.max(0, actual - 1)); }
        if (e.key === "Enter" && abierto) { e.preventDefault(); if (coincidencias[indice]) elegir(coincidencias[indice]); }
        if (e.key === "Escape" && abierto) { e.preventDefault(); e.stopPropagation(); setAbierto(false); }
      }} />
    {abierto && <div className="lab-examen-inventario-resultados" id={`${id}-lista`} role="listbox" aria-label="Ítems del inventario" aria-busy={cargando}>
      {cargando ? <p role="status">Cargando inventario…</p> : error ? <p role="alert">{error}</p> : coincidencias.length ? coincidencias.map((item, posicion) =>
        <button key={item.id} type="button" role="option" id={`${id}-opcion-${posicion}`} aria-selected={posicion === indice} onPointerDown={e => e.preventDefault()} onClick={() => elegir(item)}>
          <span><strong>{item.nombre}</strong><small>{item.codigo}</small></span><small>{item.tipoServicio || item.tipo}</small>
        </button>) : <p>No hay análisis de laboratorio registrados que coincidan con la búsqueda.</p>}
    </div>}
    <small id={`${id}-ayuda`}>{valor.inventarioId ? `Seleccionado: ${valor.codigo} · ${valor.nombre}` : "Selecciona un ítem existente para tomar su código y nombre."}</small>
    {error && <p className="lab-error" role="alert">{error} <button type="button" className="lab-boton" onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
  </div>;
}
