import { useState } from "react";
import { estaturaCm } from "./estaturaCm";

export function EntradaEstatura({ valor, onValor, id, descripcion }: {
  valor: string;
  onValor: (cm: string) => void;
  id?: string;
  descripcion?: string;
}) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const texto = borrador !== null && estaturaCm(borrador) === valor ? borrador : valor;
  return (
    <input id={id} aria-describedby={descripcion} type="text" inputMode="decimal"
      placeholder="Ej. 150 o 1,50" value={texto}
      onChange={evento => {
        const entrada = evento.currentTarget.value;
        const cm = estaturaCm(entrada);
        evento.currentTarget.setCustomValidity(entrada && !cm ? "Escribe una estatura positiva, por ejemplo 150 o 1,50." : "");
        setBorrador(entrada);
        onValor(cm);
      }}
      onBlur={() => { if (valor || !texto) setBorrador(null); }}
      onKeyDown={evento => { if (evento.key === "Enter" && valor) setBorrador(null); }}
    />
  );
}
