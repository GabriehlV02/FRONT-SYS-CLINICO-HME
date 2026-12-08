import { useState } from "react";
import Icon, { type IconName } from "../../radius/componentes/Icono";
import { HorizontalSubvistaNav } from "../../ui/components/HorizontalSubvistaNav";
import { CajaCocinaView } from "./CajaCocinaView";
import { InventarioCocinaView } from "./InventarioCocinaView";
import { ReportesCocinaPropia } from "./ReportesCocinaPropia";
import "../recepcion/RecepcionView.css";
import "./CocinaVentasView.css";


type Vista = "caja" | "almacen" | "reportes";
const subvistas: {
  id: Vista;
  nombre: string;
  icono: IconName;
  descripcion: string;
}[] = [
  {
    id: "caja",
    nombre: "Caja",
    icono: "asset",
    descripcion: "Ventas y cobros de cocina.",
  },
  {
    id: "almacen",
    nombre: "Inventario de cocina",
    icono: "package",
    descripcion: "Existencias y disponibilidad.",
  },
  {
    id: "reportes",
    nombre: "Reportes",
    icono: "audit",
    descripcion: "Indicadores de ventas y consumo.",
  },
];

export function CocinaVentasView() {
  const [subvista, setSubvista] = useState<Vista>("caja");
  const navegacion = (
    <HorizontalSubvistaNav
      className="recepcion-subvistas"
      ariaLabel="Subvistas de Cocina"
    >
      {subvistas.map((item) => (
        <button
          key={item.id}
          className={subvista === item.id ? "activo" : ""}
          onClick={() => setSubvista(item.id)}
        >
          <span>
            <Icon name={item.icono} size={17} />
          </span>
          <strong>{item.nombre}</strong>
          <small>{item.descripcion}</small>
        </button>
      ))}
    </HorizontalSubvistaNav>
  );
  return (
    <section className="recepcion-vista cocina-vista">
      <div className="cocina-subvista-cabecera">{navegacion}</div>
      {subvista === "caja" && <CajaCocinaView />}
      {subvista === "almacen" && <InventarioCocinaView />}
      {subvista === "reportes" && <ReportesCocinaPropia />}
    </section>
  );
}
