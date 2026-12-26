import { useState } from "react";
import type { ParametroLaboratorio, TipoLaboratorio } from "./catalogoLaboratorio";
import { evaluarFormula, type FormulaLaboratorio } from "./formulasLaboratorio";

export function EditorFormulaLaboratorio({parametro, estudio, catalogo, onCambio}: {
  parametro: ParametroLaboratorio;
  estudio: TipoLaboratorio;
  catalogo: TipoLaboratorio[];
  onCambio: (formula: FormulaLaboratorio | undefined) => void;
}) {
  const formula = parametro.formula;
  const fuentes = [estudio, ...catalogo.filter(t => t.id !== estudio.id)].flatMap(t => t.parametros
    .filter(p => p.tipo === "numero" && !(t.id === estudio.id && p.id === parametro.id))
    .map(p => ({estudio: t, parametro: p})));
  const operaciones = [
    {nombre: "Dividir un resultado por un número", expresion: "A / 2"},
    {nombre: "Multiplicar un resultado por un número", expresion: "A * 2"},
    {nombre: "Sumar dos resultados", expresion: "A + B"},
    {nombre: "Restar dos resultados", expresion: "A - B"},
    {nombre: "Multiplicar dos resultados", expresion: "A * B"},
    {nombre: "Dividir dos resultados", expresion: "A / B"},
    {nombre: "Promedio de dos resultados", expresion: "(A + B) / 2"},
  ];
  const constante = formula?.expresion.match(/^A ([/*]) (\d+(?:\.\d*)?|\.\d+)$/);
  const operacionInicial = constante ? (constante[1] === "/" ? "A / 2" : "A * 2") : operaciones.find(o => o.expresion === formula?.expresion)?.expresion || "personalizada";
  const [operacion, setOperacion] = useState(operacionInicial);
  const [numero, setNumero] = useState(constante?.[2] || "2");
  const esConstante = operacion === "A / 2" || operacion === "A * 2";
  const operadorConstante = operacion === "A / 2" ? "/" : "*";
  function cambiarExpresion(valor: string) {
    if (!formula) return;
    const expresion = valor.toUpperCase();
    const variables = [...new Set(expresion.match(/[A-Z][A-Z0-9]*/g) || [])];
    onCambio({...formula, expresion, fuentes: variables.map(variable => formula.fuentes.find(f => f.variable === variable) || {variable, estudioId: "", parametroId: "", unidad: ""}),
      limite: formula.limite && variables.includes(formula.limite.variable) ? formula.limite : undefined});
  }
  let error = "";
  if (formula) {
    try { evaluarFormula(formula.expresion); } catch (e) { error = (e as Error).message; }
  }
  return <div className="lab-config-referencia lab-config-formula">
    <label>¿Cómo se obtiene este resultado?
      <select value={formula ? "calculado" : "manual"} onChange={e => { setOperacion("A / 2"); setNumero("2"); onCambio(e.target.value === "manual" ? undefined : {expresion: "A / 2", fuentes: [{variable: "A", estudioId: "", parametroId: "", unidad: ""}], decimales: 2}); }}>
        <option value="manual">Lo escribe el personal</option>
        <option value="calculado">Se calcula automáticamente</option>
      </select>
    </label>
    {formula && <>
      <label>1. Elige la operación
        <select value={operacion} onChange={e => { setOperacion(e.target.value); setNumero("2"); cambiarExpresion(e.target.value === "personalizada" ? "A + B + C" : e.target.value); }}>
          {operaciones.map(o => <option key={o.expresion} value={o.expresion}>{o.nombre}</option>)}
          <option value="personalizada">Otra fórmula (tres o más resultados)</option>
        </select>
      </label>
      {esConstante && <label>Número por el que {operadorConstante === "/" ? "dividir" : "multiplicar"}
        <input type="number" step="any" required value={numero} onChange={e => { setNumero(e.target.value); cambiarExpresion("A " + operadorConstante + " " + e.target.value); }} />
      </label>}
      {operacion === "personalizada" && <label>Escribe la fórmula
        <input required maxLength={300} value={formula.expresion} onChange={e => cambiarExpresion(e.target.value)} placeholder="Ej. (A + B + C) / 3" />
        <small>Usa A, B, C para los resultados y +, -, *, / para operar.</small>
      </label>}
      <p className="lab-config-ayuda">2. Selecciona los resultados que se usarán en el cálculo.</p>
      {formula.fuentes.map(f => <label key={f.variable}>{f.variable}: resultado que se usará
        <select required value={f.estudioId ? JSON.stringify([f.estudioId, f.parametroId]) : ""} onChange={e => {
          const origen = fuentes.find(o => JSON.stringify([o.estudio.id, o.parametro.id]) === e.target.value);
          onCambio({...formula, fuentes: formula.fuentes.map(actual => actual.variable !== f.variable ? actual : {variable: f.variable, estudioId: origen?.estudio.id || "", parametroId: origen?.parametro.id || "", unidad: origen?.parametro.unidad || ""})});
        }}>
          <option value="">Selecciona un análisis</option>
          {fuentes.map(o => <option key={o.estudio.id + ":" + o.parametro.id} value={JSON.stringify([o.estudio.id, o.parametro.id])}>{o.estudio.nombre || "Este examen"} → {o.parametro.nombre || "Análisis sin nombre"}{o.parametro.unidad ? " (" + o.parametro.unidad + ")" : ""}</option>)}
        </select>
      </label>)}
      <p className="lab-formula-resumen"><strong>Cálculo:</strong> <code>{formula.expresion}</code></p>
      <details className="lab-opciones-avanzadas" open={formula.limite ? true : undefined}>
        <summary>Decimales y límites (opcional)</summary>
        <label>Decimales del resultado
          <select value={formula.decimales} onChange={e => onCambio({...formula, decimales: Number(e.target.value)})}>
            {[0,1,2,3,4,5,6].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label>No calcular si este resultado alcanza el límite
          <select value={formula.limite?.variable || ""} onChange={e => onCambio({...formula, limite: e.target.value ? {variable: e.target.value, maximoExclusivo: NaN} : undefined})}>
            <option value="">Sin límite adicional</option>
            {formula.fuentes.map(f => <option key={f.variable} value={f.variable}>{f.variable}</option>)}
          </select>
        </label>
        {formula.limite && <label>Límite del resultado
          <input type="number" step="any" required value={Number.isFinite(formula.limite.maximoExclusivo) ? formula.limite.maximoExclusivo : ""} onChange={e => onCambio({...formula, limite: {variable: formula.limite!.variable, maximoExclusivo: e.target.value === "" ? NaN : Number(e.target.value)}})} />
        </label>}
      </details>
      {error && <p className="lab-error" role="status">{error}</p>}
      <p className="lab-config-ayuda">Se calcula al cargar los resultados de la misma solicitud.</p>
    </>}
  </div>;
}
