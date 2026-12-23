import { useState } from "react";
import { EntradaEstatura } from "../triaje/EntradaEstatura";
import { esCampoEstatura, type EstaturaRegistrada } from "../triaje/estaturaCm";
import { compararReferencia } from "../triaje/camposSignosVitales";
import type { RangoReferencia } from "../triaje/rangosReferencia";
import type { FormEventHandler, ReactNode } from "react";
import Icon, { type IconName } from "../../radius/componentes/Icono";
import "./TriajeEmergenciasView.css";
import "./FormularioSignosVitales.css";

type FechaHora = { fecha: string; hora: string };
type CampoSigno = { id: string; etiqueta: string; unidad?: string; tipo?: string; rango?: RangoReferencia | null };

function estiloMedicion(etiqueta: string): { icono: IconName; tono: string } {
  const nombre = etiqueta.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/card|presion/.test(nombre)) return { icono: "heartbeat", tono: "indigo" };
  if (/respir|satur|oxigen/.test(nombre)) return { icono: "monitorVitals", tono: "turquesa" };
  if (/glic|temper/.test(nombre)) return { icono: "lab", tono: "ambar" };
  return { icono: "patient", tono: "azul" };
}

export function FormularioSignosVitales({
  campos, fechaHora, valores, observacion, onFechaHora, onValor, onObservacion,
  onSubmit, deshabilitado, estadoCampos, error, edad, estaturaRegistrada,
}: {
  edad?: number | null;
  estaturaRegistrada?: EstaturaRegistrada | null;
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
      <div className="em-form-grid em-signos signos-tarjetas">
        {campos.filter(campo => !estaturaRegistrada || !esCampoEstatura(campo)).map(campo => (
          <TarjetaSigno key={campo.id} {...campo} edad={edad} valor={valores[campo.id]}>
            {campo.id === "estatura" && campo.unidad?.trim().toLowerCase() === "cm" ? (
              <EntradaEstatura valor={valores[campo.id] ?? ""} onValor={cm => onValor(campo.id, cm)} />
            ) : <input type={campo.tipo === "Texto" ? "text" : "number"}
              step={campo.tipo === "Número entero" ? 1 : "any"}
              value={valores[campo.id] ?? ""}
              onChange={e => onValor(campo.id, e.target.value)} />}
          </TarjetaSigno>
        ))}
      </div>
      {estaturaRegistrada && <p className="em-estatura-registrada"><strong>Estatura registrada: {estaturaRegistrada.valor} {estaturaRegistrada.unidad}</strong><span>Se reutiliza entre los 18 y 60 años. Medida el {new Date(estaturaRegistrada.fecha).toLocaleDateString("es-BO", { timeZone: "America/La_Paz" })}.</span></p>}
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

export function TarjetaSigno({ etiqueta, unidad, children, detalle, valor, htmlFor, rango, edad = null, estadoReferencia }: {
  rango?: RangoReferencia | null; edad?: number | null; estadoReferencia?: "alto" | "bajo" | null;
  etiqueta: string; unidad?: string; children?: ReactNode; detalle?: ReactNode; valor?: string; htmlFor?: string;
}) {
  const [entradaLocal, setEntradaLocal] = useState("");
  const estado = estadoReferencia === undefined ? compararReferencia(valor ?? entradaLocal, rango, edad) : estadoReferencia;
  const aviso = estado && <small className="signo-medicion-aviso">{estado === "alto" ? "Sobre la referencia" : "Bajo la referencia"}</small>;
  const estilo = estiloMedicion(etiqueta);
  const titulo = <><i aria-hidden="true"><Icon name={estilo.icono} size={17} /></i>{etiqueta}</>;
  const entrada = <span className="signo-medicion-entrada">
    {children ?? <strong className="signo-medicion-valor">{valor || "Sin registro"}</strong>}
    {unidad && <small>{unidad}</small>}
  </span>;
  if (htmlFor || !children) return <div className="signo-medicion" data-tono={estilo.tono} data-referencia={estado ?? undefined} onInput={e => { if (e.target instanceof HTMLInputElement) setEntradaLocal(e.target.value); }}>
    {htmlFor ? <label className="signo-medicion-titulo" htmlFor={htmlFor}>{titulo}</label> : <span className="signo-medicion-titulo">{titulo}</span>}
    {entrada}{estadoReferencia === undefined && aviso}{detalle}
  </div>;
  return <label className="signo-medicion" data-tono={estilo.tono}>
    <span className="signo-medicion-titulo">{titulo}</span>{entrada}{aviso}
  </label>;
}
