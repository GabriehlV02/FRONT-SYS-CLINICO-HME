import { useEffect, useMemo, useState, type FormEvent } from "react";
import Icon from "../../radius/componentes/Icono";
import { TablaBalancePaginada } from "../emergencias/TablaBalanceDiario";
import { guardarRegistroBalanceInternacion, leerBalanceInternacion, type RegistroBalanceInternacion } from "./registroInternaciones";
import "./BalanceEmergenciasCompartido.css";

const fechaHoraActual = () => {
  const ahora = new Date();
  return {
    fecha: `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`,
    hora: `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`,
  };
};

export function useBalanceInternacion(pacienteId: string) {
  const [revision, actualizar] = useState(0);
  useEffect(() => {
    function sincronizar(evento: StorageEvent) {
      if (!evento.key || evento.key === "hme:internacion:balance-hidrico:v1") actualizar(v => v + 1);
    }
    window.addEventListener("storage", sincronizar);
    return () => window.removeEventListener("storage", sincronizar);
  }, []);
  const balance = useMemo(() => leerBalanceInternacion(pacienteId), [pacienteId, revision]);
  return { balance, refrescar: () => actualizar(v => v + 1) };
}

export function BalanceMedicoInternacion({ pacienteId }: { pacienteId: string }) {
  const datos = useBalanceInternacion(pacienteId);
  return <BalanceInternacion pacienteId={pacienteId} {...datos} />;
}

export function BalanceInternacion({ pacienteId, balance, refrescar, turnoSeleccionado, onTurnoChange }: {
  pacienteId: string;
  balance: RegistroBalanceInternacion[];
  refrescar: () => void;
  turnoSeleccionado?: string;
  onTurnoChange?: (turno: string) => void;
}) {
  const [vistaBalance, setVistaBalance] = useState<"tabla" | "grafica">("tabla");
  const [formBalance, setFormBalance] = useState({ tipo: "ingreso" as "ingreso" | "egreso", volumen: "", detalle: "", detalleOtro: "", anotacion: "", ...fechaHoraActual() });
  const [errorBalance, setErrorBalance] = useState("");

  function registrarBalance(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!formBalance.detalle || ((formBalance.detalle === "Otros" || formBalance.detalle === "Otros drenajes") && !formBalance.detalleOtro.trim())) {
      setErrorBalance("Selecciona el detalle y especifica el tipo de líquido cuando corresponda.");
      return;
    }
    try {
      guardarRegistroBalanceInternacion(pacienteId, {
        tipo: formBalance.tipo,
        volumen: Number(formBalance.volumen),
        detalle: formBalance.detalle + ((formBalance.detalle === "Otros" || formBalance.detalle === "Otros drenajes") ? `: ${formBalance.detalleOtro.trim()}` : ""),
        anotacion: formBalance.anotacion.trim(),
        fecha: formBalance.fecha,
        hora: formBalance.hora,
      });
      refrescar();
      setFormBalance((actual) => ({ ...actual, volumen: "", detalle: "", detalleOtro: "", anotacion: "", ...fechaHoraActual() }));
      setErrorBalance("");
    } catch (error) {
      setErrorBalance((error as Error).message || "No se pudo guardar el balance hídrico.");
    }
  }

  const totalIngresos = balance.filter((registro) => registro.tipo === "ingreso").reduce((total, registro) => total + registro.volumen, 0);
  const totalEgresos = balance.filter((registro) => registro.tipo === "egreso").reduce((total, registro) => total + registro.volumen, 0);
  const balanceAcumulado = totalIngresos - totalEgresos;
  let acumuladoTemporal = 0;
  const puntosBalance = balance.map((registro, indice) => {
    acumuladoTemporal += registro.tipo === "ingreso" ? registro.volumen : -registro.volumen;
    return { ...registro, acumulado: acumuladoTemporal, indice };
  });

  return (
    <section className="em-panel em-balance-emergencias" aria-label="Balance hídrico">
      <header className="em-balance-emergencias-cabecera">
        <div>
          <span>CONTROL DE LÍQUIDOS</span>
          <h3>Balance hídrico</h3>
        </div>
        <b>{balance.length} {balance.length === 1 ? "registro" : "registros"}</b>
      </header>
      <div className="em-balance-emergencias-cuerpo">
      <div className="em-balance-emergencias-visualizacion">
      <div className="em-balance-emergencias-vistas">
        <h4>Ingresos y egresos</h4>
        <div role="group" aria-label="Vista del balance hídrico">
          <button type="button" className={vistaBalance === "tabla" ? "activo" : ""} aria-pressed={vistaBalance === "tabla"} onClick={() => setVistaBalance("tabla")}>Tabla</button>
          <button type="button" className={vistaBalance === "grafica" ? "activo" : ""} aria-pressed={vistaBalance === "grafica"} onClick={() => setVistaBalance("grafica")}>Gráfica</button>
        </div>
      </div>
      <div className="em-balance-emergencias-resumen">
        <article><small>Ingresos</small><strong>{totalIngresos.toLocaleString("es-BO")} ml</strong></article>
        <article><small>Egresos</small><strong>{totalEgresos.toLocaleString("es-BO")} ml</strong></article>
        <article className={balanceAcumulado < 0 ? "negativo" : "positivo"}><small>Balance acumulado</small><strong>{balanceAcumulado > 0 ? "+ " : ""}{balanceAcumulado.toLocaleString("es-BO")} ml</strong></article>
      </div>
      {vistaBalance === "tabla" ? <TablaBalancePaginada key={pacienteId} registros={balance} turnoSeleccionado={turnoSeleccionado} onTurnoChange={onTurnoChange} /> : <>
      <section className="em-balance-emergencias-grafica" aria-label="Gráfica de ingresos y egresos">
        <h4>Ingresos y egresos por movimiento</h4>
        {puntosBalance.length ? (() => {
          const tope = Math.max(...puntosBalance.map((punto) => punto.volumen), 100);
          const escala = tope * 1.18;
          const yCero = 128;
          const alturaMaxima = 92;
          const anchoDisponible = 742;
          const anchoGrupo = anchoDisponible / puntosBalance.length;
          const anchoBarra = Math.min(54, Math.max(16, anchoGrupo * 0.58));
          const guias = [0, 0.5, 1].map((fraccion) => ({ y: yCero - fraccion * alturaMaxima, valor: escala * fraccion }));
          return <><div className="em-balance-emergencias-leyenda"><span><i className="ingreso" /> Ingreso</span><span><i className="egreso" /> Egreso</span><small>{puntosBalance.length} movimientos · balance neto {balanceAcumulado > 0 ? "+" : ""}{balanceAcumulado.toLocaleString("es-BO")} ml</small></div><svg viewBox="0 0 800 250" role="img" aria-label="Gráfica de columnas de ingresos y egresos en mililitros; escala ajustada al mayor movimiento"><path d={guias.map((guia) => `M58 ${guia.y}H780`).join(" ")} /><path className="em-balance-emergencias-cero" d={`M58 ${yCero}H780`} />{guias.map((guia, indice) => <text className="em-balance-emergencias-eje" key={`eje-${indice}`} x="50" y={guia.y + 4}>{Math.round(guia.valor).toLocaleString("es-BO")}</text>)}{puntosBalance.map((punto, indice) => {
            const centro = 58 + anchoGrupo * (indice + 0.5);
            const altura = Math.max(3, (punto.volumen / escala) * alturaMaxima);
            const ingreso = punto.tipo === "ingreso";
            const y = ingreso ? yCero - altura : yCero;
            const etiquetaY = ingreso ? y - 6 : y + altura + 13;
            return <g key={punto.id} className={`em-balance-emergencias-barra ${punto.tipo}`}><rect x={centro - anchoBarra / 2} y={y} width={anchoBarra} height={altura} rx="4"><title>{`${ingreso ? "Ingreso" : "Egreso"}: ${punto.detalle} · ${punto.volumen.toLocaleString("es-BO")} ml · ${punto.fecha} · ${punto.hora}`}</title></rect><text className="em-balance-emergencias-volumen" x={centro} y={etiquetaY} textAnchor="middle">{punto.volumen.toLocaleString("es-BO")}</text><text className="em-balance-emergencias-hora" x={centro} y="215" textAnchor="middle">{punto.hora}</text><text className="em-balance-emergencias-fecha" x={centro} y="234" textAnchor="middle">{new Date(punto.fecha + "T12:00:00").toLocaleDateString("es-BO", { day: "2-digit", month: "2-digit", year: "numeric" })}</text></g>;
          })}</svg></>;
        })() : <><div className="em-balance-emergencias-leyenda"><span><i className="ingreso" /> Ingreso</span><span><i className="egreso" /> Egreso</span><small>Se actualizará con cada movimiento</small></div><svg className="em-balance-emergencias-sin-datos" viewBox="0 0 800 225" role="img" aria-label="Gráfica vacía de ingresos y egresos"><path d="M58 34H780M58 73H780M58 112H780M58 151H780" /><path className="em-balance-emergencias-cero" d="M58 112H780" /><text className="em-balance-emergencias-eje" x="50" y="38">—</text><text className="em-balance-emergencias-eje" x="50" y="77">—</text><text className="em-balance-emergencias-eje" x="50" y="116">0</text><text className="em-balance-emergencias-eje" x="50" y="155">—</text><text x="420" y="111">Registra el primer movimiento para comparar ingresos y egresos</text></svg></>}
      </section>
      {balance.length > 0 && <ol className="em-balance-emergencias-historial">
        {balance.slice().reverse().map((registro) => <li key={registro.id} className={registro.tipo}>
          <span>{registro.tipo === "ingreso" ? "Ingreso" : "Egreso"}</span>
          <div><strong>{registro.detalle}</strong>{registro.anotacion && <small>{registro.anotacion}</small>}</div>
          <b>{registro.tipo === "ingreso" ? "+" : "−"}{registro.volumen.toLocaleString("es-BO")} ml</b>
          <time>{new Date(`${registro.fecha}T12:00:00`).toLocaleDateString("es-BO")} · {registro.hora}</time>
        </li>)}
      </ol>}
      </>}
      </div>
      <form className="em-balance-emergencias-form" onSubmit={registrarBalance}>
        <fieldset className="em-balance-tipo-switch">
          <legend>Tipo de registro</legend>
          <div className="em-balance-tipo-pista" role="group" aria-label="Tipo de movimiento">
            <button type="button" className={formBalance.tipo === "ingreso" ? "activo ingreso" : "ingreso"} aria-pressed={formBalance.tipo === "ingreso"} onClick={() => setFormBalance((actual) => ({ ...actual, tipo: "ingreso", detalle: "", detalleOtro: "" }))}><span aria-hidden="true">＋</span><span><strong>Ingreso</strong><small>Entra líquido</small></span></button>
            <button type="button" className={formBalance.tipo === "egreso" ? "activo egreso" : "egreso"} aria-pressed={formBalance.tipo === "egreso"} onClick={() => setFormBalance((actual) => ({ ...actual, tipo: "egreso", detalle: "", detalleOtro: "" }))}><span aria-hidden="true">−</span><span><strong>Egreso</strong><small>Sale líquido</small></span></button>
          </div>
        </fieldset>
        <label>Volumen (ml)<input type="number" min="1" step="1" placeholder="Ej. 250" value={formBalance.volumen} onChange={(evento) => setFormBalance((actual) => ({ ...actual, volumen: evento.target.value }))} required /></label>
        <label className="em-balance-emergencias-detalle">Detalle
          <select value={formBalance.detalle} onChange={(evento) => setFormBalance((actual) => ({ ...actual, detalle: evento.target.value, detalleOtro: "" }))} required>
            <option value="">Selecciona una opción</option>
            {(formBalance.tipo === "ingreso" ? ["Suero", "Sangre", "Plasma", "Vía oral", "Otros"] : ["Orina", "Vómito", "Deposición líquida", "Otros drenajes"]).map((opcion) => <option key={opcion} value={opcion}>{opcion}</option>)}
          </select>
          {(formBalance.detalle === "Otros" || formBalance.detalle === "Otros drenajes") && <input maxLength={150} placeholder="Especifica el detalle" value={formBalance.detalleOtro} onChange={(evento) => setFormBalance((actual) => ({ ...actual, detalleOtro: evento.target.value }))} required />}
        </label>
        <label className="em-balance-emergencias-anotacion">Anotación clínica<textarea maxLength={1000} rows={2} placeholder="Observación relacionada con este registro" value={formBalance.anotacion} onChange={(evento) => setFormBalance((actual) => ({ ...actual, anotacion: evento.target.value }))} /></label>
        <div className="em-balance-fecha-hora">
          <label>Fecha<input type="date" value={formBalance.fecha} onChange={(evento) => setFormBalance((actual) => ({ ...actual, fecha: evento.target.value }))} required /></label>
          <label>Hora<input type="time" value={formBalance.hora} onChange={(evento) => setFormBalance((actual) => ({ ...actual, hora: evento.target.value }))} required /></label>
        </div>
        {errorBalance && <p role="alert">{errorBalance}</p>}
        <button type="submit"><Icon name="plus" size={16} /> Registrar balance</button>
      </form>

      </div>
    </section>
  );
}
