import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Icon, { type IconName } from "../../../radius/componentes/Icono";
import "./SelectorMetodoPago.css";

const metodos: { nombre: string; detalle: string; icono: IconName; color: string }[] = [
  { nombre: "Efectivo", detalle: "Billetes y monedas", icono: "cash", color: "verde" },
  { nombre: "QR", detalle: "Pago con código QR", icono: "monitorVitals", color: "violeta" },
  { nombre: "Tarjeta", detalle: "Débito o crédito", icono: "asset", color: "azul" },
  { nombre: "Transferencia", detalle: "Transferencia bancaria", icono: "arrowRight", color: "turquesa" },
];

export function SelectorMetodoPago({ valor, onChange }: { valor: string; onChange: (valor: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);
  const opciones = useRef<(HTMLButtonElement | null)[]>([]);
  const listaId = useId();
  const seleccionado = Math.max(0, metodos.findIndex(metodo => metodo.nombre === valor));
  const actual = metodos[seleccionado];

  useEffect(() => {
    if (!abierto) return;
    opciones.current[seleccionado]?.focus();
    const cerrarFuera = (evento: PointerEvent) => {
      if (!contenedor.current?.contains(evento.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", cerrarFuera);
    return () => document.removeEventListener("pointerdown", cerrarFuera);
  }, [abierto, seleccionado]);

  const navegar = (evento: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    const destinos: Record<string, number> = { ArrowDown: (indice + 1) % metodos.length, ArrowUp: (indice + metodos.length - 1) % metodos.length, Home: 0, End: metodos.length - 1 };
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault(); evento.currentTarget.click();
    } else if (evento.key === "Escape") {
      evento.preventDefault(); evento.stopPropagation(); setAbierto(false); disparador.current?.focus();
    } else if (evento.key in destinos) {
      evento.preventDefault(); opciones.current[destinos[evento.key]]?.focus();
    } else if (evento.key.length === 1 && /\p{L}/u.test(evento.key)) {
      const destino = metodos.findIndex(metodo => metodo.nombre.toLocaleLowerCase("es").startsWith(evento.key.toLocaleLowerCase("es")));
      if (destino >= 0) { evento.preventDefault(); opciones.current[destino]?.focus(); }
    }
  };

  return <div ref={contenedor} className="selector-metodo-pago" onBlur={evento => {
    if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) setAbierto(false);
  }}>
    <button ref={disparador} type="button" className="metodo-pago-disparador" aria-label={`Método de pago: ${valor}`} aria-haspopup="listbox" aria-expanded={abierto} aria-controls={abierto ? listaId : undefined} onClick={() => setAbierto(anterior => !anterior)} onKeyDown={evento => {
      if (evento.key === "ArrowDown" || evento.key === "ArrowUp") { evento.preventDefault(); setAbierto(true); }
    }}>
      <span className={`metodo-pago-icono ${actual.color}`}><Icon name={actual.icono} size={17} /></span>
      <span>{valor}</span><Icon name="chevronDown" size={15} />
    </button>
    {abierto && <div id={listaId} className="metodo-pago-opciones" role="listbox" aria-label="Métodos de pago">
      {metodos.map((metodo, indice) => <button ref={elemento => { opciones.current[indice] = elemento; }} key={metodo.nombre} type="button" role="option" aria-selected={valor === metodo.nombre} tabIndex={-1} onKeyDown={evento => navegar(evento, indice)} onClick={() => {
        onChange(metodo.nombre); setAbierto(false); disparador.current?.focus();
      }}>
        <span className={`metodo-pago-icono ${metodo.color}`}><Icon name={metodo.icono} size={19} /></span>
        <span className="metodo-pago-descripcion"><strong>{metodo.nombre}</strong><small>{metodo.detalle}</small></span>
        {valor === metodo.nombre && <span className="metodo-pago-elegido"><Icon name="check" size={16} /></span>}
      </button>)}
    </div>}
  </div>;
}
