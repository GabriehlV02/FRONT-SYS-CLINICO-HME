import { evaluarVencimiento } from "./semaforoMedicamentos";
import "./VencimientoMedicamento.css";

export function VencimientoMedicamento({ fecha }: { fecha?: string | null }) {
  const estado = evaluarVencimiento(fecha);
  const visible = estado.fecha ? estado.fecha.split("-").reverse().join("/") : "";
  return <span className={`med-vencimiento med-vencimiento--${estado.color}`} title={estado.texto}>
    <span aria-hidden="true" className="med-vencimiento-punto" />
    <span>{visible ? `Vence: ${visible} · ${estado.texto}` : estado.texto}</span>
  </span>;
}
