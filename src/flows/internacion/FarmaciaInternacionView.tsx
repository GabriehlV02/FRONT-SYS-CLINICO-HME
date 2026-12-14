import { useState } from "react";
import Icon from "../../radius/componentes/Icono";
import { HorizontalSubvistaNav } from "../../ui/components/HorizontalSubvistaNav";
import { SolicitudesEnfermeriaView } from "../farmacia/SolicitudesEnfermeriaView";
import { DevolucionesFarmaciaView } from "./DevolucionesFarmaciaView";
import { ArchivoDescargosView } from "./ArchivoDescargosView";
import "./FarmaciaInternacionView.css";
type Subvista = "pacientes" | "historial" | "devoluciones" | "historialDevoluciones";
const opcionesSubvista: {
  id: Subvista;
  nombre: string;
  icono: "package" | "patient";
}[] = [
  { id: "pacientes", nombre: "Pacientes", icono: "patient" },
  { id: "historial", nombre: "Historial de descargos", icono: "package" },
  { id: "devoluciones", nombre: "Devoluciones", icono: "package" },
  { id: "historialDevoluciones", nombre: "Historial de devoluciones", icono: "package" },
];

export function FarmaciaInternacionView(_props: { enfermera: string }) {
  const [subvista, setSubvista] = useState<Subvista>("pacientes");
  const navegacion = (
    <HorizontalSubvistaNav
      className="recepcion-subvistas"
      ariaLabel="Subvistas de Descargos farmacia"
    >
      {opcionesSubvista.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-current={subvista === item.id ? "page" : undefined}
          className={subvista === item.id ? "activo" : ""}
          onClick={() => setSubvista(item.id)}
        >
          <span>
            <Icon name={item.icono} size={17} />
          </span>
          <strong>{item.nombre}</strong>
        </button>
      ))}
    </HorizontalSubvistaNav>
  );

  return (
    <section className="farmacia-internacion-vista">
      {navegacion}
      {subvista === "pacientes" && <SolicitudesEnfermeriaView key="solicitudes" descargos />}
      {subvista === "historial" && <><SolicitudesEnfermeriaView key="historial" descargos historial /><details><summary>Historial antiguo compartido</summary><ArchivoDescargosView /></details></>}
      {subvista === "devoluciones" && <DevolucionesFarmaciaView />}
      {subvista === "historialDevoluciones" && <DevolucionesFarmaciaView historial />}
    </section>
  );
}
