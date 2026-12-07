import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { SignoVitalConfig } from './ConfiguracionSignosVitalesView';
import './OrdenSignosArrastrable.css';
type Props = { signos: SignoVitalConfig[]; orden: string[]; onOrden: (orden: string[]) => void; deshabilitado: boolean; onMensaje: (mensaje: string) => void };
type Gesto = { id: string; inicial: string[]; y: number; inicioY: number; offsetY: number; left: number; width: number; height: number; activo: boolean };
export default function OrdenSignosArrastrable({ signos, orden, onOrden, deshabilitado, onMensaje }: Props) {
  const lista = useRef<HTMLOListElement>(null), flotante = useRef<HTMLDivElement>(null);
  const actual = useRef(orden); actual.current = orden;
  const gesto = useRef<Gesto | null>(null), posiciones = useRef(new Map<string, number>()), animaciones = useRef(new Map<string, Animation>());
  const [moviendo, setMoviendo] = useState<string | null>(null), [anterior, setAnterior] = useState<string[] | null>(null);
  function publicar(nuevo: string[]) { actual.current = nuevo; onOrden(nuevo); }
  function posicionFlotante() { if (flotante.current && gesto.current) flotante.current.style.transform = `translate3d(0,${gesto.current.y - gesto.current.offsetY}px,0)`; }
  function colocar() {
    const drag = gesto.current; if (!drag?.activo || !lista.current) return;
    const restantes = [...lista.current.querySelectorAll<HTMLElement>('[data-signo-orden]')].filter(f => f.dataset.signoOrden !== drag.id), top = lista.current.getBoundingClientRect().top;
    const indice = restantes.findIndex(f => drag.y < top + f.offsetTop + f.offsetHeight / 2), nuevo = actual.current.filter(id => id !== drag.id);
    nuevo.splice(indice < 0 ? nuevo.length : indice, 0, drag.id);
    if (nuevo.some((id, i) => id !== actual.current[i])) publicar(nuevo);
  }
  useLayoutEffect(() => {
    const siguientes = new Map<string, number>();
    for (const fila of lista.current?.querySelectorAll<HTMLElement>('[data-signo-orden]') || []) {
      const id = fila.dataset.signoOrden!, top = fila.offsetTop, antes = posiciones.current.get(id);
      siguientes.set(id, top); animaciones.current.get(id)?.cancel();
      if (moviendo && id !== moviendo && antes !== undefined && antes !== top && !matchMedia('(prefers-reduced-motion: reduce)').matches) animaciones.current.set(id, fila.animate([{ transform: `translateY(${antes - top}px)` }, { transform: 'translateY(0)' }], { duration: 170, easing: 'ease-out' }));
    }
    posiciones.current = siguientes; posicionFlotante();
  }, [orden, moviendo]);
  useEffect(() => {
    if (!moviendo) return;
    let frame: number, anteriorTiempo = performance.now();
    function avanzar(tiempo: number) {
      const drag = gesto.current; if (!drag?.activo || !lista.current) return;
      let contenedor: HTMLElement | null = lista.current.parentElement;
      while (contenedor && !(contenedor.scrollHeight > contenedor.clientHeight && /auto|scroll/.test(getComputedStyle(contenedor).overflowY))) contenedor = contenedor.parentElement;
      const scroll = contenedor || document.scrollingElement as HTMLElement, rect = contenedor?.getBoundingClientRect();
      const arriba = Math.max(0, rect?.top ?? 0), abajo = Math.min(innerHeight, rect?.bottom ?? innerHeight), margen = Math.min(105, (abajo - arriba) / 4);
      const velocidad = drag.y < arriba + margen ? -Math.min(24, (arriba + margen - drag.y) / 3) : drag.y > abajo - margen ? Math.min(24, (drag.y - abajo + margen) / 3) : 0;
      const delta = Math.min(32, tiempo - anteriorTiempo) / 16.67; anteriorTiempo = tiempo;
      if (velocidad) { scroll.scrollTop += velocidad * delta; colocar(); }
      posicionFlotante(); frame = requestAnimationFrame(avanzar);
    }
    frame = requestAnimationFrame(avanzar); const cursor = document.body.style.cursor; document.body.style.cursor = 'grabbing';
    return () => { cancelAnimationFrame(frame); document.body.style.cursor = cursor; };
  }, [moviendo]);
  function terminar(cancelado = false) {
    const drag = gesto.current; if (!drag) return;
    if (cancelado) { publicar(drag.inicial); onMensaje('Movimiento cancelado. Se conservó el orden anterior.'); }
    else if (drag.activo) { if (drag.inicial.some((id, i) => id !== actual.current[i])) setAnterior(drag.inicial); onMensaje(`${signos.find(s => s.id === drag.id)?.nombre}: posición ${actual.current.indexOf(drag.id) + 1} de ${actual.current.length}. Guarda los cambios para conservar el orden.`); }
    gesto.current = null; setMoviendo(null);
  }
  const signoMovido = signos.find(s => s.id === moviendo);
  return <><ol ref={lista} className="signos-orden-arrastrable" onPointerDown={event => {
    if (deshabilitado || event.button !== 0 || gesto.current) return;
    const fila = (event.target as HTMLElement).closest<HTMLElement>('[data-signo-orden]'); if (!fila?.dataset.signoOrden) return;
    event.preventDefault(); fila.focus({ preventScroll: true }); const rect = fila.getBoundingClientRect();
    gesto.current = { id: fila.dataset.signoOrden, inicial: [...actual.current], y: event.clientY, inicioY: event.clientY, offsetY: event.clientY - rect.top, left: rect.left, width: rect.width, height: rect.height, activo: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }} onPointerMove={event => {
    const drag = gesto.current; if (!drag) return; drag.y = event.clientY;
    if (!drag.activo && Math.abs(drag.y - drag.inicioY) > 5) { drag.activo = true; setMoviendo(drag.id); }
    posicionFlotante(); colocar();
  }} onPointerUp={event => { terminar(); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }} onPointerCancel={() => terminar(true)} onLostPointerCapture={() => terminar(true)}>
    {orden.map((id, indice) => {
      const signo = signos.find(s => s.id === id); if (!signo) return null;
      return <li key={id} data-signo-orden={id} data-destino={`Soltar aquí · Posición ${indice + 1}`} tabIndex={deshabilitado ? -1 : 0} aria-label={`${signo.nombre}, posición ${indice + 1} de ${orden.length}`} aria-describedby="signos-orden-ayuda" className={moviendo === id ? 'signo-en-arrastre' : undefined} onKeyDown={event => {
        if (deshabilitado) return; if (event.key === 'Escape') { terminar(true); return; } if (gesto.current) return;
        const destino = event.key === 'ArrowUp' ? indice - 1 : event.key === 'ArrowDown' ? indice + 1 : event.key === 'Home' ? 0 : event.key === 'End' ? orden.length - 1 : -1;
        if (destino < 0 || destino >= orden.length) return;
        event.preventDefault(); setAnterior([...actual.current]); const nuevo = [...actual.current]; nuevo.splice(indice, 1); nuevo.splice(destino, 0, id); publicar(nuevo);
        onMensaje(`${signo.nombre}: posición ${destino + 1} de ${nuevo.length}.`); const fila = event.currentTarget; requestAnimationFrame(() => fila.scrollIntoView({ block: 'nearest' }));
      }}><b className="servicio-signos-posicion">{indice + 1}</b><div><strong>{signo.nombre}</strong><small>{signo.componentes?.length ? `${signo.componentes.length} componentes juntos` : signo.abreviatura}</small></div><span className="signos-orden-agarre" aria-hidden="true">⠿</span></li>;
    })}
  </ol>
  {anterior && <div className="signos-orden-deshacer"><button type="button" disabled={deshabilitado || !!moviendo} onClick={() => { publicar(anterior); setAnterior(null); onMensaje('Se restauró el orden anterior.'); }}>Deshacer último movimiento</button></div>}
  {moviendo && signoMovido && gesto.current && createPortal(<div ref={flotante} className="signos-fila-flotante" aria-hidden="true" style={{ left: gesto.current.left, width: gesto.current.width, minHeight: gesto.current.height }}><b>{actual.current.indexOf(moviendo) + 1}</b><div><strong>{signoMovido.nombre}</strong><small>{signoMovido.abreviatura}</small></div><span>Moviendo</span></div>, document.body)}
  </>;
}
