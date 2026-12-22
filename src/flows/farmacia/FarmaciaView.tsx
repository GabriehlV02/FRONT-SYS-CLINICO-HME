import Icon from "../../radius/componentes/Icono";
import { CajaRecepcionView } from "../recepcion/subvistas/CajaRecepcionView";
import "../recepcion/RecepcionView.css";
import { useState } from "react";
import { ReportesFarmaciaView } from "./ReportesFarmaciaView";
import { AlmacenFarmaciaView } from "./AdministracionFarmaciaView";
import { SolicitudesEnfermeriaView } from "./SolicitudesEnfermeriaView";
import { HorizontalSubvistaNav } from "../../ui/components/HorizontalSubvistaNav";

export function FarmaciaView({ solicitudesIniciales = false }: { solicitudesIniciales?: boolean }) {
  const [vista, setVista] = useState(solicitudesIniciales ? "solicitudes" : "ventas");
  const navegacion = <HorizontalSubvistaNav className="recepcion-subvistas" ariaLabel={solicitudesIniciales ? "Subvistas de Dispensar" : "Subvistas de Farmacia"}>
      {solicitudesIniciales ? <>
        <button type="button" className={vista === "solicitudes" ? "activo" : ""} onClick={() => setVista("solicitudes")}>Solicitudes de descargo</button>
        <button type="button" className={vista === "historial" ? "activo" : ""} onClick={() => setVista("historial")}>Historial de descargos</button>
      </> : ([
        ["ventas", "Ventas de Farmacia", "cash"],
        ["historialVentas", "Historial de ventas", "audit"],
        ["almacen", "Almacén", "warehouse"],
      ] as const).map(([id, nombre, icono]) => (
        <button
          key={id}
          type="button"
          className={vista === id ? "activo" : ""}
          aria-pressed={vista === id}
          onClick={() => setVista(id)}
        >
          <span aria-hidden="true"><Icon name={icono} size={17} /></span>
          <strong>{nombre}</strong>
        </button>
      ))}
    </HorizontalSubvistaNav>;
  return <section>
    {(solicitudesIniciales || (vista !== "ventas" && vista !== "almacen")) && navegacion}
    {solicitudesIniciales
      ? <SolicitudesEnfermeriaView descargos historial={vista === "historial"} />
      : vista === "ventas" ? <CajaRecepcionView farmacia navegacion={navegacion} /> : vista === "almacen" ? <AlmacenFarmaciaView navegacion={navegacion} /> : <ReportesFarmaciaView soloVentas />}
  </section>;
}
