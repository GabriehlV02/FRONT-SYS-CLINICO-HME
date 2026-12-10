import dicomParser from "dicom-parser";

export type SerieDicom = {
  id: string;
  descripcion: string;
  archivos: File[];
};

const vector = (texto: string | undefined, longitud: number) => {
  const valores = texto?.split("\\").map(Number);
  return valores?.length === longitud && valores.every(Number.isFinite) ? valores : undefined;
};

async function leerCorte(archivo: File) {
  const leer = async (contenido: Blob) =>
    dicomParser.parseDicom(new Uint8Array(await contenido.arrayBuffer()), { untilTag: "x7fe00010" });
  try {
    const cabecera = archivo.slice(0, 256 * 1024);
    const datos = await leer(cabecera).catch(() => leer(archivo));
    return {
      uid: datos.string("x0020000e"),
      descripcion: datos.string("x0008103e") || datos.string("x00181030"),
      numeroSerie: datos.intString("x00200011"),
      instancia: datos.intString("x00200013"),
      posicion: vector(datos.string("x00200032"), 3),
      orientacion: vector(datos.string("x00200037"), 6),
    };
  } catch {
    return {};
  }
}

export async function agruparSeriesDicom(archivos: File[]): Promise<SerieDicom[]> {
  type Corte = Awaited<ReturnType<typeof leerCorte>> & { archivo: File };
  const grupos = new Map<string, Corte[]>();
  for (const archivo of archivos) {
    const corte = await leerCorte(archivo);
    const carpeta = archivo.name.split(/[\\/]/).slice(0, -1).join("/");
    const id = corte.uid || `sin-uid:${carpeta}`;
    const cortes = grupos.get(id) ?? [];
    cortes.push({ ...corte, archivo });
    grupos.set(id, cortes);
  }

  return Array.from(grupos, ([id, cortes]) => {
    const { numeroSerie, descripcion, orientacion } = cortes[0];
    const geometriaCompleta = orientacion && cortes.every(corte =>
      corte.posicion && corte.orientacion?.every((valor, eje) => Math.abs(valor - orientacion[eje]) < 0.001),
    );
    const normal = geometriaCompleta ? [
      orientacion[1] * orientacion[5] - orientacion[2] * orientacion[4],
      orientacion[2] * orientacion[3] - orientacion[0] * orientacion[5],
      orientacion[0] * orientacion[4] - orientacion[1] * orientacion[3],
    ] : undefined;
    const distancia = (corte: Corte) => normal?.reduce((total, valor, eje) => total + valor * corte.posicion![eje], 0) ?? 0;
    cortes.sort((a, b) => distancia(a) - distancia(b)
      || (a.instancia ?? Infinity) - (b.instancia ?? Infinity)
      || a.archivo.name.localeCompare(b.archivo.name, undefined, { numeric: true }));
    return {
      id,
      numeroSerie: numeroSerie ?? Infinity,
      descripcion: descripcion || (id.startsWith("sin-uid:") ? "Serie sin identificar" : "Serie DICOM"),
      archivos: cortes.map(corte => corte.archivo),
    };
  }).sort((a, b) => a.numeroSerie - b.numeroSerie);
}
