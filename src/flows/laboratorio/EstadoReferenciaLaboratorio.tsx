import type { ResultadoLaboratorio } from "./almacenLaboratorio";
import { compararReferencia } from "./rangosLaboratorio";

export function EstadoReferenciaLaboratorio({
  resultado,
}: {
  resultado: ResultadoLaboratorio;
}) {
  const comparacion = compararReferencia(
    resultado.valor,
    resultado.referencia,
    resultado.rangoReferencia,
    resultado.tipo !== "texto",
  );
  const textos: Record<string, string> = {
    bajo: "Fuera del rango: resultado bajo",
    alto: "Fuera del rango: resultado alto",
    "en-rango": "Dentro del rango",
  };
  const estado = !resultado.valor.trim() && comparacion.estado !== "referencia-ambigua" ? "pendiente" : comparacion.estado;
  const categoria = comparacion.texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
  const tono = estado === "en-rango" || (estado === "clasificado" && ["negativo", "no reactivo"].includes(categoria)) ? "verde"
    : estado === "alto" || (estado === "clasificado" && ["positivo", "reactivo"].includes(categoria)) ? "rojo"
    : ["bajo", "sin-categoria", "referencia-ambigua"].includes(estado) || (estado === "clasificado" && ["dudoso", "indeterminado", "equivoco"].includes(categoria)) ? "ambar" : "neutro";
  const texto = estado === "pendiente" ? (resultado.valor.trim() ? comparacion.texto : "Pendiente de resultado")
    : estado === "sin-rango" ? (resultado.referencia.trim() || resultado.rangoReferencia ? "Sin comparación automática" : "Sin referencia configurada")
    : textos[estado] || comparacion.texto;
  return (
    <div className={"lab-resultado-estado lab-estado-referencia tono-" + tono}>
      <span role={estado === "alto" || estado === "bajo" || estado === "referencia-ambigua" ? "alert" : "status"} className={"lab-comparacion " + estado}>
        {texto}
      </span>
    </div>
  );
}
