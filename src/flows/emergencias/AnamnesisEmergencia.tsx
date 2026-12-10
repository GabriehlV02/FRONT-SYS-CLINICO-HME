import { useEffect, useState } from "react";
import { BuscadorDiagnostico } from "../consultorio/BuscadorDiagnostico";
import "./AnamnesisEmergencia.css";
import { apiEmergencias } from "./emergenciasApi";

type Foto = { id: string; nombre: string; url: string };
export default function AnamnesisEmergencia({
  cuentaId,
  cerrada,
  inicial = "",
}: {
  cuentaId: string;
  cerrada: boolean;
  inicial?: string;
}) {
  const clave = `anamnesis-borrador-${cuentaId}`;
  const [datos, setDatos] = useState<{
    relato: string;
    fotos: Foto[];
    impresion?: string;
  }>(() => {
    try {
      return (
        JSON.parse(sessionStorage.getItem(clave) || "null") || {
          relato: inicial,
          fotos: [],
        }
      );
    } catch {
      return { relato: inicial, fotos: [] };
    }
  });
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [cargaInicial, setCargaInicial] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  useEffect(() => {
    let vigente = true;
    void apiEmergencias<{ anamnesis: typeof datos | null }>(`/${cuentaId}/documentacion`).then((respuesta) => {
      if (!vigente) return;
      if (sessionStorage.getItem(clave)) { setAviso("Hay un borrador en esta pestaña. Guarda para registrarlo en la atención."); return; }
      if (respuesta.anamnesis) setDatos(respuesta.anamnesis);
    }).catch(() => { if (vigente) { setErrorCarga(true); setAviso("No se pudo cargar la anamnesis guardada. Actualiza la página antes de editar."); } })
      .finally(() => { if (vigente) setCargaInicial(false); });
    return () => { vigente = false; };
  }, [cuentaId, clave]);
  async function guardarDocumentacion() {
    setGuardando(true);
    try {
      await apiEmergencias(`/${cuentaId}/documentacion`, { seccion: "anamnesis", datos });
      sessionStorage.removeItem(clave);
      setAviso("Anamnesis guardada en la atención.");
    } catch (error) { setAviso(error instanceof Error ? error.message : "No se pudo guardar la anamnesis."); }
    finally { setGuardando(false); }
  }
  function actualizar(nuevo: typeof datos) {
    setDatos(nuevo);
    try {
      sessionStorage.setItem(clave, JSON.stringify(nuevo));
      setAviso("Borrador guardado en esta pestaña.");
    } catch {
      setAviso(
        "No se pudo guardar el borrador: almacenamiento lleno. Reduce los adjuntos antes de salir.",
      );
    }
  }
  return (
    <details
      open
      className="em-panel em-anamnesis em-panel-plegable"
    >
      <summary className="em-panel-titulo">
        <h3 id="em-anamnesis-titulo">Anamnesis · Relato cronológico</h3>
      </summary>
      <div className="anamnesis-edicion">
        <div className="anamnesis-texto">
          <textarea
            id="anamnesis-relato"
            aria-label="Relato del paciente o acompañante"
            rows={7}
            maxLength={20000}
            style={{
              width: "100%",
              boxSizing: "border-box",
              resize: "vertical",
            }}
            value={datos.relato}
            disabled={cerrada || guardando || cargaInicial || errorCarga}
            onChange={(e) => actualizar({ ...datos, relato: e.target.value })}
            placeholder="Registra el motivo de consulta, qué ocurrió, cómo y por qué llegó a emergencias, y quién proporciona el relato (paciente, familiar, bomberos u otra persona)."
          />
          <fieldset className="anamnesis-diagnostico-ingreso" disabled={cerrada || guardando || cargaInicial || errorCarga}>
            <legend>Diagnóstico de ingreso</legend>
            {!cargaInicial && <BuscadorDiagnostico
              key={cuentaId + (datos.impresion || '')}
              valor={datos.impresion || ''}
              onSeleccionar={valor => actualizar({ ...datos, impresion: valor })}
            />}
          </fieldset>
        </div>
      </div>
      {!cerrada && <button type="button" className="em-primario" disabled={guardando || cargaInicial || errorCarga} onClick={() => void guardarDocumentacion()}>{guardando ? "Guardando…" : "Guardar anamnesis"}</button>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {datos.fotos.map((foto) => (
          <figure key={foto.id} style={{ margin: "12px 0", maxWidth: 200 }}>
            <a href={foto.url} target="_blank" rel="noreferrer">
              <img
                src={foto.url}
                alt={foto.nombre}
                style={{
                  width: 160,
                  height: 120,
                  objectFit: "cover",
                  borderRadius: 8,
                }}
              />
            </a>
            <figcaption style={{ overflowWrap: "anywhere" }}>
              {foto.nombre}
            </figcaption>
            {!cerrada && (
              <button
                type="button"
                disabled={guardando || cargaInicial || errorCarga}
                onClick={() =>
                  actualizar({
                    ...datos,
                    fotos: datos.fotos.filter((f) => f.id !== foto.id),
                  })
                }
              >
                Quitar imagen
              </button>
            )}
          </figure>
        ))}
      </div>
      <p className="anamnesis-estado" role="status">
        {aviso}
      </p>
    </details>
  );
}
