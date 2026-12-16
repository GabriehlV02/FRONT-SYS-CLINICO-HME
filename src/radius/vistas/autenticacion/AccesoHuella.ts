export async function accesoConHuella(onIndicacion?: (mensaje: string) => void, signal?: AbortSignal): Promise<unknown> {
  const headers = { 'Content-Type': 'application/json', 'X-HME-Origin': location.origin };
  async function leer(respuesta: Response) {
    const datos = await respuesta.json();
    if (!respuesta.ok) throw new Error(datos.message || 'No se pudo completar el acceso con huella.');
    return datos;
  }
  const estado = await fetch('http://127.0.0.1:17864/hme/estado', { signal: AbortSignal.timeout(5000) })
    .then(leer).catch(() => { throw new Error('Abre el servicio del lector de huellas en este equipo e intenta nuevamente.'); });
  if (!estado.disponible) throw new Error(estado.message || 'El lector aún no está disponible.');
  signal?.throwIfAborted();
  if (estado.estado === 'busy' || estado.estado === 'capturing' || estado.estado === 'saving' || estado.estado === 'identifying') throw new Error('El lector está ocupado. El acceso automático se reanudará al quedar libre.');
  const ticket = await leer(await fetch('/api/biometria/reto', { method: 'POST', headers, signal }));
  const progreso = onIndicacion ? window.setInterval(() => {
    void fetch('http://127.0.0.1:17864/hme/estado', { signal: AbortSignal.timeout(4000) }).then(leer)
      .then(estado => { if (estado.indicacion) onIndicacion(estado.indicacion + (estado.intento ? ` Intento ${estado.intento} de 3.` : '')); }).catch(() => undefined);
  }, 800) : undefined;
  let captura;
  const lectura = new AbortController();
  const limite = setTimeout(() => lectura.abort(), 95000);
  const cancelar = () => {
    lectura.abort();
    void fetch('http://127.0.0.1:17864/hme/cancelar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticket }), keepalive: true }).catch(() => undefined);
  };
  signal?.addEventListener('abort', cancelar, { once: true });
  try {
    signal?.throwIfAborted();
    captura = await leer(await fetch('http://127.0.0.1:17864/hme/capturar', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket }), signal: lectura.signal }));
  } finally {
    clearTimeout(limite);
    signal?.removeEventListener('abort', cancelar);
    if (progreso !== undefined) window.clearInterval(progreso);
  }
  signal?.throwIfAborted();
  return leer(await fetch('/api/biometria/login', { method: 'POST', headers, body: JSON.stringify(captura), signal }));
}
