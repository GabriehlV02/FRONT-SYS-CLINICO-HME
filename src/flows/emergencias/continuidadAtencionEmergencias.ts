export const CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS =
  "hme:emergencias:atencion-medica:continuidad:v1";

export type SubvistaAtencionEmergencias = "atencion" | "historial";

export function leerContinuidadAtencionEmergencias(
  leer: (clave: string) => string | null,
): { cuentaId: string; subvista: SubvistaAtencionEmergencias } {
  try {
    const cuentaId = leer(CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS);
    const subvista = leer(`${CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS}:subvista`);
    return {
      cuentaId: cuentaId || "",
      subvista: subvista === "historial" ? "historial" : "atencion",
    };
  } catch {
    return { cuentaId: "", subvista: "atencion" };
  }
}
