export type SubvistaCocinaInternacion = "pacientes" | "dietas" | "reportes";
export type SubvistaImagenologia =
  | "pacientes"
  | "radiografias"
  | "tomografias"
  | "ecografias"
  | "ecocardiogramas"
  | "informes"
  | "visor";
export type SubvistaModalidad = "pacientes" | "estudios" | "visor";
export type SubvistaAlmacenQuirofano = "quirofano-1" | "quirofano-2";
export type SubvistaRecepcion = "caja" | "citas" | "cuentas" | "comprobantes" | "reportes";
export type SubvistaPacientes = "pacientes" | "historias";
export type SubvistaConfiguracion = "usuario" | "sistema" | "usuarios";
export type SubvistaAtencionAgenda = "pacientes" | "cronograma" | "informes";
export type SubvistaTriajeAmbulatorio =
  | "signos-vitales"
  | "agenda"
  | "registro-uso"
  | "almacen"
  | "almacen-consumo"
  | "almacen-stock"
  | "almacen-uso-items"
  | "activos";
export type SubvistaMedicoInternacion = "internados" | "altas" | "dietas";
export type SubvistaEnfermeraInternacion = "internados" | "altas" | "almacen" | "activos";
export type SubvistaTerapia = "registro-enfermeria" | "monitorizacion" | "registros" | "inventario" | "activos";

export type UbicacionNavegacion = {
  modulo: string;
  subvistaCocinaInternacion: SubvistaCocinaInternacion;
  subvistaImagenologia: SubvistaImagenologia;
  subvistaModalidad: SubvistaModalidad;
  subvistaAlmacenQuirofano: SubvistaAlmacenQuirofano;
  subvistaRecepcion: SubvistaRecepcion;
  subvistaPacientes: SubvistaPacientes;
  subvistaConfiguracion: SubvistaConfiguracion;
  subvistaAtencionAgenda: SubvistaAtencionAgenda;
  subvistaTriajeAmbulatorio: SubvistaTriajeAmbulatorio;
  subvistaMedicoInternacion: SubvistaMedicoInternacion;
  subvistaEnfermeraInternacion: SubvistaEnfermeraInternacion;
  subvistaTerapia: SubvistaTerapia;
  visorModalidad: "Tomografía" | null;
};

function elegirSubvista<T extends string>(
  valor: string | undefined,
  opciones: readonly T[],
  predeterminado: T,
): T {
  return opciones.find((opcion) => opcion === valor) ?? predeterminado;
}

export function normalizarUbicacion(
  valor: unknown,
  modulosValidos: readonly string[],
): UbicacionNavegacion {
  const inicial: Record<string, string> = {};
  if (valor && typeof valor === "object" && !Array.isArray(valor)) {
    for (const [clave, dato] of Object.entries(valor)) {
      if (typeof dato === "string") inicial[clave] = dato;
    }
  }
  const moduloGuardado =
    inicial.modulo === "nutricion"
      ? "cocina-internacion"
      : inicial.modulo === "pruebas-camara-quirofano"
        ? "recepcion"
        : inicial.modulo;
  return {
    modulo: modulosValidos.includes(moduloGuardado) ? moduloGuardado : "",
    subvistaCocinaInternacion: inicial.modulo === "nutricion"
      ? "dietas"
      : elegirSubvista(inicial.subvistaCocinaInternacion, ["pacientes", "dietas", "reportes"] as const, "pacientes"),
    subvistaImagenologia: elegirSubvista(inicial.subvistaImagenologia, ["pacientes", "radiografias", "tomografias", "ecografias", "ecocardiogramas", "informes", "visor"] as const, "pacientes"),
    subvistaModalidad: elegirSubvista(inicial.subvistaModalidad, ["pacientes", "estudios", "visor"] as const, "pacientes"),
    subvistaAlmacenQuirofano: elegirSubvista(inicial.subvistaAlmacenQuirofano, ["quirofano-1", "quirofano-2"] as const, "quirofano-1"),
    subvistaRecepcion: elegirSubvista(inicial.subvistaRecepcion, ["caja", "citas", "cuentas", "comprobantes", "reportes"] as const, "caja"),
    subvistaPacientes: elegirSubvista(inicial.subvistaPacientes, ["pacientes", "historias"] as const, "pacientes"),
    subvistaConfiguracion: elegirSubvista(inicial.subvistaConfiguracion, ["usuario", "sistema", "usuarios"] as const, "usuario"),
    subvistaAtencionAgenda: elegirSubvista(inicial.subvistaAtencionAgenda, ["pacientes", "cronograma", "informes"] as const, "pacientes"),
    subvistaTriajeAmbulatorio: elegirSubvista(
      inicial.subvistaTriajeAmbulatorio === "configuracion" ? "signos-vitales" : inicial.subvistaTriajeAmbulatorio,
      ["signos-vitales", "agenda", "registro-uso", "almacen", "almacen-consumo", "almacen-stock", "almacen-uso-items", "activos"] as const,
      "signos-vitales",
    ),
    subvistaMedicoInternacion: elegirSubvista(inicial.subvistaMedicoInternacion, ["internados", "altas", "dietas"] as const, "internados"),
    subvistaEnfermeraInternacion: elegirSubvista(inicial.subvistaEnfermeraInternacion, ["internados", "altas", "almacen", "activos"] as const, "internados"),
    subvistaTerapia: elegirSubvista(inicial.subvistaTerapia, ["registro-enfermeria", "monitorizacion", "registros", "inventario", "activos"] as const, "registro-enfermeria"),
    visorModalidad: inicial.visorModalidad === "Tomografía" ? "Tomografía" : null,
  };
}
