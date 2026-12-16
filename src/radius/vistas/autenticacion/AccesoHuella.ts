export async function accesoConHuella(onIndicacion?: (mensaje: string) => void): Promise<unknown> {
  const headers = { 'Content-Type': 'application/json', 'X-HME-Origin': location.origin };
  async function leer(respuesta: Response) {
    const datos = await respuesta.json();
    if (!respuesta.ok) throw new Error(datos.message || 'No se pudo completar el acceso con huella.');
    return datos;
  }
  const estado = await fetch('http://127.0.0.1:17864/hme/estado', { signal: AbortSignal.timeout(5000) })
    .then(leer).catch(() => { throw new Error('Abre el servicio del lector de huellas en este equipo e intenta nuevamente.'); });
  if (!estado.disponible) throw new Error(estado.message || 'El lector aún no está disponible.');
  const ticket = await leer(await fetch('/api/biometria/reto', { method: 'POST', headers }));
  const progreso = onIndicacion ? window.setInterval(() => {
    void fetch('http://127.0.0.1:17864/hme/estado', { signal: AbortSignal.timeout(4000) }).then(leer)
      .then(estado => { if (estado.indicacion) onIndicacion(estado.indicacion + (estado.intento ? ` Intento ${estado.intento} de 3.` : '')); }).catch(() => undefined);
  }, 800) : undefined;
  let captura;
  try {
    captura = await leer(await fetch('http://127.0.0.1:17864/hme/capturar', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket }), signal: AbortSignal.timeout(95000) }));
  } finally { if (progreso !== undefined) window.clearInterval(progreso); }
  return leer(await fetch('/api/biometria/login', { method: 'POST', headers, body: JSON.stringify(captura) }));
}
