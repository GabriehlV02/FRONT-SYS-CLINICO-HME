import { crearAlmacenRemoto, laboratorioApi } from "./laboratorioApi";
export type CategoriaLaboratorio = {
  id: string;
  nombre: string;
  descripcion: string;
  activa: boolean;
};
import { validarFormula, type FormulaLaboratorio } from "./formulasLaboratorio";
import {
  validarRangoReferencia,
  type RangoReferencia,
} from "./rangosLaboratorio";
import { referenciasLipidosAdultos } from "./referenciasPerfilLipidico";
export type ParametroLaboratorio = {
  categoria?: string;
  id: string;
  nombre: string;
  tipo: "numero" | "texto";
  unidad: string;
  referencia: string;
  notaReferencia?: string;
  rangoReferencia?: RangoReferencia;
  formula?: FormulaLaboratorio;
};
export type TipoLaboratorio = {
  id: string;
  inventarioId?: string;
  codigo: string;
  nombre: string;
  categoriaId: string;
  mostrarNotas?: boolean;
  notas?: string;
  mostrarMetodologia?: boolean;
  metodologia?: string;
  tipoMuestra: string;
  descripcion: string;
  activo: boolean;
  parametros: ParametroLaboratorio[];
};
export type ConfiguracionLaboratorio = {
  revision?: number;
  categorias: CategoriaLaboratorio[];
  tipos: TipoLaboratorio[];
};

const remoto = crearAlmacenRemoto<ConfiguracionLaboratorio>("/catalogo", { categorias: [], tipos: [], revision: 0 });
export const leerCatalogoLaboratorio = remoto.leer;
export const suscribirCatalogoLaboratorio = remoto.suscribir;
export const actualizarCatalogoLaboratorio = remoto.actualizar;
export async function persistirCatalogoLaboratorio(datos: ConfiguracionLaboratorio) {
  const nuevo = await laboratorioApi<ConfiguracionLaboratorio>("/catalogo", { ...datos, revision: datos.revision ?? 0 }, "PUT");
  remoto.asignar(nuevo);
}

export async function guardarTipoLaboratorio(tipo: TipoLaboratorio, revisionEsperada = leerCatalogoLaboratorio().revision) {
  const catalogo = leerCatalogoLaboratorio();
  const limpio: TipoLaboratorio = {
    ...tipo,
    nombre: tipo.nombre.trim(),
    codigo: tipo.codigo.trim().toUpperCase(),
    tipoMuestra: tipo.tipoMuestra.trim(),
    descripcion: tipo.descripcion.trim(),
    notas: tipo.notas?.trim(),
    metodologia: tipo.metodologia?.trim(),
    parametros: tipo.parametros.map((p) => ({
      ...p,
      nombre: p.nombre.trim(),
      categoria: p.categoria?.trim(),
      unidad: p.unidad.trim(),
      referencia: p.referencia.trim(),
    })),
  };
  if ((limpio.notas?.length || 0) > 2000 || (limpio.metodologia?.length || 0) > 2000) {
    throw new Error("Notas y metodolog\u00eda admiten hasta 2000 caracteres cada una.");
  }
  if (!limpio.nombre || !limpio.codigo)
    throw new Error("Completa el código y el nombre del tipo de laboratorio.");
  if (!limpio.parametros.length || limpio.parametros.some((p) => !p.nombre))
    throw new Error("Agrega al menos un parámetro y completa su nombre.");
  for (const p of limpio.parametros)
    if (p.rangoReferencia) {
      if (p.tipo !== "numero")
        throw new Error(
          "El rango numérico de referencia solo corresponde a parámetros numéricos.",
        );
      validarRangoReferencia(p.rangoReferencia);
    }
  if (
    new Set(limpio.parametros.map((p) => p.nombre.toLocaleLowerCase())).size !==
    limpio.parametros.length
  )
    throw new Error(
      "Los nombres de los parámetros no deben repetirse dentro del examen.",
    );
  if (
    catalogo.tipos.some(
      (t) =>
        t.id !== limpio.id &&
        (t.codigo.toUpperCase() === limpio.codigo ||
          t.nombre.toLocaleLowerCase() === limpio.nombre.toLocaleLowerCase()),
    )
  )
    throw new Error(
      "Ya existe un tipo de laboratorio con ese código o nombre.",
    );
  const tipos = [...catalogo.tipos.filter((t) => t.id !== limpio.id), limpio];
  const visitados = new Set<string>();
  const visitando = new Set<string>();
  const revisar = (estudioId: string, parametroId: string) => {
    const claveParametro = `${estudioId}:${parametroId}`;
    if (visitando.has(claveParametro))
      throw new Error("Las fórmulas tienen una dependencia circular.");
    if (visitados.has(claveParametro)) return;
    const p = tipos
      .find((t) => t.id === estudioId)
      ?.parametros.find((p) => p.id === parametroId);
    if (!p || p.tipo !== "numero")
      throw new Error(
        "Las fórmulas deben usar parámetros numéricos existentes.",
      );
    visitando.add(claveParametro);
    if (p.formula) {
      validarFormula(p.formula);
      for (const f of p.formula.fuentes) {
        const fuente = tipos
          .find((t) => t.id === f.estudioId)
          ?.parametros.find((p) => p.id === f.parametroId);
        if (!fuente)
          throw new Error(
            "Las fórmulas deben usar parámetros numéricos existentes.",
          );
        if (fuente?.unidad !== f.unidad)
          throw new Error(
            "Cambió la unidad de un origen. Revisa las fórmulas que lo utilizan.",
          );
        revisar(f.estudioId, f.parametroId);
      }
    }
    visitando.delete(claveParametro);
    visitados.add(claveParametro);
  };
  for (const t of tipos)
    for (const p of t.parametros) if (p.formula) revisar(t.id, p.id);
  await persistirCatalogoLaboratorio({
    ...catalogo,
    revision: revisionEsperada,
    tipos: catalogo.tipos.some((t) => t.id === limpio.id)
      ? catalogo.tipos.map((t) => (t.id === limpio.id ? limpio : t))
      : [...catalogo.tipos, limpio],
  });
}

export async function guardarCategoriaLaboratorio(categoria: CategoriaLaboratorio, revisionEsperada = leerCatalogoLaboratorio().revision) {
  const catalogo = leerCatalogoLaboratorio();
  const limpia = {
    ...categoria,
    nombre: categoria.nombre.trim(),
    descripcion: categoria.descripcion.trim(),
  };
  if (!limpia.nombre) throw new Error("Completa el nombre de la categoría.");
  if (
    catalogo.categorias.some(
      (c) =>
        c.id !== limpia.id &&
        c.nombre.toLocaleLowerCase() === limpia.nombre.toLocaleLowerCase(),
    )
  )
    throw new Error("Ya existe una categoría con ese nombre.");
  await persistirCatalogoLaboratorio({
    ...catalogo,
    revision: revisionEsperada,
    categorias: catalogo.categorias.some((c) => c.id === limpia.id)
      ? catalogo.categorias.map((c) => (c.id === limpia.id ? limpia : c))
      : [...catalogo.categorias, limpia],
  });
}

export function tiposLaboratorioActivos(catalogo = leerCatalogoLaboratorio()) {
  return catalogo.tipos.filter((t) => t.activo);
}
