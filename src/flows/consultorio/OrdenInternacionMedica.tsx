import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../radius/componentes/Icono";
import type { CitaConfirmada } from "./AgendaAmbulatoriaView";
import { crearPreinternacion } from "../internacion/registroInternaciones";
import "./OrdenInternacionPrevia.css";
import "./OrdenInternacionMedica.css";

type Ficha = {
  nombre: string;
  historia: string;
  nacimiento: string;
  lugarNacimiento: string;
  ci: string;
  estadoCivil: string;
  ocupacion: string;
  domicilio: string;
  telefono: string;
  diagnostico: string;
  enviadoDe: string;
  servicio: string;
  origen: string;
  fecha: string;
  hora: string;
  medico: string;
};
const fechaIso = () => {
  const f = new Date();
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
};
function nacimientoIso(valor = "") {
  if (/^\d{4}-\d{2}-\d{2}/.test(valor)) return valor.slice(0, 10);
  const partes = valor.toLowerCase().match(/^(\d{1,2}) de (\w+) de (\d{4})$/);
  const meses = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ];
  return partes && meses.includes(partes[2])
    ? `${partes[3]}-${String(meses.indexOf(partes[2]) + 1).padStart(2, "0")}-${partes[1].padStart(2, "0")}`
    : "";
}
const inicial = (p: CitaConfirmada, medico: string): Ficha => ({
  nombre: p.paciente,
  historia: `HC-${p.ci}`,
  nacimiento: nacimientoIso(p.fechaNacimiento),
  lugarNacimiento: "",
  ci: p.ci,
  estadoCivil: "",
  ocupacion: "",
  domicilio: p.domicilio ?? "",
  telefono: "",
  diagnostico: "",
  enviadoDe: "Consulta externa",
  servicio: "Medicina interna",
  origen: "Consulta externa",
  fecha: fechaIso(),
  hora: new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }),
  medico: p.doctor !== "Agenda ambulatoria" ? p.doctor : medico,
});
function Campo({
  id,
  etiqueta,
  ficha,
  editar,
  tipo = "text",
  requerido = false,
  doble = false,
}: {
  id: keyof Ficha;
  etiqueta: string;
  ficha: Ficha;
  editar: (id: keyof Ficha, v: string) => void;
  tipo?: string;
  requerido?: boolean;
  doble?: boolean;
}) {
  return (
    <label className={doble ? "orden-internacion-doble" : ""}>
      {etiqueta}
      {requerido ? " *" : ""}
      <input
        type={tipo}
        required={requerido}
        pattern={requerido ? ".*\\S.*" : undefined}
        max={id === "nacimiento" ? fechaIso() : undefined}
        value={ficha[id]}
        onChange={(e) => editar(id, e.target.value)}
      />
    </label>
  );
}
export function OrdenInternacionMedica({
  paciente,
  medico,
  onCerrar,
  onEmitir,
  onGuardar,
}: {
  paciente: CitaConfirmada;
  medico: string;
  onCerrar: () => void;
  onEmitir: () => void;
  onGuardar: (ficha: Ficha) => Promise<void>;
}) {
  const [ficha, setFicha] = useState(() => inicial(paciente, medico)),
    [paso, setPaso] = useState(0),
    [error, setError] = useState("");
  const [guardandoOrden, setGuardandoOrden] = useState(false);
  const dialogo = useRef<HTMLDialogElement>(null),
    formulario = useRef<HTMLFormElement>(null),
    titulo = useRef<HTMLHeadingElement>(null),
    guardando = useRef(false);
  const pasos = ["Paciente", "Orden médica", "Revisión"];
  const editar = (id: keyof Ficha, v: string) =>
    setFicha((x) => ({ ...x, [id]: v }));
  const campo = (
    id: keyof Ficha,
    etiqueta: string,
    tipo = "text",
    requerido = false,
    doble = false,
  ) => (
    <Campo
      id={id}
      etiqueta={etiqueta}
      tipo={tipo}
      requerido={requerido}
      doble={doble}
      ficha={ficha}
      editar={editar}
    />
  );
  useEffect(() => {
    const previo = document.body.style.overflow;
    const foco = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    dialogo.current?.showModal();
    return () => {
      document.body.style.overflow = previo;
      foco?.focus();
    };
  }, []);
  useEffect(() => {
    titulo.current?.focus();
    formulario.current?.scrollTo(0, 0);
  }, [paso]);
  const avanzar = () => {
    if (!formulario.current?.reportValidity()) return;
    if (paso === 1 && !ficha.diagnostico.trim()) {
      setError("Completa el diagnóstico de ingreso.");
      return;
    }
    setError("");
    setPaso((x) => Math.min(x + 1, 2));
  };
  const guardar = async () => {
    if (guardando.current) return;
    if (!ficha.nombre.trim() || !ficha.ci.trim()) {
      setPaso(0);
      return;
    }
    if (
      !ficha.medico.trim() ||
      !ficha.diagnostico.trim() ||
      !ficha.fecha ||
      !ficha.hora
    ) {
      setPaso(1);
      return;
    }
    guardando.current = true;
    setGuardandoOrden(true);
    try {
      await onGuardar(ficha);
      try { crearPreinternacion({
        paciente: ficha.nombre.trim(),
        ci: ficha.ci.trim(),
        medico: ficha.medico.trim(),
        motivo: ficha.diagnostico.trim(),
        fechaIngreso: ficha.fecha,
        horaIngreso: ficha.hora,
        origen: ficha.origen,
        servicio: ficha.servicio,
        datosPaciente: {
          nombre: ficha.nombre,
          ci: ficha.ci,
          nacimiento: ficha.nacimiento,
          fechaNacimiento: ficha.nacimiento,
          lugarNacimiento: ficha.lugarNacimiento,
          estadoCivil: ficha.estadoCivil,
          ocupacion: ficha.ocupacion,
          direccion: ficha.domicilio,
          telefono: ficha.telefono,
          historiaClinica: ficha.historia,
          enviadoDe: ficha.enviadoDe,
        },
        observaciones: "",
      }); } catch (error) {
        console.error("La orden está guardada en la consulta, pero no se pudo actualizar la preinternación local", error);
      }
    } catch (error) {
      guardando.current = false;
      setError(error instanceof Error ? error.message : "No se pudo guardar la orden. Intenta nuevamente.");
      return;
    } finally {
      guardando.current = false;
      setGuardandoOrden(false);
    }
    onEmitir();
  };
  const imprimirDocumento = () => {
    const ventana = window.open("", "_blank", "width=900,height=700");
    if (!ventana) {
      setError(
        "Permite las ventanas emergentes para imprimir o guardar el PDF.",
      );
      return;
    }
    const limpio = (valor: string) =>
      valor.replace(
        /[&<>"']/g,
        (caracter) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;",
          })[caracter] ?? caracter,
      );
    const filas = [
      ["Nombre y apellidos", ficha.nombre],
      ["N.º historia clínica", ficha.historia],
      ["Fecha de nacimiento", ficha.nacimiento],
      ["Lugar de nacimiento", ficha.lugarNacimiento],
      ["C.I.", ficha.ci],
      ["Estado civil", ficha.estadoCivil],
      ["Ocupación", ficha.ocupacion],
      ["Domicilio", ficha.domicilio],
      ["Teléfono", ficha.telefono],
      ["Médico que ordena", ficha.medico],
      ["Enviado de", ficha.enviadoDe],
      ["Servicio", ficha.servicio],
      ["Origen", ficha.origen],
      ["Fecha", ficha.fecha],
      ["Hora", ficha.hora],
    ]
      .map(
        ([etiqueta, valor]) =>
          `<p><b>${limpio(etiqueta)}:</b> <span>${limpio(valor || "____________________")}</span></p>`,
      )
      .join("");
    ventana.document.write(
      `<!doctype html><html><head><title>Orden de hospitalización</title><style>@page{size:letter;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#111}.hoja{width:216mm;min-height:139.7mm;padding:10mm 12mm;border:1px solid #222}.encabezado{display:flex;align-items:center;gap:12px;padding-bottom:7px;border-bottom:2px solid #222}.encabezado img{width:84px;max-height:42px;object-fit:contain}.encabezado h1{margin:0;font-size:16px}.encabezado small{font-size:9px}.datos{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin-top:9px}.datos p,.diagnostico{display:flex;gap:4px;margin:0;font-size:9px;line-height:1.35}.datos b,.diagnostico b{white-space:nowrap}.datos span,.diagnostico span{flex:1;border-bottom:1px dotted #555}.diagnostico{margin-top:9px}.firmas{display:flex;justify-content:space-between;margin-top:20px;padding-top:20px;font-size:9px}.firmas span{width:35%;border-top:1px solid #222;text-align:center}</style></head><body><section class="hoja"><header class="encabezado"><img src="${window.location.origin}/logo-hospital-reportes.png" alt="Hospital María Esperanza"/><div><h1>ORDEN DE HOSPITALIZACIÓN</h1><small>HISTORIA CLÍNICA: ${limpio(ficha.historia)}</small></div></header><div class="datos">${filas}</div><p class="diagnostico"><b>Diagnóstico de ingreso:</b><span>${limpio(ficha.diagnostico)}</span></p><div class="firmas"><span>Firma y sello médico</span><span>Firma recepción</span></div></section></body></html>`,
    );
    ventana.document.close();
    ventana.focus();
    window.setTimeout(() => ventana.print(), 250);
  };

  const lista = [
    ["Nombre y apellidos", ficha.nombre],
    ["N.º historia clínica", ficha.historia],
    ["Fecha de nacimiento", ficha.nacimiento],
    ["Lugar de nacimiento", ficha.lugarNacimiento],
    ["C.I.", ficha.ci],
    ["Estado civil", ficha.estadoCivil],
    ["Ocupación", ficha.ocupacion],
    ["Domicilio", ficha.domicilio],
    ["Teléfono", ficha.telefono],
    ["Médico que ordena", ficha.medico],
    ["Enviado de", ficha.enviadoDe],
    ["Servicio", ficha.servicio],
    ["Origen", ficha.origen],
    ["Fecha", ficha.fecha],
    ["Hora", ficha.hora],
  ];
  return createPortal(
    <dialog
      ref={dialogo}
      className="orden-internacion-medica"
      aria-labelledby="orden-hospitalizacion-titulo"
      onClose={onCerrar}
    >
      <header className="orden-internacion-encabezado">
        <div className="orden-internacion-marca">
          <span>Consultorio · Hospital María Esperanza</span>
          <h2 id="orden-hospitalizacion-titulo">Orden de internación</h2>
          <p>Completa la solicitud y revisa el documento antes de emitirlo.</p>
        </div>
        <button
          type="button"
          onClick={() => dialogo.current?.close()}
          aria-label="Cerrar orden"
        >
          <Icon name="close" size={21} />
        </button>
      </header>
      <div className="orden-paciente-resumen">
        <span className="orden-paciente-icono">
          <Icon name="patient" size={22} />
        </span>
        <div>
          <strong>{ficha.nombre || paciente.paciente}</strong>
          <small>
            CI {ficha.ci || "Sin registrar"} · {ficha.historia}
          </small>
        </div>
        <span className="orden-borrador">Borrador</span>
      </div>
      <nav className="orden-pasos" aria-label="Pasos de la orden">
        <ol>
          {pasos.map((nombre, i) => (
            <li
              key={nombre}
              className={paso === i ? "actual" : i < paso ? "completo" : ""}
              aria-current={paso === i ? "step" : undefined}
            >
              <span>{i < paso ? "✓" : i + 1}</span>
              {nombre}
            </li>
          ))}
        </ol>
      </nav>
      <form
        ref={formulario}
        id="orden-internacion-form"
        className="orden-internacion-cuerpo"
        onSubmit={(e) => {
          e.preventDefault();
            if (paso === 2) void guardar();
          else avanzar();
        }}
      >
        <div className="orden-seccion-titulo">
          <span>Paso {paso + 1} de 3</span>
          <h3 tabIndex={-1} ref={titulo}>
            {
              [
                "Datos del paciente",
                "Indicación de internación",
                "Revisión de la orden",
              ][paso]
            }
          </h3>
          <p>
            {
              [
                "Los datos disponibles se cargaron desde la consulta. Completa o corrige lo necesario.",
                "Indica el médico, el servicio y el diagnóstico que motiva el ingreso.",
                "Revisa el documento. Puedes volver para corregirlo o emitir la orden.",
              ][paso]
            }
          </p>
        </div>
        {paso === 0 && (
          <div className="orden-internacion-campos">
            {campo("nombre", "Nombre y apellidos", "text", true, true)}
            {campo("ci", "CI / documento", "text", true)}
            {campo("historia", "N.º historia clínica")}
            {campo("nacimiento", "Fecha de nacimiento", "date")}
            {campo("lugarNacimiento", "Lugar de nacimiento")}
            {campo("estadoCivil", "Estado civil")}
            {campo("ocupacion", "Ocupación")}
            {campo("telefono", "Teléfono", "tel")}
            {campo("domicilio", "Domicilio", "text", false, true)}
          </div>
        )}
        {paso === 1 && (
          <div className="orden-internacion-campos">
            {campo(
              "medico",
              "Médico que ordena la internación",
              "text",
              true,
              true,
            )}
            <label>
              Servicio de internación
              <select
                value={ficha.servicio}
                onChange={(e) => editar("servicio", e.target.value)}
              >
                <option>Medicina interna</option>
                <option>Cirugía</option>
                <option>Pediatría</option>
                <option>Ginecología y obstetricia</option>
              </select>
            </label>
            <label>
              Enviado de
              <select
                value={ficha.enviadoDe}
                onChange={(e) => editar("enviadoDe", e.target.value)}
              >
                <option>Consulta externa</option>
                <option>Emergencia</option>
                <option>Referencia</option>
              </select>
            </label>
            <label className="orden-internacion-doble">
              Origen de atención
              <select
                value={ficha.origen}
                onChange={(e) => editar("origen", e.target.value)}
              >
                <option>Consulta externa</option>
                <option>Emergencia</option>
              </select>
            </label>
            {campo("fecha", "Fecha de ingreso", "date", true)}
            {campo("hora", "Hora de ingreso", "time", true)}
            <label className="orden-internacion-doble">
              Diagnóstico de ingreso *
              <textarea
                required
                value={ficha.diagnostico}
                onChange={(e) => editar("diagnostico", e.target.value)}
                placeholder="Escribe el diagnóstico presuntivo o confirmado que motiva la internación"
              />
            </label>
          </div>
        )}
        {paso === 2 && (
          <>
            <div className="orden-previsualizacion">
              <div className="orden-papel">
                <header>
                  <img
                    src="/logo-hospital-reportes.png"
                    alt="Hospital María Esperanza"
                  />
                  <div>
                    <h2>ORDEN DE HOSPITALIZACIÓN</h2>
                    <small>HISTORIA CLÍNICA: {ficha.historia}</small>
                  </div>
                </header>
                <div className="orden-papel-datos">
                  {lista.map(([etiqueta, valor]) => (
                    <p key={etiqueta}>
                      <b>{etiqueta}:</b>
                      <span>{valor || "____________________"}</span>
                    </p>
                  ))}
                </div>
                <p className="orden-papel-diagnostico">
                  <b>Diagnóstico de ingreso:</b>
                  <span>{ficha.diagnostico}</span>
                </p>
                <div className="orden-papel-firmas">
                  <span>Firma y sello médico</span>
                  <span>Firma recepción</span>
                </div>
              </div>
            </div>
            <p className="orden-destino">
              Al emitir, Recepción y Enfermería recibirán una preinternación
              pendiente de sala y cama.
            </p>
          </>
        )}
        {error && (
          <p className="orden-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <footer>
        <button
          type="button"
          className="orden-cancelar"
          onClick={() => dialogo.current?.close()}
        >
          Cancelar
        </button>
        <div>
          {paso > 0 && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setPaso((x) => x - 1);
              }}
            >
              Anterior
            </button>
          )}
          {paso === 2 && (
            <button type="button" onClick={imprimirDocumento}>
              <Icon name="print" size={16} /> Imprimir / PDF
            </button>
          )}
          <button
            type="submit"
            disabled={guardandoOrden}
            form="orden-internacion-form"
            className="orden-primario"
          >
            {paso === 2 ? "Emitir orden" : "Siguiente →"}
          </button>
        </div>
      </footer>
    </dialog>,
    document.body,
  );
}
