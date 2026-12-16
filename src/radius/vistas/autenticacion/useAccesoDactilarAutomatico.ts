import { useEffect, useRef, useState } from 'react';

export function useAccesoDactilarAutomatico<T>(habilitado: boolean,
  autenticar: (signal: AbortSignal, indicar: (mensaje: string) => void) => Promise<T>,
  alIngresar: (sesion: T) => void) {
  const acciones = useRef({ autenticar, alIngresar });
  acciones.current = { autenticar, alIngresar };
  const [leyendo, setLeyendo] = useState(false);
  const [mensaje, setMensaje] = useState('Activando acceso automático con huella…');
  const [ciclo, setCiclo] = useState(0);

  useEffect(() => {
    if (!habilitado) { setLeyendo(false); return; }
    let terminado = false;
    let controlador: AbortController | null = null;
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const activo = () => !terminado && document.visibilityState === 'visible' && document.hasFocus();
    const programar = (demora: number) => {
      clearTimeout(temporizador);
      if (!terminado) temporizador = setTimeout(() => void leer(), demora);
    };
    async function leer() {
      if (!activo()) { programar(2000); return; }
      if (controlador) return;
      const intento = new AbortController();
      controlador = intento;
      setLeyendo(true);
      setMensaje('Coloca uno de tus dedos registrados para ingresar automáticamente.');
      try {
        const sesion = await acciones.current.autenticar(intento.signal, texto => {
          if (!terminado && !intento.signal.aborted) setMensaje(texto);
        });
        if (intento.signal.aborted || !activo()) return;
        terminado = true;
        acciones.current.alIngresar(sesion);
      } catch (error) {
        if (!terminado && !intento.signal.aborted) setMensaje(error instanceof Error ? error.message : 'No se pudo leer la huella. Se volverá a intentar.');
      } finally {
        if (controlador === intento) controlador = null;
        if (!terminado) { setLeyendo(false); programar(5000); }
      }
    }
    const pausar = () => {
      clearTimeout(temporizador);
      controlador?.abort();
      setLeyendo(false);
    };
    const cambiarFoco = () => {
      if (activo()) programar(500);
      else pausar();
    };
    document.addEventListener('visibilitychange', cambiarFoco);
    window.addEventListener('focus', cambiarFoco);
    window.addEventListener('blur', pausar);
    window.addEventListener('pagehide', pausar);
    programar(500);
    return () => {
      terminado = true;
      clearTimeout(temporizador);
      controlador?.abort();
      document.removeEventListener('visibilitychange', cambiarFoco);
      window.removeEventListener('focus', cambiarFoco);
      window.removeEventListener('blur', pausar);
      window.removeEventListener('pagehide', pausar);
    };
  }, [habilitado, ciclo]);

  return { leyendo, mensaje, reintentar: () => setCiclo(valor => valor + 1) };
}
