import type { FormEventHandler, ReactNode } from "react";
import Icon, { type IconName } from "../../radius/componentes/Icono";
import "./TriajeEmergenciasView.css";
import "./FormularioSignosVitales.css";

type FechaHora = { fecha: string; hora: string };
type CampoSigno = { id: string; etiqueta: string; unidad?: string; tipo?: string };

function estiloMedicion(etiqueta: string): { icono: IconName; tono: string } {
  const nombre = etiqueta.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/card|presion/.test(nombre)) return { icono: "heartbeat", tono: "indigo" };
  if (/respir|satur|oxigen/.test(nombre)) return { icono: "monitorVitals", tono: "turquesa" };
  if (/glic|temper/.test(nombre)) return { icono: "lab", tono: "ambar" };
  return { icono: "patient", tono: "azul" };
}

export function FormularioSignosVitales({
  campos, fechaHora, valores, observacion, onFechaHora, onValor, onObservacion,
  onSubmit, deshabilitado, estadoCampos, error,
}: {
  campos: readonly CampoSigno[];
  fechaHora: FechaHora;
  valores: Record<string, string>;
  observacion: string;
  onFechaHora: (valor: FechaHora) => void;
  onValor: (id: string, valor: string) => void;
  onObservacion: (valor: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  deshabilitado?: boolean;
  estadoCampos?: ReactNode;
  error?: string;
}) {
  return (
    <form className="em-signos-formulario em-registro-signos em-signos-diseno" onSubmit={onSubmit}>
      <header className="signos-registro-cabecera">
        <span className="signos-registro-emblema"><Icon name="heartbeat" size={27} /></span>
        <div><small>REGISTRO CLÍNICO</small><h4>Registrar signos vitales</h4></div>
        <span className="signos-registro-contador">{campos.length} parámetros</span>
      </header>
      <div className="em-signos-fecha-hora">
        <label>
          Fecha de la medición
          <input type="date" required value={fechaHora.fecha} onChange={(e) => onFechaHora({ ...fechaHora, fecha: e.target.value })} />
        </label>
        <label>
          Hora de la medición
          <input type="time" required value={fechaHora.hora} onChange={(e) => onFechaHora({ ...fechaHora, hora: e.target.value })} />
        </label>
      </div>
      <div className="em-form-grid em-signos">
        {campos.map(({ id, etiqueta, unidad, tipo }) => {
          const estilo = estiloMedicion(etiqueta);
          return <label key={id} className="signo-medicion" data-tono={estilo.tono}>
            <span className="signo-medicion-titulo"><i><Icon name={estilo.icono} size={17} /></i>{etiqueta}</span>
            <span className="signo-medicion-entrada">
              <input
                type={tipo === "Texto" ? "text" : "number"}
                step={tipo === "Número entero" ? "1" : "any"}
                value={valores[id] ?? ""}
                onChange={(e) => onValor(id, e.target.value)}
              />
              {unidad && <small>{unidad}</small>}
            </span>
          </label>;
        })}
        {estadoCampos}
      </div>
      <label className="signos-registro-observacion">
        Observación o motivo de medición no disponible
        <textarea value={observacion} maxLength={1000} placeholder="Añade una observación sobre la medición…" onChange={(e) => onObservacion(e.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="em-acciones">
        <button type="submit" className="em-primario" disabled={deshabilitado}><Icon name="check" size={18} /> Guardar signos vitales</button>
      </div>
    </form>
  );
}
