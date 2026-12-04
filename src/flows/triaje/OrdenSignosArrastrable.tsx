import { useEffect, useRef, useState } from 'react';
import type { SignoVitalConfig } from './ConfiguracionSignosVitalesView';

type Props = {
  signos: SignoVitalConfig[];
  orden: string[];
  onOrden: (orden: string[]) => void;
  deshabilitado: boolean;
  onMensaje: (mensaje: string) => void;
};

export default function OrdenSignosArrastrable({ signos, orden, onOrden, deshabilitado, onMensaje }: Props) {
  const lista = useRef<HTMLOListElement>(null);
  const actual = useRef(orden);
  actual.current = orden;
  const gesto = useRef<{ id: string; inicial: string[]; x: number; y: number; inicioY: number; activo: boolean } | null>(null);
  const [moviendo, setMoviendo] = useState<string | null>(null);

  function publicar(nuevo: string[]) {
    actual.current = nuevo;
    onOrden(nuevo);
  }

  function colocar() {
    const drag = gesto.current;
    if (!drag?.activo || !lista.current) return;
    const filas = [...lista.current.querySelectorAll<HTMLElement>('[data-signo-orden]')];
    const restantes = filas.filter(fila => fila.dataset.signoOrden !== drag.id);
    const indice = restantes.findIndex(fila => {
      const rect = fila.getBoundingClientRect();
      return drag.y < rect.top + rect.height / 2;
    });
    const nuevo = actual.current.filter(id => id !== drag.id);
    nuevo.splice(indice < 0 ? nuevo.length : indice, 0, drag.id);
    if (nuevo.some((id, i) => id !== actual.current[i])) publicar(nuevo);
  }

  useEffect(() => {
    if (!moviendo) return;
    let frame: number;
    function avanzar() {
      const drag = gesto.current;
      if (!drag?.activo || !lista.current) return;
      let contenedor: HTMLElement | null = lista.current.parentElement;
      while (contenedor && !(contenedor.scrollHeight > contenedor.clientHeight && /auto|scroll/.test(getComputedStyle(contenedor).overflowY))) contenedor = contenedor.parentElement;
      const scroll = contenedor || document.scrollingElement as HTMLElement;
      const rect = contenedor?.getBoundingClientRect();
      const arriba = Math.max(0, rect?.top ?? 0), abajo = Math.min(innerHeight, rect?.bottom ?? innerHeight);
      const margen = 85;
      const velocidad = drag.y < arriba + margen ? -Math.min(20, (arriba + margen - drag.y) / 3) : drag.y > abajo - margen ? Math.min(20, (drag.y - abajo + margen) / 3) : 0;
      if (velocidad) { scroll.scrollTop += velocidad; colocar(); }
      frame = requestAnimationFrame(avanzar);
    }
    frame = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(frame);
  }, [moviendo]);

  function terminar(cancelado = false) {
    const drag = gesto.current;
    if (!drag) return;
    if (cancelado) publicar(drag.inicial);
    else if (drag.activo) onMensaje(`${signos.find(s => s.id === drag.id)?.nombre}: posición ${actual.current.indexOf(drag.id) + 1} de ${actual.current.length}. Guarda los cambios para conservar el orden.`);
    gesto.current = null;
    setMoviendo(null);
  }

  return <ol ref={lista} className="signos-orden-arrastrable" onPointerDown={event => {
    if (deshabilitado || event.button !== 0 || gesto.current) return;
    const fila = (event.target as HTMLElement).closest<HTMLElement>('[data-signo-orden]');
    if (!fila?.dataset.signoOrden) return;
    event.preventDefault(); fila.focus();
    gesto.current = { id: fila.dataset.signoOrden, inicial: [...actual.current], x: event.clientX, y: event.clientY, inicioY: event.clientY, activo: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }} onPointerMove={event => {
    const drag = gesto.current;
    if (!drag) return;
    drag.x = event.clientX; drag.y = event.clientY;
    if (!drag.activo && Math.abs(drag.y - drag.inicioY) > 5) { drag.activo = true; setMoviendo(drag.id); }
    colocar();
  }} onPointerUp={event => {
    terminar();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }} onPointerCancel={() => terminar(true)} onLostPointerCapture={() => terminar(true)}>
    {orden.map((id, indice) => {
      const signo = signos.find(s => s.id === id);
      if (!signo) return null;
      return <li key={id} data-signo-orden={id} tabIndex={deshabilitado ? -1 : 0} aria-label={`${signo.nombre}, posición ${indice + 1} de ${orden.length}`} aria-describedby="signos-orden-ayuda" className={moviendo === id ? 'signo-en-arrastre' : undefined} onKeyDown={event => {
        if (deshabilitado) return;
        if (event.key === 'Escape') { terminar(true); return; }
        const destino = event.key === 'ArrowUp' ? indice - 1 : event.key === 'ArrowDown' ? indice + 1 : event.key === 'Home' ? 0 : event.key === 'End' ? orden.length - 1 : -1;
        if (destino < 0 || destino >= orden.length) return;
        event.preventDefault();
        const nuevo = [...actual.current]; nuevo.splice(indice, 1); nuevo.splice(destino, 0, id); publicar(nuevo);
        onMensaje(`${signo.nombre}: posición ${destino + 1} de ${nuevo.length}.`);
        const fila = event.currentTarget;
        requestAnimationFrame(() => fila.scrollIntoView({ block: 'nearest' }));
      }}><b className="servicio-signos-posicion">{indice + 1}</b><div><strong>{signo.nombre}</strong><small>{signo.componentes?.length ? `${signo.componentes.length} componentes juntos` : signo.abreviatura}</small></div><span className="signos-orden-agarre" aria-hidden="true">⠿</span></li>;
    })}
  </ol>;
}
