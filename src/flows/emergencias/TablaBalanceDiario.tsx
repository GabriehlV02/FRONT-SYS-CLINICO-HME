import { useState, type ReactNode } from "react";
import "./TablaBalanceDiario.css";
import { descripcionTurno, registrosDelTurno, turnoDeRegistro } from "../../utils/turnosEnfermeria";

type RegistroBalanceTabla = { tipo: "ingreso" | "egreso"; volumen: number; detalle: string; fecha: string; hora: string; anotacion?: string | null };
const normalizar = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();

export function TablaBalancePaginada({ registros, turnoSeleccionado, onTurnoChange }: { registros: RegistroBalanceTabla[]; turnoSeleccionado?: string; onTurnoChange?: (turno: string) => void }) {
  const turnos = [...new Set([...registros.map(turnoDeRegistro), ...(turnoSeleccionado ? [turnoSeleccionado] : [])])].sort();
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const turno = turnoSeleccionado || (seleccion && turnos.includes(seleccion) ? seleccion : turnos[turnos.length - 1]);
  const indice = turnos.indexOf(turno);
  const elegir = (valor: string) => { setSeleccion(valor); onTurnoChange?.(valor); };
  if (!turno) return <p className="em-balance-tabla-vacia">Aún no hay ingresos ni egresos registrados.</p>;
  return <div className="em-balance-tabla-dias">
    <nav className="balance-paginacion" aria-label="Navegar entre turnos del balance hídrico">
      <label>Turno del balance<select value={turno} onChange={(evento) => elegir(evento.target.value)}>{turnos.map((item) => <option key={item} value={item}>{descripcionTurno(item)}</option>)}</select></label>
      <div><button type="button" disabled={indice <= 0} onClick={() => elegir(turnos[indice - 1])}>‹ Anterior</button><span aria-live="polite">Turno {indice + 1} de {turnos.length}</span><button type="button" disabled={indice >= turnos.length - 1} onClick={() => elegir(turnos[indice + 1])}>Siguiente ›</button></div>
    </nav>
    <TablaBalanceDiario fecha={turno.slice(0, 10)} turno={turno} registros={registrosDelTurno(registros, turno)} />
  </div>;
}

const categoriasBalanceIngreso = [
  { id: "suero", etiqueta: "Suero" },
  { id: "sangre", etiqueta: "Sangre" },
  { id: "plasma", etiqueta: "Plasma" },
  { id: "viaOral", etiqueta: "Vía oral" },
  { id: "otros", etiqueta: "Otros" },
] as const;
const categoriasBalanceEgreso = [
  { id: "orina", etiqueta: "Orina" },
  { id: "vomito", etiqueta: "Vómito" },
  { id: "deposicion", etiqueta: "Deposición líquida" },
  { id: "drenajes", etiqueta: "Otros drenajes" },
] as const;
function categoriaBalance(registro: RegistroBalanceTabla) {
  const detalle = normalizar(registro.detalle.split(":")[0]).replace(/[^a-z0-9]/g, "");
  if (registro.tipo === "ingreso") {
    if (detalle.includes("sangre")) return "sangre";
    if (detalle.includes("plasma")) return "plasma";
    if (detalle.includes("oral")) return "viaOral";
    if (detalle.includes("suero") || detalle.includes("solucion") || detalle.includes("venoclisis")) return "suero";
    return "otros";
  }
  if (detalle.includes("orina") || detalle.includes("diuresis")) return "orina";
  if (detalle.includes("vomito")) return "vomito";
  if (detalle.includes("deposicion") || detalle.includes("liquida") || detalle.includes("fecal")) return "deposicion";
  return "drenajes";
}
function CeldaVolumenBalance({ registros }: { registros: RegistroBalanceTabla[] }) {
  if (!registros.length) return <span className="em-balance-celda-vacia">—</span>;
  const total = registros.reduce((suma, registro) => suma + registro.volumen, 0);
  const detalle = registros.map((registro) => registro.detalle + ": " + registro.volumen.toLocaleString("es-BO") + " ml").join("; ");
  return <span title={detalle}>{total.toLocaleString("es-BO")} ml</span>;
}
export function TablaBalanceDiario({ fecha, registros: originales, turno = `${fecha}T07:30` }: { fecha: string; registros: RegistroBalanceTabla[]; turno?: string }) {
  const registros = registrosDelTurno(originales, turno);
  const inicioMinutos = turno.endsWith("07:30") ? 450 : 1170;
  const posicionHora = (registro: RegistroBalanceTabla) => Math.floor(((Number(registro.hora.slice(0, 2)) * 60 + Number(registro.hora.slice(3, 5)) - inicioMinutos + 1440) % 1440) / 60);
  const horaVisible = (indice: number) => `${String(Math.floor(((inicioMinutos + indice * 60) % 1440) / 60)).padStart(2, "0")}:30`;
  const fechaLegible = new Date(fecha + "T12:00:00").toLocaleDateString("es-BO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const registrosHora = (hora: number, tipo?: "ingreso" | "egreso", categoria?: string) => registros.filter((registro) =>
    posicionHora(registro) === hora && (!tipo || registro.tipo === tipo) && (!categoria || categoriaBalance(registro) === categoria),
  );
  const registrosBloque = (inicio: number, fin: number, tipo?: "ingreso" | "egreso", categoria?: string) => registros.filter((registro) => {
    const hora = posicionHora(registro);
    return hora >= inicio && hora <= fin && (!tipo || registro.tipo === tipo) && (!categoria || categoriaBalance(registro) === categoria);
  });
  const totalVolumen = (items: RegistroBalanceTabla[]) => items.reduce((suma, registro) => suma + registro.volumen, 0);
  return (
    <section className="em-balance-dia">
      <header><h5>{fechaLegible}</h5><span>{registros.length} {registros.length === 1 ? "movimiento" : "movimientos"}</span></header>
      <div className="em-balance-dia-tabla-scroll">
        <table className="em-balance-tabla em-balance-tabla-horaria">
          <thead>
            <tr><th rowSpan={2} scope="col">Hora</th><th colSpan={6} scope="colgroup" className="balance-grupo-ingresos"><span className="balance-grupo-simbolo" aria-hidden="true">+</span> Ingresos</th><th colSpan={5} scope="colgroup" className="balance-grupo-egresos"><span className="balance-grupo-simbolo" aria-hidden="true">−</span> Egresos</th></tr>
            <tr>{categoriasBalanceIngreso.map((categoria) => <th scope="col" key={categoria.id}>{categoria.etiqueta}</th>)}<th scope="col">Total</th>{categoriasBalanceEgreso.map((categoria) => <th scope="col" key={categoria.id}>{categoria.etiqueta}</th>)}<th scope="col">Total</th></tr>
          </thead>
          <tbody>{Array.from({ length: 12 }, (_, hora) => {
            const ingresosHora = registrosHora(hora, "ingreso");
            const egresosHora = registrosHora(hora, "egreso");
            const celdas = [
              ...categoriasBalanceIngreso.map((categoria) => <td key={"in-" + categoria.id}><CeldaVolumenBalance registros={registrosHora(hora, "ingreso", categoria.id)} /></td>),
              <td className="em-balance-total-hora ingreso" key="in-total"><CeldaVolumenBalance registros={ingresosHora} /></td>,
              ...categoriasBalanceEgreso.map((categoria) => <td key={"out-" + categoria.id}><CeldaVolumenBalance registros={registrosHora(hora, "egreso", categoria.id)} /></td>),
              <td className="em-balance-total-hora egreso" key="out-total"><CeldaVolumenBalance registros={egresosHora} /></td>,
            ];
            const filas: ReactNode[] = ingresosHora.length || egresosHora.length
              ? [<tr key={"hora-" + hora}><th scope="row" className="em-balance-hora"><span>{horaVisible(hora)}</span><small className="em-balance-bloque-horas">a {horaVisible(hora + 1)}</small></th>{celdas}</tr>]
              : [];
            if (hora % 6 === 5 && registrosBloque(hora - 5, hora).length) {
              const inicio = hora - 5;
              const sumas = [
                ...categoriasBalanceIngreso.map((categoria) => totalVolumen(registrosBloque(inicio, hora, "ingreso", categoria.id))),
                totalVolumen(registrosBloque(inicio, hora, "ingreso")),
                ...categoriasBalanceEgreso.map((categoria) => totalVolumen(registrosBloque(inicio, hora, "egreso", categoria.id))),
                totalVolumen(registrosBloque(inicio, hora, "egreso")),
              ];
              filas.push(<tr className="em-balance-subtotal-6h" key={"subtotal-" + hora}><th scope="row"><span>Subtotal 6 h</span><small className="em-balance-bloque-horas">{String(inicio).padStart(2, "0")}:00–{String(hora).padStart(2, "0")}:59</small></th>{sumas.map((suma, indice) => <td key={indice}>{suma ? suma.toLocaleString("es-BO") + " ml" : "—"}</td>)}</tr>);
            }
            return filas;
          })}</tbody>
          <tfoot><tr className="em-balance-total-turno"><th scope="row">Total turno<br />12 horas</th>{[
            ...categoriasBalanceIngreso.map(categoria => totalVolumen(registros.filter(registro => registro.tipo === "ingreso" && categoriaBalance(registro) === categoria.id))),
            totalVolumen(registros.filter(registro => registro.tipo === "ingreso")),
            ...categoriasBalanceEgreso.map(categoria => totalVolumen(registros.filter(registro => registro.tipo === "egreso" && categoriaBalance(registro) === categoria.id))),
            totalVolumen(registros.filter(registro => registro.tipo === "egreso")),
          ].map((total, indice) => <td key={indice}>{total.toLocaleString("es-BO")} ml</td>)}</tr></tfoot>
        </table>
      </div>
    </section>
  );
}
