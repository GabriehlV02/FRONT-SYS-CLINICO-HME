import { useEffect, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import "./RevisionConsulta.css";

const sistemas = [
  ["general", "Estado general", "Aspecto general y estado de conciencia"],
  [
    "cabeza",
    "Cabeza y cuello",
    "Cabeza, cara, ojos, oídos, nariz, boca y cuello",
  ],
  [
    "respiratorio",
    "Sistema respiratorio",
    "Vías respiratorias, tórax y pulmones",
  ],
  [
    "cardiovascular",
    "Sistema cardiovascular",
    "Corazón, circulación y pulsos periféricos",
  ],
  ["digestivo", "Sistema digestivo", "Abdomen y aparato digestivo"],
  [
    "genitourinario",
    "Sistema genitourinario",
    "Región renal, vías urinarias y genitales",
  ],
  [
    "neurologico",
    "Sistema neurológico",
    "Orientación, sensibilidad y función motora",
  ],
  [
    "musculoesqueletico",
    "Sistema musculoesquelético",
    "Columna, extremidades, músculos y articulaciones",
  ],
  ["piel", "Piel y tejidos blandos", "Piel, mucosas y tejido subcutáneo"],
] as const;
const opciones = [
  "Estable",
  "Con dolor",
  "Alteración observada",
  "No evaluable",
  "Otro",
];
const opcionesEstadoGeneral = [
  "Náuseas",
  "Vómitos",
  "Fiebre",
  "Escalofríos",
  "Mareos",
];
type RegistroRevision = { estados: string[]; detalle: string };
const registroVacio: RegistroRevision = { estados: [], detalle: "" };

function leerRegistros(
  storageKey?: string,
): Record<string, RegistroRevision> {
  if (!storageKey) return {};
  try {
    const almacenado: unknown = JSON.parse(
      sessionStorage.getItem(storageKey) || "{}",
    );
    if (
      typeof almacenado !== "object" ||
      almacenado === null ||
      Array.isArray(almacenado)
    )
      return {};
    return sistemas.reduce<Record<string, RegistroRevision>>(
      (resultado, [id]) => {
        const entrada = (almacenado as Record<string, unknown>)[id];
        if (typeof entrada === "string") {
          resultado[id] = { estados: [], detalle: entrada === "Negativo" ? "" : entrada };
        } else if (typeof entrada === "object" && entrada !== null) {
          const registro = entrada as Record<string, unknown>;
          const detalle =
            typeof registro.detalle === "string" ? registro.detalle.trim() : "";
          const opcionesValidas =
            id === "general" ? [...opcionesEstadoGeneral, "Estable"] : opciones;
          const estados = Array.isArray(registro.estados)
            ? registro.estados.filter(
                (estado): estado is string =>
                  typeof estado === "string" && opcionesValidas.includes(estado),
              )
            : [];
          resultado[id] = { estados, detalle };
        }
        return resultado;
      },
      {},
    );
  } catch {
    return {};
  }
}

export function RevisionConsulta({
  cerrada = false,
  storageKey,
  registros: registrosGuardados,
  onChange,
  abierta = false,
  controlada = false,
}: {
  pacienteId: string;
  cerrada?: boolean;
  storageKey?: string;
  registros?: Record<string, string>;
  onChange?: (registros: Record<string, string>) => void;
  abierta?: boolean;
  controlada?: boolean;
}) {
  const desdeServidor = (): Record<string, RegistroRevision> => Object.fromEntries(Object.entries(registrosGuardados ?? {}).map(([id, valor]) => {
    try {
      const registro: unknown = JSON.parse(valor);
      if (registro && typeof registro === "object" && !Array.isArray(registro)) {
        const datos = registro as Record<string, unknown>;
        return [id, { estados: Array.isArray(datos.estados) ? datos.estados.filter((estado): estado is string => typeof estado === "string") : [], detalle: typeof datos.detalle === "string" ? datos.detalle : "" }];
      }
    } catch { /* Los registros anteriores contienen texto simple. */ }
    return [id, { estados: [], detalle: valor === "Negativo" ? "" : valor }];
  }));
  const serializar = (valores: Record<string, RegistroRevision>) => Object.fromEntries(Object.entries(valores).map(([id, valor]) => [id, valor.estados.length || valor.detalle ? JSON.stringify(valor) : "Negativo"]));
  const [registrosLocales, setRegistros] = useState<
    Record<string, RegistroRevision>
  >(() =>
    registrosGuardados && Object.keys(registrosGuardados).length ? desdeServidor() : leerRegistros(storageKey),
  );
  const registros = controlada ? desdeServidor() : registrosLocales;
  useEffect(() => { if (!controlada) onChange?.(serializar(registrosLocales)); }, []);
  const [error, setError] = useState("");
  const actualizar = (id: string, registro: RegistroRevision) => {
    const siguientes = { ...registros, [id]: registro };
    setRegistros(siguientes);
    onChange?.(serializar(siguientes));
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(siguientes));
      setError("");
    } catch {
      setError(
        "No se pudo guardar localmente. No cierres esta pestaña antes de recuperar el texto.",
      );
    }
  };
  return (
    <details open={abierta || undefined} className="consulta-seguimiento-panel consulta-revision-sistemas">
      <summary>
        <span>Revisión por sistema · Examen físico</span>
        <Icon name="chevronRight" size={18} />
      </summary>
      <div className="consulta-revision-contenido">
        <div className="revision-tabla-contenedor">
          <table className="revision-tabla">
            <thead><tr><th scope="col">Examen físico</th><th scope="col">Normal</th><th scope="col">Descripción</th></tr></thead>
            <tbody>
              {sistemas.map(([id, nombre]) => {
                const registro = registros[id] || registroVacio;
                const normal = registro.estados.length === 1 && registro.estados[0] === "Estable";
                const estadosAnteriores = registro.estados.filter((estado) => estado !== "Estable");
                return (
                  <tr key={id}>
                    <th scope="row">{nombre}</th>
                    <td className="revision-tabla-normal">
                      <input type="checkbox" aria-label={"Examen normal: " + nombre} checked={normal} disabled={cerrada}
                        onChange={(evento) => actualizar(id, { ...registro, estados: evento.target.checked ? ["Estable"] : [] })} />
                    </td>
                    <td>
                      {estadosAnteriores.length > 0 && <small className="revision-tabla-estados">{estadosAnteriores.join(", ")}</small>}
                      <textarea rows={1} maxLength={3000} aria-label={"Descripción: " + nombre} value={registro.detalle} disabled={cerrada}
                        onChange={(evento) => actualizar(id, { ...registro, detalle: evento.target.value })} placeholder="Descripción" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {error && (
          <p className="revision-sistema-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </details>
  );
}
