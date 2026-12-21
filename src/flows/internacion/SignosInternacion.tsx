import { useEffect, useState, type FormEvent } from "react";
import { edadPaciente as edadParaReferencia } from "../../radius/vistas/pacientes/pacientesApi";
import { useCamposSignosServicio } from "../triaje/ServiciosSignosVitales";
import { controlEstatura } from "./controlEstatura";
import { FormularioSignosVitales } from "../emergencias/FormularioSignosVitales";
import { camposHistorialSignos, EvolucionSignosInternacion } from "./EvolucionSignosInternacion";
import {
  guardarSignosInternacion,
  leerInternaciones,
  leerSignosInternacion,
  type RegistroInternacion,
  type TomaSignosInternacion,
} from "./registroInternaciones";
import "./SignosInternacion.css";

function signosParaEstatura(paciente: RegistroInternacion, signosActuales: TomaSignosInternacion[]) {
  if (!paciente.pacienteId) return signosActuales;
  const anteriores = leerInternaciones().filter((registro) =>
    registro.id !== paciente.id && registro.pacienteId === paciente.pacienteId);
  return [...anteriores.flatMap((registro) => leerSignosInternacion(registro.id)), ...signosActuales];
}

const mostrarFechaCalendario = (fecha: string) =>
  fecha.split("-").reverse().join("/");

const fechaHoraActual = () => {
  const ahora = new Date();
  return {
    fecha: `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`,
    hora: `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`,
  };
};

export function useSignosInternacion(paciente: RegistroInternacion, unidad?: "internacion" | "uci") {
  const [signos, setSignos] = useState<TomaSignosInternacion[]>(() => leerSignosInternacion(paciente.id));
  const [errorSignos, setErrorSignos] = useState("");
  const [valoresSignos, setValoresSignos] = useState<Record<string, string>>({});
  const [fechaHoraSignos, setFechaHoraSignos] = useState(fechaHoraActual);
  const [observacionSignos, setObservacionSignos] = useState("");
  const datos = paciente.datosPaciente ?? {};
  const nacimiento = datos.nacimiento || datos.fechaNacimiento || "";
  const configuracionSignos = useCamposSignosServicio(unidad === "uci" ? "terapia-intensiva" : "internacion");
  const estatura = controlEstatura(nacimiento, fechaHoraSignos.fecha, signosParaEstatura(paciente, signos), paciente.id);
  const camposFormulario = configuracionSignos.campos.filter(({ id }) => estatura.medir || id !== "estatura");
  const camposHistorial = camposHistorialSignos(configuracionSignos.campos);

  useEffect(() => {
    setSignos(leerSignosInternacion(paciente.id));
    const actualizar = (evento: StorageEvent) => {
      if (!evento.key || evento.key === "hme:internacion:signos-vitales:v1") {
        setSignos(leerSignosInternacion(paciente.id));
      }
    };
    window.addEventListener("storage", actualizar);
    return () => window.removeEventListener("storage", actualizar);
  }, [paciente.id]);

  function registrarSignos(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    try {
      if (configuracionSignos.cargando || configuracionSignos.error) return;
      const valores = Object.fromEntries(camposFormulario.map(({ id }) => [id, valoresSignos[id] ?? ""]));
      if (valores.saturacionAmbiente) valores.saturacion = valores.saturacionAmbiente;
      const control = controlEstatura(nacimiento, fechaHoraSignos.fecha,
        signosParaEstatura(paciente, leerSignosInternacion(paciente.id)), paciente.id);
      if (!control.medir) delete valores.estatura;
      if (!Object.values(valores).some((valor) => valor.trim()) && !observacionSignos.trim()) {
        setErrorSignos("Ingresa al menos una medición o una observación.");
        return;
      }
      const numero = (clave: string) => valores[clave] ? Number(valores[clave]) : 0;
      guardarSignosInternacion(paciente.id, { temperatura: numero("temperatura"), frecuenciaCardiaca: numero("frecuenciaCardiaca"), frecuenciaRespiratoria: numero("frecuenciaRespiratoria"), saturacion: numero("saturacion"), presionSistolica: numero("presionSistolica"), presionDiastolica: numero("presionDiastolica"), valores, observacion: observacionSignos.trim(), ...fechaHoraSignos });
      setSignos(leerSignosInternacion(paciente.id));
      setValoresSignos({}); setObservacionSignos(""); setFechaHoraSignos(fechaHoraActual());
      setErrorSignos("");
    } catch (error) {
      setErrorSignos((error as Error).message || "No se pudieron guardar los signos vitales.");
    }
  }

  const panelSignos = (
    <section className="em-panel em-signos-panel">
      <header className="em-panel-titulo"><div><h3>Signos vitales</h3></div></header>
      {estatura.ultima && (
        <p className="enfermeria-estatura-registrada">
          <strong>Última estatura: {estatura.ultima.estatura} cm</strong>
          <span>Medida el {mostrarFechaCalendario(estatura.ultima.fecha)}</span>
          <span>{estatura.siguiente
            ? estatura.medir ? "Corresponde actualizar la estatura." : `Próxima medición desde el ${mostrarFechaCalendario(estatura.siguiente)}`
            : "Estatura registrada en esta visita."}</span>
        </p>
      )}
      <FormularioSignosVitales edad={nacimiento ? edadParaReferencia(nacimiento) : null}
        campos={camposFormulario}
        fechaHora={fechaHoraSignos}
        valores={valoresSignos}
        observacion={observacionSignos}
        onFechaHora={setFechaHoraSignos}
        onValor={(id, valor) => setValoresSignos((actual) => ({ ...actual, [id]: valor }))}
        onObservacion={setObservacionSignos}
        onSubmit={registrarSignos}
        deshabilitado={configuracionSignos.cargando || !!configuracionSignos.error}
        estadoCampos={configuracionSignos.cargando ? "Cargando signos configurados…" : !camposFormulario.length && !configuracionSignos.error ? "No hay signos asignados para este formulario." : undefined}
        error={configuracionSignos.error || errorSignos}
      />
      <EvolucionSignosInternacion nacimiento={nacimiento} campos={camposHistorial} signos={signos} />
    </section>
  );
  return { signos, camposHistorial, panelSignos };
}

export function SignosMedicoInternacion({ paciente, unidad }: {
  paciente: RegistroInternacion;
  unidad: "internacion" | "uci";
}) {
  const { panelSignos } = useSignosInternacion(paciente, unidad);
  return panelSignos;
}
