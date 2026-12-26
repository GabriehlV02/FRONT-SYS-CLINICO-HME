export type RangoReferencia = {
  minimo?: number;
  maximo?: number;
  minimoInclusivo?: boolean;
  maximoInclusivo?: boolean;
};
export function leerRangoReferencia(
  referencia: string,
): RangoReferencia | undefined {
  const numero = "([+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+))";
  const texto = referencia.trim().toLocaleLowerCase().replace(/\s+/g, " ")
    .replace(/\u2212/g, "-").replace(/<\s*=/g, "\u2264").replace(/>\s*=/g, "\u2265");
  const convertir = (valor: string) => Number(valor.replace(",", "."));
  const rango = texto.match(new RegExp("^" + numero + "\\s*[\u2013\u2014-]\\s*" + numero + "$"))
    || texto.match(new RegExp("^entre\\s+" + numero + "\\s+y\\s+" + numero + "$"));
  if (rango) return { minimo: convertir(rango[1]), maximo: convertir(rango[2]) };
  const limite = texto.match(new RegExp("^(\u2265|\u2264|>|<)\\s*" + numero + "$"));
  if (limite) {
    const valor = convertir(limite[2]);
    return ["\u2265", ">"].includes(limite[1])
      ? { minimo: valor, ...(limite[1] === ">" ? { minimoInclusivo: false } : {}) }
      : { maximo: valor, ...(limite[1] === "<" ? { maximoInclusivo: false } : {}) };
  }
  const superior = texto.match(new RegExp("^(hasta|menor(?:\\s+(?:a|que|de))?|menos\\s+de)\\s+" + numero + "$"));
  if (superior) return { maximo: convertir(superior[2]), ...(superior[1] !== "hasta" ? { maximoInclusivo: false } : {}) };
  const inferior = texto.match(new RegExp("^(desde|mayor(?:\\s+(?:a|que|de))?|m[a\u00e1]s\\s+de)\\s+" + numero + "$"));
  if (inferior) return { minimo: convertir(inferior[2]), ...(inferior[1] !== "desde" ? { minimoInclusivo: false } : {}) };
}

export function validarRangoReferencia(rango: RangoReferencia) {
  if (rango.minimo === undefined && rango.maximo === undefined)
    throw new Error("Registra al menos un límite de referencia.");
  if (
    [rango.minimo, rango.maximo].some(
      (n) => n !== undefined && !Number.isFinite(n),
    )
  )
    throw new Error("Los límites de referencia deben ser números válidos.");
  if (
    rango.minimo !== undefined &&
    rango.maximo !== undefined &&
    rango.minimo > rango.maximo
  )
    throw new Error(
      "El mínimo de referencia no puede ser mayor que el máximo.",
    );
  if (
    [rango.minimoInclusivo, rango.maximoInclusivo].some(
      (v) => v !== undefined && typeof v !== "boolean",
    )
  )
    throw new Error("Revisa si los límites de referencia se incluyen.");
  if (
    rango.minimo !== undefined &&
    rango.minimo === rango.maximo &&
    (rango.minimoInclusivo === false || rango.maximoInclusivo === false)
  )
    throw new Error("El rango de referencia no puede quedar vacío.");
}

export function leerCategoriasReferencia(referencia: string): { nombre: string; rango: RangoReferencia }[] | undefined {
  const numero = "[+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)";
  const condicion = "(?:(?:<=|>=|<|>|\u2264|\u2265)\\s*" + numero + "|" + numero + "\\s*[-\u2013\u2014]\\s*" + numero + ")";
  const patron = new RegExp("(No\\s+reactivo|Negativo|Dudoso|Positivo|Reactivo|Indeterminado|Equ[i\u00ed]voco)\\s*:?\\s*(" + condicion + ")", "giu");
  const categorias: { nombre: string; rango: RangoReferencia }[] = [];
  let fin = 0;
  for (const coincidencia of referencia.matchAll(patron)) {
    if (!/^[\s;,|]*$/.test(referencia.slice(fin, coincidencia.index))) return undefined;
    const rango = leerRangoReferencia(coincidencia[2]);
    if (!rango) return undefined;
    try { validarRangoReferencia(rango); } catch { return undefined; }
    categorias.push({ nombre: coincidencia[1].trim().replace(/\s+/g, " "), rango });
    fin = coincidencia.index! + coincidencia[0].length;
  }
  return categorias.length && /^[\s;,|]*$/.test(referencia.slice(fin)) ? categorias : undefined;
}

function cumpleReferencia(numero: number, rango: RangoReferencia): boolean {
  return (rango.minimo === undefined || (rango.minimoInclusivo === false ? numero > rango.minimo : numero >= rango.minimo))
    && (rango.maximo === undefined || (rango.maximoInclusivo === false ? numero < rango.maximo : numero <= rango.maximo));
}

function compararCategorias(valor: string, categorias: { nombre: string; rango: RangoReferencia }[]) {
  for (let i = 0; i < categorias.length; i++) {
    for (let j = i + 1; j < categorias.length; j++) {
      const a = categorias[i].rango;
      const b = categorias[j].rango;
      const inferior = Math.max(a.minimo ?? -Infinity, b.minimo ?? -Infinity);
      const superior = Math.min(a.maximo ?? Infinity, b.maximo ?? Infinity);
      if (inferior < superior || (inferior === superior && cumpleReferencia(inferior, a) && cumpleReferencia(inferior, b))) {
        return { estado: "referencia-ambigua", texto: "Los rangos se superponen: revisa la referencia" };
      }
    }
  }
  if (!valor.trim()) return { estado: "pendiente", texto: "Pendiente de resultado" };
  const limpio = valor.trim().replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(limpio) || !Number.isFinite(Number(limpio))) {
    return { estado: "pendiente", texto: "Ingresa un resultado num\u00e9rico v\u00e1lido" };
  }
  const categoria = categorias.find(c => cumpleReferencia(Number(limpio), c.rango));
  return categoria ? { estado: "clasificado", texto: categoria.nombre }
    : { estado: "sin-categoria", texto: "Sin categor\u00eda definida para este valor" };
}

export function compararReferencia(
  valor: string,
  referencia: string,
  rango?: RangoReferencia,
  numerico = true,
) {
  const limites = rango || leerRangoReferencia(referencia);
  if (numerico && !limites) {
    const categorias = leerCategoriasReferencia(referencia);
    if (categorias) return compararCategorias(valor, categorias);
  }
  if (!numerico || !limites)
    return {
      estado: "sin-rango",
      texto: referencia.trim()
        ? "Referencia de texto · Sin comparación automática"
        : "Sin rango configurado",
    };
  try {
    validarRangoReferencia(limites);
  } catch {
    return {
      estado: "sin-rango",
      texto: "Revisa el rango en Configuración de laboratorios",
    };
  }
  if (!valor.trim())
    return { estado: "pendiente", texto: "Pendiente de resultado" };
  const limpio = valor.trim().replace(",", ".");
  if (
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(limpio) ||
    !Number.isFinite(Number(limpio))
  )
    return {
      estado: "pendiente",
      texto: "Ingresa un resultado numérico válido",
    };
  const numero = Number(limpio);
  if (limites.minimo !== undefined && numero < limites.minimo)
    return { estado: "bajo", texto: "Por debajo del rango ↓" };
  if (limites.maximo !== undefined && numero > limites.maximo)
    return { estado: "alto", texto: "Por encima del rango ↑" };
  if (limites.minimoInclusivo === false && numero === limites.minimo)
    return { estado: "bajo", texto: "Fuera del rango · Límite inferior ↓" };
  if (limites.maximoInclusivo === false && numero === limites.maximo)
    return { estado: "alto", texto: "Fuera del rango · Límite superior ↑" };
  return { estado: "en-rango", texto: "Dentro del rango" };
}

export function describirReferencia(referencia: string, rango?: RangoReferencia, unidad = ""): string {
  let texto = referencia.trim();
  if (rango) {
    try { validarRangoReferencia(rango); }
    catch { return "Referencia inválida: revisa la configuración"; }
    const { minimo, maximo, minimoInclusivo, maximoInclusivo } = rango;
    if (minimo !== undefined && maximo !== undefined && minimoInclusivo !== false && maximoInclusivo !== false) {
      texto = minimo + " – " + maximo;
    } else {
      const limites: string[] = [];
      if (minimo !== undefined) limites.push((minimoInclusivo === false ? "> " : "≥ ") + minimo);
      if (maximo !== undefined) limites.push((maximoInclusivo === false ? "< " : "≤ ") + maximo);
      texto = limites.join(" y ");
    }
  }
  if (!texto) return "Sin referencia configurada";
  const sufijo = unidad.trim();
  return sufijo && !texto.toLocaleLowerCase().endsWith(sufijo.toLocaleLowerCase()) ? texto + " " + sufijo : texto;
}
