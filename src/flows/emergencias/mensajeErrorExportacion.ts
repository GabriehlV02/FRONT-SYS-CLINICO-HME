/** Keep clinical forms open when an asset from an older deployment is unavailable. */
export function mensajeErrorExportacion(error: unknown): string {
  const mensaje = error instanceof Error ? error.message : '';
  if (/Failed to fetch dynamically imported module|Importing a module script failed|Failed to load module script|Loading (?:CSS )?chunk|Unable to preload CSS/i.test(mensaje)) {
    return 'La aplicación se actualizó. Recarga la página con Ctrl + F5 y vuelve a exportar el reporte.';
  }
  return mensaje || 'No se pudo generar el PDF. Intenta nuevamente.';
}
