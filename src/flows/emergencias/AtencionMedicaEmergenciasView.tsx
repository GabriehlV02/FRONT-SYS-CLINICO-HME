import { TarjetaSigno } from "./FormularioSignosVitales";
import { esCampoEstatura } from "../triaje/estaturaCm";
import { VencimientoMedicamento } from "../../ui/components/VencimientoMedicamento";
import { claseVencimiento } from "../../ui/components/semaforoMedicamentos";
import { EpicrisisEmergenciaModal } from './EpicrisisEmergenciaModal';
import { confirmar, notificar } from "../../radius/componentes/Notificaciones";
import { AvisoTemporal } from "../../radius/componentes/AvisoTemporal";
import { archivarHojaClinica, crearHojaClinicaPdf } from "../../radius/vistas/pacientes/documentosClinicos";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import AnamnesisEmergencia from "./AnamnesisEmergencia";
import { IndicacionesMedicasEmergencia } from "./IndicacionesMedicasEmergencia";
import { RevisionEmergencia } from "./RevisionEmergencia";
import { BuscadorDiagnostico } from "../consultorio/BuscadorDiagnostico";
import "./CierreAtencionVisual.css";
import { AntecedentesConsulta, antecedentesConsultaVacios, type DatosAntecedentesConsulta } from "../consultorio/AntecedentesConsulta";
import Icon from "../../radius/componentes/Icono";
import CamposIdentidadRecepcion from "./CamposIdentidadRecepcion";
import "./CompletarDatosMedico.css";
import {
  apiEmergencias,
  cantidadFacturableEmergencia,
  importeConsumoEmergencia,
  itemSeCobraPorHora,
  fechaEmergencia,
  nombrePaciente,
  tiposOrden,
  type CuentaEmergencia,
  type ItemEmergencia,
  type OrdenEmergencia,
} from "./emergenciasApi";
import { HojaLaboratorios } from "../consultorio/HojaLaboratorios";
import {
  HistoriaHojeable,
  type PacienteHistoria,
} from "../consultorio/ConsultorioView";
import { HorizontalSubvistaNav } from "../../ui/components/HorizontalSubvistaNav";
import "./TriajeEmergenciasView.css";
import "./TriajeEmergenciasCompacto.css";
import "./ResumenPacienteEmergencias.css";
import "./AtencionMedicaEmergenciasView.css";
import "./AtencionMedicaEmergenciasActions.css";
import "./EmergenciasTablaClinica.css";
import "./EmergenciasAccionesContraste.css";
import "./ResumenMedicoVisual.css";
import { cubiculosEmergencias, nombreCubiculo } from "./cubiculos";
import {
  PacienteIngresoEmergencia,
  fechaHoraIngresoActual,
  inicioEnIso,
} from "./PacienteIngresoEmergencia";
import { DiagnosticosFinalesSelector } from "./DiagnosticosFinalesSelector";
import { camposParaServicio } from "../triaje/camposSignosVitales";
import {
  CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS,
  leerContinuidadAtencionEmergencias,
} from "./continuidadAtencionEmergencias";
import {
  useCatalogoSignosVitales,
  useServiciosSignosVitales,
} from "../triaje/ServiciosSignosVitales";
import {
  signosVitalesIniciales,
  type SignoVitalConfig,
} from "../triaje/ConfiguracionSignosVitalesView";

type BorradorOrden = Pick<
  OrdenEmergencia,
  | "id"
  | "revision"
  | "tipo"
  | "titulo"
  | "indicaciones"
  | "dosis"
  | "via"
  | "frecuencia"
  | "duracion"
  | "totalAdministraciones"
  | "itemId"
  | "porHora"
> & { diagnosticoInternacion?: string };
const CLAVE_BORRADOR_ATENCION_EMERGENCIAS = "hme:emergencias:atencion-medica:borrador:";
type BorradorAtencionPaciente = {
  epicrisisAbierta?: boolean;
  cierre?: { condicionEgreso: "vivo" | "muerto"; causaEgreso: "hospitalaria" | "solicitada" | "fuga" | "transferencia" | "deceso" | "internacion"; observacionEgreso: string } | null;
  orden?: BorradorOrden | null;
  buscarItem?: string;
  busquedaPrescripcion?: string;
  estudiosImagen?: EstudioImagen[];
  tipoImagen?: string;
  valoresSignos?: Record<string, string>;
  observacionSignos?: string;
  registroSignosAbierto?: boolean;
  horaSignos?: string;
  identidad?: { revision: number; datos: Record<string, string> } | null;
  antecedentes?: DatosAntecedentesConsulta;
  notaMedica?: string;
};
function leerBorradorAtencionPaciente(cuentaId: string): BorradorAtencionPaciente {
  try { return JSON.parse(window.sessionStorage.getItem(`${CLAVE_BORRADOR_ATENCION_EMERGENCIAS}${cuentaId}`) || "{}") as BorradorAtencionPaciente; }
  catch { return {}; }
}
function descartarBorradorAtencionPaciente(cuentaId: string) {
  try { window.sessionStorage.removeItem(`${CLAVE_BORRADOR_ATENCION_EMERGENCIAS}${cuentaId}`); }
  catch { /* El almacenamiento de sesión puede no estar disponible. */ }
}
const nuevaOrden = (tipo = "medicamento"): BorradorOrden => ({
  id: crypto.randomUUID(),
  revision: 0,
  tipo,
  titulo: "",
  indicaciones: "",
  dosis: "",
  via: "",
  frecuencia: "",
  duracion: "",
  itemId: "",
  porHora: false,
});
const vitalesPredeterminados = [
  ["temperatura", "Temperatura", "°C"],
  ["frecuenciaCardiaca", "Frec. cardíaca", "lpm"],
  ["frecuenciaRespiratoria", "Frec. respiratoria", "rpm"],
  ["presionSistolica", "Presión sistólica", "mmHg"],
  ["presionDiastolica", "Presión diastólica", "mmHg"],
  ["saturacion", "Saturación", "%"],
  ["glicemia", "Glicemia", "mg/dL"],
  ["peso", "Peso", "kg"],
 ] as const;
const datosPacienteIncompletos = (identidad: Record<string, string> | null) =>
  !identidad ||
  [
    "nombres",
    "apellidos",
    "documento",
    "nacimiento",
    "sexo",
    "telefono",
    "direccion",
  ].some((campo) => !identidad[campo]?.trim());
const clavesAntecedentesEmergencia: Record<keyof DatosAntecedentesConsulta, string> = {
  vivienda: "antecedentesVivienda", serviciosBasicos: "antecedentesServiciosBasicos",
  alimentacion: "antecedentesAlimentacion", habitos: "antecedentesHabitos",
  hipertension: "antecedentesHipertensionRenal", diabetes: "antecedentesDiabetesMellitus",
  tuberculosis: "antecedentesTuberculosis", chagas: "antecedentesChagas",
  cardiopatia: "antecedentesCardiopatia", asma: "antecedentesAsma", epoc: "antecedentesEpoc",
  enfermedadRenal: "antecedentesEnfermedadRenal", otroPatologico: "antecedentesOtro",
  quirurgicos: "antecedentesQuirurgicos", alergicos: "antecedentesAlergicos", familiares: "antecedentesFamiliares",
};
const leerDatosAntecedentes = (campos?: Record<string, string>): DatosAntecedentesConsulta => {
  const datos = { ...antecedentesConsultaVacios };
  for (const clave of Object.keys(clavesAntecedentesEmergencia) as (keyof DatosAntecedentesConsulta)[]) {
    datos[clave] = campos?.[clavesAntecedentesEmergencia[clave]] || "";
  }
  return datos;
};
const serializarAntecedentes = (datos: DatosAntecedentesConsulta): Record<string, string> =>
  Object.fromEntries((Object.keys(clavesAntecedentesEmergencia) as (keyof DatosAntecedentesConsulta)[]).map((clave) => [clavesAntecedentesEmergencia[clave], datos[clave]]));
type EstudioImagen = {
  id: string;
  itemId?: string;
  tipo: string;
  contraste: "sin contraste" | "con contraste";
  regiones: string[];
};
const estadoEstudio = (orden: OrdenEmergencia) =>
  orden.areaDestino ? (orden.estadoSolicitud === 'recibida' ? 'Recibida por el área' : 'Solicitud enviada') :
  ({
    pendiente: "Pendiente",
    en_curso: "En proceso",
    aplicada: orden.tipo === 'medicamento' ? 'Administración registrada' : "Aplicación registrada",
    cancelada: "Cancelado",
  })[orden.estado];
const horaIngreso = (fecha: string) =>
  new Intl.DateTimeFormat("es-BO", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(fecha));
const horaActual = () => fechaHoraIngresoActual().hora;
const edadPaciente = (nacimiento?: string) => {
  if (!nacimiento) return "No registrada";
  const fecha = new Date(`${nacimiento}T00:00:00`);
  if (Number.isNaN(fecha.getTime())) return "No registrada";
  const hoy = new Date();
  let edad = hoy.getFullYear() - fecha.getFullYear();
  if (
    hoy.getMonth() < fecha.getMonth() ||
    (hoy.getMonth() === fecha.getMonth() && hoy.getDate() < fecha.getDate())
  )
    edad--;
  return edad >= 0 ? `${edad} años` : "No registrada";
};

const mismasCuentas = (
  actuales: CuentaEmergencia[],
  siguientes: CuentaEmergencia[],
) =>
  actuales.length === siguientes.length &&
  actuales.every(
    (cuenta, indice) =>
      cuenta.id === siguientes[indice]?.id &&
      cuenta.revision === siguientes[indice]?.revision &&
      cuenta.fin === siguientes[indice]?.fin,
  );

function GraficaEvolucionSignos({
  mediciones,
  signo,
  camposGrafica = vitalesPredeterminados,
}: {
  mediciones: CuentaEmergencia["signos"];
  signo: string;
  camposGrafica?: readonly (readonly [string, string, string])[];
}) {
  const configuracion =
    camposGrafica.find(([clave]) => clave === signo) ||
    camposGrafica[0] ||
    vitalesPredeterminados[0];
  const [, titulo, unidad] = configuracion;
  const lecturas = [...mediciones]
    .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))
    .map((medicion) => ({
      fecha: medicion.fecha,
      valor: Number(medicion.valores[signo]),
    }))
    .filter((lectura) => Number.isFinite(lectura.valor));

  if (!lecturas.length)
    return (
      <p className="em-vacio em-evolucion-sin-datos">
        No hay registros de {titulo.toLowerCase()} para graficar.
      </p>
    );

  const ancho = 760,
    alto = 280,
    izquierda = 56,
    derecha = 20,
    arriba = 24,
    abajo = 48;
  const valores = lecturas.map((lectura) => lectura.valor);
  const minimoBase = Math.min(...valores),
    maximoBase = Math.max(...valores);
  const margen = Math.max((maximoBase - minimoBase) * 0.12, 1);
  const minimo = minimoBase - margen,
    maximo = maximoBase + margen,
    rango = maximo - minimo || 1;
  const areaAncho = ancho - izquierda - derecha,
    areaAlto = alto - arriba - abajo;
  const x = (indice: number) =>
    lecturas.length === 1
      ? izquierda + areaAncho / 2
      : izquierda + (indice / (lecturas.length - 1)) * areaAncho;
  const y = (valor: number) => arriba + ((maximo - valor) / rango) * areaAlto;
  const puntos = lecturas
    .map((lectura, indice) => `${x(indice)},${y(lectura.valor)}`)
    .join(" ");
  const formatoHora = (fecha: string) =>
    new Intl.DateTimeFormat("es-BO", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(fecha));

  return (
    <section
      className="em-grafica-signos"
      aria-label={`Gráfica temporal de ${titulo}`}
    >
      <div className="em-grafica-resumen">
        <strong>{titulo}</strong>
        <span>
          {lecturas.length} {lecturas.length === 1 ? "medición" : "mediciones"}{" "}
          · {unidad}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${ancho} ${alto}`}
        role="img"
        aria-label={`Evolución de ${titulo} en el tiempo`}
      >
        {[0, 1, 2, 3, 4].map((indice) => {
          const valor = maximo - (indice / 4) * rango;
          const posicionY = arriba + (indice / 4) * areaAlto;
          return (
            <g key={indice}>
              <line
                className="em-grafica-guia"
                x1={izquierda}
                x2={ancho - derecha}
                y1={posicionY}
                y2={posicionY}
              />
              <text
                className="em-grafica-eje"
                x={izquierda - 9}
                y={posicionY + 4}
                textAnchor="end"
              >
                {valor.toFixed(1)}
              </text>
            </g>
          );
        })}
        <line
          className="em-grafica-eje-linea"
          x1={izquierda}
          x2={izquierda}
          y1={arriba}
          y2={alto - abajo}
        />
        <line
          className="em-grafica-eje-linea"
          x1={izquierda}
          x2={ancho - derecha}
          y1={alto - abajo}
          y2={alto - abajo}
        />
        <polyline className="em-grafica-linea" points={puntos} />
        {lecturas.map((lectura, indice) => (
          <g key={`${lectura.fecha}-${indice}`}>
            <circle
              className="em-grafica-punto"
              cx={x(indice)}
              cy={y(lectura.valor)}
              r="4"
            />
            <title>{`${fechaEmergencia(lectura.fecha)}: ${lectura.valor} ${unidad}`}</title>
            {(indice === 0 ||
              indice === lecturas.length - 1 ||
              lecturas.length <= 4) && (
              <text
                className="em-grafica-eje"
                x={x(indice)}
                y={alto - 18}
                textAnchor="middle"
              >
                {formatoHora(lectura.fecha)}
              </text>
            )}
          </g>
        ))}
        <text className="em-grafica-unidad" x={izquierda} y="14">
          {unidad}
        </text>
      </svg>
    </section>
  );
}

export function AtencionMedicaEmergenciasView({
  cuentaInicialId = "",
  camposConfigurados,
}: {
  cuentaInicialId?: string;
  camposConfigurados?: SignoVitalConfig[];
}) {
  const [continuidadInicial] = useState(() =>
    leerContinuidadAtencionEmergencias((clave) =>
      window.sessionStorage.getItem(clave),
    ),
  );
  const [cuentas, setCuentas] = useState<CuentaEmergencia[]>([]),
    [activa, setActiva] = useState(
      cuentaInicialId || continuidadInicial.cuentaId,
    ),
    [busqueda, setBusqueda] = useState("");
  const [subvista, setSubvista] = useState(continuidadInicial.subvista),
    [cargando, setCargando] = useState(true),
    [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);
  const [catalogo, setCatalogo] = useState<ItemEmergencia[]>([]),
    [errorCatalogo, setErrorCatalogo] = useState("");
  const [iniciando, setIniciando] = useState(false),
    [cubiculoNuevo, setCubiculoNuevo] = useState("");
  const [horaIngresoNueva, setHoraIngresoNueva] = useState("");
  const [fechaIngresoNueva, setFechaIngresoNueva] = useState("");
  const [selectorCubiculoAbierto, setSelectorCubiculoAbierto] = useState(false),
    [errorCubiculo, setErrorCubiculo] = useState("");
  const [datosNuevos, setDatosNuevos] = useState({
    nombres: "",
    apellidos: "",
    documento: "",
    nacimiento: "",
    telefono: "",
    sexo: "",
    direccion: "",
    familiar: "",
    parentesco: "",
    referenciaFamiliar: "",
    telefonoFamiliar: "",
    documentoFamiliar: "",
  });
  const [mostrarAcompanante, setMostrarAcompanante] = useState(false);
  const guardando = useRef(false),
    secuencia = useRef(0),
    formularioSucio = useRef(false),
    solicitud = useRef(crypto.randomUUID());
  async function cargar(): Promise<boolean> {
    if (guardando.current) return true;
    const lectura = ++secuencia.current;
    try {
      const datos = await apiEmergencias<{ cuentas: CuentaEmergencia[] }>();
      if (lectura === secuencia.current) {
        setCuentas((actuales) =>
          mismasCuentas(actuales, datos.cuentas) ? actuales : datos.cuentas,
        );
        setError("");
      }
      return true;
    } catch (e) {
      if (lectura === secuencia.current) setError((e as Error).message);
      return false;
    } finally {
      setCargando(false);
    }
  }
  async function cargarCatalogo() {
    try {
      setCatalogo(await apiEmergencias<ItemEmergencia[]>("/catalogo"));
      setErrorCatalogo("");
    } catch (e) {
      setErrorCatalogo((e as Error).message);
    }
  }
  useEffect(() => {
    let cancelado = false,
      temporizador = 0,
      erroresConsecutivos = 0;
    const programar = (demora: number) => {
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => void actualizar(), demora);
    };
    const actualizar = async () => {
      const correcto = await cargar();
      if (cancelado) return;
      erroresConsecutivos = correcto ? 0 : Math.min(erroresConsecutivos + 1, 3);
      programar(
        document.hidden
          ? 30_000
          : correcto
            ? 5_000
            : 5_000 * 2 ** erroresConsecutivos,
      );
    };
    const alCambiarVisibilidad = () => {
      if (!document.hidden) void actualizar();
    };
    void actualizar();
    void cargarCatalogo();
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
      secuencia.current++;
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    };
  }, []);
  useEffect(() => {
    try {
      if (activa) window.sessionStorage.setItem(CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS, activa);
      else window.sessionStorage.removeItem(CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS);
      window.sessionStorage.setItem(`${CLAVE_CONTINUIDAD_ATENCION_EMERGENCIAS}:subvista`, subvista);
    } catch { /* Continuidad opcional si el navegador deshabilita el almacenamiento de sesión. */ }
  }, [activa, subvista]);
  useEffect(() => {
    if (
      cuentaInicialId &&
      cuentas.some((cuenta) => cuenta.id === cuentaInicialId)
    )
      setActiva(cuentaInicialId);
  }, [cuentaInicialId, cuentas]);
  const cuenta = cuentas.find((c) => c.id === activa);
  const visibles = cuentas.filter(
    (c) =>
      (subvista === "historial" ? Boolean(c.fin) : !c.fin) &&
      `${c.cubiculo} ${nombrePaciente(c)} ${c.identidad?.documento || ""}`
        .toLowerCase()
        .includes(busqueda.toLowerCase()),
  );
  const totalPaginas = Math.max(1, Math.ceil(visibles.length / 25)),
    paginaActual = Math.min(pagina, totalPaginas),
    cuentasPagina = visibles.slice((paginaActual - 1) * 25, paginaActual * 25);
  const cubiculosDisponibles = cubiculosEmergencias.filter(
    (cubiculo) =>
      !cuentas.some((cuenta) => !cuenta.fin && cuenta.cubiculo === cubiculo.id),
  );
  const volverAlListado = () => {
    if (
      formularioSucio.current &&
      !window.confirm(
        "Hay datos sin guardar. ¿Volver al listado y descartar el borrador?",
      )
    )
      return;
    descartarBorradorAtencionPaciente(activa);
    formularioSucio.current = false;
    setActiva("");
  };
  async function iniciarAtencion(evento: FormEvent) {
    evento.preventDefault();
    if (guardando.current) return;
    if (!cubiculoNuevo) {
      setErrorCubiculo("Selecciona un cubículo de atención antes de iniciar.");
      setSelectorCubiculoAbierto(true);
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLButtonElement>(
            ".em-medica-nueva .em-selector-cubiculo > button",
          )
          ?.focus(),
      );
      return;
    }
    setErrorCubiculo("");
    guardando.current = true;
    setError("");
    try {
      const identidad = Object.fromEntries(
        Object.entries(datosNuevos).filter(([, valor]) => valor.trim()),
      );
      const creada = await apiEmergencias<CuentaEmergencia>("", {
        cubiculo: cubiculoNuevo,
        identidad: Object.keys(identidad).length ? identidad : null,
        inicio: inicioEnIso(fechaIngresoNueva, horaIngresoNueva),
        solicitudId: solicitud.current,
      });
      setCuentas((actuales) => [
        creada,
        ...actuales.filter((item) => item.id !== creada.id),
      ]);
      setActiva(creada.id);
      setIniciando(false);
      setCubiculoNuevo("");
      setHoraIngresoNueva("");
      setFechaIngresoNueva("");
      setSelectorCubiculoAbierto(false);
      solicitud.current = crypto.randomUUID();
      setDatosNuevos({
        nombres: "",
        apellidos: "",
        documento: "",
        nacimiento: "",
        telefono: "",
        sexo: "",
        direccion: "",
        familiar: "",
        parentesco: "",
        referenciaFamiliar: "",
        telefonoFamiliar: "",
        documentoFamiliar: "",
      });
      setMostrarAcompanante(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      guardando.current = false;
    }
  }
  return (
    <section
      className="emergencias-vista em-medica"
      onPointerDownCapture={() =>
        window.dispatchEvent(new Event("clinico:replegar-sidebar"))
      }
      onFocusCapture={() =>
        window.dispatchEvent(new Event("clinico:replegar-sidebar"))
      }
    >
      <header
        className={`em-cabecera ${cuenta ? "em-cabecera-con-paciente" : ""}`}
      >
        {cuenta && (
          <button
            type="button"
            className="em-volver-listado"
            onClick={volverAlListado}
          >
            <Icon name="chevronLeft" size={17} /> Regresar
          </button>
        )}
        <div className="em-cabecera-titulo">
          {!cuenta && (
            <HorizontalSubvistaNav
              className="em-subvistas"
              ariaLabel="Vistas de atención médica"
            >
              <button
                type="button"
                className={subvista === "atencion" ? "activo" : ""}
                onClick={() => {
                  setSubvista("atencion");
                  setPagina(1);
                }}
              >
                <span>
                  <Icon name="patient" size={16} />
                </span>
                <strong>Atención emergencias</strong>
              </button>
              <button
                type="button"
                className={subvista === "historial" ? "activo" : ""}
                onClick={() => {
                  setSubvista("historial");
                  setPagina(1);
                }}
              >
                <span>
                  <Icon name="fileText" size={16} />
                </span>
                <strong>Historial de atención</strong>
              </button>
            </HorizontalSubvistaNav>
          )}
        </div>
        {!cuenta && (
          <div className="em-medica-cabecera-acciones">
            <button
              className="em-actualizar"
              type="button"
              onClick={() => void cargar()}
            >
              <Icon name="refresh" size={18} /> Actualizar
            </button>
            {subvista === "atencion" && (
              <button
                className="em-primario em-iniciar-atencion"
                type="button"
                onClick={() => {
                  const fechaHora = fechaHoraIngresoActual();
                  setFechaIngresoNueva(fechaHora.fecha);
                  setHoraIngresoNueva(fechaHora.hora);
                  setMostrarAcompanante(false);
                  setIniciando(true);
                }}
              >
                <Icon name="plus" size={20} strokeWidth={2.3} /> Iniciar
                atención
              </button>
            )}
          </div>
        )}
      </header>
      {iniciando && (
        <div
          className="em-modal-inicio"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setIniciando(false);
          }}
        >
          <form
            className="em-panel em-medica-nueva"
            role="dialog"
            aria-modal="true"
            aria-labelledby="em-medica-inicio-titulo"
            onSubmit={iniciarAtencion}
          >
            <header>
              <div>
                <span>INGRESO DIRECTO</span>
                <h3 id="em-medica-inicio-titulo">Iniciar atención médica</h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setIniciando(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </header>
            <div className="em-inicio-datos">
              <div
                className="em-selector-cubiculo"
                onKeyDown={(evento) => {
                  if (evento.key === "Escape")
                    setSelectorCubiculoAbierto(false);
                }}
              >
                <span>Cubículo de atención *</span>
                <button
                  type="button"
                  disabled={guardando.current || !cubiculosDisponibles.length}
                  className={cubiculoNuevo ? "seleccionado" : ""}
                  aria-haspopup="listbox"
                  aria-expanded={selectorCubiculoAbierto}
                  onClick={() =>
                    setSelectorCubiculoAbierto((abierto) => !abierto)
                  }
                >
                  {cubiculoNuevo
                    ? nombreCubiculo(cubiculoNuevo)
                    : cubiculosDisponibles.length
                      ? "Selecciona un cubículo"
                      : "No hay cubículos libres"}
                  <Icon name="chevronDown" size={16} />
                </button>
                {selectorCubiculoAbierto && (
                  <div
                    className="em-opciones-cubiculo"
                    role="listbox"
                    aria-label="Cubículo de atención"
                  >
                    {cubiculosDisponibles.map((cubiculo) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={cubiculoNuevo === cubiculo.id}
                        key={cubiculo.id}
                        onClick={() => {
                          setCubiculoNuevo(cubiculo.id);
                          setSelectorCubiculoAbierto(false);
                          setErrorCubiculo("");
                          solicitud.current = crypto.randomUUID();
                        }}
                      >
                        {cubiculoNuevo === cubiculo.id && (
                          <Icon name="check" size={15} />
                        )}
                        {cubiculo.nombre}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <label className="em-hora-ingreso">
                Fecha de atención
                <input
                  type="date"
                  required
                  value={fechaIngresoNueva}
                  onChange={(evento) =>
                    setFechaIngresoNueva(evento.target.value)
                  }
                />
              </label>
              <label className="em-hora-ingreso">
                Hora de atención *
                <input
                  type="time"
                  required
                  value={horaIngresoNueva}
                  onChange={(evento) =>
                    setHoraIngresoNueva(evento.target.value)
                  }
                />
              </label>
            </div>
            {!cubiculosDisponibles.length && (
              <p className="em-error em-error-cubiculo" role="alert">
                No hay cubículos libres. Finaliza, da de alta o traslada a un
                paciente para liberar un espacio.
              </p>
            )}
            {errorCubiculo && (
              <p className="em-error em-error-cubiculo" role="alert">
                {errorCubiculo}
              </p>
            )}
            {error && (
              <p className="em-error em-error-cubiculo" role="alert">
                {error}
              </p>
            )}
            <fieldset>
              <legend>Paciente · opcional</legend>
              <PacienteIngresoEmergencia
                onSeleccionar={(p) =>
                  setDatosNuevos((actual) => ({
                    ...actual,
                    nombres: p?.nombres || "",
                    apellidos: p
                      ? [p.primerApellido, p.segundoApellido]
                          .filter(Boolean)
                          .join(" ")
                      : "",
                    documento: p?.numeroDocumento || "",
                    nacimiento: p?.fechaNacimiento || "",
                    telefono: p?.telefono || "",
                    sexo: p?.sexo || "",
                    direccion: p?.direccion || "",
                  }))
                }
              />
            </fieldset>
            <div className="em-acompanante-toggle">
              <button
                type="button"
                aria-expanded={mostrarAcompanante}
                aria-controls="em-medica-acompanante"
                onClick={() => setMostrarAcompanante((abierto) => !abierto)}
              >
                <Icon
                  name={mostrarAcompanante ? "chevronDown" : "plus"}
                  size={16}
                />
                {mostrarAcompanante
                  ? "Ocultar datos del acompañante/responsable"
                  : "Registrar acompañante/responsable"}
              </button>
            </div>
            <fieldset
              id="em-medica-acompanante"
              className="em-medica-acompanante"
              hidden={!mostrarAcompanante}
            >
              <legend>Datos del acompañante / responsable · opcionales</legend>
              <div className="em-form-grid">
                {(
                  [
                    ["familiar", "Nombre completo", "text"],
                    ["parentesco", "Parentesco", "text"],
                    ["referenciaFamiliar", "Número de referencia", "text"],
                    ["telefonoFamiliar", "Teléfono", "tel"],
                    ["documentoFamiliar", "Documento de identidad", "text"],
                  ] as const
                ).map(([campo, etiqueta, tipo]) => (
                  <label key={campo}>
                    {etiqueta}
                    <input
                      type={tipo}
                      maxLength={200}
                      value={datosNuevos[campo]}
                      onChange={(evento) =>
                        setDatosNuevos((actual) => ({
                          ...actual,
                          [campo]: evento.target.value,
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            <footer>
              <button
                type="button"
                onClick={() => {
                  setIniciando(false);
                  setMostrarAcompanante(false);
                }}
              >
                Cancelar
              </button>
              <button className="em-primario" disabled={guardando.current}>
                <Icon name="plus" size={16} /> Iniciar y atender
              </button>
            </footer>
          </form>
        </div>
      )}
      <div className="em-medica-layout">
        {!cuenta && (
          <aside className="em-panel em-cubiculos">
            <label className="em-buscar">
              <Icon name="search" size={16} />
              <input
                placeholder="Paciente, CI o cubículo"
                aria-label="Buscar paciente de emergencias"
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPagina(1);
                }}
              />
            </label>
            <small className="em-subvista-ayuda">
              {subvista === "historial"
                ? "Atenciones finalizadas"
                : "Atenciones activas en cubículos de emergencia"}
            </small>
            {!!visibles.length && (
              <div className="em-lista-cabecera" role="row">
                <span>Cubículo</span>
                <span>Paciente</span>
                <span>N.º HCL</span>
                <span>Edad</span>
                <span>Sexo</span>
                <span>Hora ingreso</span>
                <span>Acción</span>
              </div>
            )}
            {cuentasPagina.map((c) => (
              <button
                key={c.id}
                className="em-cubiculo"
                disabled={guardando.current}
                onClick={() => {
                  if (guardando.current) return;
                  if (
                    formularioSucio.current &&
                    !window.confirm(
                      "Hay datos sin guardar. ¿Atender a este paciente y descartar el borrador?",
                    )
                  )
                    return;
                  descartarBorradorAtencionPaciente(activa);
                  formularioSucio.current = false;
                  setActiva(c.id);
                }}
              >
                <strong>{nombreCubiculo(c.cubiculo)}</strong>
                <span className="em-paciente-lista">{nombrePaciente(c)}</span>
                <span>{c.identidad?.historiaClinica || "Sin registro"}</span>
                <span>{edadPaciente(c.identidad?.nacimiento)}</span>
                <span>{c.identidad?.sexo || "No registrado"}</span>
                <time>{horaIngreso(c.inicio)}</time>
                <span className="em-accion-lista">Atender</span>
              </button>
            ))}
            {!visibles.length && (
              <p className="em-vacio">
                {cargando
                  ? "Cargando pacientes…"
                  : "No hay atenciones activas. Puedes iniciar una desde esta vista."}
              </p>
            )}
            {visibles.length > 25 && (
              <nav
                className="em-paginacion-lista"
                aria-label="Paginación de atenciones"
              >
                <button
                  type="button"
                  disabled={paginaActual === 1}
                  onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
                >
                  <Icon name="chevronLeft" size={16} /> Anterior
                </button>
                <span>
                  Página {paginaActual} de {totalPaginas} · {visibles.length}{" "}
                  atenciones
                </span>
                <button
                  type="button"
                  disabled={paginaActual === totalPaginas}
                  onClick={() =>
                    setPagina((actual) => Math.min(totalPaginas, actual + 1))
                  }
                >
                  Siguiente <Icon name="chevronRight" size={16} />
                </button>
              </nav>
            )}
          </aside>
        )}
        {cuenta ? (
          <AtencionPaciente
            key={cuenta.id}
            {...{ cuenta, catalogo, errorCatalogo, cargarCatalogo, camposConfigurados }}
            alEditar={(valor) => {
              formularioSucio.current = valor;
            }}
            ejecutar={async (ruta, body) => {
              if (guardando.current)
                throw new Error("Espera a que termine la operación actual.");
              guardando.current = true;
              secuencia.current++;
              try {
                const actualizada = await apiEmergencias<CuentaEmergencia>(
                  ruta,
                  body,
                );
                secuencia.current++;
                setCuentas((prev) =>
                  prev.map((c) => (c.id === actualizada.id ? actualizada : c)),
                );
              } finally {
                guardando.current = false;
              }
            }}
          />
        ) : null}
      </div>
    </section>
  );
}

function AtencionPaciente({
  cuenta,
  catalogo,
  errorCatalogo,
  cargarCatalogo,
  camposConfigurados,
  ejecutar,
  alEditar,
}: {
  cuenta: CuentaEmergencia;
  catalogo: ItemEmergencia[];
  errorCatalogo: string;
  cargarCatalogo: () => Promise<void>;
  camposConfigurados?: SignoVitalConfig[];
  ejecutar: (ruta: string, body: object) => Promise<void>;
  alEditar: (valor: boolean) => void;
}) {

  const [borradorInicial] = useState(() => leerBorradorAtencionPaciente(cuenta.id));
  const [epicrisisAbierta, setEpicrisisAbierta] = useState(borradorInicial.epicrisisAbierta === true);
  const [hayIndicacionesBorrador, setHayIndicacionesBorrador] = useState(false);
  const catalogoServicios = useServiciosSignosVitales();
  const catalogoSignos = useCatalogoSignosVitales(
    camposConfigurados,
    signosVitalesIniciales,
  );
  const idsEmergencias = catalogoServicios.servicios.find(
    (servicio) => servicio.id === "emergencias",
  )?.signos;
  const camposEmergencia = useMemo(
    () =>
      idsEmergencias
        ? camposParaServicio(catalogoSignos.signos, idsEmergencias)
        : [],
    [catalogoSignos.signos, idsEmergencias],
  );
  const vitales = useMemo(
    () =>
      camposEmergencia.filter(campo => !cuenta.estaturaReutilizable || !esCampoEstatura(campo)).map(
        ({ id, etiqueta, unidad }) => [id, etiqueta, unidad] as const,
      ),
    [camposEmergencia, Boolean(cuenta.estaturaReutilizable)],
  );
  const vitalesGraficables = useMemo(
    () =>
      camposEmergencia
        .filter((campo) => campo.tipo !== "Texto" && (!cuenta.estaturaReutilizable || !esCampoEstatura(campo)))
        .map((campo) => [campo.id, campo.etiqueta, campo.unidad] as const),
    [camposEmergencia, Boolean(cuenta.estaturaReutilizable)],
  );
  const [cierre, setCierre] = useState<BorradorAtencionPaciente["cierre"]>(() => borradorInicial.cierre || null);
  const [orden, setOrden] = useState<BorradorOrden | null>(() => borradorInicial.orden || null),
    [buscarItem, setBuscarItem] = useState(() => borradorInicial.buscarItem || "");
  const [busquedaPrescripcion, setBusquedaPrescripcion] = useState(() => borradorInicial.busquedaPrescripcion || "");
  const [estudiosImagen, setEstudiosImagen] = useState<EstudioImagen[]>(() => borradorInicial.estudiosImagen || []),
    [tipoImagen, setTipoImagen] = useState(() => borradorInicial.tipoImagen || "");
  const [valoresSignos, setValoresSignos] = useState<Record<string, string>>(
      () => borradorInicial.valoresSignos || {},
    ),
    [observacionSignos, setObservacionSignos] = useState(() => borradorInicial.observacionSignos || "");
  const [signosEvolucion, setSignosEvolucion] = useState<string[]>([]);
  const [registroSignosAbierto, setRegistroSignosAbierto] = useState(() => borradorInicial.registroSignosAbierto || false),
    [horaSignos, setHoraSignos] = useState(() => borradorInicial.horaSignos || horaActual());
  const evolucionDialogo = useRef<HTMLDialogElement>(null);
  const evaluacionActual = cuenta.evaluaciones?.at(-1);
  const evaluacionNota = [...(cuenta.evaluaciones || [])].reverse().find(evaluacion => Object.prototype.hasOwnProperty.call(evaluacion.campos || {}, "notaMedica"));
  const notaGuardada = evaluacionNota?.campos.notaMedica || "";
  const [notaMedica, setNotaMedica] = useState(() => borradorInicial.notaMedica ?? notaGuardada);
  const evaluacionAntecedentes = [...(cuenta.evaluaciones || [])].reverse().find((evaluacion) =>
    Object.values(clavesAntecedentesEmergencia).some((clave) => Object.prototype.hasOwnProperty.call(evaluacion.campos || {}, clave)),
  );
  const [identidad, setIdentidad] = useState<BorradorAtencionPaciente["identidad"]>(() => borradorInicial.identidad || null);
  const [antecedentes, setAntecedentes] = useState<DatosAntecedentesConsulta>(() =>
    borradorInicial.antecedentes || leerDatosAntecedentes(evaluacionAntecedentes?.campos),
  );
  const antecedentesPersistidos = leerDatosAntecedentes(
    evaluacionAntecedentes?.campos,
  );
  const antecedentesPersistidosKey = JSON.stringify([
    cuenta.id,
    evaluacionAntecedentes?.id,
    ...Object.values(antecedentesPersistidos),
  ]);
  const antecedentesKeyInicial = useRef(antecedentesPersistidosKey);
  const [ocupado, setOcupado] = useState(false),
    [error, setError] = useState(""),
    [mensaje, setMensaje] = useState("");
  const [historiaClinicaAbierta, setHistoriaClinicaAbierta] = useState(false);
  const [subvistaClinica, setSubvistaClinica] = useState<"atencion" | "evolucion" | "resultados" | "imagenes" | "historia" | "epicrisis">("atencion");
  useEffect(() => setSubvistaClinica("atencion"), [cuenta.id]);
  useEffect(() => {
    setSignosEvolucion(vitalesGraficables.slice(0, 2).map(([id]) => id));
  }, [vitalesGraficables]);
  useEffect(() => {
    if (antecedentesKeyInicial.current === antecedentesPersistidosKey) return;
    antecedentesKeyInicial.current = antecedentesPersistidosKey;
    if (!borradorInicial.antecedentes) setAntecedentes(antecedentesPersistidos);
  }, [antecedentesPersistidosKey]);
  const [cobroAbierto, setCobroAbierto] = useState(false),
    [montoRecibido, setMontoRecibido] = useState("");
  const solicitudCobro = useRef<{ id: string; monto: number } | null>(null);
  const [ahoraCobro, setAhoraCobro] = useState(Date.now);
  useEffect(() => { const intervalo = window.setInterval(() => setAhoraCobro(Date.now()), 30_000); return () => window.clearInterval(intervalo); }, []);
  const montoPagado = cuenta.resumenCobro?.pagado ?? (cuenta.pagos ?? []).reduce((s, pago) => s + pago.importe, 0);
  const [confirmarLiberacion, setConfirmarLiberacion] = useState(false);
  const bloqueo = useRef(false),
    editorOrden = useRef<HTMLDivElement>(null);
  const hayBorrador = Boolean(
    cierre || orden || identidad || hayIndicacionesBorrador || Object.values(valoresSignos).some(Boolean) ||
    observacionSignos.trim() || registroSignosAbierto || buscarItem.trim() ||
    busquedaPrescripcion.trim() || estudiosImagen.length ||
    JSON.stringify(antecedentes) !== JSON.stringify(antecedentesPersistidos) || notaMedica !== notaGuardada,
  );
  useEffect(() => {
    const clave = `${CLAVE_BORRADOR_ATENCION_EMERGENCIAS}${cuenta.id}`;
    try {
      if (!hayBorrador && !epicrisisAbierta) {
        window.sessionStorage.removeItem(clave);
        return;
      }
      const borrador: BorradorAtencionPaciente = {
        epicrisisAbierta,
        cierre, orden, buscarItem, busquedaPrescripcion, estudiosImagen, tipoImagen,
        valoresSignos, observacionSignos, registroSignosAbierto, horaSignos,
        identidad, antecedentes, notaMedica,
      };
      window.sessionStorage.setItem(clave, JSON.stringify(borrador));
    } catch { /* Continuidad opcional si el navegador deshabilita el almacenamiento de sesión. */ }
  }, [cuenta.id, epicrisisAbierta, hayBorrador, cierre, orden, buscarItem, busquedaPrescripcion, estudiosImagen, tipoImagen, valoresSignos, observacionSignos, registroSignosAbierto, horaSignos, identidad, antecedentes, notaMedica]);
  useEffect(() => {
    alEditar(hayBorrador);
  }, [hayBorrador]);
  async function guardar(ruta: string, body: object, aviso: string) {
    if (bloqueo.current) return false;
    bloqueo.current = true;
    setOcupado(true);
    setError("");
    setMensaje("");
    try {
      await ejecutar(ruta, body);
      setMensaje(aviso);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      bloqueo.current = false;
      setOcupado(false);
    }
  }
  function abrirOrden(
    tipo: string,
    existente?: OrdenEmergencia,
    item?: ItemEmergencia,
  ) {
    if (
      orden &&
      !window.confirm("¿Descartar el borrador de la indicación actual?")
    )
      return;
    setOrden(
      existente
        ? { ...existente }
        : {
            ...nuevaOrden(tipo),
            ...(item ? { itemId: item.id, titulo: item.nombre } : {}),
          },
    );
    setBuscarItem("");
    setEstudiosImagen(tipo === 'imagenologia' && item ? [{ id: crypto.randomUUID(), itemId: item.id, tipo: item.nombre, contraste: 'sin contraste', regiones: [] }] : []);
    setTipoImagen("Rayos X");
    window.setTimeout(
      () =>
        editorOrden.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        }),
      0,
    );
  }
  const ultimoSigno = [...cuenta.signos].sort(
    (a, b) => Date.parse(b.fecha) - Date.parse(a.fecha),
  )[0];
  const abrirRegistroSignos = () => {
    setValoresSignos({});
    setObservacionSignos("");
    setHoraSignos(horaActual());
    setRegistroSignosAbierto(true);
  };
  const totalConsumido = cuenta.consumos.reduce(
    (total, consumo) => total + importeConsumoEmergencia(consumo, ahoraCobro),
    0,
  );
  const saldoPendiente = Math.max(0, totalConsumido - montoPagado - (cuenta.resumenCobro?.descuento ?? 0));
  useEffect(() => { if (cobroAbierto) setMontoRecibido(saldoPendiente.toFixed(2)); }, [cobroAbierto, saldoPendiente]);
  const estudios = (cuenta.ordenes || []).filter((ordenActual) =>
    ordenActual.tipo === (subvistaClinica === "imagenes" ? "imagenologia" : "laboratorio"),
  );
  const consultaPrescripcion = busquedaPrescripcion
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const coincidenciasPrescripcion = catalogo.filter((item) =>
    `${item.nombre} ${item.codigo} ${item.categoria || ""} ${item.grupo || ""}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .includes(consultaPrescripcion),
  );
  const datosPaciente = cuenta.identidad || {};
  const edadReferencia = parseInt(edadPaciente(datosPaciente.nacimiento), 10) || null;
  const guardarAntecedentes = async () => {
    const ruta = evaluacionActual?.id
      ? `/${cuenta.id}/evaluacion/${encodeURIComponent(evaluacionActual.id)}/editar`
      : `/${cuenta.id}/evaluacion`;
    await guardar(
      ruta,
      { revision: cuenta.revision, campos: serializarAntecedentes(antecedentes) },
      "Antecedentes guardados.",
    );
  };
  const liberarCubiculo = () => {
    if (saldoPendiente > 0) {
      setCobroAbierto(true);
      return;
    }
    setConfirmarLiberacion(true);
  };
  const confirmarSalidaCubiculo = () => {
    setConfirmarLiberacion(false);
    setCierre({
      condicionEgreso: "vivo",
      causaEgreso: "hospitalaria",
      observacionEgreso: "",
    });
    window.setTimeout(
      () =>
        document
          .querySelector<HTMLElement>(".em-cierre-emergencia")
          ?.scrollIntoView({ behavior: "smooth", block: "center" }),
      0,
    );
  };
  const modalSignos = registroSignosAbierto && (
              <div
                className="em-modal-orden em-modal-signos"
                role="presentation"
                onMouseDown={(evento) => {
                  if (evento.target === evento.currentTarget)
                    setRegistroSignosAbierto(false);
                }}
              >
                <section
                  className="em-panel em-orden-estudio"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="em-registro-signos-titulo"
                >
                  <header className="em-panel-titulo">
                    <div>
                      <h3 id="em-registro-signos-titulo">
                        Registrar signos vitales
                      </h3>
                      <small>
                        La hora actual se propone automáticamente; puedes
                        corregirla si la medición fue tomada antes.
                      </small>
                    </div>
                    <button
                      type="button"
                      aria-label="Cerrar"
                      onClick={() => setRegistroSignosAbierto(false)}
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </header>
                  {error && <p role="alert">{error}</p>}
                  <form
                    onSubmit={async (evento) => {
                      evento.preventDefault();
                      const valores = Object.fromEntries(
                        Object.entries(valoresSignos)
                          .filter(([id, valor]) => valor !== "" && !(cuenta.estaturaReutilizable && camposEmergencia.some(campo => campo.id === id && esCampoEstatura(campo))))
                          .map(([campo, valor]) => [campo, valor]),
                      );
                      if (!Object.keys(valores).length) {
                        setError("Registra al menos un signo vital.");
                        return;
                      }
                      if (
                        await guardar(
                          `/${cuenta.id}/signos`,
                          {
                            valores,
                            observacion: observacionSignos,
                            hora: horaSignos,
                          },
                          "Signos vitales guardados.",
                        )
                      )
                        setRegistroSignosAbierto(false);
                    }}
                  >
                    <label className="em-hora-registro">
                      Hora de medición
                      <input
                        type="time"
                        required
                        value={horaSignos}
                        onChange={(evento) =>
                          setHoraSignos(evento.target.value)
                        }
                      />
                    </label>
                    <div className="em-medica-vitales signos-tarjetas">
                      {camposEmergencia.filter(campo => !cuenta.estaturaReutilizable || !esCampoEstatura(campo)).map(
                        ({ id, etiqueta, unidad, tipo, rango }) => (
                        <TarjetaSigno key={id} etiqueta={etiqueta} unidad={unidad} rango={rango} edad={edadReferencia} valor={valoresSignos[id]}>
                            <input
                              type={tipo === "Texto" ? "text" : "number"}
                              step={tipo === "Número entero" ? "1" : "any"}
                              value={valoresSignos[id] || ""}
                              onChange={(evento) =>
                                setValoresSignos((actual) => ({
                                  ...actual,
                                  [id]: evento.target.value,
                                }))
                              }
                            />
                        </TarjetaSigno>
                        ),
                      )}
                    </div>
                    {(catalogoSignos.cargando ||
                      catalogoServicios.cargando) && (
                      <p role="status">
                        Cargando los signos configurados para Emergencias…
                      </p>
                    )}
                    {cuenta.estaturaReutilizable && <p className="em-estatura-registrada"><strong>Estatura registrada: {cuenta.estaturaReutilizable.valor} cm</strong><span>Se reutiliza entre los 18 y 60 años.</span></p>}
                    {(catalogoSignos.error || catalogoServicios.error) && (
                      <p role="alert">
                        {catalogoSignos.error || catalogoServicios.error}
                      </p>
                    )}
                    {!catalogoSignos.cargando &&
                      !catalogoServicios.cargando &&
                      !camposEmergencia.length && (
                        <p role="status">
                          No hay signos vitales asignados al servicio de Emergencias.
                        </p>
                      )}
                    <label>
                      Observación
                      <textarea
                        maxLength={1000}
                        value={observacionSignos}
                        onChange={(evento) =>
                          setObservacionSignos(evento.target.value)
                        }
                        placeholder="Opcional"
                      />
                    </label>
                    <div className="em-acciones">
                      <button
                        type="button"
                        onClick={() => setRegistroSignosAbierto(false)}
                      >
                        Cancelar
                      </button>
                      <button className="em-primario" disabled={ocupado}>Guardar signos</button>
                    </div>
                  </form>
                </section>
              </div>
            );
  if (epicrisisAbierta) {
    return <><EpicrisisEmergenciaModal abrirSignos={abrirRegistroSignos} key={cuenta.id} cuenta={cuenta} onCerrar={() => setEpicrisisAbierta(false)} />{modalSignos}</>;
  }
  return (
    <div className="em-medica-atencion">
      <main key={`paneles-atencion-v2-${cuenta.id}`} className="em-trabajo">
        <div className="em-panel em-resumen em-medica-resumen">
          <div className="em-resumen-identidad em-ficha-paciente">
            <div className="em-identidad-fila">
              <div className="em-medica-identidad-paciente">
                <span className="em-resumen-avatar" aria-hidden="true"><Icon name="patient" size={24} /></span>
                <div className="em-medica-identidad-etiqueta">
                  <small>Paciente</small>
                </div>
                <strong>{nombrePaciente(cuenta)}</strong>
              </div>
              <div>
                <small>Edad</small>
                <strong>{edadPaciente(datosPaciente.nacimiento)}</strong>
              </div>
              <div>
                <small>Sexo</small>
                <strong>{datosPaciente.sexo || "No registrado"}</strong>
              </div>
            </div>
            <div className="em-identidad-fila em-identidad-fila-familiar">
              <div>
                <small>Familiar o responsable</small>
                <strong>{datosPaciente.familiar || "Sin registro"}</strong>
              </div>
              <div>
                <small>Número de referencia</small>
                <strong>
                  {datosPaciente.referenciaFamiliar || "Sin registro"}
                </strong>
              </div>
            </div>
            <div className="em-identidad-fila em-cuenta-indicadores">
              <div>
                <small>Número de CI</small>
                <strong>{datosPaciente.ci || datosPaciente.documento || datosPaciente.numeroDocumento || "Sin registro"}</strong>
              </div>
              <div>
                <small>Cubículo</small>
                <strong>{nombreCubiculo(cuenta.cubiculo)}</strong>
              </div>
              <div>
                <small>Hora de ingreso</small>
                <strong>{horaIngreso(cuenta.inicio)}</strong>
              </div>
            </div>
          </div>
          <div className="em-total-acciones">
            <div className="em-total-consumido">
              <small>Total consumido</small>
              <strong>Bs {totalConsumido.toFixed(2)}</strong>
            </div>
            <button
              className="em-ver-historia"
              type="button"
              onClick={() => setHistoriaClinicaAbierta(true)}
            >
              <Icon name="fileText" size={15} /> Historia clínica
            </button>
            {!cuenta.fin && datosPacienteIncompletos(cuenta.identidad) && (
              <button
                className="em-completar-paciente"
                type="button"
                onClick={() =>
                  setIdentidad({
                    revision: cuenta.revision,
                    datos: { ...datosPaciente },
                  })
                }
              >
                <Icon name="edit" size={15} /> Completar datos del paciente
              </button>
            )}
            {!cuenta.fin && (
              <button
                className="em-liberar-cubiculo"
                type="button"
                onClick={liberarCubiculo}
              >
                <Icon name="close" size={15} /> Liberar cubículo
              </button>
            )}
          </div>
        </div>
        <section className="em-subvistas-clinicas" aria-label="Subvistas de atención de emergencia">
          <nav className="em-subvistas-clinicas-tabs" aria-label="Secciones de atención">
            <button type="button" className={subvistaClinica === "atencion" ? "activa" : ""} aria-current={subvistaClinica === "atencion" ? "page" : undefined} onClick={() => setSubvistaClinica("atencion")}><Icon name="userCheck" size={16} /> Atención médica</button>
            <button type="button" className={subvistaClinica === "evolucion" ? "activa" : ""} aria-current={subvistaClinica === "evolucion" ? "page" : undefined} onClick={() => setSubvistaClinica("evolucion")}><Icon name="heartbeat" size={16} /> Evolución</button>
            <button type="button" className={subvistaClinica === "resultados" ? "activa" : ""} aria-current={subvistaClinica === "resultados" ? "page" : undefined} onClick={() => setSubvistaClinica("resultados")}><Icon name="lab" size={16} /> Resultados laboratorios</button>
            <button type="button" className={subvistaClinica === "imagenes" ? "activa" : ""} aria-current={subvistaClinica === "imagenes" ? "page" : undefined} onClick={() => setSubvistaClinica("imagenes")}><Icon name="image" size={16} /> Imágenes</button>
            <button type="button" className={subvistaClinica === "historia" ? "activa" : ""} aria-current={subvistaClinica === "historia" ? "page" : undefined} onClick={() => setSubvistaClinica("historia")}><Icon name="fileText" size={16} /> Historia clínica</button>
            <button type="button" className={subvistaClinica === "epicrisis" ? "activa" : ""} aria-current={subvistaClinica === "epicrisis" ? "page" : undefined} onClick={() => setSubvistaClinica("epicrisis")}><Icon name="clipboardMedical" size={16} /> Epicrisis</button>
          </nav>
        </section>
        <div className={`em-atencion-contenido${subvistaClinica === "atencion" ? " em-atencion-con-lateral" : ""}`}>
        <div className="em-trabajo">
        {error && (
          <div className="em-error" role="alert">
            {error}
          </div>
        )}
        {mensaje && <AvisoTemporal mensaje={mensaje} />}
        {cobroAbierto && (
          <div
            className="em-modal-orden"
            role="presentation"
            onMouseDown={(evento) => {
              if (evento.target === evento.currentTarget)
                setCobroAbierto(false);
            }}
          >
            <section
              className="em-panel em-cobro-cuenta"
              role="dialog"
              aria-modal="true"
            >
              <header className="em-panel-titulo">
                <div>
                  <h3>Cobro pendiente de la cuenta</h3>
                  <small>El cubículo se libera al completar el saldo.</small>
                </div>
                <button type="button" onClick={() => setCobroAbierto(false)}>
                  <Icon name="close" size={18} />
                </button>
              </header>
              <div className="em-cobro-detalle">
                <strong>Detalle de cargos</strong>
                {cuenta.consumos.map((consumo) => (
                  <p key={consumo.registroId}>
                    <span>
                      {consumo.nombre} × {consumo.cantidad}
                    </span>
                    <b>Bs {importeConsumoEmergencia(consumo, ahoraCobro).toFixed(2)}</b>
                  </p>
                ))}
                <p>
                  <span>Total</span>
                  <b>Bs {totalConsumido.toFixed(2)}</b>
                </p>
                <p>
                  <span>Pagado</span>
                  <b>Bs {montoPagado.toFixed(2)}</b>
                </p>
                <p className="em-cobro-saldo">
                  <span>Saldo pendiente</span>
                  <b>Bs {saldoPendiente.toFixed(2)}</b>
                </p>
              </div>
              <form
                onSubmit={async (evento) => {
                  evento.preventDefault();
                  if (ocupado) return;
                  const recibido = Number(montoRecibido);
                  if (!Number.isFinite(recibido) || recibido <= 0 || recibido > saldoPendiente) return;
                  if (solicitudCobro.current?.monto !== recibido) solicitudCobro.current = { id: crypto.randomUUID(), monto: recibido };
                  if (await guardar(
                    `/${cuenta.id}/pagos`,
                    { id: solicitudCobro.current.id, pagos: [{ metodo: "Efectivo", monto: recibido, referencia: "" }] },
                    "Cobro guardado en la cuenta del paciente.",
                  )) {
                    solicitudCobro.current = null;
                    setMontoRecibido("");
                    if (recibido >= saldoPendiente) setCobroAbierto(false);
                  }
                }}
              >
                <label>
                  Monto recibido
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={montoRecibido}
                    onChange={(evento) => setMontoRecibido(evento.target.value)}
                    placeholder="0.00"
                  />
                </label>
                <div className="em-acciones">
                  <button type="button" onClick={() => setCobroAbierto(false)}>
                    Cancelar
                  </button>
                  <button className="em-primario" disabled={ocupado}>Registrar cobro</button>
                </div>
              </form>
            </section>
          </div>
        )}
        {confirmarLiberacion && (
          <div
            className="em-modal-orden"
            role="presentation"
            onMouseDown={(evento) => {
              if (evento.target === evento.currentTarget)
                setConfirmarLiberacion(false);
            }}
          >
            <section
              className="em-panel em-confirmar-liberacion"
              role="dialog"
              aria-modal="true"
              aria-labelledby="em-confirmar-liberacion-titulo"
            >
              <header>
                <span>
                  <Icon name="check" size={22} />
                </span>
                <div>
                  <h3 id="em-confirmar-liberacion-titulo">Cuenta sin deuda</h3>
                  <p>
                    El paciente ya no tiene ninguna deuda. ¿Estás seguro que
                    quieres liberar el cubículo de atención{" "}
                    {nombreCubiculo(cuenta.cubiculo)}?
                  </p>
                </div>
              </header>
              <footer>
                <button
                  type="button"
                  onClick={() => setConfirmarLiberacion(false)}
                >
                  No, mantener cubículo
                </button>
                <button
                  type="button"
                  className="em-primario"
                  onClick={confirmarSalidaCubiculo}
                >
                  Sí, liberar cubículo
                </button>
              </footer>
            </section>
          </div>
        )}
        {identidad && (
          <div
            className="em-modal-orden em-completar-datos-fondo"
            role="presentation"
            onMouseDown={(evento) => {
              if (evento.target === evento.currentTarget) setIdentidad(null);
            }}
          >
            <section
              className="em-panel em-orden-estudio em-completar-datos registro-paciente-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="em-datos-paciente-titulo"
            >
              <header className="em-panel-titulo">
                <span className="registro-paciente-titulo-icono"><Icon name="users" size={21} /></span>
                <div>
                  <p>DATOS DEL PACIENTE</p>
                  <h3 id="em-datos-paciente-titulo">
                    Completar datos del paciente
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setIdentidad(null)}
                >
                  <Icon name="close" size={18} />
                </button>
              </header>
              <form
                onSubmit={async (evento) => {
                  evento.preventDefault();
                  if (
                    await guardar(
                      `/${cuenta.id}/identidad`,
                      { ...identidad.datos, revision: identidad.revision },
                      "Datos del paciente actualizados.",
                    )
                  )
                    setIdentidad(null);
                }}
              >
                <div className="registro-paciente-contenido em-completar-datos-contenido">
                <PacienteIngresoEmergencia
                  onSeleccionar={(p) => {
                    if (p)
                      setIdentidad((actual) =>
                        actual
                          ? {
                              ...actual,
                              datos: {
                                ...actual.datos,
                                nombres: p.nombres,
                                apellidoPaterno: p.primerApellido,
                                apellidoMaterno: p.segundoApellido,
                                apellidos: [p.primerApellido, p.segundoApellido]
                                  .filter(Boolean)
                                  .join(" "),
                                documento: p.numeroDocumento,
                                nacimiento: p.fechaNacimiento,
                                sexo: p.sexo,
                                telefono: p.telefono,
                                direccion: p.direccion,
                                complemento: p.complementoCi || "",
                                expedidoEn: p.expedidoEn || "",
                                ciConQr: String(Boolean(p.ciConQr)),
                                nit: p.nit || "",
                                razonSocial: p.razonSocial || "",
                                pais: p.pais || "Bolivia",
                                departamento: p.departamento || "Cochabamba",
                                ciudad: p.ciudad || "",
                                zonaBarrio: p.zonaBarrio || "",
                                familiar: p.responsableNombre || "",
                                documentoFamiliar: p.responsableCi || "",
                                telefonoFamiliar: p.responsableTelefono || "",
                                parentesco: p.responsableParentesco || "",
                              },
                            }
                          : actual,
                      );
                  }}
                />
                <CamposIdentidadRecepcion datos={{
                  ...identidad.datos,
                  apellidoPaterno: identidad.datos.apellidoPaterno ?? identidad.datos.apellidos ?? "",
                  apellidoMaterno: identidad.datos.apellidoMaterno || "",
                }} onChange={datos => setIdentidad(actual => actual ? { ...actual, datos: { ...datos, apellidos: [datos.apellidoPaterno, datos.apellidoMaterno].filter(Boolean).join(" ") } } : actual)} />
                <fieldset><legend>Información de emergencia</legend><div className="registro-paciente-grid">
                  {[['procedencia', 'Procedencia'], ['profesion', 'Profesión / ocupación']].map(([campo, etiqueta]) => <label key={campo}>{etiqueta}<input value={identidad.datos[campo] || ""} onChange={e => setIdentidad(actual => actual ? { ...actual, datos: { ...actual.datos, [campo]: e.target.value } } : actual)} /></label>)}
                </div></fieldset>
                {error && <p className="em-error" role="alert">{error}</p>}
                </div>
                <div className="em-acciones">
                  <button type="button" onClick={() => setIdentidad(null)}>
                    Cancelar
                  </button>
                  <button
                    className="em-primario"
                    disabled={
                      ocupado ||
                      catalogoSignos.cargando ||
                      catalogoServicios.cargando ||
                      !!catalogoSignos.error ||
                      !!catalogoServicios.error ||
                      !camposEmergencia.length
                    }
                  >
                    Guardar datos
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
        <div className="em-subvista-panel" hidden={subvistaClinica !== "atencion"}>
          <AntecedentesConsulta value={antecedentes} onChange={setAntecedentes} onSave={() => void guardarAntecedentes()} disabled={Boolean(cuenta.fin)} saving={ocupado} />
        </div>
        <div className="em-subvista-panel" hidden={subvistaClinica !== "atencion"}>
        <AnamnesisEmergencia
          key={`anamnesis-${cuenta.id}`}
          cuentaId={cuenta.id}
          cerrada={Boolean(cuenta.fin)}
          inicial={cuenta.evaluaciones?.at(-1)?.campos.enfermedadActual}
        />
        <IndicacionesMedicasEmergencia key={`indicaciones-medicas-${cuenta.id}`} cuenta={cuenta} ocupado={ocupado} guardar={guardar} onBorradorChange={setHayIndicacionesBorrador} />
        </div>
        <div className="em-subvista-panel" hidden={subvistaClinica !== "atencion"}>
        <RevisionEmergencia
          key={`revision-${cuenta.id}`}
          cuentaId={cuenta.id}
          cerrada={Boolean(cuenta.fin)}
        />
        </div>
        <div className="em-subvista-panel" hidden={subvistaClinica !== "atencion"}>
        <section
          className="em-panel em-diagnostico-final"
          aria-labelledby="em-diagnostico-final-titulo"
        >
          <header className="em-panel-titulo">
            <h3 id="em-diagnostico-final-titulo"><Icon name="clipboardMedical" size={20} /> Diagnóstico final</h3>
          </header>
          <DiagnosticosFinalesSelector key={cuenta.id} cuentaId={cuenta.id} cerrada={Boolean(cuenta.fin)}
            inicial={cuenta.evaluaciones?.at(-1)?.campos.diagnostico || ""}
          />
        </section>
        </div>
        <div className="em-subvista-panel" hidden={subvistaClinica !== "atencion"}>
        <section className="em-panel em-cierre-emergencia">
          <header className="em-panel-titulo">
            <div>
              <h3><Icon name="shieldCheck" size={20} /> Cierre de atención de emergencia</h3>
              <small>
                Completa este paso al finalizar. Se registra automáticamente el
                tiempo de estadía.
              </small>
            </div>
            <div className="em-cierre-botones"><button type="button" className="em-realizar-epicrisis" onClick={()=>setEpicrisisAbierta(true)}><Icon name="fileText" size={21}/><span>Realizar epicrisis</span></button>
            {!cuenta.fin && !cierre && (
              <button
                className="em-finalizar-atencion"
                onClick={() =>
                  setCierre({
                    condicionEgreso: "vivo",
                    causaEgreso: "hospitalaria",
                    observacionEgreso: "",
                  })
                }
              >
                <Icon name="shieldCheck" size={17} /> Finalizar atención
              </button>
            )}
            </div>
          </header>
          {cierre ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!await confirmar({
                  titulo: "Finalizar atención de emergencia",
                  mensaje: "Ya no se podrán registrar nuevas evaluaciones u órdenes.",
                  detalle: "Se archivará la hoja clínica y se cerrará la atención.",
                  textoConfirmar: "Finalizar atención",
                  peligrosa: true,
                })) return;
                const pacienteId = cuenta.pacienteId || "";
                const evaluaciones = cuenta.evaluaciones ?? [];
                const ultimaEvaluacion = evaluaciones.at(-1);
                const firmaCampos: Record<string, string> = {
                  motivoConsulta: "Motivo de consulta",
                  enfermedadActual: "Enfermedad actual",
                  antecedentesNoPatologicos: "Antecedentes no patológicos",
                  antecedentesPatologicos: "Antecedentes patológicos",
                  antecedentesFamiliares: "Antecedentes familiares",
                  antecedentesGineco: "Antecedentes ginecoobstétricos",
                  examenGeneral: "Examen físico general",
                  diagnostico: "Diagnóstico",
                  plan: "Plan de tratamiento",
                };
                try {
                  const pdf = await crearHojaClinicaPdf({
                    titulo: "Hoja de atención de emergencia",
                    servicio: "Servicio de emergencias",
                    paciente: nombrePaciente(cuenta),
                    ci: cuenta.identidad?.ci || cuenta.identidad?.documento || cuenta.identidad?.numeroDocumento || "",
                    historiaClinica: cuenta.identidad?.historiaClinica,
                    fecha: new Date().toLocaleString("es-BO"),
                    secciones: [
                      ...evaluaciones.map((evaluacion, indice) => ({
                        titulo: `Evaluación médica ${indice + 1} · ${evaluacion.fecha}`,
                        contenido: Object.entries(evaluacion.campos).map(([campo, valor]) => `${firmaCampos[campo] || campo}: ${valor}`),
                      })),
                      { titulo: "Signos vitales", contenido: cuenta.signos.map((signo) => `${signo.fecha}: ${Object.entries(signo.valores).map(([nombre, valor]) => `${nombre} ${valor}`).join(" · ")}${signo.observacion ? ` · ${signo.observacion}` : ""}`) },
                      { titulo: "Órdenes e indicaciones", contenido: (cuenta.ordenes ?? []).map((orden) => `${orden.titulo} · ${orden.dosis} · ${orden.via} · ${orden.frecuencia} · ${orden.duracion}`) },
                      { titulo: "Cierre de atención", contenido: [
                        `Condición de egreso: ${cierre.condicionEgreso}`,
                        `Causa de egreso: ${cierre.causaEgreso}`,
                        cierre.observacionEgreso ? `Observación: ${cierre.observacionEgreso}` : "",
                      ] },
                    ],
                  });
                  await archivarHojaClinica({
                    pacienteId,
                    referenciaId: cuenta.id,
                    tipo: "hoja_atencion_emergencia",
                    titulo: `Atención de emergencia · ${new Date().toLocaleDateString("es-BO")}`,
                    archivo: pdf,
                  });
                } catch (causa) {
                  setError(causa instanceof Error ? causa.message : "No se pudo archivar la hoja clínica.");
                  return;
                }
                if (
                  await guardar(
                    `/${cuenta.id}/cierre`,
                    cierre,
                    "Atención de emergencia finalizada.",
                  )
                ) {
                  setCierre(null);
                  notificar("exito", "Atención finalizada", "La hoja clínica quedó archivada y la atención está cerrada.");
                }
              }}
            >
              <div className="em-form-grid">
                <label>
                  Condición de egreso
                  <select
                    value={cierre.condicionEgreso}
                    onChange={(e) =>
                      setCierre({
                        ...cierre,
                        condicionEgreso: e.target
                          .value as typeof cierre.condicionEgreso,
                      })
                    }
                  >
                    <option value="vivo">Vivo</option>
                    <option value="muerto">Muerto</option>
                  </select>
                </label>
                <label>
                  Causa de alta de emergencia
                  <select
                    value={cierre.causaEgreso}
                    onChange={(e) =>
                      setCierre({
                        ...cierre,
                        causaEgreso: e.target
                          .value as typeof cierre.causaEgreso,
                      })
                    }
                  >
                    <option value="hospitalaria">Alta hospitalaria</option>
                    <option value="solicitada">Alta solicitada</option>
                    <option value="fuga">Fuga</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="deceso">Deceso</option>
                    <option value="internacion">Internación</option>
                  </select>
                </label>
              </div>
              <label>
                Observación de egreso
                <textarea
                  maxLength={3000}
                  value={cierre.observacionEgreso}
                  onChange={(e) =>
                    setCierre({ ...cierre, observacionEgreso: e.target.value })
                  }
                  placeholder="Resumen, destino, recomendaciones o información relevante del egreso"
                />
              </label>
              <div className="em-acciones">
                <button type="button" onClick={() => setCierre(null)}>
                  Cancelar
                </button>
                <button className="em-primario" disabled={ocupado}>
                  Confirmar cierre de atención
                </button>
              </div>
            </form>
          ) : cuenta.cierre ? (
            <div className="em-cierre-registrado">
              <strong>
                Atención finalizada · {fechaEmergencia(cuenta.cierre.fecha)}
              </strong>
              <span>
                Condición:{" "}
                {cuenta.cierre.condicionEgreso === "vivo" ? "Vivo" : "Muerto"} ·
                Causa: {cuenta.cierre.causaEgreso}
              </span>
              {cuenta.cierre.observacionEgreso && (
                <p>{cuenta.cierre.observacionEgreso}</p>
              )}
              <small>Registrado por {cuenta.cierre.usuario}</small>
            </div>
          ) : null}
        </section>
        </div>
        <div
          ref={editorOrden}
          className={
            orden && orden.tipo !== "laboratorio" ? "em-modal-orden" : undefined
          }
        >
          {orden?.tipo === "laboratorio" && (
            <HojaLaboratorios
              soloSolicitud
              permitirEstudiosLocales={!orden.itemId}
              seleccionInicial={orden.itemId ? [orden.itemId] : []}
              paciente={nombrePaciente(cuenta)}
              onCerrar={() => setOrden(null)}
              onAceptar={async (items) => {
                const detalle = items.map((i) => i.nombre).join(" · ");
                if (
                  await guardar(
                    `/${cuenta.id}/orden`,
                    {
                      ...orden,
                      estudios: items.map(item => ({ id: item.id, nombre: item.nombre })),
                      titulo: `Laboratorio: ${items.length} análisis`,
                      indicaciones: detalle,
                    },
                    "Orden de laboratorio guardada.",
                  )
                )
                  setOrden(null);
                else throw new Error("No se pudo guardar la orden.");
              }}
            />
          )}
          {orden?.tipo === "imagenologia" && (
            <section className="em-panel em-orden-estudio" aria-label="Solicitud de imagenología">
              <header className="em-panel-titulo">
                <div><h3>Solicitud de imagenología</h3><small>{nombrePaciente(cuenta)} · CI {datosPaciente.documento || "Sin registrar"}</small></div>
              </header>
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (!estudiosImagen.length || estudiosImagen.some(estudio => !estudio.itemId)) {
                  setError("Selecciona al menos un estudio del catálogo para cargar su precio a la cuenta.");
                  return;
                }
                if (await guardar("/" + cuenta.id + "/orden", {
                  ...orden,
                  estudios: estudiosImagen,
                  titulo: "Imagenología: " + estudiosImagen.length + " estudio(s)",
                  indicaciones: orden.indicaciones?.trim() || estudiosImagen.map(estudio => estudio.tipo).join(" · "),
                }, "Solicitud enviada a Imagenología y cargada a la cuenta del paciente.")) setOrden(null);
              }}>
                <label>Buscar estudio
                  <input value={tipoImagen} onChange={e => setTipoImagen(e.target.value)} placeholder="Escribe el nombre o código del estudio" autoComplete="off" />
                </label>
                {tipoImagen.trim() && <div className="em-estudios-imagen" role="group" aria-label="Estudios disponibles">
                  {catalogo.filter(item => item.tipo === "servicio" && /imagenolog|radiograf|rayos.?x|tomograf|ecograf|ecocardiog/i.test((item.tipoServicio || "") + " " + (item.categoria || "") + " " + item.nombre) && (item.nombre + " " + item.codigo).toLocaleLowerCase().includes(tipoImagen.trim().toLocaleLowerCase())).slice(0, 5).map(item => (
                    <button type="button" key={item.id} disabled={ocupado || estudiosImagen.some(estudio => estudio.itemId === item.id)} onClick={() => {
                      setEstudiosImagen(actual => [...actual, { id: crypto.randomUUID(), itemId: item.id, tipo: item.nombre, contraste: "sin contraste", regiones: [] }]);
                      setTipoImagen("");
                    }}>{item.nombre} · Bs {item.precio.toFixed(2)} {estudiosImagen.some(estudio => estudio.itemId === item.id) ? "· Agregado" : "+"}</button>
                  ))}
                </div>}
                <div className="em-estudios-imagen">
                  {estudiosImagen.map(estudio => <article key={estudio.id}><header>
                    <strong>{estudio.tipo} · Bs {(catalogo.find(item => item.id === estudio.itemId)?.precio || 0).toFixed(2)}</strong>
                    <button type="button" disabled={ocupado} onClick={() => setEstudiosImagen(actual => actual.filter(item => item.id !== estudio.id))}>Quitar</button>
                  </header></article>)}
                </div>
                <label>Indicaciones para los estudios solicitados
                  <textarea value={orden.indicaciones || ""} onChange={e => setOrden({ ...orden, indicaciones: e.target.value })} placeholder="Escribe las indicaciones para Imagenología (opcional)" rows={4} maxLength={5000} disabled={ocupado} />
                </label>
                <p>La solicitud se enviará a Imagenología. Total a cargar a la cuenta: <strong>Bs {estudiosImagen.reduce((total, estudio) => total + (catalogo.find(item => item.id === estudio.itemId)?.precio || 0), 0).toFixed(2)}</strong></p>
                <div className="em-acciones">
                  <button type="button" disabled={ocupado} onClick={() => setOrden(null)}>Cancelar</button>
                  <button className="em-primario" disabled={ocupado || !estudiosImagen.length}>{ocupado ? "Enviando…" : "Enviar a Imagenología y cargar a la cuenta"}</button>
                </div>
              </form>
            </section>
          )}
          {orden?.tipo === "internacion" && (
            <section className="em-panel em-orden-estudio">
              <header className="em-panel-titulo">
                <div>
                  <h3>Orden de internación</h3>
                  <small>
                    Registra el motivo y las indicaciones para continuar la
                    atención.
                  </small>
                </div>
                <button type="button" onClick={() => setOrden(null)}>
                  Cerrar
                </button>
              </header>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!orden.diagnosticoInternacion?.trim()) return;
                  if (
                    await guardar(
                      `/${cuenta.id}/orden`,
                      {
                        ...orden,
                        indicaciones: `Diagn\u00f3stico de internaci\u00f3n: ${orden.diagnosticoInternacion}\n\n${orden.indicaciones}`,
                        titulo: orden.titulo || "Solicitud de internación",
                      },
                      "Orden de internación registrada.",
                    )
                  )
                    setOrden(null);
                }}
              >
                <div className="em-internacion-diagnostico"><BuscadorDiagnostico valor={orden.diagnosticoInternacion || ''} onSeleccionar={valor => setOrden({ ...orden, diagnosticoInternacion: valor })} /><small>Selecciona un diagnóstico del catálogo OMS para justificar la internación.</small>{orden.diagnosticoInternacion && <p><strong>Diagnóstico seleccionado:</strong> {orden.diagnosticoInternacion}</p>}</div>
                <label>
                  Motivo de internación
                  <input
                    required
                    maxLength={200}
                    value={orden.titulo}
                    onChange={(e) =>
                      setOrden({ ...orden, titulo: e.target.value })
                    }
                    placeholder="Diagnóstico o motivo clínico"
                  />
                </label>
                <label>
                  Indicaciones
                  <textarea
                    required
                    maxLength={3000}
                    value={orden.indicaciones}
                    onChange={(e) =>
                      setOrden({ ...orden, indicaciones: e.target.value })
                    }
                    placeholder="Sala requerida, cuidados y observaciones"
                  />
                </label>
                <div className="em-acciones">
                  <button type="button" onClick={() => setOrden(null)}>
                    Cancelar
                  </button>
                  <button className="em-primario" disabled={ocupado || !orden.diagnosticoInternacion?.trim()}>
                    Registrar internación
                  </button>
                </div>
              </form>
            </section>
          )}
          {orden &&
            !["laboratorio", "imagenologia", "internacion"].includes(
              orden.tipo,
            ) && (
              <section className={`em-panel em-orden-estudio${orden.tipo === "medicamento" ? " em-receta-compacta" : ""}`}>
                <header className="em-panel-titulo">
                  <div>
                    <h3>
                      {orden.revision
                        ? "Editar indicación pendiente"
                        : orden.tipo === "medicamento" ? "Recetar medicamento" : "Nueva receta / orden médica"}
                    </h3>
                    <small>Se enviará a enfermería al guardar</small>
                  </div>
                  <button type="button" onClick={() => setOrden(null)}>
                    Cerrar
                  </button>
                </header>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await guardar(
                        `/${cuenta.id}/orden`,
                        orden,
                        "Indicación enviada a Triaje de emergencias.",
                      )
                    )
                      setOrden(null);
                  }}
                >
                  <div className="em-form-grid">
                    <label>
                      <span hidden={orden.tipo === "medicamento"}>Tipo de orden</span>
                      <select
                        hidden={orden.tipo === "medicamento"}
                        value={orden.tipo}
                        onChange={(e) =>
                          setOrden({ ...orden, tipo: e.target.value })
                        }
                      >
                        {tiposOrden.map(([v, t]) => (
                          <option key={v} value={v}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {orden.tipo === "medicamento" ? "Medicamento" : "Nombre / medicamento / procedimiento"}
                      <input
                        required
                        maxLength={200}
                        value={orden.titulo}
                        onChange={(e) =>
                          setOrden({ ...orden, titulo: e.target.value })
                        }
                      />
                    </label>
                  </div>
                  <div className={orden.tipo === "medicamento" ? "em-receta-campos" : "em-form-grid"}>
                    {[
                      ["dosis", "Dosis y unidad"],
                      ["via", "Vía de administración"],
                      ["frecuencia", "Frecuencia / momento de aplicación"],
                      ["duracion", "Duración (opcional)"],
                    ].map(([k, titulo]) => (
                      <label key={k}>
                        {titulo}
                        <input
                          autoFocus={orden.tipo === "medicamento" && k === "dosis"}
                          list={orden.tipo === "medicamento" && ["via", "frecuencia"].includes(k) ? `em-receta-${k}` : undefined}
                          maxLength={200}
                          value={String(orden[k as keyof BorradorOrden])}
                          onChange={(e) =>
                            setOrden({ ...orden, [k]: e.target.value })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label>
                    {orden.tipo === "medicamento" ? "Indicaciones adicionales (opcional)" : "Indicaciones para enfermería"}
                    <textarea
                      required={orden.tipo !== "medicamento"}
                      rows={2}
                      maxLength={3000}
                      value={orden.indicaciones}
                      onChange={(e) =>
                        setOrden({ ...orden, indicaciones: e.target.value })
                      }
                      placeholder="Escribe la prescripción o instrucción que debe seguir enfermería"
                    />
                  </label>
                  {orden.tipo === 'medicamento' && <label>Total de administraciones
                    <input required type="number" min={Math.max(1, cuenta.ordenes?.find(o => o.id === orden.id)?.aplicaciones.length || 0)} max={1000} step={1} value={orden.totalAdministraciones ?? ''} onChange={e => setOrden({ ...orden, totalAdministraciones: e.target.value ? Number(e.target.value) : undefined })} placeholder="1 para dosis única; 4 para cuatro aplicaciones" />
                    <small>Enfermería verá las aplicaciones pendientes hasta completar este total.</small>
                  </label>}
                  <datalist id="em-receta-via">{["ORAL", "INTRAVENOSA", "INTRAMUSCULAR", "SUBCUTÁNEA", "TÓPICA", "INHALATORIA"].map((v) => <option key={v} value={v} />)}</datalist>
                  <datalist id="em-receta-frecuencia">{["DOSIS ÚNICA", "CADA 6 HORAS", "CADA 8 HORAS", "CADA 12 HORAS", "CADA 24 HORAS"].map((v) => <option key={v} value={v} />)}</datalist>
                  <details open={orden.tipo === "medicamento" ? undefined : !!orden.itemId}>
                    <summary>
                      {orden.tipo === "medicamento" ? "Cambiar medicamento del catálogo" : "Precargar un producto o servicio del catálogo"}
                    </summary>
                    {errorCatalogo && (
                      <p className="em-error">{errorCatalogo}</p>
                    )}
                    <div className="em-buscador-catalogo">
                      <label>
                        Buscar en catálogo
                        <input
                          value={buscarItem}
                          onChange={(e) => setBuscarItem(e.target.value)}
                          placeholder="Nombre o código"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => void cargarCatalogo()}
                      >
                        Actualizar catálogo
                      </button>
                    </div>
                    <label>
                      Ítem para enfermería
                      <select
                        value={orden.itemId}
                        onChange={(e) => {
                          const i = catalogo.find(
                            (x) => x.id === e.target.value,
                          );
                          setOrden({
                            ...orden,
                            itemId: e.target.value,
                            titulo: orden.tipo === "medicamento" ? i?.nombre || orden.titulo : orden.titulo || i?.nombre || "",
                            porHora:
                              i?.modalidadCobro ? itemSeCobraPorHora(i) : i?.tipo === "producto" ? false : orden.porHora,
                          });
                        }}
                      >
                        <option value="">
                          Sin vincular: enfermería seleccionará el ítem
                          utilizado
                        </option>
                        {catalogo
                          .filter(
                            (i) =>
                              i.id === orden.itemId ||
                              `${i.nombre} ${i.codigo}`
                                .toLowerCase()
                                .includes(buscarItem.toLowerCase()),
                          )
                          .map((i) => (
                            <option value={i.id} key={i.id}>
                              {i.nombre} · {i.codigo} · {i.unidad}
                            </option>
                          ))}
                      </select>
                    </label>
                    {!catalogo.length && (
                      <small>
                        El catálogo está vacío o no disponible. Puedes emitir la
                        indicación escrita ahora y vincular el consumo al
                        aplicarla.
                      </small>
                    )}
                  </details>
                  {orden.tipo !== 'medicamento' && <label className="em-check">
                    <input
                      type="checkbox"
                      disabled={
                        !!catalogo.find((i) => i.id === orden.itemId)?.modalidadCobro ||
                        catalogo.find((i) => i.id === orden.itemId)?.tipo ===
                        "producto"
                      }
                      checked={orden.porHora}
                      onChange={(e) =>
                        setOrden({ ...orden, porHora: e.target.checked })
                      }
                    />{" "}
                    Servicio por hora: enfermería iniciará y finalizará el
                    contador.
                  </label>}
                  <div className="em-acciones">
                    <button type="button" onClick={() => setOrden(null)}>
                      Cancelar
                    </button>
                    <button
                      className="em-primario"
                      disabled={ocupado || !!cuenta.fin}
                    >
                      Enviar a enfermería
                    </button>
                  </div>
                </form>
              </section>
            )}
        </div>
      </div>
      <aside className="em-medica-datos">
        <details className="em-panel em-signos-desplegable em-subvista-panel" hidden={subvistaClinica !== "evolucion"}>
          <summary>
            <span>
              <strong>Signos vitales</strong>
              <small>Registrados por enfermería</small>
            </span>
            <Icon name="patient" size={20} />
          </summary>
          <div className="em-signos-contenido">
            {ultimoSigno && (
              <p className="em-ultima-toma">
                Última toma:{" "}
                <time dateTime={ultimoSigno.fecha}>
                  {fechaEmergencia(ultimoSigno.fecha)}
                </time>
              </p>
            )}
            <dialog
              ref={evolucionDialogo}
              className="em-evolucion-dialogo"
              aria-labelledby="em-evolucion-titulo"
              onClick={(e) => {
                if (e.target === e.currentTarget)
                  evolucionDialogo.current?.close();
              }}
            >
              <div className="em-evolucion-interior">
                <header className="em-panel-titulo">
                  <div>
                    <h3 id="em-evolucion-titulo">
                      Evolución de signos vitales
                    </h3>
                    <small>{nombrePaciente(cuenta)}</small>
                  </div>
                  <button
                    type="button"
                    autoFocus
                    onClick={() => evolucionDialogo.current?.close()}
                    aria-label="Cerrar evolución de signos vitales"
                  >
                    <Icon name="close" size={18} />
                  </button>
                </header>
                {cuenta.signos.length ? (
                  <>
                    <div
                      className="em-evolucion-controles"
                      role="group"
                      aria-label="Signos vitales a graficar"
                    >
                      {vitalesGraficables.map(([clave, titulo, unidad]) => (
                        <button
                          key={clave}
                          type="button"
                          className={
                            signosEvolucion.includes(clave) ? "activo" : ""
                          }
                          aria-pressed={signosEvolucion.includes(clave)}
                          onClick={() =>
                            setSignosEvolucion((actuales) =>
                              actuales.includes(clave)
                                ? actuales.filter((signo) => signo !== clave)
                                : [...actuales, clave],
                            )
                          }
                        >
                          {titulo}
                          <small>{unidad}</small>
                        </button>
                      ))}
                    </div>
                    {signosEvolucion.length ? (
                      <div className="em-evolucion-graficas">
                        {signosEvolucion.map((signo) => (
                          <GraficaEvolucionSignos
                            key={signo}
                            mediciones={cuenta.signos}
                            signo={signo}
                            camposGrafica={vitalesGraficables}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="em-evolucion-sin-datos">
                        Selecciona uno o más signos vitales para ver su
                        evolución.
                      </p>
                    )}
                    <details className="em-evolucion-tabla">
                      <summary>
                        Ver mediciones registradas ({cuenta.signos.length})
                      </summary>
                      <div>
                        <table>
                          <thead>
                            <tr>
                              <th scope="col">Fecha y hora</th>
                              {vitales.map(([clave, titulo, unidad]) => (
                                <th scope="col" key={clave}>
                                  {titulo}
                                  <br />
                                  <small>{unidad}</small>
                                </th>
                              ))}
                              <th scope="col">Observación</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...cuenta.signos]
                              .sort(
                                (a, b) =>
                                  Date.parse(a.fecha) - Date.parse(b.fecha),
                              )
                              .map((s) => (
                                <tr key={s.id}>
                                  <th scope="row">
                                    {fechaEmergencia(s.fecha)}
                                  </th>
                                  {vitales.map(([clave]) => (
                                    <td key={clave}>
                                      {s.valores[clave] ?? "—"}
                                    </td>
                                  ))}
                                  <td>{s.observacion || "—"}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  </>
                ) : (
                  <p className="em-vacio">
                    Aún no hay mediciones registradas para mostrar su evolución.
                  </p>
                )}
              </div>
            </dialog>
            <div className="signos-tarjetas em-ultimo-signo">
              {camposEmergencia.map(campo => (
                <TarjetaSigno key={campo.id} {...campo} edad={edadReferencia} valor={String(esCampoEstatura(campo) && cuenta.estaturaReutilizable ? cuenta.estaturaReutilizable.valor : ultimoSigno?.valores[campo.id] ?? "")} detalle={esCampoEstatura(campo) && cuenta.estaturaReutilizable ? "Referencia de 18 a 60 años" : undefined} />
              ))}
            </div>
            <div className="em-signos-acciones">
              <button
                type="button"
                onClick={() => evolucionDialogo.current?.showModal()}
              >
                Ver evolución
              </button>
            </div>
            {!cuenta.fin && (
              <div className="em-signos-registro-accion">
                <button
                  type="button"
                  className="em-primario"
                  onClick={abrirRegistroSignos}
                >
                  <Icon name="plus" size={16} /> Registrar signos vitales
                </button>
              </div>
            )}
            {modalSignos}
            {ultimoSigno?.observacion && (
              <p className="em-texto-clinico">{ultimoSigno.observacion}</p>
            )}
            {cuenta.signos.length > 1 && (
              <details>
                <summary>
                  Mediciones anteriores ({cuenta.signos.length - 1})
                </summary>
                {cuenta.signos
                  .slice(0, -1)
                  .reverse()
                  .map((s) => (
                    <p key={s.id}>
                      <strong>{fechaEmergencia(s.fecha)}</strong>
                      <br />
                      {vitales
                        .filter(([k]) => s.valores[k] !== undefined)
                        .map(([k, t, u]) => `${t}: ${s.valores[k]} ${u}`)
                        .join(" · ")}
                      {s.observacion && ` · ${s.observacion}`}
                    </p>
                  ))}
              </details>
            )}
          </div>
        </details>
        <section className="em-panel em-notas-medicas em-subvista-panel" hidden={subvistaClinica !== "evolucion"} aria-labelledby="em-notas-medicas-titulo">
          <header className="em-panel-titulo"><div><h3 id="em-notas-medicas-titulo">Notas médicas</h3><small>Observaciones de la evolución del paciente</small></div></header>
          <form onSubmit={async (evento) => {
            evento.preventDefault();
            const evaluacion = evaluacionNota || evaluacionActual;
            const ruta = evaluacion?.id ? `/${cuenta.id}/evaluacion/${encodeURIComponent(evaluacion.id)}/editar` : `/${cuenta.id}/evaluacion`;
            await guardar(ruta, { revision: cuenta.revision, campos: { notaMedica } }, "Notas médicas guardadas.");
          }}>
            <label htmlFor="em-nota-medica">Nota médica</label>
            <textarea id="em-nota-medica" value={notaMedica} onChange={evento => setNotaMedica(evento.target.value)} maxLength={5000} rows={5} placeholder="Escribe las observaciones médicas del paciente" disabled={Boolean(cuenta.fin) || ocupado} />
            {!cuenta.fin && <button type="submit" className="em-primario" disabled={ocupado || notaMedica === notaGuardada}>Guardar nota</button>}
          </form>
        </section>
        <details className="em-panel em-resultados-estudios em-resultados-desplegable em-subvista-panel" key={subvistaClinica} hidden={subvistaClinica !== "resultados" && subvistaClinica !== "imagenes"} open>
          <summary className="em-panel-titulo">
            <div>
              <h3>Resultados de {subvistaClinica === "imagenes" ? "imagenología" : "laboratorio"}</h3>
              <small>Estudios solicitados para este paciente</small>
            </div>
            <span>{estudios.length}</span>
          </summary>
          {estudios.length ? (
            <ul>
              {estudios.map((estudio) => {
                const resultado = estudio.aplicaciones.at(-1)?.observacion;
                return (
                  <li key={estudio.id}>
                    <div>
                      <strong>
                        {estudio.titulo ||
                          (estudio.tipo === "laboratorio"
                            ? "Estudio de laboratorio"
                            : "Estudio de imagenología")}
                      </strong>
                      <small>
                        {estudio.indicaciones || "Sin detalle adicional"}
                      </small>
                    </div>
                    <div>
                      <em className={`em-estado-estudio ${estudio.estado}`}>
                        {estadoEstudio(estudio)}
                      </em>
                      {resultado && <p>{resultado}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="em-vacio">
              Aún no hay solicitudes de {subvistaClinica === "imagenes" ? "imagenología" : "laboratorio"} para este paciente.
            </p>
          )}
        </details>
        <section
          className="em-panel em-resultados-estudios em-resumen-ordenes em-subvista-panel"
          hidden={subvistaClinica !== "atencion"}
          aria-label="Órdenes y medicamentos"
        >
          <header className="em-panel-titulo">
            <div>
              <h3>Órdenes y medicamentos</h3>
              <small>Indicaciones médicas del paciente</small>
            </div>
            <span>
              {
                (cuenta.ordenes || []).filter(
                  (o) => !["laboratorio", "imagenologia"].includes(o.tipo),
                ).length
              }
            </span>
          </header>
          {!cuenta.fin && (
            <nav
              className="em-accesos-orden em-accesos-orden-panel"
              aria-label="Crear orden médica"
            >
              <button onClick={() => abrirOrden("laboratorio")}>
                <Icon name="lab" size={15} /> Laboratorio
              </button>
              <button className="em-orden-internacion" onClick={() => abrirOrden("internacion")}>
                Orden de internación
              </button>
            </nav>
          )}
          {!cuenta.fin && (
            <div className="em-prescribir-buscador">
              <label className="em-prescribir-entrada">
                <span>Buscar en el catálogo</span>
                <div>
                  <Icon name="search" size={17} />
                  <input
                    type="search"
                    aria-label="Buscar medicamento, insumo o servicio"
                    value={busquedaPrescripcion}
                    onChange={(evento) =>
                      setBusquedaPrescripcion(evento.target.value)
                    }
                    placeholder="Nombre o código"
                  />
                </div>
              </label>
              {errorCatalogo && (
                <div className="em-error" role="alert">
                  {errorCatalogo}
                  <button type="button" onClick={() => void cargarCatalogo()}>
                    Reintentar catálogo
                  </button>
                </div>
              )}
              {consultaPrescripcion && (
                <div
                  className="em-prescribir-resultados"
                  aria-label="Resultados del catálogo"
                >
                  {coincidenciasPrescripcion.slice(0, 12).map((item) => (
                    <button
                      key={item.id}
                      className={item.tipo !== "servicio" ? claseVencimiento(item.fechaVencimiento) : undefined}
                      type="button"
                      disabled={ocupado}
                      onClick={() =>
                        abrirOrden(
                          item.tipo === 'servicio'
                            ? /laboratorio/i.test(`${item.tipoServicio || ''} ${item.categoria || ''}`) ? 'laboratorio'
                              : /imagenolog|radiograf|rayos.?x|tomograf|ecograf|ecocardiog|resonancia|mamograf/i.test(`${item.tipoServicio || ''} ${item.categoria || ''} ${item.nombre}`) ? 'imagenologia' : 'servicio'
                            : 'medicamento',
                          undefined,
                          item,
                        )
                      }
                    >
                      <span>
                        <strong>{item.nombre}</strong>{item.tipo !== "servicio" && <VencimientoMedicamento fecha={item.fechaVencimiento} />}
                        <small>
                          {[
                            item.codigo,
                            item.categoria || item.grupo,
                            item.unidad,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                      <Icon name="plus" size={17} />
                    </button>
                  ))}
                  {!coincidenciasPrescripcion.length && (
                    <p role="status">
                      No se encontraron coincidencias. Puedes escribir una
                      indicación.
                    </p>
                  )}
                  {coincidenciasPrescripcion.length > 12 && (
                    <p role="status">
                      Hay más resultados. Escribe un nombre más específico.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          {(cuenta.ordenes || []).some(
            (o) => !["laboratorio", "imagenologia"].includes(o.tipo),
          ) ? (
            <ul>
              {(cuenta.ordenes || [])
                .filter(
                  (o) => !["laboratorio", "imagenologia"].includes(o.tipo),
                )
                .map((o) => (
                  <li key={o.id}>
                    <div>
                      <strong>
                        {o.titulo ||
                          tiposOrden.find(([tipo]) => tipo === o.tipo)?.[1] ||
                          "Orden médica"}
                      </strong>
                      <small>{o.indicaciones}</small>
                      {[o.dosis, o.via, o.frecuencia, o.duracion].some(
                        Boolean,
                      ) && (
                        <small>
                          {[o.dosis, o.via, o.frecuencia, o.duracion]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      )}
                      <em className={`em-estado-estudio ${o.estado}`}>
                        {estadoEstudio(o)}
                      </em>
                      {o.tipo === 'medicamento' && <>
                        <small>{o.aplicaciones.length} de {o.totalAdministraciones || (/^dosis\s+(única|unica)$/iu.test((o.frecuencia || '').trim()) ? 1 : 'sin definir')} administraciones</small>
                        {!cuenta.fin && o.estado !== 'cancelada' && <button type="button" onClick={() => abrirOrden('medicamento', o)}>Editar receta y aplicaciones</button>}
                      </>}
                    </div>
                  </li>
                ))}
            </ul>
          ) : (
            <div className="em-ordenes-vacio"><span aria-hidden="true"><Icon name="fileText" size={18} /></span><strong>Sin indicaciones registradas</strong><small>Las órdenes y medicamentos del paciente aparecerán aquí.</small></div>
          )}
        </section>
        <section className="em-panel em-subvista-panel" hidden={subvistaClinica !== "atencion"}>
          <h3>Actividad de enfermería</h3>
          <small>{cuenta.consumos.length} consumos · {(cuenta.registrosEnfermeria || []).filter(registro => registro.tipo === 'medicamento').length} administraciones de medicamentos</small>
          {cuenta.consumos
            .filter((c) => c.porHora && !c.fin)
            .map((c) => (
              <p className="em-servicio-activo" key={c.registroId}>
                ● {c.nombre}
                <small>En uso desde {fechaEmergencia(c.inicio)}</small>
              </p>
            ))}
          {(cuenta.registrosEnfermeria || []).filter(registro => registro.tipo === 'medicamento').slice(-5).reverse().map(registro => <p key={registro.id}><strong>{registro.detalle}</strong><small>{fechaEmergencia(registro.fecha)} · {registro.usuario}</small><small>{registro.observacion}</small></p>)}
        </section>
      </aside>
      </div>
      </main>
      {historiaClinicaAbierta && (
        <HistoriaHojeable
          paciente={
            {
              nombre: nombrePaciente(cuenta),
              ci: datosPaciente.documento || "",
              edad:
                Number.parseInt(edadPaciente(datosPaciente.nacimiento), 10) ||
                0,
              fechaNacimiento: datosPaciente.nacimiento || "Sin registro",
              numeroHistoria:
                datosPaciente.historiaClinica || "Sin historia registrada",
              datoRelevante:
                cuenta.evaluaciones?.at(-1)?.campos.diagnostico ||
                "Sin antecedentes relevantes registrados",
              estado: cuenta.fin ? "Al día" : "Pendiente",
            } satisfies PacienteHistoria
          }
          onCerrar={() => setHistoriaClinicaAbierta(false)}
        />
      )}
    </div>
  );
}
