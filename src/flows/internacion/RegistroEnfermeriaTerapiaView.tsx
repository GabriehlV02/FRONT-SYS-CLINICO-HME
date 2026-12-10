import { TarjetaSigno } from "../emergencias/FormularioSignosVitales";
import { useCamposSignosServicio } from "../triaje/ServiciosSignosVitales";
import { useState } from "react";
import { useInternacionesVinculadas } from "./useInternacionesVinculadas";
import { edadPaciente } from "../../radius/vistas/pacientes/pacientesApi";
import Icon from "../../radius/componentes/Icono";
import "./RegistroEnfermeriaTerapiaView.css";
import "./RegistroEnfermeriaTerapiaCompacto.css";

type TomaSignos = {
  hora: string;
  valores?: Record<string, string>;
  pa: string;
  fc: string;
  spo2: string;
  fr: string;
  temp: string;
};
const tomasIniciales: TomaSignos[] = [];

function SignosVitalesUci() {
  const configuracion = useCamposSignosServicio("terapia-intensiva");
  const [tomas, setTomas] = useState<TomaSignos[]>(tomasIniciales);
  const [mostrarGrafica, setMostrarGrafica] = useState(false);
  const [datos, setDatos] = useState<TomaSignos>({
    hora: new Date().toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    pa: "",
    fc: "",
    spo2: "",
    fr: "",
    temp: "",
  });
  const registrar = () => {
    const valores = Object.fromEntries(configuracion.campos.map(({ id }) => [id, datos.valores?.[id] ?? ""]));
    if (configuracion.cargando || configuracion.error || !datos.hora || !Object.values(valores).some(Boolean)) return;
    setTomas(actual => [...actual, {
      ...datos, valores,
      pa: [valores.presionSistolica, valores.presionDiastolica].filter(Boolean).join("/"),
      fc: valores.frecuenciaCardiaca ?? "", fr: valores.frecuenciaRespiratoria ?? "",
      spo2: valores.saturacionAmbiente ?? "", temp: valores.temperatura ?? "",
    }]);
    setDatos((actual) => ({
      ...actual,
      valores: {},
      hora: new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      pa: "",
      fc: "",
      spo2: "",
      fr: "",
      temp: "",
    }));
  };
  const puntos = (campo: Exclude<keyof TomaSignos, "valores">, base: number, escala: number) =>
    tomas
      .map(
        (toma, indice) =>
          `${20 + indice * (660 / Math.max(tomas.length - 1, 1))},${base - (Number(toma[campo]) || 0) * escala}`,
      )
      .join(" ");
  const puntoFinal = (
    campo: Exclude<keyof TomaSignos, "valores">,
    base: number,
    escala: number,
  ) => {
    const toma = tomas.at(-1) || {
      hora: "",
      pa: "",
      fc: "",
      spo2: "",
      fr: "",
      temp: "",
    };
    return {
      x: 20 + (tomas.length - 1) * (660 / Math.max(tomas.length - 1, 1)),
      y: base - (Number(toma[campo]) || 0) * escala,
      valor: toma[campo],
    };
  };
  const ultimoFc = puntoFinal("fc", 164, 1),
    ultimoSpo2 = puntoFinal("spo2", 120, 0.75),
    ultimoFr = puntoFinal("fr", 150, 3);
  return (
    <section className="uci-registro-signos">
      <header>
        <div>
          <strong>Signos vitales</strong>
          <small>
            Registra una toma por hora o cuando exista una variación clínica.
          </small>
        </div>
        <button
          type="button"
          onClick={() => setMostrarGrafica((abierta) => !abierta)}
        >
          <Icon name="eye" size={15} />
          {mostrarGrafica ? "Ocultar gráfica" : "Ver gráfica"}
        </button>
      </header>
      <div className="uci-registro-signos-campos signos-tarjetas">
        <label>
          Hora
          <input
            type="time"
            value={datos.hora}
            onChange={(e) => setDatos({ ...datos, hora: e.target.value })}
          />
        </label>
        {configuracion.cargando && <p role="status">Cargando signos configurados…</p>}
        {configuracion.error && <p role="alert">{configuracion.error}</p>}
        {configuracion.campos.map(campo => <TarjetaSigno key={campo.id} {...campo} valor={datos.valores?.[campo.id] ?? ""}>
          <input type={campo.tipo === "Texto" ? "text" : "number"} step={campo.tipo === "Número entero" ? 1 : "any"}
            value={datos.valores?.[campo.id] ?? ""}
            onChange={e => setDatos({ ...datos, valores: { ...datos.valores, [campo.id]: e.target.value } })} />
        </TarjetaSigno>)}
        <button type="button" onClick={registrar} disabled={configuracion.cargando || !!configuracion.error || !configuracion.campos.length}>
          <Icon name="plus" size={15} /> Registrar toma
        </button>
      </div>
      {mostrarGrafica && tomas.length > 0 && (
        <div className="uci-registro-grafica">
          <div>
            <strong>Evolución de signos vitales</strong>
            <small>Tiempo →</small>
          </div>
          <svg
            viewBox="0 0 700 180"
            role="img"
            aria-label="Gráfica de evolución de signos vitales"
          >
            <path d="M0 30H700M0 90H700M0 150H700" />
            {tomas.map((toma, indice) => (
              <text
                className="uci-grafica-hora"
                key={toma.hora}
                x={20 + indice * (660 / Math.max(tomas.length - 1, 1))}
                y="16"
                textAnchor="middle"
              >
                {toma.hora}
              </text>
            ))}
            <polyline className="uci-linea-fc" points={puntos("fc", 164, 1)} />
            <polyline
              className="uci-linea-spo2"
              points={puntos("spo2", 120, 0.75)}
            />
            <polyline className="uci-linea-fr" points={puntos("fr", 150, 3)} />
            <circle
              className="uci-punto-fc"
              cx={ultimoFc.x}
              cy={ultimoFc.y}
              r="4"
            />
            <text
              className="uci-valor-fc"
              x={ultimoFc.x - 8}
              y={ultimoFc.y - 9}
              textAnchor="end"
            >
              {ultimoFc.valor} lpm
            </text>
            <circle
              className="uci-punto-spo2"
              cx={ultimoSpo2.x}
              cy={ultimoSpo2.y}
              r="4"
            />
            <text
              className="uci-valor-spo2"
              x={ultimoSpo2.x - 8}
              y={ultimoSpo2.y - 9}
              textAnchor="end"
            >
              {ultimoSpo2.valor}%
            </text>
            <circle
              className="uci-punto-fr"
              cx={ultimoFr.x}
              cy={ultimoFr.y}
              r="4"
            />
            <text
              className="uci-valor-fr"
              x={ultimoFr.x - 8}
              y={ultimoFr.y + 16}
              textAnchor="end"
            >
              {ultimoFr.valor} rpm
            </text>
          </svg>
          <div className="uci-registro-leyenda">
            <span>FC · lpm</span>
            <span>SpO₂ · %</span>
            <span>FR · rpm</span>
          </div>
        </div>
      )}
      <div className="uci-registro-historial">
        {tomas.map((toma) => (
          <span key={`${toma.hora}-${toma.fc}`}>
            <b>{toma.hora}</b> PA {toma.pa || "—"} · FC {toma.fc} · SpO₂{" "}
            {toma.spo2}% · FR {toma.fr} · T {toma.temp}°C
          </span>
        ))}
      </div>
    </section>
  );
}

function AplicacionesPaciente() {
  const [aplicaciones, setAplicaciones] = useState<
    { hora: string; detalle: string; dosis: string; via: string }[]
  >([]);
  const [detalle, setDetalle] = useState("");
  const [dosis, setDosis] = useState("");
  const [via, setVia] = useState("");
  const registrar = () => {
    if (!detalle.trim()) return;
    setAplicaciones((actual) => [
      {
        hora: new Date().toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        detalle: detalle.trim(),
        dosis,
        via,
      },
      ...actual,
    ]);
    setDetalle("");
    setDosis("");
    setVia("");
  };
  return (
    <section className="uci-aplicaciones">
      <header>
        <div>
          <strong>Aplicaciones al paciente</strong>
          <small>
            Registra medicamentos, procedimientos o cuidados aplicados.
          </small>
        </div>
      </header>
      <div className="uci-aplicaciones-formulario">
        <label>
          Aplicación
          <input
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            placeholder="Ej. Ceftriaxona"
          />
        </label>
        <label>
          Dosis / cantidad
          <input
            value={dosis}
            onChange={(e) => setDosis(e.target.value)}
            placeholder="Ej. 1 g"
          />
        </label>
        <label>
          Vía
          <select value={via} onChange={(e) => setVia(e.target.value)}>
            <option value="">Seleccionar</option>
            <option>Intravenosa</option>
            <option>Oral</option>
            <option>Intramuscular</option>
            <option>Subcutánea</option>
            <option>Otro procedimiento</option>
          </select>
        </label>
        <button type="button" onClick={registrar}>
          <Icon name="plus" size={15} /> Registrar aplicación
        </button>
      </div>
      {aplicaciones.length > 0 && (
        <div className="uci-aplicaciones-historial">
          {aplicaciones.map((item, indice) => (
            <span key={`${item.hora}-${indice}`}>
              <b>{item.hora}</b>
              {item.detalle}
              {item.dosis && ` · ${item.dosis}`}
              {item.via && ` · ${item.via}`}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function RegistroEnfermeriaTerapiaView() {
  const internaciones = useInternacionesVinculadas();
  const pacientes = internaciones
    .filter(
      (r) => r.estado === "confirmada" && /terapia|uci/i.test(r.servicio || ""),
    )
    .map((r) => ({
      id: r.id,
      cubiculo: r.sala || "",
      paciente: r.paciente,
      historia: "HC-" + r.ci,
      edad: r.datosPaciente?.nacimiento
        ? edadPaciente(r.datosPaciente.nacimiento) + " años"
        : "Sin registrar",
      sexo: r.datosPaciente?.sexo || "",
      ingreso: r.horaIngreso || "",
      diagnostico: r.motivo,
      medico: r.medico,
    }));
  const [paciente, setPaciente] = useState<(typeof pacientes)[number] | null>(
    null,
  );
  const registroSeleccionado = paciente
    ? internaciones.find((registro) => registro.id === paciente.id)
    : null;
  const [seccionPaciente, setSeccionPaciente] = useState<"ingreso" | "atencion" | "reportes">("atencion");
  if (paciente)
    return (
      <section
        className="uci-registro-ficha"
        aria-labelledby="uci-registro-ficha-titulo"
      >
        <button
          type="button"
          className="uci-registro-volver"
          onClick={() => setPaciente(null)}
        >
          <Icon name="chevronLeft" size={16} /> Pacientes UCI
        </button>
        <section className="uci-paciente-resumen" aria-labelledby="uci-registro-ficha-titulo">
          <div className="uci-paciente-resumen-identidad">
            <div><small>Paciente</small><h2 id="uci-registro-ficha-titulo">{paciente.paciente}</h2></div>
            <div><small>Edad</small><strong>{paciente.edad}</strong></div>
            <div><small>Sexo</small><strong>{paciente.sexo || "No registrado"}</strong></div>
          </div>
          <div className="uci-paciente-resumen-familiar">
            <div><small>Familiar o responsable</small><strong>{registroSeleccionado?.datosPaciente?.familiar || "Sin registro"}</strong></div>
            <div><small>Número de referencia</small><strong>{registroSeleccionado?.datosPaciente?.telefonoFamiliar || registroSeleccionado?.datosPaciente?.telefono || "Sin registro"}</strong></div>
          </div>
          <div className="uci-paciente-resumen-ubicacion">
            <div><small>Unidad</small><strong>Terapia intensiva · {paciente.cubiculo || "UCI"}</strong></div>
            <div><small>Hora de ingreso</small><strong>{paciente.ingreso || "Sin registro"}</strong></div>
            <div><small>Historia clínica</small><strong>{paciente.historia}</strong></div>
          </div>
        </section>
        <nav className="enfermeria-flujo-nav" aria-label="Secciones de atención UCI">
          <button type="button" className={seccionPaciente === "ingreso" ? "activo" : ""} aria-current={seccionPaciente === "ingreso" ? "page" : undefined} onClick={() => setSeccionPaciente("ingreso")}><span><Icon name="home" size={17} /></span>Evolución del paciente</button>
          <button type="button" className={seccionPaciente === "atencion" ? "activo" : ""} aria-current={seccionPaciente === "atencion" ? "page" : undefined} onClick={() => setSeccionPaciente("atencion")}><span><Icon name="stethoscope" size={17} /></span>Atención del paciente</button>
          <button type="button" className={seccionPaciente === "reportes" ? "activo" : ""} aria-current={seccionPaciente === "reportes" ? "page" : undefined} onClick={() => setSeccionPaciente("reportes")}><span><Icon name="clipboardMedical" size={17} /></span>Reportes</button>
        </nav>
      </section>
    );
  return (
    <section className="uci-registro" aria-label="Registro de enfermería de terapia intensiva">
      <label className="uci-registro-buscar">
        <Icon name="search" size={16} />
        <input
          placeholder="Buscar por paciente, historia o cubículo"
          aria-label="Buscar paciente UCI"
        />
      </label>
      <div className="uci-registro-tabla" role="table">
        <div className="uci-registro-cabecera" role="row">
          <span>Cubículo</span>
          <span>Paciente</span>
          <span>Historia clínica</span>
          <span>Edad / sexo</span>
          <span>Ingreso</span>
          <span>Diagnóstico</span>
          <span>Médico</span>
          <span>Acción</span>
        </div>
        {pacientes.map((item) => (
          <article key={item.id} role="row">
            <strong>{item.cubiculo}</strong>
            <span>{item.paciente}</span>
            <span>{item.historia}</span>
            <span>
              {item.edad} · {item.sexo}
            </span>
            <time>{item.ingreso}</time>
            <span>{item.diagnostico}</span>
            <span>{item.medico}</span>
            <button type="button" onClick={() => setPaciente(item)}>
              Atender <Icon name="chevronRight" size={15} />
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
