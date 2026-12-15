import { useEffect, useRef } from "react";
import { ETIQUETAS_ESTADO } from "./almacenEsterilizacion";
import "./FiltroEstadoMaterial.css";

export function FiltroEstadoMaterial({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const cerrar = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !menu.current?.contains(evento.target)) menu.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", cerrar);
    return () => document.removeEventListener("pointerdown", cerrar);
  }, []);
  const opciones = [["", "Todos los estados"], ...Object.entries(ETIQUETAS_ESTADO)];
  return <details ref={menu} className="est-selector-estado" onKeyDown={e => { if (e.key === "Escape") { menu.current?.removeAttribute("open"); menu.current?.querySelector("summary")?.focus(); } }}>
    <summary aria-label="Filtrar por estado">{opciones.find(([id]) => id === value)?.[1] || "Todos los estados"}<span aria-hidden="true">⌄</span></summary>
    <div className="est-selector-opciones" aria-label="Estados del material">
      {opciones.map(([id, texto]) => <button key={id} type="button" aria-pressed={value === id} onClick={() => { onChange(id); menu.current?.removeAttribute("open"); menu.current?.querySelector("summary")?.focus(); }}><span>{texto}</span>{value === id && <span aria-hidden="true">✓</span>}</button>)}
    </div>
  </details>;
}
