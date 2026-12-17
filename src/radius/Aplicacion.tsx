import "./vistas/visor/SubvistasClinicas.css";
import { useRecordatoriosInformes } from "./componentes/useRecordatoriosInformes";
import EnfermeriaAdministradoraView from '../flows/triaje/EnfermeriaAdministradoraView';
import { ErrorAplicacion } from "./componentes/ErrorAplicacion";
import { InventarioActivos } from "../flows/emergencias/InventarioActivos";
import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { apiFetch } from "./api";
import {
  normalizarUbicacion,
  type SubvistaImagenologia,
  type SubvistaModalidad,
  type SubvistaPacientes,
  type SubvistaRecepcion,
} from "./navegacion";
import Icon, { type IconName } from "./componentes/Icono";
import CentroNotificaciones, { confirmar } from "./componentes/Notificaciones";
import { useEstudiosPacientes } from "./vistas/pacientes/useEstudiosPacientes";
import { obtenerCitasAgendaDemo } from "./datos/agendaDemo";
import { leerCronograma } from "../flows/quirofano/cronogramaQuirofano";
import {
  apiEmergencias,
  nombrePaciente as nombrePacienteEmergencia,
  type CuentaEmergencia,
} from "../flows/emergencias/emergenciasApi";
import { leerSesion, type Sesion } from "./types/sesion";
import VistaInicioSesion from "./vistas/autenticacion/VistaInicioSesion";
import "./vistas/visor/BibliotecaImagenes.css";
import "./vistas/visor/PaletaClara.css";
import "./vistas/visor/PaletaPlomo.css";
import "./vistas/visor/PaletaGris.css";
import "./vistas/visor/SidebarMejoras.css";
import "./vistas/visor/SubvistasGlobal.css";
import "./vistas/visor/TitulosUnicos.css";
import "./vistas/visor/ResponsividadGlobal.css";
import "./vistas/visor/PerfilAcceso.css";
import "./vistas/visor/SidebarHover.css";
import "./vistas/visor/NotificacionesTopbar.css";
import "./vistas/visor/AlineacionNavegacion.css";

import type { CitaConfirmada } from "../flows/consultorio/AgendaAmbulatoriaView";
import {
  esPendienteDeAtencion,
  fechaLocalISO,
} from "../flows/consultorio/agendaPendientes";
import {
  obtenerEpisodios,
  suscribirEpisodios,
} from "../flows/consultorio/registroHistoria";
import type { SignoVitalConfig } from "../flows/triaje/ConfiguracionSignosVitalesView";
import { HorizontalSubvistaNav } from "../ui/components/HorizontalSubvistaNav";
import { InstrumentistaPreparacionView } from "../flows/quirofano/InstrumentistaPreparacionView";
import { CirculanteAsistenciaView } from "../flows/quirofano/CirculanteAsistenciaView";
import { HistorialQuirofanoView } from "../flows/quirofano/HistorialQuirofanoView";
import { AlmacenQuirofanoView } from "../flows/quirofano/AlmacenQuirofanoView";
import { MedicoQuirofanoView } from "../flows/quirofano/MedicoQuirofanoView";
import {
  buscarAsignacionQuirofano,
  normalizarNombre,
} from "../flows/quirofano/asignacionesQuirofano";
import {
  leerInternaciones,
  suscribirInternaciones,
  esInternacionPruebaLocal,
  esPacienteUci,
} from "../flows/internacion/registroInternaciones";
import "../flows/quirofano/EnfermeriaQuirofano.css";
import "./vistas/visor-tomografias/SubvistasTomografias.css";

// Cada flujo se descarga solo cuando se abre. Al desmontarse también desaparecen
// sus efectos, temporizadores y listeners, sin conservar pantallas ocultas.
const RecepcionView = lazy(() =>
  import("../flows/recepcion/RecepcionView").then((m) => ({
    default: m.RecepcionView,
  })),
);
const CitasRecepcionView = lazy(() =>
  import("../flows/recepcion/subvistas/CitasRecepcionView").then((m) => ({
    default: m.CitasRecepcionView,
  })),
);
const CronogramaEstudiosView = lazy(() =>
  import("../flows/recepcion/subvistas/CronogramaEstudiosView").then((m) => ({
    default: m.CronogramaEstudiosView,
  })),
);
const AgendaImagenologiaView = lazy(
  () => import("./vistas/AgendaImagenologiaView"),
);
const PendientesInformesImagenologia = lazy(() => import('./vistas/PendientesInformesImagenologia'));
const FarmaciaView = lazy(() =>
  import("../flows/farmacia/FarmaciaView").then((m) => ({
    default: m.FarmaciaView,
  })),
);
const AdministracionFarmaciaView = lazy(() =>
  import("../flows/farmacia/AdministracionFarmaciaView").then((m) => ({
    default: m.AdministracionFarmaciaView,
  })),
);
const AsistenteFarmaciaView = lazy(() =>
  import("../flows/farmacia/AsistenteFarmaciaView").then((m) => ({
    default: m.AsistenteFarmaciaView,
  })),
);
const ConsultorioView = lazy(() =>
  import("../flows/consultorio/ConsultorioView").then((m) => ({
    default: m.ConsultorioView,
  })),
);
const HistoriasClinicasView = lazy(() =>
  import("../flows/consultorio/ConsultorioView").then((m) => ({
    default: m.HistoriasClinicasView,
  })),
);
const LaboratorioView = lazy(() =>
  import("../flows/laboratorio/LaboratorioView").then((m) => ({
    default: m.LaboratorioView,
  })),
);
const ConfiguracionLaboratorioView = lazy(() =>
  import("../flows/laboratorio/ConfiguracionLaboratorioView").then((m) => ({
    default: m.ConfiguracionLaboratorioView,
  })),
);
const LaboratorioAlmacenView = lazy(() =>
  import("../flows/laboratorio/LaboratorioAlmacenView").then((m) => ({
    default: m.LaboratorioAlmacenView,
  })),
);
const SignosVitalesView = lazy(() =>
  import("../flows/triaje/SignosVitalesView").then((m) => ({
    default: m.SignosVitalesView,
  })),
);
const RegistroUsoTriajeView = lazy(() =>
  import("../flows/triaje/RegistroUsoTriajeView").then((m) => ({
    default: m.RegistroUsoTriajeView,
  })),
);
const HistorialDescargosAmbulatorio = lazy(() =>
  import("../flows/triaje/HistorialDescargosAmbulatorio").then((m) => ({
    default: m.HistorialDescargosAmbulatorio,
  })),
);
const ConfiguracionSignosVitalesView = lazy(() =>
  import("../flows/triaje/ConfiguracionSignosVitalesView").then((m) => ({
    default: m.ConfiguracionSignosVitalesView,
  })),
);
const TriajeEmergenciasView = lazy(() =>
  import("../flows/emergencias/TriajeEmergenciasView").then((m) => ({
    default: m.TriajeEmergenciasView,
  })),
);
const AtencionMedicaEmergenciasView = lazy(() =>
  import("../flows/emergencias/AtencionMedicaEmergenciasView").then((m) => ({
    default: m.AtencionMedicaEmergenciasView,
  })),
);
const MedicoVisitanteEmergenciasView = lazy(() =>
  import("../flows/emergencias/MedicoVisitanteEmergenciasView").then((m) => ({
    default: m.MedicoVisitanteEmergenciasView,
  })),
);
const EnfermeraInternacionView = lazy(() =>
  import("../flows/internacion/EnfermeraInternacionView").then((m) => ({
    default: m.EnfermeraInternacionView,
  })),
);
const MedicoInternacionView = lazy(() =>
  import("../flows/internacion/MedicoInternacionView").then((m) => ({
    default: m.MedicoInternacionView,
  })),
);
const MedicoVisitanteInternacionView = lazy(() =>
  import("../flows/internacion/MedicoVisitanteInternacionView").then((m) => ({
    default: m.MedicoVisitanteInternacionView,
  })),
);
const MedicoTerapiaIntensivaView = lazy(() =>
  import("../flows/internacion/MedicoTerapiaIntensivaView").then((m) => ({
    default: m.MedicoTerapiaIntensivaView,
  })),
);
const TerapiaIntensivaView = lazy(() =>
  import("../flows/internacion/TerapiaIntensivaView").then((m) => ({
    default: m.TerapiaIntensivaView,
  })),
);
const InsumosEnfermeriaPanel = lazy(() =>
  import("../flows/emergencias/InsumosEnfermeriaPanel").then((m) => ({
    default: m.InsumosEnfermeriaPanel,
  })),
);
const AmbulanciaView = lazy(() =>
  import("../flows/ambulancia/AmbulanciaView").then((m) => ({
    default: m.AmbulanciaView,
  })),
);
const FarmaciaInternacionView = lazy(() =>
  import("../flows/internacion/FarmaciaInternacionView").then((m) => ({
    default: m.FarmaciaInternacionView,
  })),
);
const CocinaVentasView = lazy(() =>
  import("../flows/cocina/CocinaVentasView").then((m) => ({
    default: m.CocinaVentasView,
  })),
);
const CocinaInternacionView = lazy(() =>
  import("../flows/cocina/CocinaInternacionView").then((m) => ({
    default: m.CocinaInternacionView,
  })),
);
const CocinaAdministracionView = lazy(() =>
  import("../flows/cocina/CocinaAdministracionView").then((m) => ({
    default: m.CocinaAdministracionView,
  })),
);
const CuentaQuirofanoView = lazy(() =>
  import("../flows/quirofano/CuentaQuirofanoView").then((m) => ({
    default: m.CuentaQuirofanoView,
  })),
);
const EsterilizacionView = lazy(() =>
  import("../flows/quirofano/EsterilizacionView").then((m) => ({
    default: m.EsterilizacionView,
  })),
);
const AnestesiologiaView = lazy(() =>
  import("../flows/quirofano/AnestesiologiaView").then((m) => ({
    default: m.AnestesiologiaView,
  })),
);
const VistaPacientes = lazy(() => import("./vistas/pacientes/VistaPacientes"));
const ImagenologoView = lazy(() => import("./vistas/ImagenologoView"));
const VistaRayosX = lazy(() => import("./vistas/visor-rayos-x/VistaRayosX"));
const VisorEcografias = lazy(
  () => import("./vistas/visor-ecografias/VisorEcografias"),
);
const VistaConfiguracion = lazy(
  () => import("./vistas/configuracion/VistaConfiguracion"),
);
const VistaAuditorias = lazy(
  () => import("./vistas/auditorias/VistaAuditorias"),
);

const signosVitalesIniciales: SignoVitalConfig[] = [
  ["temperatura", "Temperatura", "Grados Celsius", "°C", "Número decimal"],
  [
    "glicemia",
    "Glicemia capilar",
    "Miligramos por decilitro",
    "mg/dL",
    "Número entero",
  ],
  [
    "frecuenciaCardiaca",
    "Frecuencia cardíaca",
    "Pulsaciones por minuto",
    "P/min",
    "Número entero",
  ],
  [
    "frecuenciaRespiratoria",
    "Frecuencia respiratoria",
    "Respiraciones por minuto",
    "Res/min",
    "Número entero",
  ],
  [
    "presionSistolica",
    "Presión sistólica",
    "Milímetros de mercurio",
    "mmHg",
    "Número entero",
  ],
  [
    "presionDiastolica",
    "Presión diastólica",
    "Milímetros de mercurio",
    "mmHg",
    "Número entero",
  ],
  [
    "saturacionAmbiente",
    "Saturación ambiente",
    "Porcentaje",
    "%",
    "Número entero",
  ],
  ["oxigeno", "Oxígeno", "Litros", "L", "Número decimal"],
  [
    "saturacionOxigeno",
    "Saturación con oxígeno",
    "Porcentaje",
    "%",
    "Número entero",
  ],
  [
    "perimetroCintura",
    "Perímetro de cintura",
    "Centímetros",
    "cm",
    "Número decimal",
  ],
  [
    "perimetroCadera",
    "Perímetro de cadera",
    "Centímetros",
    "cm",
    "Número decimal",
  ],
  ["peso", "Peso", "Kilogramos", "kg", "Número decimal"],
  ["estatura", "Estatura", "Centímetros", "cm", "Número decimal"],
  ["imc", "IMC", "Índice de masa corporal", "kg/m²", "Número decimal"],
].map(([id, nombre, unidad, abreviatura, tipo]) => ({
  id,
  nombre,
  unidad,
  abreviatura,
  tipo: tipo as SignoVitalConfig["tipo"],
}));

type Modulo = { id: string; nombre: string; icono: IconName; grupo: string };
type RolEnfermeriaQuirofano = "instrumentista" | "circulante" | "almacen" | "insumos" | "activos" | "historias";
type TemaSistema = "light" | "dark";
type CirugiaProgramada = {
  id: string;
  hora: string;
  sala: string;
  paciente: string;
  procedimiento: string;
  cirujano: string;
  estado: string;
  historia: string;
  ci: string;
  edad: string;
  diagnostico: string;
  anestesiologo: string;
  ayudante: string;
  instrumentista: string;
  circulante: string;
};

const claveUbicacion = "clinico_ubicacion_activa_v1";
const leerUbicacion = (): Record<string, string> => {
  try {
    const valor: unknown = JSON.parse(localStorage.getItem(claveUbicacion) || "{}");
    if (!valor || typeof valor !== "object" || Array.isArray(valor)) return {};
    return Object.fromEntries(Object.entries(valor).filter(([, dato]) => typeof dato === "string"));
  } catch {
    return {};
  }
};

const cirugiasProgramadas: CirugiaProgramada[] = [
  {
    id: "cir-hernia",
    hora: "08:00",
    sala: "Quirófano 01",
    paciente: "María Fernanda López García",
    procedimiento: "Hernioplastía inguinal",
    cirujano: "Dr. Luis Esteban Escobar Rocha",
    estado: "En preparación",
    historia: "HC-004821",
    ci: "6894521 LP",
    edad: "42 años",
    diagnostico: "Hernia inguinal derecha",
    anestesiologo: "Dra. Valeria Rojas Pardo",
    ayudante: "Dr. Marco Antonio Vargas",
    instrumentista: "Lic. Elena Morales",
    circulante: "Lic. Patricia Flores",
  },
  {
    id: "cir-colecistectomia",
    hora: "10:00",
    sala: "Quirófano 02",
    paciente: "Carlos Alberto Mendoza Rojas",
    procedimiento: "Colecistectomía laparoscópica",
    cirujano: "Dra. Ana Sofía Quispe Vargas",
    estado: "Programada",
    historia: "HC-008214",
    ci: "7459823 LP",
    edad: "55 años",
    diagnostico: "Colelitiasis sintomática",
    anestesiologo: "Dr. Ricardo Paredes",
    ayudante: "Dra. Luisa Fernández",
    instrumentista: "Lic. Andrea Soria",
    circulante: "Lic. Miguel Álvarez",
  },
  {
    id: "cir-artroscopia",
    hora: "13:30",
    sala: "Quirófano 01",
    paciente: "Jorge Luis Torrez Flores",
    procedimiento: "Artroscopia de rodilla",
    cirujano: "Dr. Diego Andrés Salazar Cruz",
    estado: "Programada",
    historia: "HC-006407",
    ci: "5321687 LP",
    edad: "36 años",
    diagnostico: "Lesión de menisco medial",
    anestesiologo: "Dra. Camila Ríos",
    ayudante: "Dr. Pablo Medina",
    instrumentista: "Lic. Sofía Aguilar",
    circulante: "Lic. Daniela Cruz",
  },
];

const subvistasImagenologia: {
  id: SubvistaImagenologia;
  nombre: string;
  icono: IconName;
}[] = [
  { id: "pacientes", nombre: "Pacientes", icono: "patient" },
  { id: "radiografias", nombre: "Radiografías", icono: "image" },
  { id: "tomografias", nombre: "Tomografías", icono: "package" },
  { id: "ecografias", nombre: "Ecografías", icono: "audit" },
  { id: "ecocardiogramas", nombre: "Ecocardiogramas", icono: "audit" },
  { id: "informes", nombre: "Informes médicos", icono: "audit" },
];
const subvistasModalidad: {
  id: SubvistaModalidad;
  nombre: string;
  icono: IconName;
}[] = [
  { id: "pacientes", nombre: "Pacientes", icono: "patient" },
  { id: "estudios", nombre: "Estudios", icono: "image" },
  { id: "visor", nombre: "Visor", icono: "eye" },
];
const subvistasPacientes: {
  id: SubvistaPacientes;
  nombre: string;
  icono: IconName;
}[] = [
  { id: "pacientes", nombre: "Pacientes", icono: "patient" },
  { id: "historias", nombre: "Historias clínicas", icono: "fileText" },
];

const modulosRegistroActivos = [
  { id: "activos-consulta-ambulatoria", area: "triaje-ambulatorio", nombre: "Consulta ambulatoria", icono: "stethoscope", grupo: "ACTIVOS FIJOS" },
  { id: "activos-emergencias", area: "emergencias", nombre: "Emergencias", icono: "ambulance", grupo: "ACTIVOS FIJOS" },
  { id: "activos-internacion", area: "internacion", nombre: "Internación", icono: "bed", grupo: "ACTIVOS FIJOS" },
  { id: "activos-terapia-intensiva", area: "uci", nombre: "Terapia intensiva", icono: "heartbeat", grupo: "ACTIVOS FIJOS" },
  { id: "activos-quirofano", area: "quirofano", nombre: "Quirófano", icono: "asset", grupo: "ACTIVOS FIJOS" },
] as const satisfies readonly (Modulo & { area: NonNullable<React.ComponentProps<typeof InventarioActivos>>["areaId"] })[];

const modulos: Modulo[] = [
  {
    id: "recepcion",
    nombre: "Recepción",
    icono: "receptionDesk",
    grupo: "ATENCIÓN CLÍNICA",
  },
  {
    id: "pacientes",
    nombre: "Pacientes",
    icono: "users",
    grupo: "ATENCIÓN CLÍNICA",
  },
  {
    id: "atencion-medica",
    nombre: "Consultorio médico",
    icono: "stethoscope",
    grupo: "ATENCIÓN AMBULATORIA",
  },
  {
    id: "triaje-ambulatorio",
    nombre: "Triaje y signos vitales",
    icono: "heartbeat",
    grupo: "ATENCIÓN AMBULATORIA",
  },
  {
    id: "triaje-emergencias",
    nombre: "Triaje emergencias",
    icono: "ambulance",
    grupo: "EMERGENCIAS",
  },
  {
    id: "atencion-urgencias",
    nombre: "Atención médica emergencias",
    icono: "userMedical",
    grupo: "EMERGENCIAS",
  },
  {
    id: "enfermera-internacion",
    nombre: "Enfermera internación",
    icono: "clipboardMedical",
    grupo: "INTERNACIÓN",
  },
  {
    id: "medico-internacion",
    nombre: "Médico internación",
    icono: "bed",
    grupo: "INTERNACIÓN",
  },
  {
    id: "enfermera-terapia-intensiva",
    nombre: "Enfermera terapia intensiva",
    icono: "monitorVitals",
    grupo: "TERAPIA INTENSIVA",
  },
  {
    id: "medico-terapia-intensiva",
    nombre: "Médico terapia intensiva",
    icono: "userMedical",
    grupo: "TERAPIA INTENSIVA",
  },
  {
    id: "ambulancia",
    nombre: "Ambulancia",
    icono: "ambulance",
    grupo: "AMBULANCIA",
  },
  {
    id: "enfermera-quirofano",
    nombre: "Enfermera quirófano",
    icono: "clipboardMedical",
    grupo: "QUIRÓFANO",
  },
  {
    id: "enfermera-instrumentista",
    nombre: "Enfermera instrumentista",
    icono: "patient",
    grupo: "QUIRÓFANO",
  },
  {
    id: "medico-quirofano",
    nombre: "Médico quirófano",
    icono: "surgery",
    grupo: "QUIRÓFANO",
  },
  {
    id: "anestesiologia-quirofano",
    nombre: "Anestesiología",
    icono: "syringe",
    grupo: "QUIRÓFANO",
  },
  {
    id: "cuenta-quirofano",
    nombre: "Menú de quirófano",
    icono: "calendar",
    grupo: "QUIRÓFANO",
  },
  {
    id: "central-esterilizacion",
    nombre: "Inventario de material",
    icono: "package",
    grupo: "ESTERILIZACIÓN",
  },
  {
    id: "recepcion-material-sucio",
    nombre: "Central de esterilización",
    icono: "dirtyTray",
    grupo: "ESTERILIZACIÓN",
  },
  {
    id: "entrega-material-esteril",
    nombre: "Administración de esterilización",
    icono: "shieldCheck",
    grupo: "ESTERILIZACIÓN",
  },
  {
    id: "laboratorio-ambulatorios",
    nombre: "Ambulatorios",
    icono: "labOutpatient",
    grupo: "LABORATORIO",
  },
  {
    id: "laboratorio-internados",
    nombre: "Internados",
    icono: "labInpatient",
    grupo: "LABORATORIO",
  },
  {
    id: "laboratorio-almacen",
    nombre: "Laboratorio almacén",
    icono: "package",
    grupo: "LABORATORIO",
  },
  {
    id: "laboratorio-configuracion",
    nombre: "Tipos de laboratorio",
    icono: "settings",
    grupo: "LABORATORIO",
  },
  {
    id: "imagenologia",
    nombre: "Imágenes y documentación",
    icono: "image",
    grupo: "IMAGENOLOGÍA",
  },
  {
    id: "atencion-agenda",
    nombre: "Atención radiólogo",
    icono: "calendar",
    grupo: "IMAGENOLOGÍA",
  },
  {
    id: "imagenologo",
    nombre: "Estudios asignados",
    icono: "image",
    grupo: "IMAGENOLOGÍA",
  },
  { id: "farmacia", nombre: "Farmacia", icono: "pill", grupo: "FARMACIA" },
  {
    id: "farmacia-internacion",
    nombre: "Descargos farmacia",
    icono: "bed",
    grupo: "FARMACIA",
  },
  {
    id: "farmacia-movimientos",
    nombre: "Administración Farmacia",
    icono: "audit",
    grupo: "FARMACIA",
  },
  {
    id: "farmacia-ia",
    nombre: "IA de farmacia",
    icono: "sparkles",
    grupo: "FARMACIA",
  },
  { id: "cocina", nombre: "Cocina", icono: "utensils", grupo: "COCINA" },
  {
    id: "cocina-internacion",
    nombre: "Cocina Internación",
    icono: "bed",
    grupo: "COCINA",
  },
  {
    id: "cocina-administracion",
    nombre: "Control de Cocina",
    icono: "warehouse",
    grupo: "COCINA",
  },
  { id: "almacen", nombre: "Almacén", icono: "warehouse", grupo: "ALMACÉN" },
  { id: "dispensar", nombre: "Dispensar de almacén", icono: "pill", grupo: "ALMACÉN" },
  {
    id: "enfermera-administradora",
    nombre: "Enfermera administradora",
    icono: "userCheck",
    grupo: "ADMINISTRACIÓN",
  },
  {
    id: "configuracion",
    nombre: "Configuración",
    icono: "settings",
    grupo: "ADMINISTRACIÓN",
  },
  {
    id: "auditorias",
    nombre: "Auditorías",
    icono: "audit",
    grupo: "ADMINISTRACIÓN",
  },
];
const idsModulos = modulos.map((item) => item.id);

export default function Aplicacion() {
  useSyncExternalStore(suscribirEpisodios, obtenerEpisodios, obtenerEpisodios);
  const [accionesActivosServicios, setAccionesActivosServicios] = useState<HTMLDivElement | null>(null);
  const [accionesActivosTriaje, setAccionesActivosTriaje] = useState<HTMLDivElement | null>(null);
  const [accionesAlmacenTriaje, setAccionesAlmacenTriaje] = useState<HTMLDivElement | null>(null);
  const [accionesActivosInternacion, setAccionesActivosInternacion] = useState<HTMLDivElement | null>(null);
  const [sesion, setSesion] = useState<Sesion | null>(leerSesion);

  useEffect(() => {
    if (!sesion?.token) return;
    const controller = new AbortController();
    apiFetch("/api/session", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) return;
        const datos = (await r.json()) as { usuario: Sesion["usuario"] };
        setSesion((actual) =>
          actual ? { ...actual, usuario: datos.usuario } : null,
        );
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [sesion?.token]);
  const [ubicacion, setUbicacion] = useState(() => normalizarUbicacion(leerUbicacion(), idsModulos));
  const {
    modulo, subvistaCocinaInternacion, subvistaImagenologia, subvistaModalidad, subvistaAlmacenQuirofano,
    subvistaRecepcion, subvistaPacientes, subvistaConfiguracion, subvistaAtencionAgenda,
    subvistaTriajeAmbulatorio, subvistaMedicoInternacion, subvistaEnfermeraInternacion,
    subvistaTerapia, visorModalidad,
  } = ubicacion;
  const cambiarUbicacion = useCallback(<K extends keyof typeof ubicacion>(clave: K) =>
    (valor: (typeof ubicacion)[K]) => {
      setUbicacion((actual) => actual[clave] === valor ? actual : { ...actual, [clave]: valor });
    }, []);
  const setModulo = cambiarUbicacion("modulo");
  const setSubvistaCocinaInternacion = cambiarUbicacion("subvistaCocinaInternacion");
  const setSubvistaImagenologia = cambiarUbicacion("subvistaImagenologia");
  const setSubvistaModalidad = cambiarUbicacion("subvistaModalidad");
  const setSubvistaAlmacenQuirofano = cambiarUbicacion("subvistaAlmacenQuirofano");
  const setSubvistaRecepcion = cambiarUbicacion("subvistaRecepcion");
  const setSubvistaPacientes = cambiarUbicacion("subvistaPacientes");
  const setSubvistaConfiguracion = cambiarUbicacion("subvistaConfiguracion");
  const setSubvistaAtencionAgenda = cambiarUbicacion("subvistaAtencionAgenda");
  const setSubvistaTriajeAmbulatorio = cambiarUbicacion("subvistaTriajeAmbulatorio");
  const setSubvistaMedicoInternacion = cambiarUbicacion("subvistaMedicoInternacion");
  const setSubvistaEnfermeraInternacion = cambiarUbicacion("subvistaEnfermeraInternacion");
  const setSubvistaTerapia = cambiarUbicacion("subvistaTerapia");
  const setVisorModalidad = cambiarUbicacion("visorModalidad");

  const ambitoHistorial = useRef<string | null>(
    sesion ? window.history.state?.clinico?.ambito ?? null : null,
  );
  const tokenSesion = sesion?.token;
  useEffect(() => {
    if (!tokenSesion) {
      ambitoHistorial.current = null;
      return;
    }
    function restaurar(evento: PopStateEvent) {
      const entrada = evento.state?.clinico;
      if (entrada?.ambito === ambitoHistorial.current && entrada.ubicacion) {
        setUbicacion(normalizarUbicacion(entrada.ubicacion, idsModulos));
      }
    }
    window.addEventListener("popstate", restaurar);
    return () => window.removeEventListener("popstate", restaurar);
  }, [tokenSesion]);

  useLayoutEffect(() => {
    if (!tokenSesion) return;
    ambitoHistorial.current ??= Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
    const estado = window.history.state;
    const clinico = { ambito: ambitoHistorial.current, ubicacion };
    if (estado?.clinico?.ambito !== clinico.ambito) {
      window.history.replaceState({ ...estado, clinico }, "");
    } else if (JSON.stringify(estado.clinico.ubicacion) !== JSON.stringify(ubicacion)) {
      window.history.pushState({ ...estado, clinico }, "");
    }
    localStorage.setItem(claveUbicacion, JSON.stringify(ubicacion));
  }, [tokenSesion, ubicacion]);

  const [rolEnfermeriaQuirofano, setRolEnfermeriaQuirofano] =
    useState<RolEnfermeriaQuirofano>("instrumentista");
  const [cirugiaInstrumentista, setCirugiaInstrumentista] = useState<
    string | null
  >(null);
  useEffect(() => {
    if (modulo === "enfermera-instrumentista") {
      setRolEnfermeriaQuirofano("instrumentista");
      setCirugiaInstrumentista(null);
    } else if (modulo === "enfermera-quirofano") {
      setRolEnfermeriaQuirofano("circulante");
      setCirugiaInstrumentista(null);
    }
  }, [modulo]);
  const [fechaDesdeCirugias, setFechaDesdeCirugias] = useState("");
  const [fechaHastaCirugias, setFechaHastaCirugias] = useState("");
  const [versionAsignaciones, setVersionAsignaciones] = useState(0);
  useEffect(() => {
    const actualizar = () => setVersionAsignaciones((version) => version + 1);
    window.addEventListener(
      "hme:quirofano:asignaciones-actualizadas",
      actualizar,
    );
    window.addEventListener("storage", actualizar);
    return () => {
      window.removeEventListener(
        "hme:quirofano:asignaciones-actualizadas",
        actualizar,
      );
      window.removeEventListener("storage", actualizar);
    };
  }, []);
  const esAdministrador = /administrador|admin/i.test(
    sesion?.usuario.rol ?? "",
  );
  const nombreSesion = normalizarNombre(
    [sesion?.usuario.nombre, sesion?.usuario.apellidos]
      .filter(Boolean)
      .join(" "),
  );
  const cronogramaEnfermeria = leerCronograma();
  const cirugiasDelCronograma: CirugiaProgramada[] = cronogramaEnfermeria.map(cirugia => ({
    id: cirugia.id,
    hora: cirugia.hora,
    sala: cirugia.quirofano,
    paciente: cirugia.paciente,
    procedimiento: cirugia.tipo,
    cirujano: cirugia.medico,
    estado: "Programada",
    historia: "",
    ci: cirugia.ci,
    edad: "",
    diagnostico: "",
    anestesiologo: "",
    ayudante: "",
    instrumentista: "",
    circulante: "",
  }));
  const rolAsignacion = modulo === "enfermera-instrumentista" ? "instrumentista" : "circulante";
  const cirugiasVisiblesEnfermeria = [...cirugiasDelCronograma, ...cirugiasProgramadas].filter((cirugia) => {
    if (esAdministrador) return true;
    if (rolEnfermeriaQuirofano === "almacen") return true;
    const asignacion = buscarAsignacionQuirofano(cirugia);
    const responsable = asignacion?.[rolAsignacion] || cirugia[rolAsignacion];
    return Boolean(
      nombreSesion && normalizarNombre(responsable) === nombreSesion,
    );
  });
  const idsVisiblesEnfermeria = new Set(cirugiasVisiblesEnfermeria.map(cirugia => cirugia.id));
  const historiasEnfermeria = cronogramaEnfermeria.filter(cirugia => idsVisiblesEnfermeria.has(cirugia.id));
  void versionAsignaciones;
  const cirugiaSeleccionadaReal =
    cirugiasVisiblesEnfermeria.find(
      (cirugia) => cirugia.id === cirugiaInstrumentista,
    ) ?? null;
  const cirugiaSeleccionadaBase =
    cirugiaSeleccionadaReal ?? cirugiasVisiblesEnfermeria[0];
  const asignacionSeleccionada = cirugiaSeleccionadaBase
    ? buscarAsignacionQuirofano(cirugiaSeleccionadaBase)
    : undefined;
  const cirugiaSeleccionada = cirugiaSeleccionadaBase
    ? {
        ...cirugiaSeleccionadaBase,
        instrumentista:
          asignacionSeleccionada?.instrumentista ||
          cirugiaSeleccionadaBase.instrumentista,
        circulante:
          asignacionSeleccionada?.circulante ||
          cirugiaSeleccionadaBase.circulante,
      }
    : cirugiaSeleccionadaBase;
  const [signosVitalesConfigurados, setSignosVitalesConfigurados] = useState<
    SignoVitalConfig[]
  >([]);
  const [estadoSignos, setEstadoSignos] = useState<
    "cargando" | "listo" | "error"
  >("cargando");
  const [versionSignos, setVersionSignos] = useState(0);
  useEffect(() => {
    if (!sesion?.token || sesion.usuario.accesoLimitado === "almacen_farmacia") return;

    const controller = new AbortController();
    setEstadoSignos("cargando");
    apiFetch("/api/v1/configuracion/signos-vitales", {
      signal: controller.signal,
    })
      .then(async (respuesta) => {
        if (!respuesta.ok)
          throw new Error(
            "No se pudo cargar la configuración de signos vitales.",
          );
        const datos = (await respuesta.json()) as { data: SignoVitalConfig[] };
        setSignosVitalesConfigurados(datos.data);
        setEstadoSignos("listo");
      })
      .catch(() => {
        if (!controller.signal.aborted) setEstadoSignos("error");
      });
    return () => controller.abort();
  }, [sesion?.token, sesion?.usuario.accesoLimitado, versionSignos]);
  const actualizarSignosVitales = async (siguientes: SignoVitalConfig[]) => {

    const agregado = siguientes.find(
      (signo) =>
        !signosVitalesConfigurados.some((actual) => actual.id === signo.id),
    );
    const eliminado = signosVitalesConfigurados.find(
      (signo) => !siguientes.some((actual) => actual.id === signo.id),
    );
    const modificado = siguientes.find((signo) => {
      const anterior = signosVitalesConfigurados.find(
        (actual) => actual.id === signo.id,
      );
      return anterior && JSON.stringify(anterior) !== JSON.stringify(signo);
    });
    const signo = agregado || eliminado || modificado;
    if (!signo) return;
    const metodo = agregado ? "POST" : eliminado ? "DELETE" : "PUT";
    const respuesta = await apiFetch(
      "/api/v1/configuracion/signos-vitales" +
        (agregado ? "" : "/" + encodeURIComponent(signo.id)),
      {
        method: metodo,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        ...(eliminado ? {} : { body: JSON.stringify(signo) }),
      },
    );
    if (!respuesta.ok) {
      const detalle = (await respuesta.json().catch(() => ({}))) as {
        message?: string;
      };
      throw new Error(
        detalle.message ||
          "No se pudo guardar el cambio. Inténtalo nuevamente.",
      );
    }
    if (eliminado) {
      setSignosVitalesConfigurados((actuales) =>
        actuales.filter((actual) => actual.id !== eliminado.id),
      );
    } else {
      const { data } = (await respuesta.json()) as { data: SignoVitalConfig };
      setSignosVitalesConfigurados((actuales) =>
        agregado
          ? [...actuales, data]
          : actuales.map((actual) => (actual.id === data.id ? data : actual)),
      );
    }
  };
  const [colaAtencionVersion, setColaAtencionVersion] = useState(0);
  const [abrirFormularioQuirofano, setAbrirFormularioQuirofano] =
    useState(false);
  useEffect(() => {
    if (modulo !== "cuenta-quirofano") setAbrirFormularioQuirofano(false);
  }, [modulo]);
  const [colaAtencionAbierta, setColaAtencionAbierta] = useState(false);
  const [cuentasEmergenciasCola, setCuentasEmergenciasCola] = useState<CuentaEmergencia[]>([]);
  const [cargandoEmergenciasCola, setCargandoEmergenciasCola] = useState(false);
  const [errorEmergenciasCola, setErrorEmergenciasCola] = useState("");
  const [cuentaEmergenciaSeleccionada, setCuentaEmergenciaSeleccionada] = useState("");
  const [pacienteColaAtencion, setPacienteColaAtencion] =
    useState<CitaConfirmada | null>(null);
  const [citasColaAtencion, setCitasColaAtencion] = useState<CitaConfirmada[]>(
    [],
  );
  const [cargandoColaAtencion, setCargandoColaAtencion] = useState(false);
  const [errorColaAtencion, setErrorColaAtencion] = useState("");
  const [fechaActualCola, setFechaActualCola] = useState(fechaLocalISO);
  useEffect(() => {
    const temporizador = window.setInterval(
      () => setFechaActualCola(fechaLocalISO()),
      30000,
    );
    return () => window.clearInterval(temporizador);
  }, []);
  const [conteosImagenologia, setConteosImagenologia] = useState({
    pacientes: 0,
    informes: 0,
    estudios: 0,
    radiografias: 0,
    tomografias: 0,
    ecografias: 0,
    ecocardiogramas: 0,
  });
  const conteoModalidadActual =
    (
      {
        radiografias: conteosImagenologia.radiografias,
        tomografias: conteosImagenologia.tomografias,
        ecografias: conteosImagenologia.ecografias,
        ecocardiogramas: conteosImagenologia.ecocardiogramas,
      } as Partial<Record<SubvistaImagenologia, number>>
    )[subvistaImagenologia] || 0;
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [verAvisos, setVerAvisos] = useState(false);
  const [tema, setTema] = useState<TemaSistema>(() =>
    localStorage.getItem("pulso_theme") === "dark" ? "dark" : "light",
  );
  const [avisos, setAvisos] = useState<{ titulo: string; mensaje: string }[]>(
    [],
  );
  const recordatoriosInformes = useRecordatoriosInformes(sesion?.usuario.accesoLimitado === "almacen_farmacia" ? undefined : sesion?.token, () => setVerAvisos(true));
  const esMedico =
    sesion?.usuario.perfilAtencion === "medico" ||
    /m[eé]dico/i.test(sesion?.usuario.rol ?? "") ||
    /administrador|admin/i.test(sesion?.usuario.rol ?? "") ||
    sesion?.usuario.permisos.some((permiso) => /medico|consulta/.test(permiso));
  const suscribirInternacionesDeSesion = useCallback((actualizar: () => void) => {
    if (sesion?.usuario.accesoLimitado === "almacen_farmacia") return () => {};
    return suscribirInternaciones(actualizar);
  }, [sesion?.usuario.accesoLimitado]);
  const internacionesActivas = useSyncExternalStore(
    suscribirInternacionesDeSesion,
    leerInternaciones,
    leerInternaciones,
  );
  const internacionesColaAtencion = internacionesActivas.filter(
    (internacion) =>
      !esPacienteUci(internacion) &&
      internacion.estado === "confirmada" &&
      (esAdministrador ||
        esInternacionPruebaLocal(internacion) ||
        normalizarNombre(internacion.medico) === nombreSesion),
  );

  const citasVisiblesColaBase = errorColaAtencion
      ? []
      : citasColaAtencion;
  const citasVisiblesCola = citasVisiblesColaBase.filter(
    (cita) =>
      cita.fecha === fechaActualCola &&
      esPendienteDeAtencion(cita, fechaActualCola),
  );
  const internacionesVisiblesCola = internacionesColaAtencion;
  const pacientesTerapiaCola = internacionesActivas.filter((registro) => esPacienteUci(registro) && registro.estado === "confirmada").map((registro) => ({ id: registro.id, paciente: registro.paciente, detalle: [registro.sala, registro.cama].filter(Boolean).join(" · "), hora: registro.horaIngreso || "" }));
  useEffect(() => {
    if (!colaAtencionAbierta) return;

    const controller = new AbortController();
    setCargandoColaAtencion(true);
    setErrorColaAtencion("");
    void apiFetch("/api/citas", { signal: controller.signal })
      .then(async (respuesta) => {
        if (!respuesta.ok)
          throw new Error("No se pudo consultar la agenda de pacientes.");
        const citas = (await respuesta.json()) as Array<
          CitaConfirmada & { estado: string }
        >;
        if (!controller.signal.aborted) {
          setCitasColaAtencion(
            citas.filter((cita) =>
              esPendienteDeAtencion(cita, fechaLocalISO()),
            ),
          );
        }
      })
      .catch((causa: Error) => {
        if (!controller.signal.aborted) setErrorColaAtencion(causa.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoColaAtencion(false);
      });
    return () => controller.abort();
  }, [colaAtencionAbierta]);
  useEffect(() => {
    if (!colaAtencionAbierta) return;
    let cancelado = false;
    let temporizador = 0;
    const cargarEmergencias = async () => {
      setCargandoEmergenciasCola(true);
      try {
        const datos = await apiEmergencias<{ cuentas: CuentaEmergencia[] }>();
        if (!cancelado) {
          setCuentasEmergenciasCola(datos.cuentas.filter((cuenta) => !cuenta.fin));
          setErrorEmergenciasCola("");
        }
      } catch (causa) {
        if (!cancelado) setErrorEmergenciasCola((causa as Error).message);
      } finally {
        if (!cancelado) {
          setCargandoEmergenciasCola(false);
          temporizador = window.setTimeout(() => void cargarEmergencias(), 5000);
        }
      }
    };
    void cargarEmergencias();
    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
    };
  }, [colaAtencionAbierta]);
  const accesoSoloInventario = sesion?.usuario.rol === "Inventario de esterilizacion";
  const accesoSoloActivos = sesion?.usuario.rol === 'Registro de activos fijos';
  const accesoSoloFarmacia = sesion?.usuario.accesoLimitado === "almacen_farmacia";
  const inventarioActivo = modulosRegistroActivos.find((item) => item.id === modulo) ?? modulosRegistroActivos[0];
  const modulosVisibles = accesoSoloActivos ? modulosRegistroActivos : modulos.filter((item) => {
    if (accesoSoloFarmacia) return item.id === "farmacia-movimientos";
    if (accesoSoloInventario) return item.id === "central-esterilizacion";
    const perfil = sesion?.usuario.perfilAtencion;
    if (perfil === "enfermera")
      return [
        "enfermera-administradora",
        "triaje-ambulatorio",
        "triaje-emergencias",
        "enfermera-internacion",
        "enfermera-terapia-intensiva",
        "farmacia-internacion",
        "enfermera-quirofano",
        "enfermera-instrumentista",
      ].includes(item.id);
    if (perfil === "medico")
      return [
        "imagenologo",
        "pacientes",
        "atencion-medica",
        "atencion-urgencias",
        "medico-internacion",
        "medico-terapia-intensiva",
      ].includes(item.id);
    if (perfil === "quirofano")
      return [
        "enfermera-quirofano",
        "enfermera-instrumentista",
        "medico-quirofano",
        "central-esterilizacion",
        "recepcion-material-sucio",
        "entrega-material-esteril",
      ].includes(item.id);
    return true;
  });
  useEffect(() => {
    if (!sesion || !modulosVisibles.length) return;
    if (!modulosVisibles.some((item) => item.id === modulo)) {
      setModulo(modulosVisibles[0]?.id ?? "");
    }
  }, [modulo, modulosVisibles, sesion, setModulo]);
  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    localStorage.setItem("pulso_theme", tema);
    document.documentElement.classList.add("tema-cambiando");
    const finTransicion = window.setTimeout(
      () => document.documentElement.classList.remove("tema-cambiando"),
      280,
    );
    return () => window.clearTimeout(finTransicion);
  }, [tema]);
  useEffect(() => {
    const recibir = (event: Event) =>
      setAvisos((actuales) =>
        [(event as CustomEvent).detail, ...actuales].slice(0, 20),
      );
    window.addEventListener("radiuus:notificacion", recibir);
    return () => window.removeEventListener("radiuus:notificacion", recibir);
  }, []);
  useEffect(() => {
    if (!menuAbierto) return;
    const antes = document.activeElement as HTMLElement | null;
    const sidebar = document.querySelector<HTMLElement>(".sistema-sidebar");
    const botones = () =>
      Array.from(
        sidebar?.querySelectorAll<HTMLButtonElement>("button") || [],
      ).filter((b) => b.getClientRects().length > 0);
    botones()[0]?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const teclado = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAbierto(false);
      if (e.key === "Tab") {
        const lista = botones(),
          primero = lista[0],
          ultimo = lista[lista.length - 1];
        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault();
          ultimo?.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero?.focus();
        }
      }
    };
    const escritorio = window.matchMedia("(min-width: 1101px), (min-width: 761px) and (hover: hover) and (pointer: fine)");
    const cerrarAlAmpliar = () => { if (escritorio.matches) setMenuAbierto(false); };
    escritorio.addEventListener("change", cerrarAlAmpliar);
    window.addEventListener("keydown", teclado);
    return () => {
      document.body.style.overflow = overflow;
      escritorio.removeEventListener("change", cerrarAlAmpliar);
      window.removeEventListener("keydown", teclado);
      antes?.focus();
    };
  }, [menuAbierto]);
  const [sidebarReplegado, setSidebarReplegado] = useState(
    () => localStorage.getItem("pulso_sidebar_replegado") === "1",
  );
  const [sidebarCerradoPorSeleccion, setSidebarCerradoPorSeleccion] =
    useState(false);
  const [sidebarHoverActivo, setSidebarHoverActivo] = useState(false);
  const abrirSidebarDesdeIcono = (evento: React.PointerEvent<HTMLButtonElement>) => {
    if (
      evento.pointerType !== "mouse" ||
      !sidebarReplegado ||
      sidebarHoverActivo ||
      !window.matchMedia("(min-width: 1101px), (min-width: 761px) and (hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }
    setSidebarCerradoPorSeleccion(false);
    setSidebarHoverActivo(true);
    window.requestAnimationFrame(restaurarScrollSidebar);
  };
  const sidebarNavRef = useRef<HTMLElement | null>(null);
  const sidebarScrollGuardado = useRef((() => {
    try {
      const guardado = Number(sessionStorage.getItem("clinico_sidebar_scroll"));
      return Number.isFinite(guardado) && guardado > 0 ? guardado : 0;
    } catch {
      return 0;
    }
  })());
  const guardarScrollSidebar = () => {
    const nav = sidebarNavRef.current;
    if (!nav) return;
    sidebarScrollGuardado.current = nav.scrollTop;
    try {
      sessionStorage.setItem("clinico_sidebar_scroll", String(nav.scrollTop));
    } catch {
      // El scroll sigue conservado en memoria si el almacenamiento está bloqueado.
    }
  };
  const restaurarScrollSidebar = () => {
    const nav = sidebarNavRef.current;
    if (nav) nav.scrollTop = sidebarScrollGuardado.current;
  };
  useLayoutEffect(() => {
    if (sidebarReplegado) return;
    const frame = window.requestAnimationFrame(restaurarScrollSidebar);
    return () => window.cancelAnimationFrame(frame);
  }, [sidebarReplegado]);
  const [modoRevision, setModoRevision] = useState(
    () => localStorage.getItem("clinico_modo_revision") === "1",
  );
  useEffect(() => {
    const cambiar = (evento: Event) => {
      const activo = Boolean((evento as CustomEvent<boolean>).detail);
      localStorage.setItem("clinico_modo_revision", activo ? "1" : "0");
      setModoRevision(activo);
    };
    window.addEventListener("clinico:modo-revision", cambiar);
    return () => window.removeEventListener("clinico:modo-revision", cambiar);
  }, []);
  useEffect(() => {
    const replegar = () =>
      setSidebarReplegado((actual) => {
        if (actual) return actual;
        guardarScrollSidebar();
        localStorage.setItem("pulso_sidebar_replegado", "1");
        return true;
      });
    window.addEventListener("clinico:replegar-sidebar", replegar);
    return () =>
      window.removeEventListener("clinico:replegar-sidebar", replegar);
  }, []);
  useEffect(() => {
    if (!sesion) setModulo("");
  }, [sesion]);
  const { estudios: bibliotecaImagenologia } = useEstudiosPacientes(Boolean(sesion) && modulo === "imagenologia", "biblioteca");
  useEffect(() => {
    if (!sesion || modulo !== "imagenologia") return;
    const actualizarLocales = () => {
      const estudios = bibliotecaImagenologia;
      const pacientesPorModalidad = (categoria: string) =>
        new Set(
          estudios
            .filter((estudio) => estudio.tipo === categoria)
            .map((estudio) => estudio.paciente_id),
        ).size;
      setConteosImagenologia({
        pacientes: new Set(estudios.map(estudio => estudio.paciente_id)).size,
        informes: estudios.filter(estudio => ["INFORMADO", "ENTREGADO"].includes(estudio.estado)).length,
        estudios: estudios.length,
        radiografias: pacientesPorModalidad("RADIOGRAFIA"),
        tomografias: pacientesPorModalidad("TOMOGRAFIA"),
        ecografias: pacientesPorModalidad("ECOGRAFIA"),
        ecocardiogramas: pacientesPorModalidad("ECOCARDIOGRAMA"),
      });
    };
    actualizarLocales();
    window.addEventListener("radiuus:datos-demo", actualizarLocales);
    return () => {
      window.removeEventListener("radiuus:datos-demo", actualizarLocales);
    };
  }, [sesion?.token, modulo, bibliotecaImagenologia]);
  useEffect(() => {
    const navegar = (evento: Event) => {
      const id = (evento as CustomEvent<string>).detail;
      if (id === "visor-tomografias") {
        setModulo("imagenologia");
        setSubvistaImagenologia("tomografias");
        setSubvistaModalidad("visor");
        setVisorModalidad("Tomografía");
        setBusqueda("");
        setMenuAbierto(false);
      } else if (
        [
          "visor-radiografias",
          "visor-ecografias",
          "visor-ecocardiogramas",
        ].includes(id)
      ) {
        const subvista = id.replace("visor-", "") as
          "radiografias" | "ecografias" | "ecocardiogramas";
        setModulo("imagenologia");
        setSubvistaImagenologia(subvista);
        setSubvistaModalidad("visor");
        setVisorModalidad(null);
        setBusqueda("");
        setMenuAbierto(false);
      } else if (id === "visor") {
        setModulo("imagenologia");
        setSubvistaImagenologia("radiografias");
        setSubvistaModalidad("visor");
        setVisorModalidad(null);
        setBusqueda("");
        setMenuAbierto(false);
      } else if (subvistasImagenologia.some((vista) => vista.id === id)) {
        setModulo("imagenologia");
        setSubvistaImagenologia(id as SubvistaImagenologia);
        setVisorModalidad(null);
        setBusqueda("");
        setMenuAbierto(false);
      } else if (id === "estudios") {
        setModulo("imagenologia");
        setSubvistaImagenologia("radiografias");
        setSubvistaModalidad("estudios");
        setBusqueda("");
        setMenuAbierto(false);
      } else if (id === "base-datos") {
        setModulo("imagenologia");
        setSubvistaImagenologia("radiografias");
        setSubvistaModalidad("estudios");
        setBusqueda("");
        setMenuAbierto(false);
      } else if (
        ["caja", "citas", "cuentas", "comprobantes", "reportes"].includes(id)
      ) {
        setModulo("recepcion");
        setSubvistaRecepcion(id as SubvistaRecepcion);
        setBusqueda("");
        setMenuAbierto(false);
      } else if (id === "usuarios" || id === "roles") {
        setModulo("configuracion");
        setSubvistaConfiguracion("usuarios");
        setBusqueda("");
        setMenuAbierto(false);
      } else if (modulos.some((m) => m.id === id)) {
        setModulo(id);
        setBusqueda("");
        setMenuAbierto(false);
      }
    };
    window.addEventListener("radiuus:navegar", navegar);
    return () => window.removeEventListener("radiuus:navegar", navegar);
  }, []);
  if (!sesion)
    return (
      <>
        <CentroNotificaciones />
        <VistaInicioSesion onLogin={setSesion} />
      </>
    );
  const moduloActual = modulos.find((item) => item.id === modulo);
  const subvistaActual =
    subvistasImagenologia.find((item) => item.id === subvistaImagenologia) ??
    subvistasImagenologia[0];
  const actual = accesoSoloActivos ? inventarioActivo : moduloActual;
  const opcionesBusqueda = accesoSoloInventario || accesoSoloActivos || accesoSoloFarmacia ? modulosVisibles : [...modulos, ...subvistasImagenologia];
  const textoBusqueda = busqueda
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const cerrarSesion = async () => {
    const salir = await confirmar({
      titulo: "Cerrar sesión",
      mensaje: "¿Quieres salir del sistema clínico?",
      textoConfirmar: "Cerrar sesión",
      detalle: "Podrás volver a ingresar con tu usuario y contraseña.",
      variante: "salida",
    });
    if (!salir) return;
    fetch("/api/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${sesion.token}` },
    }).catch(() => undefined);
    localStorage.removeItem("pulso_session");
    sessionStorage.removeItem("pulso_session");
    try {
      Object.keys(sessionStorage)
        .filter((clave) => clave.startsWith("hme:emergencias:triaje:continuidad") || clave.startsWith("hme:emergencias:atencion-medica:continuidad") || clave.startsWith("hme:emergencias:atencion-medica:borrador:"))
        .forEach((clave) => sessionStorage.removeItem(clave));
    } catch { /* La sesión puede no permitir acceso al almacenamiento del navegador. */ }
    setSesion(null);
    setMenuAbierto(false);
    setAvisos([]);
    setVerAvisos(false);
    setBusqueda("");
    setModulo("");
  };
  const alternarSidebar = () => {
    setSidebarHoverActivo(false);
    if (!sidebarReplegado) guardarScrollSidebar();
    setSidebarReplegado((valor) => {
      const siguiente = !valor;
      localStorage.setItem("pulso_sidebar_replegado", siguiente ? "1" : "0");
      return siguiente;
    });
  };
  const replegarSidebarAlInteractuar = () =>
    window.dispatchEvent(new Event("clinico:replegar-sidebar"));
  return (
    <main
      className={`sistema-app ${sidebarReplegado ? "sidebar-replegado" : ""} ${modoRevision ? "modo-revision" : ""}`}
      data-theme={tema}
    >
      <CentroNotificaciones />
      {modoRevision && (
        <aside className="modo-revision-bloqueo" role="alert">
          <Icon name="settings" size={22} />
          <div>
            <strong>Sistema en modo revisión</strong>
            <small>Las acciones están bloqueadas.</small>
          </div>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("clinico:modo-revision", { detail: false }),
              )
            }
          >
            Reactivar sistema
          </button>
        </aside>
      )}
      <aside
        id="sistema-menu"
        aria-label="Módulos del sistema"
        className={`sistema-sidebar ${menuAbierto ? "sidebar-abierto" : ""} ${sidebarCerradoPorSeleccion ? "sidebar-cerrado-por-seleccion" : ""} ${sidebarHoverActivo ? "sidebar-hover-activo" : ""}`}
        onPointerLeave={(evento) => {
          if (evento.pointerType !== "mouse") return;
          if (!sidebarReplegado || sidebarHoverActivo) guardarScrollSidebar();
          setSidebarHoverActivo(false);
          setSidebarCerradoPorSeleccion(false);
        }}
        onKeyDown={(evento) => {
          if (evento.key === "Tab") setSidebarCerradoPorSeleccion(false);
        }}
      >
        <div className="sistema-marca">
          <span className="marca-icono">
            <img
              src="/logo-hospital-original.png?v=clinico-azul-24698f"
              alt="Logo Hospital Maria Esperanza"
            />
          </span>
          <span className="marca-texto">
            <strong>Hospital Maria Esperanza</strong>
            <small>Sistema clinico</small>
          </span>
          <button
            className="cerrar-menu"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú"
          >
            <Icon name="close" />
          </button>
        </div>
        <nav
          ref={sidebarNavRef}
          className="sistema-nav"
          aria-label="Módulos del sistema"
          onScroll={(evento) => {
            const sidebar = evento.currentTarget.closest(".sistema-sidebar");
            const desplegado = !sidebarReplegado ||
              (!sidebarCerradoPorSeleccion && Boolean(sidebar?.matches(".sidebar-hover-activo, :has(:focus-visible), .sidebar-abierto")));
            // Al compactarse desaparecen etiquetas y cambia scrollHeight: no
            // guardamos el scrollTop que el navegador recorta en esa transición.
            if (desplegado) guardarScrollSidebar();
          }}
        >
          {[...new Set(modulosVisibles.map((item) => item.grupo))].map(
            (grupo) => (
              <section key={grupo}>
                <p>{grupo}</p>
                {modulosVisibles
                  .filter((item) => item.grupo === grupo)
                  .map((item) => (
                    <React.Fragment key={item.id}>
                      <button
                        title={sidebarReplegado ? item.nombre : undefined}
                        aria-label={item.nombre}
                        aria-current={modulo === item.id ? "page" : undefined}
                        key={item.id}
                        className={`nav-modulo nav-${item.id}${modulo === item.id ? " activo" : ""}`}
                        onPointerEnter={abrirSidebarDesdeIcono}
                        onClick={(evento) => {
                          if (window.matchMedia("(min-width: 1101px), (min-width: 761px) and (hover: hover) and (pointer: fine)").matches) {
                            guardarScrollSidebar();
                          }
                          setModulo(item.id);
                          if (item.id === "enfermera-instrumentista") {
                            setRolEnfermeriaQuirofano("instrumentista");
                            setCirugiaInstrumentista(null);
                          }
                          if (item.id === "imagenologia")
                            setSubvistaImagenologia("pacientes");
                          if (item.id === "atencion-agenda")
                            setSubvistaAtencionAgenda("pacientes");
                          if (item.id === "recepcion")
                            setSubvistaRecepcion("caja");
                          if (item.id === "pacientes")
                            setSubvistaPacientes("pacientes");
                          if (item.id === "configuracion")
                            setSubvistaConfiguracion("usuario");
                          if (item.id === "triaje-ambulatorio")
                            setSubvistaTriajeAmbulatorio("signos-vitales");
                          setMenuAbierto(false);
                          if (window.matchMedia("(min-width: 1101px), (min-width: 761px) and (hover: hover) and (pointer: fine)").matches) {
                            localStorage.setItem(
                              "pulso_sidebar_replegado",
                              "1",
                            );
                            setSidebarReplegado(true);
                            setSidebarHoverActivo(false);
                            setSidebarCerradoPorSeleccion(true);
                            if (evento.detail > 0) evento.currentTarget.blur();
                          }
                        }}
                      >
                        <span className="nav-icono line-nav-icono">
                          <Icon
                            name={item.icono}
                            size={20}
                            className="sidebar-line-icon"
                          />
                        </span>
                        <span className="nav-texto">{item.nombre}</span>
                        <Icon
                          className="nav-indicador"
                          name="chevronRight"
                          size={14}
                        />
                      </button>
                    </React.Fragment>
                  ))}
              </section>
            ),
          )}
        </nav>
        <button
          className="boton-salir"
          title={sidebarReplegado ? "Cerrar sesión" : undefined}
          onPointerEnter={abrirSidebarDesdeIcono}
          onClick={cerrarSesion}
        >
          <span className="nav-icono">
            <Icon name="logout" size={19} />
          </span>
          <span className="nav-texto">Cerrar sesión</span>
        </button>
      </aside>
      {menuAbierto && (
        <button
          className="menu-fondo"
          onClick={() => setMenuAbierto(false)}
          aria-label="Cerrar menú"
        />
      )}
      <section className="sistema-cuerpo" inert={menuAbierto}>
        <header className="sistema-topbar">
          <button
            className="desplegar-sidebar-escritorio"
            onClick={alternarSidebar}
            aria-label={
              sidebarReplegado
                ? "Desplegar menú lateral"
                : "Replegar menú lateral"
            }
            title={
              sidebarReplegado
                ? "Desplegar menú lateral"
                : "Replegar menú lateral"
            }
            aria-expanded={!sidebarReplegado}
          >
            <Icon name="menu" size={20} />
          </button>
          <button
            className="abrir-menu"
            aria-controls="sistema-menu"
            aria-expanded={menuAbierto}
            onClick={() => setMenuAbierto(true)}
            aria-label="Abrir menú"
          >
            <Icon name="menu" />
          </button>
          {actual && (
            <>
              <span className="topbar-icono">
                <Icon name={actual.icono} size={20} />
              </span>
              <div className="topbar-titulo">
                <h1>{actual.nombre}</h1>
              </div>
            </>
          )}
          {!accesoSoloFarmacia && <label className="busqueda-global">
            <Icon name="search" size={18} />
            <input
              aria-label="Buscar módulo"
              placeholder="Buscar un módulo"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setBusqueda("");
              }}
            />
            {busqueda.trim() && (
              <div className="pulso-resultados">
                {opcionesBusqueda
                  .filter((m) =>
                    m.nombre
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .toLowerCase()
                      .includes(textoBusqueda),
                  )
                  .map((m) => (
                    <button
                      type="button"
                      key={m.id}
                      onClick={() => {
                        if (
                          subvistasImagenologia.some(
                            (vista) => vista.id === m.id,
                          )
                        ) {
                          setModulo("imagenologia");
                          setSubvistaImagenologia(m.id as SubvistaImagenologia);
                        } else setModulo(m.id);
                        setBusqueda("");
                      }}
                    >
                      {m.nombre}
                    </button>
                  ))}
                {!opcionesBusqueda.some((m) =>
                  m.nombre
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .toLowerCase()
                    .includes(textoBusqueda),
                ) && <p>No se encontraron módulos.</p>}
              </div>
            )}
          </label>}
          {!accesoSoloFarmacia && <div className="topbar-notificaciones">
            <button
              className="topbar-boton"
              aria-label="Notificaciones"
              aria-expanded={verAvisos}
              onClick={() => setVerAvisos(!verAvisos)}
            >
              <Icon name="bell" size={20} />
              {recordatoriosInformes.length > 0 && <span className="campana-contador" aria-label="Informes pendientes" aria-live="polite">{recordatoriosInformes.length}</span>}
            </button>
            {verAvisos && (
              <section
                className="pulso-avisos"
                aria-label="Notificaciones recientes"
              >
                <header>
                  <h2>Notificaciones</h2>
                  <button
                    type="button"
                    onClick={() => setVerAvisos(false)}
                    aria-label="Cerrar notificaciones"
                  >
                    ×
                  </button>
                </header>
                {recordatoriosInformes.map(recordatorio => <article key={recordatorio.id}><strong>{recordatorio.titulo}</strong><p>{recordatorio.mensaje}</p><button className="aviso-ver-estudios" type="button" onClick={() => { setModulo('imagenologo'); setVerAvisos(false); }}>Ver estudios asignados</button></article>)}
                {avisos.length ? (
                  avisos.map((a, i) => (
                    <article key={i}>
                      <strong>{a.titulo}</strong>
                      <p>{a.mensaje}</p>
                    </article>
                  ))
                ) : !recordatoriosInformes.length && (
                  <div className="pulso-avisos-vacio">
                    <Icon name="bell" size={22} />
                    <p>No hay notificaciones en esta sesión.</p>
                  </div>
                )}
              </section>
            )}
          </div>}
          {esMedico && !accesoSoloActivos && !accesoSoloFarmacia && (
            <button
              className="cola-atencion-rapida"
              type="button"
              onClick={() => setColaAtencionAbierta(true)}
            >
              <Icon name="userCheck" size={17} /> Cola de atención
            </button>
          )}
          <button
            className="perfil"
            type="button"
            disabled={accesoSoloFarmacia}
            onClick={() => {
              setModulo("configuracion");
              setSubvistaConfiguracion("usuario");
            }}
            aria-label="Abrir Mi usuario"
          >
            <span className="perfil-avatar">
              <Icon name="users" size={21} />
            </span>
            <span>
              <strong>{sesion.usuario.nombre}</strong>
              <small>
                <i />
                {sesion.usuario.rol}
              </small>
            </span>
          </button>
          <button
            className="salir-rapido"
            onClick={cerrarSesion}
            aria-label="Cerrar sesión"
          >
            <Icon name="logout" size={20} />
          </button>
        </header>
        {colaAtencionAbierta && !accesoSoloFarmacia && (
          <div
            className="cola-atencion-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Cola de atención"
          >
            <button
              className="cola-atencion-fondo"
              type="button"
              aria-label="Cerrar cola de atención"
              onClick={() => setColaAtencionAbierta(false)}
            />
            <aside className="cola-atencion-panel">
              <header>
                <div>
                  <p>CONSULTORIO MÉDICO</p>
                  <h2>Cola de atención</h2>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setColaAtencionAbierta(false)}
                >
                  ×
                </button>
              </header>
              <div className="cola-atencion-lista">
                {cargandoColaAtencion && (
                  <p className="cola-atencion-estado">Cargando agenda…</p>
                )}
                {!cargandoColaAtencion &&
                  citasVisiblesCola.map((cita, indice) => (
                    <article key={cita.id}>
                      <span className="cola-atencion-numero">{indice + 1}</span>
                      <div className="cola-atencion-datos">
                        <b>Por atender</b>
                        <strong>{cita.paciente}</strong>
                        <small>
                          {cita.especialidad || "Consulta ambulatoria"}
                        </small>
                      </div>
                      <time>{cita.hora}</time>
                      <button
                        type="button"
                        onClick={() => {
                          setPacienteColaAtencion(cita);
                          setColaAtencionAbierta(false);
                          setModulo("atencion-medica");
                          setColaAtencionVersion((actual) => actual + 1);
                        }}
                      >
                        Atender paciente
                      </button>
                    </article>
                  ))}
                <section
                  className="cola-atencion-internados"
                  aria-label="Pacientes internados"
                >
                  <header>
                    <p>PACIENTES INTERNADOS</p>
                  </header>
                  {internacionesVisiblesCola.length ? (
                    internacionesVisiblesCola.map((internacion, indice) => (
                      <article key={internacion.id}>
                        <span className="cola-atencion-numero">
                          {indice + 1}
                        </span>
                        <div className="cola-atencion-datos">
                          <b>Internado</b>
                          <strong>{internacion.paciente}</strong>
                          <small>
                            Sala {internacion.sala || "—"} · Cama{" "}
                            {internacion.cama || "—"}
                          </small>
                        </div>
                        <time>{internacion.horaIngreso || "—"}</time>
                        <button
                          type="button"
                          onClick={() => {
                            setColaAtencionAbierta(false);
                            setModulo("medico-internacion");
                          }}
                        >
                          Ver internación
                        </button>
                      </article>
                    ))
                  ) : (
                    <p className="cola-atencion-estado">
                      No hay pacientes internados asignados actualmente.
                    </p>
                  )}
                </section>
                <section
                  className="cola-atencion-internados cola-atencion-seccion cola-atencion-emergencias"
                  aria-label="Pacientes de emergencias"
                >
                  <header>
                    <p>EMERGENCIAS</p>
                  </header>
                  {cuentasEmergenciasCola.map((cuenta, indice) => (
                    <article key={cuenta.id}>
                      <span className="cola-atencion-numero">{indice + 1}</span>
                      <div className="cola-atencion-datos">
                        <b>En atención</b>
                        <strong>{nombrePacienteEmergencia(cuenta)}</strong>
                        <small>{`Cubículo ${cuenta.cubiculo}`}</small>
                      </div>
                      <time>{new Date(cuenta.inicio).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false })}</time>
                      <button
                        type="button"
                        onClick={() => {
                          setColaAtencionAbierta(false);
                          setCuentaEmergenciaSeleccionada(cuenta.id);
                          setModulo("atencion-urgencias");
                        }}
                      >
                        Ver emergencia
                      </button>
                    </article>
                  ))}
                  {cargandoEmergenciasCola && cuentasEmergenciasCola.length === 0 && (
                    <p className="cola-atencion-estado">Cargando pacientes de emergencias…</p>
                  )}
                  {!cargandoEmergenciasCola && errorEmergenciasCola && (
                    <p className="cola-atencion-estado" role="alert">{errorEmergenciasCola}</p>
                  )}
                  {!cargandoEmergenciasCola && !errorEmergenciasCola && cuentasEmergenciasCola.length === 0 && (
                    <p className="cola-atencion-estado">No hay atenciones activas en emergencias.</p>
                  )}
                </section>
                <section
                  className="cola-atencion-internados cola-atencion-seccion cola-atencion-terapia"
                  aria-label="Pacientes de terapia intensiva"
                >
                  <header>
                    <p>TERAPIA INTENSIVA</p>
                  </header>
                  {pacientesTerapiaCola.map((paciente, indice) => (
                    <article key={paciente.id}>
                      <span className="cola-atencion-numero">{indice + 1}</span>
                      <div className="cola-atencion-datos">
                        <b>UCI</b>
                        <strong>{paciente.paciente}</strong>
                        <small>{paciente.detalle}</small>
                      </div>
                      <time>{paciente.hora}</time>
                      <button
                        type="button"
                        onClick={() => {
                          setColaAtencionAbierta(false);
                          setModulo("medico-terapia-intensiva");
                        }}
                      >
                        Ver terapia
                      </button>
                    </article>
                  ))}
                </section>
              </div>
            </aside>
          </div>
        )}
        <div
          className={`area-trabajo ${modulo === "imagenologia" && subvistaModalidad === "visor" ? "area-trabajo-visor" : ""}`}
          data-modulo={modulo}
          onPointerDownCapture={replegarSidebarAlInteractuar}
          onFocusCapture={replegarSidebarAlInteractuar}
        >
          <ErrorAplicacion local key={JSON.stringify([modulo, subvistaImagenologia, subvistaModalidad, subvistaAlmacenQuirofano, subvistaRecepcion, subvistaPacientes, subvistaConfiguracion, subvistaAtencionAgenda, subvistaTriajeAmbulatorio, subvistaMedicoInternacion, subvistaEnfermeraInternacion, subvistaTerapia])}>
          <Suspense
            fallback={
              <div className="modulo-vacio" role="status">
                <span>
                  <Icon name="patient" size={28} />
                </span>
                <p>CARGANDO</p>
                <h2>Preparando flujo…</h2>
                <small>Activando únicamente los recursos de esta área.</small>
              </div>
            }
          >
            {modulo === "imagenologia" && (
              <nav
                className="imagenologia-subvistas"
                aria-label="Subvistas de Imagenología"
              >
                {subvistasImagenologia.map((vista) => (
                  <button
                    key={vista.id}
                    className={
                      subvistaImagenologia === vista.id ? "activo" : ""
                    }
                    onClick={() => {
                      setSubvistaImagenologia(vista.id);
                      if (
                        [
                          "radiografias",
                          "tomografias",
                          "ecografias",
                          "ecocardiogramas",
                        ].includes(vista.id)
                      )
                        setSubvistaModalidad("pacientes");
                    }}
                  >
                    <span>
                      <Icon name={vista.icono} size={16} />
                    </span>
                    {vista.nombre}
                    <b>
                      {vista.id === "pacientes"
                        ? conteosImagenologia.pacientes
                        : vista.id === "informes"
                          ? conteosImagenologia.informes
                          : vista.id === "radiografias"
                            ? conteosImagenologia.radiografias
                            : vista.id === "tomografias"
                              ? conteosImagenologia.tomografias
                              : vista.id === "ecografias"
                                ? conteosImagenologia.ecografias
                                : vista.id === "ecocardiogramas"
                                  ? conteosImagenologia.ecocardiogramas
                                  : conteosImagenologia.estudios}
                    </b>
                  </button>
                ))}
              </nav>
            )}
            {modulo === "imagenologia" &&
              [
                "radiografias",
                "tomografias",
                "ecografias",
                "ecocardiogramas",
              ].includes(subvistaImagenologia) && (
                <nav
                  className="imagenologia-subvistas imagenologia-subsubvistas"
                  aria-label={`Subvistas de ${subvistaActual.nombre}`}
                >
                  {subvistasModalidad.map((vista) => (
                    <button
                      key={vista.id}
                      className={subvistaModalidad === vista.id ? "activo" : ""}
                      onClick={() => setSubvistaModalidad(vista.id)}
                    >
                      <span>
                        <Icon name={vista.icono} size={16} />
                      </span>
                      {vista.nombre}
                      <b>{conteoModalidadActual}</b>
                    </button>
                  ))}
                </nav>
              )}
            {modulo === "pacientes" && (
              <nav
                className="pacientes-subvistas"
                aria-label="Subvistas de Pacientes"
              >
                {subvistasPacientes.map((vista) => (
                  <button
                    key={vista.id}
                    type="button"
                    aria-pressed={subvistaPacientes === vista.id}
                    className={subvistaPacientes === vista.id ? "activo" : ""}
                    onClick={() => setSubvistaPacientes(vista.id)}
                  >
                    <Icon name={vista.icono} size={17} />
                    {vista.nombre}
                  </button>
                ))}
              </nav>
            )}
            {modulo === "atencion-agenda" && (
              <section className="triaje-ambulatorio-vista">
                <HorizontalSubvistaNav
                  className="recepcion-subvistas"
                  ariaLabel="Atención y agenda"
                >
                  <button
                    type="button"
                    className={
                      subvistaAtencionAgenda === "pacientes" ? "activo" : ""
                    }
                    onClick={() => setSubvistaAtencionAgenda("pacientes")}
                  >
                    <span>
                      <Icon name="patient" size={17} />
                    </span>
                    <strong>Pacientes agendados</strong>
                    <small>Estudios y atenciones pendientes.</small>
                  </button>
                  <button
                    type="button"
                    className={
                      subvistaAtencionAgenda === "cronograma" ? "activo" : ""
                    }
                    onClick={() => setSubvistaAtencionAgenda("cronograma")}
                  >
                    <span>
                      <Icon name="calendar" size={17} />
                    </span>
                    <strong>Cronograma semanal</strong>
                    <small>Agenda por día y horario.</small>
                  </button>
                  <button type="button" className={subvistaAtencionAgenda === 'informes' ? 'activo' : ''} onClick={() => setSubvistaAtencionAgenda('informes')}><span><Icon name="fileText" size={17} /></span><strong>Pendientes de informe</strong><small>Seguimiento y avisos al médico.</small></button>
                </HorizontalSubvistaNav>
              </section>
            )}
            {accesoSoloActivos ? (
              <InventarioActivos key={inventarioActivo.area} areaId={inventarioActivo.area} area={inventarioActivo.nombre} />
            ) : accesoSoloFarmacia ? (
              <AdministracionFarmaciaView soloAlmacen />
            ) : modulo === "recepcion" ? (
              <RecepcionView
                key={subvistaRecepcion}
                initialSubview={subvistaRecepcion}
                camposConfigurados={
                  estadoSignos === "listo" ? signosVitalesConfigurados : undefined
                }
                onAbrirModulo={setModulo}
                onAgendarCirugia={() => {
                  setAbrirFormularioQuirofano(true);
                  setModulo("cuenta-quirofano");
                }}
              />
            ) : modulo === "imagenologo" ? (
              <ImagenologoView />
            ) : modulo === "atencion-agenda" ? (
              subvistaAtencionAgenda === "pacientes" ? (
                <AgendaImagenologiaView />
              ) : (
                subvistaAtencionAgenda === 'informes' ? <PendientesInformesImagenologia /> : <CronogramaEstudiosView />
              )
            ) : modulo === "farmacia" ? (
              <FarmaciaView />
            ) : modulo === "farmacia-movimientos" || modulo === "almacen" ? (
              <AdministracionFarmaciaView />
            ) : modulo === "dispensar" ? (
              <FarmaciaView key="dispensar" solicitudesIniciales />
            ) : modulo === "cocina" ? (
              <CocinaVentasView />
            ) : modulo === "cocina-internacion" ? (
              <CocinaInternacionView vistaInicial={subvistaCocinaInternacion} onVistaChange={setSubvistaCocinaInternacion} />
            ) : modulo === "cocina-administracion" ? (
              <CocinaAdministracionView />
            ) : modulo === "pacientes" ? (
              subvistaPacientes === "historias" ? (<HistoriasClinicasView />) : (<VistaPacientes modoClinico />)
            ) : modulo === "laboratorio-almacen" ? (
              <LaboratorioAlmacenView />
            ) : [
                "laboratorio-ambulatorios",
                "laboratorio-internados",
                "laboratorio-configuracion",
              ].includes(modulo) ? (
              modulo === "laboratorio-configuracion" ? (
                <ConfiguracionLaboratorioView />
              ) : (
                <LaboratorioView
                  key={modulo}
                  origen={
                    modulo === "laboratorio-internados"
                      ? "internacion"
                      : "ambulatorio"
                  }
                />
              )
            ) : modulo === "atencion-medica" ? (
              <ConsultorioView
                key={colaAtencionVersion}
                medico={sesion.usuario.nombre}
                initialSubview="consulta"
                initialPatient={pacienteColaAtencion}
                signos={signosVitalesConfigurados}
                estadoSignos={estadoSignos}
              />
            ) : modulo === "triaje-ambulatorio" ? (
              <section className="triaje-ambulatorio-vista">
                <div className="internacion-subvistas-fila">
                <HorizontalSubvistaNav
                  className="recepcion-subvistas"
                  ariaLabel="Subvistas de Triaje ambulatorio"
                >
                  <button
                    type="button"
                    aria-current={
                      subvistaTriajeAmbulatorio === "signos-vitales"
                        ? "page"
                        : undefined
                    }
                    className={
                      subvistaTriajeAmbulatorio === "signos-vitales"
                        ? "activo"
                        : ""
                    }
                    onClick={() =>
                      setSubvistaTriajeAmbulatorio("signos-vitales")
                    }
                  >
                    <span>
                      <Icon name="patient" size={17} />
                    </span>
                    <strong>Signos vitales</strong>
                  </button>
                  <button
                    type="button"
                    aria-current={
                      subvistaTriajeAmbulatorio === "agenda"
                        ? "page"
                        : undefined
                    }
                    className={
                      subvistaTriajeAmbulatorio === "agenda" ? "activo" : ""
                    }
                    onClick={() => setSubvistaTriajeAmbulatorio("agenda")}
                  >
                    <span>
                      <Icon name="calendar" size={17} />
                    </span>
                    <strong>Agenda</strong>
                  </button>
                  <button
                    type="button"
                    aria-current={
                      subvistaTriajeAmbulatorio === "registro-uso"
                        ? "page"
                        : undefined
                    }
                    className={
                      subvistaTriajeAmbulatorio === "registro-uso"
                        ? "activo"
                        : ""
                    }
                    onClick={() => setSubvistaTriajeAmbulatorio("registro-uso")}
                  >
                    <span>
                      <Icon name="audit" size={17} />
                    </span>
                    <strong>Registro de atención</strong>
                  </button>

                  <button type="button" aria-current={subvistaTriajeAmbulatorio === "almacen" || subvistaTriajeAmbulatorio === "almacen-consumo" || subvistaTriajeAmbulatorio === "almacen-stock" || subvistaTriajeAmbulatorio === "almacen-uso-items" ? "page" : undefined} className={subvistaTriajeAmbulatorio === "almacen" || subvistaTriajeAmbulatorio === "almacen-consumo" || subvistaTriajeAmbulatorio === "almacen-stock" || subvistaTriajeAmbulatorio === "almacen-uso-items" ? "activo" : ""} onClick={() => setSubvistaTriajeAmbulatorio("almacen")}><span><Icon name="package" size={17} /></span><strong>Almacén de insumos</strong></button>
                  <button type="button" aria-current={subvistaTriajeAmbulatorio === "activos" ? "page" : undefined} className={subvistaTriajeAmbulatorio === "activos" ? "activo" : ""} onClick={() => setSubvistaTriajeAmbulatorio("activos")}><span><Icon name="asset" size={17} /></span><strong>Inventario de activos</strong></button>
                </HorizontalSubvistaNav>
                <div className="internacion-subvistas-acciones" ref={setAccionesActivosTriaje} />
                </div>
                {(subvistaTriajeAmbulatorio === "almacen" || subvistaTriajeAmbulatorio === "almacen-consumo" || subvistaTriajeAmbulatorio === "almacen-stock" || subvistaTriajeAmbulatorio === "almacen-uso-items") && <>
                  <div className="triaje-almacen-subvistas-fila">
                  <nav className="triaje-almacen-subvistas" aria-label="Subvistas de almacén de insumos">
                    <button type="button" aria-current={subvistaTriajeAmbulatorio === "almacen" ? "page" : undefined} className={subvistaTriajeAmbulatorio === "almacen" ? "activo" : ""} onClick={() => setSubvistaTriajeAmbulatorio("almacen")}><Icon name="package" size={16} /> Almacén de insumos</button>
                    <button type="button" aria-current={subvistaTriajeAmbulatorio === "almacen-stock" ? "page" : undefined} className={subvistaTriajeAmbulatorio === "almacen-stock" ? "activo" : ""} onClick={() => setSubvistaTriajeAmbulatorio("almacen-stock")}><Icon name="warehouse" size={16} /> Control de stock</button>
                    <button type="button" aria-current={subvistaTriajeAmbulatorio === "almacen-consumo" ? "page" : undefined} className={subvistaTriajeAmbulatorio === "almacen-consumo" ? "activo" : ""} onClick={() => setSubvistaTriajeAmbulatorio("almacen-consumo")}><Icon name="fileText" size={16} /> Registro de consumo</button>
                    <button type="button" aria-current={subvistaTriajeAmbulatorio === "almacen-uso-items" ? "page" : undefined} className={subvistaTriajeAmbulatorio === "almacen-uso-items" ? "activo" : ""} onClick={() => setSubvistaTriajeAmbulatorio("almacen-uso-items")}><Icon name="audit" size={16} /> Historial de descargos</button>
                  </nav>
                  <div className="triaje-almacen-acciones" ref={setAccionesAlmacenTriaje} hidden={subvistaTriajeAmbulatorio === "almacen-stock"} />
                  </div>
                  {subvistaTriajeAmbulatorio === "almacen" && <InsumosEnfermeriaPanel titulo="Almacén de insumos" contexto="triaje-ambulatorio" ocultarTitulo accionesEn={accionesAlmacenTriaje} />}
                  {subvistaTriajeAmbulatorio === "almacen-stock" && <InsumosEnfermeriaPanel titulo="Control de stock" contexto="triaje-ambulatorio" controlStock accionesEn={accionesAlmacenTriaje} />}
                  {subvistaTriajeAmbulatorio === "almacen-consumo" && <HistorialDescargosAmbulatorio key="consumo" soloConsumo />}
                  {subvistaTriajeAmbulatorio === "almacen-uso-items" && <HistorialDescargosAmbulatorio />}
                </>}
                {subvistaTriajeAmbulatorio === "activos" && <InventarioActivos area="Triaje de consulta ambulatoria" areaId="triaje-ambulatorio" accionesEn={accionesActivosTriaje} />}
                {subvistaTriajeAmbulatorio === "signos-vitales" &&
                  estadoSignos === "listo" && (
                    <SignosVitalesView
                      camposConfigurados={signosVitalesConfigurados}
                    />
                  )}
                {subvistaTriajeAmbulatorio === "agenda" && (
                  <CitasRecepcionView />
                )}
                {subvistaTriajeAmbulatorio === "registro-uso" && (
                  <RegistroUsoTriajeView />
                )}
                {subvistaTriajeAmbulatorio === "signos-vitales" &&
                  estadoSignos === "cargando" && (
                    <p>Cargando configuración de signos vitales...</p>
                  )}
                {subvistaTriajeAmbulatorio === "signos-vitales" &&
                  estadoSignos === "error" && (
                    <div role="alert">
                      <p>
                        No se pudo cargar la configuración de signos vitales.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setVersionSignos((version) => version + 1)
                        }
                      >
                        Reintentar
                      </button>
                    </div>
                  )}
              </section>
            ) : modulo === "triaje-emergencias" ? (
              <TriajeEmergenciasView
                camposConfigurados={
                  estadoSignos === "listo" ? signosVitalesConfigurados : undefined
                }
              />
            ) : modulo === "atencion-urgencias" ? (
              <AtencionMedicaEmergenciasView
                cuentaInicialId={cuentaEmergenciaSeleccionada}
                camposConfigurados={
                  estadoSignos === "listo" ? signosVitalesConfigurados : undefined
                }
              />
            ) : modulo === "medico-visitante-emergencias" ? (
              <MedicoVisitanteEmergenciasView />
            ) : modulo === "enfermera-terapia-intensiva" ? (
              <section className="triaje-ambulatorio-vista">
                <div className="uci-atencion-barra enfermeria-inventario-barra">
                  <HorizontalSubvistaNav className="recepcion-subvistas" ariaLabel="Vistas de atención de terapia intensiva">
                    <button type="button" aria-current={subvistaTerapia === "registro-enfermeria" ? "page" : undefined} className={subvistaTerapia === "registro-enfermeria" ? "activo" : ""} onClick={() => setSubvistaTerapia("registro-enfermeria")}>
                      <span><Icon name="patient" size={17} /></span><strong>Atención UCI</strong>
                    </button>
                    <button type="button" aria-current={subvistaTerapia === "registros" ? "page" : undefined} className={subvistaTerapia === "registros" ? "activo" : ""} onClick={() => setSubvistaTerapia("registros")}>
                      <span><Icon name="fileText" size={17} /></span><strong>Historial de atención</strong>
                    </button>
                    <button type="button" aria-current={subvistaTerapia === "inventario" ? "page" : undefined} className={subvistaTerapia === "inventario" ? "activo" : ""} onClick={() => setSubvistaTerapia("inventario")}>
                      <span><Icon name="package" size={17} /></span><strong>Almacén de insumos</strong>
                    </button>
                    <button type="button" aria-current={subvistaTerapia === "activos" ? "page" : undefined} className={subvistaTerapia === "activos" ? "activo" : ""} onClick={() => setSubvistaTerapia("activos")}><span><Icon name="asset" size={17} /></span><strong>Inventario de activos</strong></button>
                    <button type="button" aria-current={subvistaTerapia === "monitorizacion" ? "page" : undefined} className={subvistaTerapia === "monitorizacion" ? "activo" : ""} onClick={() => setSubvistaTerapia("monitorizacion")}>
                      <span><Icon name="heartbeat" size={17} /></span><strong>Monitorización</strong>
                    </button>
                  </HorizontalSubvistaNav>
                  <div className="internacion-subvistas-acciones" ref={setAccionesActivosServicios} />
                </div>
                <div className="uci-atencion-contenido">
                  {subvistaTerapia === "registro-enfermeria" ? <EnfermeraInternacionView subvista="internados" unidad="uci" /> : subvistaTerapia === "monitorizacion" ? <TerapiaIntensivaView /> : subvistaTerapia === "inventario" ? <InsumosEnfermeriaPanel titulo="Almacén de insumos" contexto="uci" ocultarTitulo accionesEn={accionesActivosServicios} /> : subvistaTerapia === "activos" ? <InventarioActivos area="Enfermería de terapia intensiva" areaId="uci" accionesEn={accionesActivosServicios} /> : <EnfermeraInternacionView subvista="altas" unidad="uci" />}
                </div>
              </section>
            ) : modulo === "ambulancia" ? (
              <AmbulanciaView />
            ) : modulo === "enfermera-internacion" ? (
              <section className="triaje-ambulatorio-vista">
                <div className="internacion-subvistas-fila">
                <HorizontalSubvistaNav
                  className="recepcion-subvistas"
                  ariaLabel="Subvistas de enfermería de internación"
                >
                  <button
                    type="button"
                    aria-current={
                      subvistaEnfermeraInternacion === "internados"
                        ? "page"
                        : undefined
                    }
                    className={
                      subvistaEnfermeraInternacion === "internados"
                        ? "activo"
                        : ""
                    }
                    onClick={() =>
                      setSubvistaEnfermeraInternacion("internados")
                    }
                  >
                    <span>
                      <Icon name="patient" size={17} />
                    </span>
                    <strong>Pacientes internados</strong>
                    <small>Pacientes activos por sala y cama.</small>
                  </button>
                  <button
                    type="button"
                    aria-current={
                      subvistaEnfermeraInternacion === "altas"
                        ? "page"
                        : undefined
                    }
                    className={
                      subvistaEnfermeraInternacion === "altas" ? "activo" : ""
                    }
                    onClick={() => setSubvistaEnfermeraInternacion("altas")}
                  >
                    <span>
                      <Icon name="check" size={17} />
                    </span>
                    <strong>Pacientes dados de alta</strong>
                    <small>Historial de internaciones finalizadas.</small>
                  </button>
                  <button
                    type="button"
                    aria-current={subvistaEnfermeraInternacion === "almacen" ? "page" : undefined}
                    className={subvistaEnfermeraInternacion === "almacen" ? "activo" : ""}
                    onClick={() => setSubvistaEnfermeraInternacion("almacen")}
                  >
                    <span><Icon name="warehouse" size={17} /></span>
                    <strong>Almacén de insumos</strong>
                  </button>
                  <button type="button" aria-current={subvistaEnfermeraInternacion === "activos" ? "page" : undefined} className={subvistaEnfermeraInternacion === "activos" ? "activo" : ""} onClick={() => setSubvistaEnfermeraInternacion("activos")}><span><Icon name="asset" size={17} /></span><strong>Inventario de activos</strong></button>
                </HorizontalSubvistaNav>
                <div className="internacion-subvistas-acciones" ref={setAccionesActivosInternacion} />
                </div>
                {subvistaEnfermeraInternacion === "almacen" ? (
                  <InsumosEnfermeriaPanel titulo="Almacén de insumos" contexto="internacion" />
                ) : subvistaEnfermeraInternacion === "activos" ? (
                  <InventarioActivos area="Enfermería de internación" areaId="internacion" accionesEn={accionesActivosInternacion} />
                ) : (
                  <EnfermeraInternacionView subvista={subvistaEnfermeraInternacion} />
                )}
              </section>
            ) : modulo === "farmacia-internacion" ? (
              <FarmaciaInternacionView enfermera={sesion.usuario.nombre} />
            ) : modulo === "medico-internacion" ? (
              <section className="triaje-ambulatorio-vista">
                <HorizontalSubvistaNav
                  className="recepcion-subvistas"
                  ariaLabel="Subvistas de médico de internación"
                >
                  <button
                    type="button"
                    aria-current={
                      subvistaMedicoInternacion === "internados"
                        ? "page"
                        : undefined
                    }
                    className={
                      subvistaMedicoInternacion === "internados" ? "activo" : ""
                    }
                    onClick={() => setSubvistaMedicoInternacion("internados")}
                  >
                    <span>
                      <Icon name="patient" size={17} />
                    </span>
                    <strong>Pacientes internados</strong>
                    <small>Pacientes activos por sala y cama.</small>
                  </button>
                  <button
                    type="button"
                    aria-current={
                      subvistaMedicoInternacion === "altas" ? "page" : undefined
                    }
                    className={
                      subvistaMedicoInternacion === "altas" ? "activo" : ""
                    }
                    onClick={() => setSubvistaMedicoInternacion("altas")}
                  >
                    <span>
                      <Icon name="fileText" size={17} />
                    </span>
                    <strong>Historial de internaciones</strong>
                    <small>Todos los ingresos, activos y finalizados.</small>
                  </button>
                </HorizontalSubvistaNav>
                <MedicoInternacionView subvista={subvistaMedicoInternacion} />
              </section>
            ) : modulo === "medico-visitante-internacion" ? (
              <MedicoVisitanteInternacionView />
            ) : modulo === "medico-visitante-terapia-intensiva" ? (
              <MedicoVisitanteInternacionView area="uci" />
            ) : modulo === "enfermera-quirofano" || modulo === "enfermera-instrumentista" ? (
              <section className="enfermeria-quirofano-vista">
                {modulo === "enfermera-instrumentista" && (
                  <HorizontalSubvistaNav className="enfermeria-q-subvistas recepcion-subvistas" ariaLabel="Vistas de enfermería instrumentista">
                    <button type="button" className={rolEnfermeriaQuirofano === "instrumentista" ? "activo" : ""} aria-current={rolEnfermeriaQuirofano === "instrumentista" ? "page" : undefined} onClick={() => { setCirugiaInstrumentista(null); setRolEnfermeriaQuirofano("instrumentista"); }}>
                      <Icon name="calendar" size={17} /> Cirugías programadas
                    </button>
                    <button type="button" className={rolEnfermeriaQuirofano === "historias" ? "activo" : ""} aria-current={rolEnfermeriaQuirofano === "historias" ? "page" : undefined} onClick={() => setRolEnfermeriaQuirofano("historias")}>
                      <Icon name="fileText" size={17} /> Historias de cirugías
                    </button>
                  </HorizontalSubvistaNav>
                )}
                {modulo === "enfermera-quirofano" && <div className="enfermeria-inventario-barra"><nav
                  className="enfermeria-q-subvistas recepcion-subvistas"
                  aria-label="Funciones de enfermería de quirófano"
                >
                  <button
                    type="button"
                    className={
                      rolEnfermeriaQuirofano === "circulante" ? "activo" : ""
                    }
                    onClick={() => {
                      setRolEnfermeriaQuirofano("circulante");
                      setCirugiaInstrumentista(null);
                    }}
                  >
                    <span>
                      <Icon name="userCheck" size={17} />
                    </span>
                    <strong>Enfermera circulante</strong>
                  </button>
                  <button
                    type="button"
                    className={
                      rolEnfermeriaQuirofano === "almacen" ? "activo" : ""
                    }
                    onClick={() => setRolEnfermeriaQuirofano("almacen")}
                  >
                    <span>
                      <Icon name="package" size={17} />
                    </span>
                    <strong>Almacén quirófano</strong>
                  </button>
                  <button type="button" className={rolEnfermeriaQuirofano === "insumos" ? "activo" : ""} aria-current={rolEnfermeriaQuirofano === "insumos" ? "page" : undefined} onClick={() => setRolEnfermeriaQuirofano("insumos")}><span><Icon name="package" size={17} /></span><strong>Almacén de insumos</strong></button>
                  <button type="button" className={rolEnfermeriaQuirofano === "activos" ? "activo" : ""} aria-current={rolEnfermeriaQuirofano === "activos" ? "page" : undefined} onClick={() => setRolEnfermeriaQuirofano("activos")}><span><Icon name="asset" size={17} /></span><strong>Inventario de activos</strong></button>
                  <button type="button" className={rolEnfermeriaQuirofano === "historias" ? "activo" : ""} aria-current={rolEnfermeriaQuirofano === "historias" ? "page" : undefined} onClick={() => setRolEnfermeriaQuirofano("historias")}><span><Icon name="fileText" size={17} /></span><strong>Historias de cirugías</strong></button>
                </nav><div className="internacion-subvistas-acciones" ref={setAccionesActivosServicios} /></div>}
                <section className={`enfermeria-q-panel ${rolEnfermeriaQuirofano === "insumos" || rolEnfermeriaQuirofano === "activos" ? "enfermeria-q-panel-inventario" : ""}`}>
                  {rolEnfermeriaQuirofano === "historias" ? (
                    <HistorialQuirofanoView cirugias={historiasEnfermeria} historias />
                  ) : (
                    ["instrumentista", "circulante"] as RolEnfermeriaQuirofano[]
                  ).includes(rolEnfermeriaQuirofano) ? (
                    cirugiaSeleccionadaReal ? (
                      rolEnfermeriaQuirofano === "instrumentista" ? (
                        <InstrumentistaPreparacionView
                          cirugia={cirugiaSeleccionada}
                          onVolver={() => setCirugiaInstrumentista(null)}
                        />
                      ) : (
                        <CirculanteAsistenciaView
                          cirugia={cirugiaSeleccionada}
                          onVolver={() => setCirugiaInstrumentista(null)}
                        />
                      )
                    ) : Date.now() < 0 && cirugiaSeleccionada ? (
                      <div className="instrumentista-tablero">
                        <div className="instrumentista-contexto">
                          <button
                            type="button"
                            onClick={() => setCirugiaInstrumentista(null)}
                          >
                            <Icon name="chevronLeft" size={16} /> Cirugías
                            programadas
                          </button>
                          <div>
                            <span>
                              {cirugiaSeleccionada.sala} ·{" "}
                              {cirugiaSeleccionada.hora}
                            </span>
                            <h3>{cirugiaSeleccionada.procedimiento}</h3>
                            <small>
                              {cirugiaSeleccionada.paciente} ·{" "}
                              {cirugiaSeleccionada.cirujano}
                            </small>
                          </div>
                        </div>
                        <div
                          className="instrumentista-indicadores"
                          aria-label="Resumen de actividad de la cirugía seleccionada"
                        >
                          <div>
                            <span>
                              <Icon name="package" size={18} />
                            </span>
                            <strong>18</strong>
                            <small>Instrumentos dispensados</small>
                          </div>
                          <div>
                            <span>
                              <Icon name="check" size={18} />
                            </span>
                            <strong>3</strong>
                            <small>Conteos verificados</small>
                          </div>
                          <div>
                            <span>
                              <Icon name="patient" size={18} />
                            </span>
                            <strong>1</strong>
                            <small>Cirugía seleccionada</small>
                          </div>
                          <div>
                            <span>
                              <Icon name="audit" size={18} />
                            </span>
                            <strong>0</strong>
                            <small>Observaciones pendientes</small>
                          </div>
                        </div>
                        <div className="instrumentista-listado">
                          <div
                            className="instrumentista-tabla"
                            role="table"
                            aria-label="Material dispensado para la cirugía seleccionada"
                          >
                            <div
                              className="instrumentista-fila instrumentista-columnas"
                              role="row"
                            >
                              <span>Instrumental / kit</span>
                              <span>Procedimiento</span>
                              <span>Hora</span>
                              <span>Estado</span>
                            </div>
                            <div className="instrumentista-fila" role="row">
                              <span>
                                <strong>Kit de cirugía general</strong>
                                <small>KIT-CG-021 · 24 piezas</small>
                              </span>
                              <span>{cirugiaSeleccionada.procedimiento}</span>
                              <span>08:15</span>
                              <span>
                                <b className="estado-dispensado">Dispensado</b>
                              </span>
                            </div>
                            <div className="instrumentista-fila" role="row">
                              <span>
                                <strong>Pinza Backhaus</strong>
                                <small>INST-004 · Serie BAC-004</small>
                              </span>
                              <span>{cirugiaSeleccionada.procedimiento}</span>
                              <span>08:18</span>
                              <span>
                                <b className="estado-en-uso">En uso</b>
                              </span>
                            </div>
                            <div className="instrumentista-fila" role="row">
                              <span>
                                <strong>Set de laparotomía</strong>
                                <small>KIT-LAP-008 · 36 piezas</small>
                              </span>
                              <span>{cirugiaSeleccionada.procedimiento}</span>
                              <span>10:05</span>
                              <span>
                                <b className="estado-dispensado">Dispensado</b>
                              </span>
                            </div>
                            <div className="instrumentista-fila" role="row">
                              <span>
                                <strong>Gasas estériles 10 × 10</strong>
                                <small>INS-GAS-110 · 4 paquetes</small>
                              </span>
                              <span>{cirugiaSeleccionada.procedimiento}</span>
                              <span>10:12</span>
                              <span>
                                <b className="estado-verificado">
                                  Conteo verificado
                                </b>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="instrumentista-agenda">
                        <div className="instrumentista-agenda-filtros">
                          <label>
                            Desde
                            <input
                              type="date"
                              value={fechaDesdeCirugias}
                              onChange={(event) =>
                                setFechaDesdeCirugias(event.target.value)
                              }
                            />
                          </label>
                          <label>
                            Hasta
                            <input
                              type="date"
                              value={fechaHastaCirugias}
                              min={fechaDesdeCirugias || undefined}
                              onChange={(event) =>
                                setFechaHastaCirugias(event.target.value)
                              }
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setModulo("cuenta-quirofano")}
                          >
                            <Icon name="calendar" size={16} /> Agendar cirugía
                          </button>
                        </div>
                        <div className="instrumentista-cirugias">
                          {cirugiasVisiblesEnfermeria.length ? (
                            <>
                              <div
                                className="instrumentista-cirugias-cabecera"
                                aria-hidden="true"
                              >
                                <span />
                                <span>TIPO DE CIRUGÍA</span>
                                <span>PACIENTE</span>
                                <span>QUIRÓFANO / CIRUJANO</span>
                                <span />
                              </div>
                              {cirugiasVisiblesEnfermeria.map((cirugia) => (
                                <button
                                  type="button"
                                  className="instrumentista-cirugia"
                                  key={cirugia.id}
                                  onClick={() =>
                                    setCirugiaInstrumentista(cirugia.id)
                                  }
                                >
                                  <time>{cirugia.hora}</time>
                                  <div className="instrumentista-procedimiento">
                                    <strong>{cirugia.procedimiento}</strong>
                                  </div>
                                  <div className="instrumentista-paciente">
                                    <strong>{cirugia.paciente}</strong>
                                  </div>
                                  <div className="instrumentista-sala">
                                    <strong>{cirugia.sala}</strong>
                                    <span>{cirugia.cirujano}</span>
                                  </div>
                                  <b>
                                    Revisar
                                    <Icon name="chevronRight" size={16} />
                                  </b>
                                </button>
                              ))}
                            </>
                          ) : (
                            <div className="instrumentista-agenda-vacia">
                              <Icon name="calendar" size={28} />
                              <strong>No tienes cirugías asignadas</strong>
                              <small>
                                Cuando seas asignada como instrumentista o
                                circulante, la cirugía aparecerá aquí.
                              </small>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  ) : rolEnfermeriaQuirofano === "insumos" ? <InsumosEnfermeriaPanel titulo="Almacén de insumos" contexto="quirofano" ocultarTitulo accionesEn={accionesActivosServicios} /> : rolEnfermeriaQuirofano === "activos" ? <InventarioActivos area="Enfermería de quirófano" areaId="quirofano" accionesEn={accionesActivosServicios} /> : rolEnfermeriaQuirofano === "circulante" ? (
                    <>
                      <p>ASISTENCIA CIRCULANTE</p>
                      <h3>Enfermera circulante</h3>
                      <small>
                        Verificación de sala y paciente, coordinación de
                        insumos, apoyo al equipo y registro del procedimiento.
                      </small>
                    </>
                  ) : (
                    <AlmacenQuirofanoView />
                  )}
                </section>
              </section>
            ) : modulo === "medico-quirofano" ? (
              <MedicoQuirofanoView />
            ) : modulo === "anestesiologia-quirofano" ? (
              <AnestesiologiaView />
            ) : modulo === "central-esterilizacion" ? (
              <EsterilizacionView
                titulo="Inventario de material"
                subvistasVisibles={accesoSoloInventario ? ["inventario"] : ["inventario", "kits", "paquetes", "roperia"]}
              />
            ) : modulo === "recepcion-material-sucio" ? (
              <EsterilizacionView
                titulo="Central de esterilización"
                subvistaInicial="area-roja"
                subvistasVisibles={["area-roja", "area-azul", "area-verde"]}
              />
            ) : modulo === "entrega-material-esteril" ? (
              <EsterilizacionView
                titulo="Administración de esterilización"
                subvistaInicial="entrega"
                subvistasVisibles={[
                  "entrega",
                  "seguimiento",
                  "solicitudes",
                  "cronograma",
                ]}
              />
            ) : modulo === "cuenta-quirofano" ? (
              <CuentaQuirofanoView abrirFormulario={abrirFormularioQuirofano} />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "radiografias" &&
              subvistaModalidad === "estudios" ? (
              <VistaPacientes modalidad="Radiografía" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "tomografias" &&
              subvistaModalidad === "estudios" ? (
              <VistaPacientes modalidad="Tomografía" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "ecografias" &&
              subvistaModalidad === "estudios" ? (
              <VistaPacientes modalidad="Ecografía" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "ecocardiogramas" &&
              subvistaModalidad === "estudios" ? (
              <VistaPacientes modalidad="Ecocardiograma" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "informes" ? (
              <VistaPacientes soloInformados />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "ecografias" &&
              subvistaModalidad === "pacientes" ? (
              <VistaPacientes modalidad="Ecografía" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "ecocardiogramas" &&
              subvistaModalidad === "pacientes" ? (
              <VistaPacientes modalidad="Ecocardiograma" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "ecografias" &&
              subvistaModalidad === "visor" ? (
              <VisorEcografias key="visor-ecografias" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "tomografias" &&
              subvistaModalidad === "visor" ? (
              <VistaRayosX key="visor-tomografias" modalidad="Tomografía" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "radiografias" &&
              subvistaModalidad === "visor" ? (
              <VistaRayosX key="visor-radiografias" modalidad="Radiografía" />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "ecocardiogramas" &&
              subvistaModalidad === "visor" ? (
              <VistaRayosX
                key="visor-ecocardiogramas"
                modalidad="Radiografía"
              />
            ) : modulo === "imagenologia" &&
              ["pacientes", "radiografias", "tomografias"].includes(
                subvistaImagenologia,
              ) ? (
              <VistaPacientes
                modalidad={
                  subvistaImagenologia === "tomografias"
                    ? "Tomografía"
                    : subvistaImagenologia === "ecocardiogramas"
                      ? "Ecocardiograma"
                      : subvistaImagenologia === "radiografias"
                        ? "Radiografía"
                        : undefined
                }
                soloConEstudio={subvistaImagenologia === "radiografias"}
              />
            ) : modulo === "imagenologia" &&
              subvistaImagenologia === "visor" ? (
              <VistaRayosX modalidad={visorModalidad === "Tomografía" || visorModalidad === "Radiografía" || visorModalidad === "Ecografía" ? visorModalidad : undefined} />
            ) : modulo === "farmacia-ia" ? (
              <AsistenteFarmaciaView />
            ) : modulo === "configuracion" ? (
              <VistaConfiguracion
                initialSection={subvistaConfiguracion}
                tema={tema}
                onCambiarTema={setTema}
                usuario={sesion.usuario}
              />
            ) : modulo === "enfermera-administradora" ? (
              <EnfermeriaAdministradoraView>
                {estadoSignos === "listo" && <ConfiguracionSignosVitalesView signos={signosVitalesConfigurados} onChange={actualizarSignosVitales} />}
                {estadoSignos === "cargando" && <p role="status">Cargando configuración de enfermería…</p>}
                {estadoSignos === "error" && <div role="alert" className="enfermeria-admin-error"><p>No se pudo cargar la configuración de enfermería.</p><button type="button" onClick={() => setVersionSignos(version => version + 1)}>Reintentar</button></div>}
              </EnfermeriaAdministradoraView>
            ) : modulo === "auditorias" ? (
              <VistaAuditorias sesion={sesion} />
            ) : modulo === "medico-terapia-intensiva" ? (
              <MedicoTerapiaIntensivaView />
            ) : !modulo ? (
              <section className="inicio-clinico" aria-labelledby="inicio-clinico-titulo">
                <header className="inicio-clinico-bienvenida">
                  <img className="inicio-clinico-logo" src="/logo-hospital-original.png?v=clinico-azul-24698f" alt="Hospital María Esperanza" />
                  <span>SISTEMA CLÍNICO</span>
                  <h1 id="inicio-clinico-titulo">Bienvenido, {sesion.usuario.nombre}</h1>
                  <p>Selecciona un módulo para comenzar tu jornada.</p>
                  <div className="inicio-clinico-perfil"><Icon name="shieldCheck" size={16} />{sesion.usuario.rol}</div>
                </header>
                <div className="inicio-clinico-areas">
                    <section className="inicio-clinico-grupo" aria-label="Accesos principales">
                      <h2>ACCESOS PRINCIPALES</h2>
                      <div className="inicio-clinico-accesos">
                        {modulosVisibles.slice(0, 4).map((item) => (
                          <button key={item.id} type="button" onClick={() => setModulo(item.id)}>
                            <span><Icon name={item.icono} size={25} /></span>
                            <strong>{item.nombre}</strong>
                            <small>Abrir módulo</small>
                          </button>
                        ))}
                      </div>
                    </section>
                  {modulosVisibles.length === 0 && <p className="inicio-clinico-sin-accesos">Tu cuenta aún no tiene módulos disponibles. Comunícate con el administrador para revisar tus accesos.</p>}
                </div>
              </section>
            ) : actual ? (
              <div className="modulo-vacio">
                <span>
                  <Icon name={actual.icono} size={28} />
                </span>
                <p>SISTEMA CLÍNICO</p>
                <h2>{actual.nombre}</h2>
                <small>
                  Este módulo está listo para incorporar su contenido.
                </small>
              </div>
            ) : null}
          </Suspense>
          </ErrorAplicacion>
        </div>
      </section>
    </main>
  );
}
