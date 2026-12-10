import { evaluarVencimiento } from "./semaforoMedicamentos";
import "./VencimientoMedicamento.css";

export function EstadoVencimiento({ fecha }: { fecha?: string | null }) {
  const estado = evaluarVencimiento(fecha);
  return <span className={`med-vencimiento med-vencimiento--${estado.color}`} title={estado.texto} aria-label={`Estado de vencimiento: ${estado.texto}`}>
    <span aria-hidden="true" className="med-vencimiento-punto" />
    <span>{estado.etiqueta}</span>
  </span>;
}
