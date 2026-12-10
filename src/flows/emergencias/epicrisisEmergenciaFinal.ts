type AlmacenEpicrisis = Pick<Storage, 'getItem'>;

export type RegistroEpicrisisFinal = {
  version: 1;
  cuentaId: string;
  episodio: string;
  finalizadaEn: string;
  datos: Record<string, string>;
};

type DatosFinalizacion = {
  almacen: AlmacenEpicrisis;
  episodio: string;
  pacienteId: string;
  documento: string;
  datosBase: Record<string, string>;
  diagnosticosIngreso: string;
  diagnosticosEgreso: string;
  examenIngreso: string;
  signosIngreso: string;
  signosEgreso: string;
  tratamiento: readonly string[];
  estudiosImagen: readonly { id: string; fecha: string; nombre: string }[];
};

const claveEncabezado = (episodio: string) => `hme:epicrisis:encabezado:v1:${episodio}`;
const claveResumen = (episodio: string) => `hme:epicrisis:resumen:v1:${episodio}`;
const claveExamenEgreso = (episodio: string) => `hme:epicrisis:examen-egreso:v1:${episodio}`;
const claveRedaccion = (episodio: string, apartado: string) => `hme:epicrisis:redaccion:v1:${episodio}:${apartado}`;
const claveObservacionImagen = (episodio: string, estudio: string) => `hme:epicrisis:imagen:v1:${episodio}:${estudio}`;

function objeto(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === 'object' && !Array.isArray(valor)
    ? valor as Record<string, unknown>
    : null;
}

function leerObjeto(almacen: AlmacenEpicrisis, clave: string, etiqueta: string) {
  const texto = almacen.getItem(clave);
  if (texto === null) return null;
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch {
    throw new Error(`No se pudo leer ${etiqueta} guardado. Corrige el borrador antes de finalizar.`);
  }
  const resultado = objeto(valor);
  if (!resultado) throw new Error(`El contenido de ${etiqueta} guardado no es válido.`);
  return resultado;
}

function leerTexto(almacen: AlmacenEpicrisis, clave: string) {
  return almacen.getItem(clave) ?? '';
}

export function claveFinalEpicrisis(episodio: string) {
  return `hme:epicrisis:final:v1:${encodeURIComponent(episodio)}`;
}

export function leerRegistroEpicrisisFinal(
  almacen: AlmacenEpicrisis,
  cuentaId: string,
  episodio: string,
): RegistroEpicrisisFinal | null {
  const registro = leerObjeto(almacen, claveFinalEpicrisis(episodio), 'la epicrisis final');
  if (!registro) return null;
  const datos = objeto(registro.datos);
  if (
    registro.version !== 1 ||
    registro.cuentaId !== cuentaId ||
    registro.episodio !== episodio ||
    typeof registro.finalizadaEn !== 'string' ||
    !datos ||
    Object.values(datos).some(valor => typeof valor !== 'string')
  ) {
    throw new Error('La epicrisis final guardada no corresponde a esta atención o está incompleta.');
  }
  return registro as RegistroEpicrisisFinal;
}

export function construirDatosEpicrisisFinal({
  almacen,
  episodio,
  pacienteId,
  documento,
  datosBase,
  diagnosticosIngreso,
  diagnosticosEgreso,
  examenIngreso,
  signosIngreso,
  signosEgreso,
  tratamiento,
  estudiosImagen,
}: DatosFinalizacion): Record<string, string> {
  const datos = { ...datosBase };
  const encabezado = leerObjeto(almacen, claveEncabezado(episodio), 'el encabezado');
  if (encabezado) {
    const valores = objeto(encabezado.datos);
    if (
      encabezado.episodio !== episodio ||
      encabezado.pacienteId !== pacienteId ||
      encabezado.documento !== documento ||
      !valores
    ) {
      throw new Error('El encabezado guardado no corresponde a esta atención y no se aplicó.');
    }
    const editados = Array.isArray(encabezado.editados)
      ? encabezado.editados.filter((campo): campo is string => typeof campo === 'string')
      : Object.keys(valores);
    for (const campo of Object.keys(datos)) {
      const valor = valores[campo];
      if (editados.includes(campo) && typeof valor === 'string') datos[campo] = valor;
    }
  }

  const observaciones = estudiosImagen.map(estudio => {
    const observacion = leerTexto(almacen, claveObservacionImagen(episodio, estudio.id)).trim();
    return observacion ? `${estudio.fecha}: ${estudio.nombre} · ${observacion}` : '';
  }).filter(Boolean);

  return {
    ...datos,
    resumenClinico: leerTexto(almacen, claveResumen(episodio)),
    examenIngreso,
    signosIngreso,
    examenEgreso: leerTexto(almacen, claveExamenEgreso(episodio)),
    signosEgreso,
    estudios: [datos.estudios || '', observaciones.length ? `Observaciones de imagenología\n${observaciones.join('\n')}` : ''].filter(Boolean).join('\n\n'),
    diagnosticosIngreso,
    diagnosticosEgreso,
    evolucion: leerTexto(almacen, claveRedaccion(episodio, 'evolucion')),
    tratamiento: tratamiento.join('\n'),
    tratamientoAlta: leerTexto(almacen, claveRedaccion(episodio, 'tratamientoAlta')),
  };
}