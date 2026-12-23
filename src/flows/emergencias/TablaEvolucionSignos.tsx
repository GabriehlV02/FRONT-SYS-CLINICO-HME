import { edadPaciente as edadParaReferencia } from "../../radius/vistas/pacientes/pacientesApi";
import { compararReferencia } from "../triaje/camposSignosVitales";
import { esCampoEstatura, type EstaturaRegistrada } from "../triaje/estaturaCm";
import "./FormularioSignosVitales.css";
import "./TriajeEmergenciasView.css";
import { useState } from "react";
import { GraficaSignoVital } from "./GraficaSignoVital";
import type { CampoGrafica } from "./datosGraficaSigno";

type CampoSigno = CampoGrafica;
type Medicion = {
  id: string;
  fecha: string;
  valores: Record<string, string | number | undefined>;
  mediciones?: readonly { id: string; nombre: string; valor?: string | number }[];
  observacion?: string;
};

export function TablaEvolucionSignos({ campos, mediciones, nacimiento, estaturaRegistrada }: {
  estaturaRegistrada?: EstaturaRegistrada | null;
  nacimiento?: string;
  campos: readonly CampoSigno[];
  mediciones: readonly Medicion[];
}) {
  const [signoSeleccionado, setSignoSeleccionado] = useState<CampoSigno | null>(null);
  return (
    <section className="em-signos-evolucion-tabla" aria-label="Tabla de evolución de signos vitales">
      <header>
        <h4>Evolución por hora</h4>
        <span>{mediciones.length} {mediciones.length === 1 ? "medición registrada" : "mediciones registradas"}</span>
      </header>
      {estaturaRegistrada && <p className="em-estatura-registrada"><strong>Estatura: {estaturaRegistrada.valor} {estaturaRegistrada.unidad}</strong><span>Medición de referencia de 18 a 60 años · {new Date(estaturaRegistrada.fecha).toLocaleDateString("es-BO", { timeZone: "America/La_Paz" })}</span></p>}
      {mediciones.length > 0 && campos.length > 0 ? (
        <div className="em-signos-tabla-contenedor" role="region" aria-label="Mediciones por hora" tabIndex={0}>
          <table className="em-signos-tabla em-signos-evolucion-matriz">
            <thead>
              <tr>
                <th scope="col">Signo vital</th>
                {mediciones.map(({ id, fecha }) => {
                  const momento = new Date(fecha);
                  return (
                    <th scope="col" key={id}>
                      <span>{momento.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false })}</span>
                      <small>{momento.toLocaleDateString("es-BO")}</small>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {campos.filter(campo => !estaturaRegistrada || !esCampoEstatura(campo)).map((campo) => (
                <tr key={campo.id}>
                  <th scope="row">
                    <button type="button" className="signo-vital-grafica-trigger" aria-haspopup="dialog" aria-label={`Ver gráfica de ${campo.etiqueta}`} onClick={() => setSignoSeleccionado(campo)}>
                    <span>{campo.etiqueta}</span>
                    {campo.unidad && <small>{campo.unidad}</small>}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3v18h18M6 15l5-5 4 3 6-8" /></svg>
                    </button>
                  </th>
                  {mediciones.map((medicion) => {
                    const detalle = medicion.mediciones?.find((registro) =>
                      registro.id === campo.id || registro.nombre === campo.etiqueta);
                    const valor = detalle?.valor ?? medicion.valores[campo.id];
                    const estado = compararReferencia(String(valor ?? ""), campo.rango, nacimiento ? edadParaReferencia(nacimiento) : null);
                    return <td key={medicion.id} data-referencia={estado ?? undefined}><strong>{valor === undefined || valor === "" ? "—" : valor}</strong>{estado && <small>{estado === "alto" ? "Sobre la referencia" : "Bajo la referencia"}</small>}</td>;
                  })}
                </tr>
              ))}
              {mediciones.some((medicion) => medicion.observacion) && (
                <tr>
                  <th scope="row">Observaciones</th>
                  {mediciones.map(({ id, observacion }) => <td key={id} className="em-signos-observacion">{observacion || "—"}</td>)}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : <p className="em-signos-evolucion-vacia">Aún no hay mediciones de signos vitales para mostrar.</p>}
      {signoSeleccionado && <GraficaSignoVital campo={signoSeleccionado} nacimiento={nacimiento} mediciones={mediciones} cerrar={() => setSignoSeleccionado(null)} />}
    </section>
  );
}
