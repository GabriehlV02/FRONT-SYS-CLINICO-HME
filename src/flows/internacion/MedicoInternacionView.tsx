import { AntecedentesConsulta, antecedentesConsultaVacios } from "../consultorio/AntecedentesConsulta";
import { AlergiasInternacionPanel } from './AlergiasInternacionPanel';
import { EstadoOrdenInternacionDialogo } from './EstadoOrdenInternacionDialogo';
import './OrdenesInternacionEstado.css';
import { ResultadosEstudiosInternacion } from "./ResultadosEstudiosInternacion";
import { SignosMedicoInternacion } from "./SignosInternacion";
import { EpicrisisInternacionPanel } from "./EpicrisisInternacionPanel";
import { obtenerHistorialInternaciones } from "./historialInternaciones";
import { useDiasInternacion } from "./diasInternacion";
import { useInternacionesVinculadas } from "./useInternacionesVinculadas";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Icon from "../../radius/componentes/Icono";
import { leerSesion } from "../../radius/types/sesion";
import {
  guardarAntecedentesInternacion,
  registrarOrdenInternacion,
  type OrdenMedicaInternacion,
  leerInternaciones,
  esPacienteUci,
  obtenerEjemplosInternacion,
  actualizarInternacion,
  camaDisponible,
  registrarAltaInternacion,
  suscribirInternaciones,
  type RegistroInternacion,
} from "./registroInternaciones";
import { salasInternacion } from "./catalogoSalasInternacion";
import { InternacionModal } from "../recepcion/subvistas/InternacionModal";
import {
  HistoriaHojeable,
  type PacienteHistoria,
} from "../consultorio/ConsultorioView";
import { HojaLaboratorios } from "../consultorio/HojaLaboratorios";
import { leerCatalogoDietas } from "../cocina/CocinaInternacionView";
import { crearSolicitudLaboratorio, leerSolicitudesLaboratorio } from "../laboratorio/almacenLaboratorio";
import "./MedicoInternacionView.css";
import "./MedicoInternacionAtencionTabs.css";
import "./MedicoInternacionAtencionLayout.css";
import "./MedicoInternacionAcciones.css";
import { BalanceMedicoInternacion } from "./BalanceInternacion";
import "./OrdenMedicaDialogo.css";
import "./MedicoInternacionCabeceraVisual.css";
import "./ConfirmarAlta.css";

type Subvista = "internados" | "altas" | "dietas";
type TipoOrdenMedica = "medicamentos" | "laboratorio" | "imagenologia" | "dieta";
type OrdenMedica = OrdenMedicaInternacion & { pacienteId: string };
type EvolucionMedica = {
  id: string;
  pacienteId: string;
  fecha: string;
  texto: string;
  medico?: string;
  especialidad?: string;
};
type SubvistaAtencion =
  | "evolucion"
  | "atencion"
  | "resultados"
  | "historia"
  | "epicrisis";
type AreaAtencion = "internacion" | "uci";
type ContextoAtencion = {
  pacienteId: string;
  subvista: SubvistaAtencion;
};
const claveEvoluciones = "hme:internacion:evoluciones-medicas:v1";
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}
function esSubvistaAtencion(valor: unknown): valor is SubvistaAtencion {
  return (
    valor === "atencion" ||
    valor === "evolucion" ||
    valor === "resultados" ||
    valor === "historia" ||
    valor === "epicrisis"
  );
}
function idUsuarioActual() {
  const usuario = leerSesion()?.usuario;
  if (!usuario) return null;
  const identificador =
    usuario.id ?? usuario.usuario ?? usuario.correo ?? usuario.nombre;
  return identificador === undefined || identificador === null
    ? null
    : String(identificador).trim() || null;
}
function leerContextoAtencion(
  estado: unknown,
  area: AreaAtencion,
): ContextoAtencion | null {
  const usuarioId = idUsuarioActual();
  if (!usuarioId || !esObjeto(estado) || !esObjeto(estado.clinico)) return null;
  const atencion = estado.clinico.atencion;
  if (
    !esObjeto(atencion) ||
    atencion.area !== area ||
    atencion.usuarioId !== usuarioId ||
    typeof atencion.pacienteId !== "string" ||
    !esSubvistaAtencion(atencion.subvista)
  ) return null;
  return {
    pacienteId: atencion.pacienteId,
    subvista: atencion.subvista,
  };
}
function guardarContextoAtencion(
  area: AreaAtencion,
  pacienteId: string,
  subvista: SubvistaAtencion,
  agregarEntrada = false,
) {
  const usuarioId = idUsuarioActual();
  const estado = window.history.state;
  if (!usuarioId || !esObjeto(estado) || !esObjeto(estado.clinico)) return;
  const siguiente = {
    ...estado,
    clinico: {
      ...estado.clinico,
      atencion: { area, pacienteId, subvista, usuarioId },
    },
  };
  if (agregarEntrada) window.history.pushState(siguiente, "");
  else window.history.replaceState(siguiente, "");
}
function limpiarContextoAtencion() {
  const estado = window.history.state;
  if (
    !esObjeto(estado) ||
    !esObjeto(estado.clinico) ||
    !("atencion" in estado.clinico)
  ) return;
  const clinico = { ...estado.clinico };
  delete clinico.atencion;
  window.history.replaceState({ ...estado, clinico }, "");
}
const fechaHoraActual = () => {
  const ahora = new Date();
  const parte = (numero: number) => String(numero).padStart(2, "0");
  return {
    fecha: `${ahora.getFullYear()}-${parte(ahora.getMonth() + 1)}-${parte(ahora.getDate())}`,
    hora: `${parte(ahora.getHours())}:${parte(ahora.getMinutes())}`,
  };
};
const leerEvoluciones = (): EvolucionMedica[] => {
  const valor = window.localStorage.getItem(claveEvoluciones);
  if (!valor) return [];
  const registros: unknown = JSON.parse(valor);
  if (!Array.isArray(registros)) throw new Error("No se pudieron leer las anotaciones guardadas.");
  return registros as EvolucionMedica[];
};
const nombreTipoOrden: Record<TipoOrdenMedica, string> = {
  medicamentos: "Medicamentos",
  laboratorio: "Laboratorio",
  imagenologia: "Imagenología",
  dieta: "Dieta",
};

const fecha = (valor?: string) => valor || "Sin registro";
function AntecedentesIngreso({ registro }: { registro: RegistroInternacion }) {
  const [borrador, setBorrador] = useState<RegistroInternacion["antecedentes"] | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [estado, setEstado] = useState("");
  const base = useRef(registro);
  async function guardarDatos() {
    if (!borrador || guardando) return;
    setGuardando(true);
    setError("");
    try {
      await guardarAntecedentesInternacion(base.current, borrador);
      setBorrador(null);
      setEstado("Antecedentes guardados.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron guardar los antecedentes.");
    } finally {
      setGuardando(false);
    }
  }
  return <AntecedentesConsulta
    value={borrador ?? registro.antecedentes ?? antecedentesConsultaVacios}
    onChange={antecedentes => {
      if (!borrador) base.current = registro;
      setBorrador(antecedentes);
      setEstado("");
    }}
    onSave={guardarDatos} saving={guardando} error={error} status={estado}
    disabled={registro.estado !== "confirmada"}
  />;
}

export function MedicoInternacionView({ subvista, area = "internacion" }: { subvista: Subvista; area?: "internacion" | "uci" }) {
  const registrosVinculados = useInternacionesVinculadas();
  const registros = registrosVinculados.filter((registro) =>
    area === "uci" ? esPacienteUci(registro) : !esPacienteUci(registro),
  );
  const [busqueda, setBusqueda] = useState("");
  const [pacienteSeleccionado, setPacienteSeleccionado] =
    useState<RegistroInternacion | null>(null);
  const [contextoInicial] = useState(() => leerContextoAtencion(window.history.state, area));
  const [atencionActivaId, setAtencionActivaId] = useState<string | null>(
    contextoInicial?.pacienteId ?? null,
  );
  const [trasladoAbierto, setTrasladoAbierto] = useState(false);
  const [tipoDestinoTraslado, setTipoDestinoTraslado] = useState<"sala" | "uci">("sala");
  const [destinoTraslado, setDestinoTraslado] = useState({ sala: "", cama: "" });
  const [errorTraslado, setErrorTraslado] = useState("");
  const [guardandoTraslado, setGuardandoTraslado] = useState(false);
  const [internandoPaciente, setInternandoPaciente] = useState(false);
  const [historiaClinicaAbierta, setHistoriaClinicaAbierta] = useState(false);
  const [subvistaAtencion, setSubvistaAtencion] = useState<SubvistaAtencion>(
    contextoInicial?.subvista ?? "atencion",
  );
  const [busquedaOrden, setBusquedaOrden] = useState("");
  const [filtroOrden, setFiltroOrden] = useState<"todas" | TipoOrdenMedica>(
    "todas",
  );
  const [tipoNuevaOrden, setTipoNuevaOrden] = useState<TipoOrdenMedica | null>(
    null,
  );
  const [detalleNuevaOrden, setDetalleNuevaOrden] = useState("");
  const [ordenSeleccionadaBase, setOrdenSeleccionada] =
    useState<OrdenMedica | null>(null);
  const [ordenCambio, setOrdenCambio] = useState<OrdenMedica | null>(null);
  const [guardandoOrden, setGuardandoOrden] = useState(false);
  const [errorOrden, setErrorOrden] = useState('');
  const [evolucionesMedicas, setEvolucionesMedicas] = useState<
    EvolucionMedica[]
  >([]);
  const [evolucionSeleccionada, setEvolucionSeleccionada] = useState<EvolucionMedica | null>(null);
  const [filtrosNotas, setFiltrosNotas] = useState({ medico: "", desde: "", hasta: "" });
  const detalleEvolucionRef = useRef<HTMLDialogElement>(null);
  const dietasDialogoRef = useRef<HTMLDialogElement>(null);
  const [borradorEvolucion, setBorradorEvolucion] = useState(() => ({
    texto: "",
    ...fechaHoraActual(),
  }));
  const [errorEvolucion, setErrorEvolucion] = useState("");
  useEffect(() => {
    setBorradorEvolucion({ texto: "", ...fechaHoraActual() });
    setErrorEvolucion("");
    setFiltrosNotas({ medico: "", desde: "", hasta: "" });
  }, [atencionActivaId]);
  useEffect(() => {
    try {
      setEvolucionesMedicas(leerEvoluciones());
      setErrorEvolucion("");
    } catch {
      setErrorEvolucion("No se pudieron cargar las anotaciones guardadas en este navegador.");
    }
  }, []);
  const internados = registros.filter(
    (registro) => registro.estado === "confirmada",
  );
  const historial = obtenerHistorialInternaciones(registros);
  const fuente = subvista === "internados" ? internados : historial;
  const atencionActiva = atencionActivaId
    ? registros.find((registro) => registro.id === atencionActivaId) ?? null
    : null;
  const pacienteActual = atencionActiva;
  const ordenesMedicas = useMemo(() => (pacienteActual?.ordenesMedicas ?? []).map(orden => ({ ...orden, pacienteId: pacienteActual!.id })), [pacienteActual]);
  const ordenesActivas = ordenesMedicas.filter(orden => orden.activa);
  const ordenSeleccionada = ordenesMedicas.find(orden => orden.id === ordenSeleccionadaBase?.id) ?? null;
  const salasDestinoTraslado = tipoDestinoTraslado === "uci"
    ? salasInternacion.filter((sala) => sala.tipo === "Terapia intensiva")
    : salasInternacion.filter((sala) => sala.tipo !== "Terapia intensiva" && sala.tipo !== "Recuperación");
  const salaDestinoTraslado = tipoDestinoTraslado === "uci" ? "UCI" : destinoTraslado.sala.trim();
  const camasDestinoTraslado = salasDestinoTraslado.find((sala) => sala.numero === salaDestinoTraslado)?.camas ?? [];
  const camaDestinoOcupada = Boolean(
    salaDestinoTraslado &&
    camasDestinoTraslado.includes(destinoTraslado.cama) &&
    !camaDisponible(salaDestinoTraslado, destinoTraslado.cama, atencionActivaId ?? ""),
  );
  const salaDestinoSinCamas = Boolean(
    salaDestinoTraslado &&
    camasDestinoTraslado.length > 0 &&
    camasDestinoTraslado.every((cama) => !camaDisponible(salaDestinoTraslado, cama, atencionActivaId ?? "")),
  );
  const ubicacionDestinoDisponible = Boolean(
    salaDestinoTraslado &&
    camasDestinoTraslado.includes(destinoTraslado.cama) &&
    camaDisponible(salaDestinoTraslado, destinoTraslado.cama, atencionActivaId ?? ""),
  );
  const diasInternacion = useDiasInternacion(pacienteActual?.fechaIngreso || pacienteActual?.fecha || "");
  useEffect(() => {
    if (subvista === "altas") {
      setAtencionActivaId(null);
      setSubvistaAtencion("atencion");
      limpiarContextoAtencion();
    }
  }, [subvista]);
  useEffect(() => {
    const restaurarAtencion = (evento: PopStateEvent) => {
      const contexto = leerContextoAtencion(evento.state, area);
      setAtencionActivaId(contexto?.pacienteId ?? null);
      setSubvistaAtencion(contexto?.subvista ?? "atencion");
    };
    window.addEventListener("popstate", restaurarAtencion);
    return () => window.removeEventListener("popstate", restaurarAtencion);
  }, [area]);
  const visibles = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase("es");
    if (!termino) return fuente;
    return fuente.filter((registro) =>
      `${registro.paciente} ${registro.ci} ${registro.sala} ${registro.cama} ${registro.motivo}`
        .toLocaleLowerCase("es")
        .includes(termino),
    );
  }, [busqueda, fuente]);
  const dialogoAlta = useRef<HTMLDialogElement>(null);
  const [guardandoAlta, setGuardandoAlta] = useState(false);
  const [errorAlta, setErrorAlta] = useState("");
  const solicitarAlta = () => {
    setErrorAlta("");
    dialogoAlta.current?.showModal();
    dialogoAlta.current?.querySelector<HTMLButtonElement>(".alta-cancelar")?.focus();
  };
  const darAlta = async (registro: RegistroInternacion, alCompletar: () => void) => {
    if (guardandoAlta || !dialogoAlta.current?.open) return;
    setGuardandoAlta(true);
    setErrorAlta("");
    try {
      await registrarAltaInternacion(registro.id);
      dialogoAlta.current?.close();
      alCompletar();
    } catch (causa) {
      setErrorAlta(causa instanceof Error ? causa.message : "No se pudo registrar el alta.");
    } finally {
      setGuardandoAlta(false);
    }
  };
  const confirmacionAlta = (registro: RegistroInternacion, alCompletar: () => void) => (
    <dialog ref={dialogoAlta} key={registro.id} className="internacion-confirmar-alta"
      aria-labelledby="alta-titulo" aria-describedby="alta-paciente alta-mensaje"
      onCancel={evento => { if (guardandoAlta) evento.preventDefault(); }}>
      <div className="alta-cabecera">
        <span><Icon name="userCheck" size={23} /></span>
        <h3 id="alta-titulo">¿Confirmar el alta médica?</h3>
        <button type="button" aria-label="Cerrar" disabled={guardandoAlta} onClick={() => dialogoAlta.current?.close()}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="alta-contenido">
        <div id="alta-paciente">
          <strong>{registro.paciente}</strong>
          <span>{[registro.ci && `CI ${registro.ci}`, registro.sala && `Sala ${registro.sala}`, registro.cama && `Cama ${registro.cama}`].filter(Boolean).join(" · ")}</span>
        </div>
        <p id="alta-mensaje">Al confirmar, el paciente pasará del listado de internados al historial de altas.</p>
        {errorAlta && <p role="alert">{errorAlta}</p>}
      </div>
      <div className="alta-acciones">
        <button type="button" className="alta-cancelar" disabled={guardandoAlta} onClick={() => dialogoAlta.current?.close()}>Cancelar</button>
        <button type="button" disabled={guardandoAlta} onClick={() => void darAlta(registro, alCompletar)}>
          <Icon name="check" size={17} /> {guardandoAlta ? "Registrando…" : "Confirmar alta"}
        </button>
      </div>
    </dialog>
  );
  const abrirAtencion = (registro: RegistroInternacion) => {
    guardarContextoAtencion(area, registro.id, "atencion", true);
    setAtencionActivaId(registro.id);
    setSubvistaAtencion("atencion");
  };
  const cambiarSubvistaAtencion = (siguiente: SubvistaAtencion) => {
    if (atencionActivaId) guardarContextoAtencion(area, atencionActivaId, siguiente);
    setSubvistaAtencion(siguiente);
  };
  const volverAListado = () => {
    const contexto = leerContextoAtencion(window.history.state, area);
    if (contexto?.pacienteId === atencionActivaId) {
      window.history.back();
      return;
    }
    limpiarContextoAtencion();
    setAtencionActivaId(null);
    setSubvistaAtencion("atencion");
  };
  const abrirTraslado = (registro: RegistroInternacion) => {
    const esUci = esPacienteUci(registro);
    const tipoDestino = esUci ? "uci" : "sala";
    const salaActual = esUci
      ? "UCI"
      : salasInternacion.find((sala) => sala.numero === registro.sala)?.numero ?? "";
    const camaActual = salaActual &&
      (esUci || !esPacienteUci(registro)) &&
      salasInternacion.find((sala) => sala.numero === salaActual)?.camas.includes(registro.cama ?? "")
      ? registro.cama ?? ""
      : "";
    setTipoDestinoTraslado(tipoDestino);
    setDestinoTraslado({ sala: salaActual, cama: camaActual });
    setErrorTraslado("");
    setTrasladoAbierto(true);
  };
  const cambiarTipoDestinoTraslado = (tipo: "sala" | "uci", registro: RegistroInternacion) => {
    const esUci = esPacienteUci(registro);
    const salaActual = tipo === "uci"
      ? "UCI"
      : !esUci
        ? salasInternacion.find((sala) => sala.numero === registro.sala)?.numero ?? ""
        : "";
    const camaActual = salaActual && ((tipo === "uci" && esUci) || (tipo === "sala" && !esUci))
      ? salasInternacion.find((sala) => sala.numero === salaActual)?.camas.includes(registro.cama ?? "")
        ? registro.cama ?? ""
        : ""
      : "";
    setTipoDestinoTraslado(tipo);
    setDestinoTraslado({ sala: salaActual, cama: camaActual });
    setErrorTraslado("");
  };
  const seleccionarSalaTraslado = (sala: string) => {
    const primeraCamaDisponible = salasDestinoTraslado
      .find((opcion) => opcion.numero === sala)
      ?.camas.find((cama) => camaDisponible(sala, cama, atencionActivaId ?? ""));
    setDestinoTraslado({ sala, cama: primeraCamaDisponible ?? "" });
    setErrorTraslado("");
  };
  const guardarTraslado = async (registro: RegistroInternacion) => {
    if (guardandoTraslado) return;
    const sala = tipoDestinoTraslado === "uci" ? "UCI" : destinoTraslado.sala.trim();
    const cama = destinoTraslado.cama.trim();
    if (!sala || !cama) {
      setErrorTraslado("Selecciona la sala y una cama disponible.");
      return;
    }
    if (!camaDisponible(sala, cama, registro.id)) {
      setErrorTraslado("Esa cama ya está ocupada. Elige otra ubicación.");
      return;
    }
    setGuardandoTraslado(true);
    try {
      await actualizarInternacion(registro.id, {
        sala,
        cama,
        tipoSala: salasInternacion.find((opcion) => opcion.numero === sala)?.tipo ?? "Sala compartida",
        fechaIngreso: registro.fechaIngreso || registro.fecha,
      });
      setTrasladoAbierto(false);
      setErrorTraslado("");
      if ((area === "uci") !== (tipoDestinoTraslado === "uci")) volverAListado();
    } catch (causa) {
      setErrorTraslado(causa instanceof Error ? causa.message : "No se pudo trasladar al paciente.");
    } finally {
      setGuardandoTraslado(false);
    }
  };
  const ordenesVisibles = useMemo(() => {
    const termino = busquedaOrden.trim().toLocaleLowerCase("es");
    return ordenesMedicas.filter(
      (orden) =>
        (filtroOrden === "todas" || orden.tipo === filtroOrden) &&
        (!termino ||
          `${nombreTipoOrden[orden.tipo]} ${orden.detalle}`
            .toLocaleLowerCase("es")
            .includes(termino)),
    );
  }, [busquedaOrden, filtroOrden, ordenesMedicas]);
  const dietasCoincidentes = useMemo(() => {
    const termino = busquedaOrden.trim().toLocaleLowerCase("es");
    return leerCatalogoDietas().filter((dieta) =>
      !termino || `${dieta.nombre} ${dieta.tipo} ${dieta.consistencia} ${dieta.descripcion} ${dieta.restricciones}`.toLocaleLowerCase("es").includes(termino),
    );
  }, [busquedaOrden]);
  if (subvista === "dietas") {
    const dietasActivas = leerCatalogoDietas().filter((dieta) => dieta.estado === "Activa");
    return (
      <section className="internacion-dietas-catalogo" aria-label="Catálogo de dietas">
        <header>
          <div>
            <span>ALIMENTACIÓN DEL PACIENTE INTERNADO</span>
            <h2>Dietas disponibles</h2>
            <p>Consulta las dietas activas del catálogo para la atención nutricional durante la internación.</p>
          </div>
          <span className="internacion-dietas-conteo">{dietasActivas.length} activas</span>
        </header>
        <div className="internacion-dietas-catalogo-grid">
          {dietasActivas.map((dieta) => (
            <article key={dieta.id}>
              <span className="internacion-dietas-icono"><Icon name="utensils" size={19} /></span>
              <div>
                <small>{dieta.tipo} · {dieta.consistencia}</small>
                <h3>{dieta.nombre}</h3>
                <p>{dieta.descripcion || "Sin descripción adicional."}</p>
                <span className="internacion-dietas-restriccion">Restricciones: {dieta.restricciones || "Ninguna"}</span>
              </div>
            </article>
          ))}
        </div>
        {!dietasActivas.length && <p className="internacion-dietas-catalogo-vacio">No hay dietas activas en el catálogo.</p>}
      </section>
    );
  }
  const abrirNuevaOrden = (tipo: TipoOrdenMedica) => {
    setTipoNuevaOrden(tipo);
    setDetalleNuevaOrden("");
  };
  const guardarNuevaOrden = async (tipo: TipoOrdenMedica, detalle: string, solicitudLaboratorioId?: string) => {
    if (!pacienteActual || guardandoOrden) return false;
    setGuardandoOrden(true); setErrorOrden('');
    try {
      await registrarOrdenInternacion(pacienteActual, { id: solicitudLaboratorioId || crypto.randomUUID(), tipo, detalle, ...(solicitudLaboratorioId ? { solicitudLaboratorioId } : {}) });
      return true;
    } catch (fallo) { setErrorOrden(fallo instanceof Error ? fallo.message : 'No se pudo registrar la orden.'); return false; }
    finally { setGuardandoOrden(false); }
  };
  const registrarOrden = async () => {
    if (!tipoNuevaOrden || !detalleNuevaOrden.trim()) return;
    if (await guardarNuevaOrden(tipoNuevaOrden, detalleNuevaOrden.trim())) { setDetalleNuevaOrden(''); setTipoNuevaOrden(null); }
  };
  const ordenarDieta = async (nombre: string) => {
    if (await guardarNuevaOrden('dieta', nombre)) { dietasDialogoRef.current?.close(); setBusquedaOrden(''); }
  };
  const registrarEvolucionMedica = () => {
    if (!atencionActiva || !borradorEvolucion.texto.trim() || !borradorEvolucion.fecha || !borradorEvolucion.hora) return;
    try {
      const fecha = new Date(`${borradorEvolucion.fecha}T${borradorEvolucion.hora}`);
      if (Number.isNaN(fecha.getTime())) throw new Error("Indica una fecha y hora válidas.");
      const anotacion: EvolucionMedica = {
        id: crypto.randomUUID(),
        pacienteId: atencionActiva.id,
        fecha: fecha.toISOString(),
        texto: borradorEvolucion.texto.trim(),
        medico: leerSesion()?.usuario.nombre?.trim() || "Profesional no identificado",
      };
      const registros = [anotacion, ...leerEvoluciones()];
      window.localStorage.setItem(claveEvoluciones, JSON.stringify(registros));
      setEvolucionesMedicas(registros);
      setBorradorEvolucion({ texto: "", ...fechaHoraActual() });
      setErrorEvolucion("");
    } catch {
      setErrorEvolucion("No se pudo guardar la anotación. Comprueba la fecha y hora y vuelve a intentarlo.");
    }
  };

  if (pacienteActual && subvista === "internados") {
    const notasPaciente = evolucionesMedicas.filter((nota) => nota.pacienteId === pacienteActual.id);
    const medicosNotas = [...new Set(notasPaciente.map((nota) => nota.medico || "Profesional no registrado"))].sort((a, b) => a.localeCompare(b, "es"));
    const notasFiltradas = notasPaciente.filter((nota) => {
      const fechaNota = new Date(nota.fecha);
      if (Number.isNaN(fechaNota.getTime())) return false;
      const dia = `${fechaNota.getFullYear()}-${String(fechaNota.getMonth() + 1).padStart(2, "0")}-${String(fechaNota.getDate()).padStart(2, "0")}`;
      return (!filtrosNotas.medico || (nota.medico || "Profesional no registrado") === filtrosNotas.medico)
        && (!filtrosNotas.desde || dia >= filtrosNotas.desde)
        && (!filtrosNotas.hasta || dia <= filtrosNotas.hasta);
    }).sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha));
    const datos = pacienteActual.datosPaciente || {};
    const responsable =
      datos.responsableNombre || datos.responsable || "Sin registrar";
    const telefonoResponsable =
      datos.responsableTelefono || "Sin teléfono registrado";
    return (
      <section
        className="internacion-atencion-activa"
        aria-label="Atención médica de paciente internado"
      >
        <button
          type="button"
          className="internacion-volver-listado"
          onClick={volverAListado}
        >
          <Icon name="chevronLeft" size={17} /> Volver a pacientes internados
        </button>
        <section
          className="internacion-atencion-info"
          aria-label="Información de atención del paciente"
        >
          <header className="internacion-atencion-cabecera">
            <div className="internacion-cabecera-identidad">
              <small className="internacion-cabecera-etiqueta">Paciente</small>
              <h2>{pacienteActual.paciente}</h2>
            </div>
            <div className="internacion-cabecera-documento"><span>CI</span><strong>{pacienteActual.ci || "Sin registrar"}</strong></div>
            <div className="internacion-atencion-contexto">
              <div className="internacion-atencion-ingreso">
                <span>Fecha de ingreso</span>
                <strong>
                  {fecha(pacienteActual.fechaIngreso || pacienteActual.fecha)}
                </strong>
              </div>
              <div className="internacion-atencion-ingreso">
                <span>Días de internación</span>
                <strong>{diasInternacion}</strong>
              </div>
              <div className="internacion-atencion-ubicacion">
                <span>Ubicación actual</span>
                <strong>
                  Sala {pacienteActual.sala || "—"} · Cama{" "}
                  {pacienteActual.cama || "—"}
                </strong>
              </div>
            </div>
          </header>
          <div className="internacion-atencion-diagnostico"><span>Diagnóstico de ingreso</span><strong>{pacienteActual.motivo || "Sin registro"}</strong></div>
          <section className="internacion-atencion-datos">
            <article>
              <span>
                <Icon name="patient" size={17} />
              </span>
              <div>
                <small>Familiar responsable</small>
                <strong>
                  {responsable} · {telefonoResponsable}
                </strong>
              </div>
            </article>
            <article>
              <span>
                <Icon name="userCheck" size={17} />
              </span>
              <div>
                <small>Médico responsable</small>
                <strong>{pacienteActual.medico || "Sin asignar"}</strong>
              </div>
            </article>

          </section>
            <aside className="internacion-atencion-acciones" aria-label="Acciones del paciente">
              <button
                type="button"
                className="internacion-accion-alta"
                aria-haspopup="dialog"
                onClick={solicitarAlta}
              >
                <Icon name="check" size={16} /> Dar de alta al paciente
              </button>
              <button
                type="button"
                className="internacion-accion-traslado"
                onClick={() => abrirTraslado(pacienteActual)}
              >
                <Icon name="bed" size={16} /> Traslado del paciente
              </button>
            </aside>
        </section>
        <AlergiasInternacionPanel key={pacienteActual.id} registro={pacienteActual} />
        {confirmacionAlta(pacienteActual, volverAListado)}
        {trasladoAbierto && pacienteActual && (
          <div
            className="internacion-traslado-fondo"
            role="presentation"
            onMouseDown={(evento) => {
              if (!guardandoTraslado && evento.target === evento.currentTarget) setTrasladoAbierto(false);
            }}
          >
            <form
              className="internacion-traslado-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="internacion-traslado-titulo"
              onSubmit={(evento) => {
                evento.preventDefault();
                void guardarTraslado(pacienteActual);
              }}
            >
              <header className="internacion-traslado-cabecera">
                <span className="internacion-traslado-icono"><Icon name="bed" size={22} /></span>
                <div>
                  <span className="internacion-traslado-etiqueta">DERIVACIÓN ASISTENCIAL</span>
                  <h3 id="internacion-traslado-titulo">Traslado del paciente</h3>
                </div>
                <button type="button" aria-label="Cerrar" disabled={guardandoTraslado} onClick={() => setTrasladoAbierto(false)}>×</button>
              </header>
              <p className="internacion-traslado-actual">
                Ubicación actual: Sala {pacienteActual.sala || "—"} · Cama {pacienteActual.cama || "—"}
              </p>
              <section className="internacion-traslado-resumen" aria-label="Datos del paciente">
                <article><small>Paciente</small><strong>{pacienteActual.paciente}</strong></article>
                <article><small>Documento</small><strong>{pacienteActual.ci || "Sin registro"}</strong></article>
                <article><small>Diagnóstico / motivo</small><strong>{pacienteActual.motivo || "Sin registro"}</strong></article>
              </section>
              <fieldset className="internacion-traslado-destinos">
                <legend>¿A dónde se trasladará?</legend>
                <label className={tipoDestinoTraslado === "sala" ? "seleccionado" : ""}>
                  <input
                    type="radio"
                    name="destino-traslado"
                    checked={tipoDestinoTraslado === "sala"}
                    onChange={() => cambiarTipoDestinoTraslado("sala", pacienteActual)}
                  />
                  <span className="internacion-traslado-destino-icono"><Icon name="bed" size={22} /></span>
                  <span><strong>Sala de internación</strong><small>Traslado a una habitación</small></span>
                </label>
                <label className={tipoDestinoTraslado === "uci" ? "seleccionado" : ""}>
                  <input
                    type="radio"
                    name="destino-traslado"
                    checked={tipoDestinoTraslado === "uci"}
                    onChange={() => cambiarTipoDestinoTraslado("uci", pacienteActual)}
                  />
                  <span className="internacion-traslado-destino-icono"><Icon name="bed" size={22} /></span>
                  <span><strong>Unidad de cuidados intensivos</strong><small>Traslado interno a UCI</small></span>
                </label>
              </fieldset>
              <div className="internacion-traslado-campos">
                <label>
                  {tipoDestinoTraslado === "uci" ? "Unidad de destino" : "Sala de destino"}
                  <select
                    value={salaDestinoTraslado}
                    onChange={(evento) => seleccionarSalaTraslado(evento.target.value)}
                    required
                  >
                    <option value="">Seleccionar sala</option>
                    {salasDestinoTraslado.map((sala) => (
                      <option key={sala.numero} value={sala.numero}>
                        {tipoDestinoTraslado === "uci" ? sala.numero : `Sala ${sala.numero} · ${sala.tipo}`}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Cama de destino
                  <select
                    value={destinoTraslado.cama}
                    onChange={(evento) => {
                      setDestinoTraslado((actual) => ({ ...actual, cama: evento.target.value }));
                      setErrorTraslado("");
                    }}
                    disabled={!salaDestinoTraslado}
                    required
                  >
                    <option value="">Seleccionar cama</option>
                    {camasDestinoTraslado.map((cama) => {
                      const ocupada = !camaDisponible(salaDestinoTraslado, cama, pacienteActual.id);
                      return <option key={cama} value={cama} disabled={ocupada}>Cama {cama}{ocupada ? " · Ocupada" : " · Disponible"}</option>;
                    })}
                  </select>
                </label>
              </div>
              {errorTraslado ? (
                <p className="internacion-traslado-error" role="alert">{errorTraslado}</p>
              ) : camaDestinoOcupada || salaDestinoSinCamas ? (
                <p className="internacion-traslado-error" role="alert">
                  {salaDestinoSinCamas ? "No hay camas disponibles en esta sala." : "Esta cama está ocupada. Selecciona una ubicación libre."}
                </p>
              ) : null}
              <footer>
                <button type="button" disabled={guardandoTraslado} onClick={() => setTrasladoAbierto(false)}>Cancelar</button>
                <button type="submit" disabled={!ubicacionDestinoDisponible || guardandoTraslado}>
                  <Icon name="bed" size={16} /> {guardandoTraslado ? "Guardando traslado..." : "Confirmar traslado"}
                </button>
              </footer>
            </form>
          </div>
        )}
        <section
          className="internacion-subvistas"
          aria-label="Atención del paciente"
        >
          <nav
            className="internacion-subvistas-tabs"
            aria-label="Secciones de atención"
          >
            <button
              type="button"
              className={subvistaAtencion === "atencion" ? "activa" : ""}
              onClick={() => cambiarSubvistaAtencion("atencion")}
            >
              <Icon name="userCheck" size={16} /> Atención
            </button>
            <button
              type="button"
              className={subvistaAtencion === "evolucion" ? "activa" : ""}
              onClick={() => cambiarSubvistaAtencion("evolucion")}
            >
              <Icon name="fileText" size={16} /> Evolución
            </button>
            <button
              type="button"
              className={subvistaAtencion === "resultados" ? "activa" : ""}
              onClick={() => cambiarSubvistaAtencion("resultados")}
            >
              <Icon name="lab" size={16} /> Resultados
            </button>
            <button
              type="button"
              className={subvistaAtencion === "historia" ? "activa" : ""}
              onClick={() => cambiarSubvistaAtencion("historia")}
            >
              <Icon name="fileText" size={16} /> Historia clínica
            </button>
            <button
              type="button"
              className={subvistaAtencion === "epicrisis" ? "activa" : ""}
              onClick={() => cambiarSubvistaAtencion("epicrisis")}
              aria-current={subvistaAtencion === "epicrisis" ? "page" : undefined}
            >
              <Icon name="clipboardMedical" size={16} /> Epicrisis
            </button>
          </nav>
          <div hidden={subvistaAtencion !== "epicrisis"}>
            <EpicrisisInternacionPanel key={pacienteActual.id} paciente={pacienteActual} activa={subvistaAtencion === "epicrisis"} ordenes={ordenesMedicas.filter(o=>o.pacienteId===pacienteActual.id)} />
          </div>
          {area === "internacion" && <div hidden={subvistaAtencion !== "atencion"}>
            <AntecedentesIngreso key={pacienteActual.id} registro={pacienteActual} />
          </div>}
          {subvistaAtencion === "atencion" && (
            <article
              className="internacion-evolucion-panel"
              aria-label="Evolución clínica del paciente"
            >
              <article className="internacion-evolucion-medica">
                <header>
                  <div>
                    <span>NOTAS MÉDICAS</span>
                    <h4>Anotación de evolución médica</h4>
                  </div>
                </header>
                <div className="internacion-notas-distribucion">
                  <form
                    className="internacion-evolucion-formulario"
                    onSubmit={(evento) => {
                      evento.preventDefault();
                      registrarEvolucionMedica();
                    }}
                  >
                    <div className="internacion-evolucion-fecha-hora">
                      <label>
                        Fecha de la anotación *
                        <input
                          type="date"
                          required
                          value={borradorEvolucion.fecha}
                          onChange={(evento) =>
                            setBorradorEvolucion((actual) => ({
                              ...actual,
                              fecha: evento.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        Hora de la anotación *
                        <input
                          type="time"
                          required
                          value={borradorEvolucion.hora}
                          onChange={(evento) =>
                            setBorradorEvolucion((actual) => ({
                              ...actual,
                              hora: evento.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>
                    <label className="internacion-evolucion-texto">
                      Anotación médica *
                      <textarea
                        value={borradorEvolucion.texto}
                        onChange={(evento) =>
                          setBorradorEvolucion((actual) => ({
                            ...actual,
                            texto: evento.target.value,
                          }))
                        }
                        placeholder="Escribe aquí la evolución médica del paciente."
                        required
                      />
                    </label>
                    {errorEvolucion && <p role="alert">{errorEvolucion}</p>}
                    <div>
                      <button type="submit" className="primario" disabled={!borradorEvolucion.texto.trim()}>
                        Realizar anotación
                      </button>
                    </div>
                  </form>
                <aside className="internacion-notas-historial" aria-label="Historial de anotaciones médicas">
                  <header>
                    <div>
                      <strong>Historial de anotaciones</strong>
                    </div>
                    <span>{notasFiltradas.length}</span>
                  </header>
                <div className="internacion-notas-filtros" role="group" aria-label="Filtros del historial de anotaciones">
                  <label>Médico
                    <select value={filtrosNotas.medico} onChange={(evento) => setFiltrosNotas((actual) => ({ ...actual, medico: evento.target.value }))}>
                      <option value="">Todos los médicos</option>
                      {medicosNotas.map((medico) => <option key={medico} value={medico}>{medico}</option>)}
                    </select>
                  </label>
                  <label>Desde
                    <input type="date" value={filtrosNotas.desde} max={filtrosNotas.hasta || undefined} onChange={(evento) => setFiltrosNotas((actual) => ({ ...actual, desde: evento.target.value }))} />
                  </label>
                  <label>Hasta
                    <input type="date" value={filtrosNotas.hasta} min={filtrosNotas.desde || undefined} onChange={(evento) => setFiltrosNotas((actual) => ({ ...actual, hasta: evento.target.value }))} />
                  </label>
                </div>
                <div className="internacion-evolucion-lista">
                  {notasFiltradas.length ? (
                    notasFiltradas.map((evolucion) => (
                        <article key={evolucion.id}>
                          <div>
                            <time dateTime={evolucion.fecha}>{new Date(evolucion.fecha).toLocaleString("es-BO", { dateStyle: "medium", timeStyle: "short" })}</time>
                            <strong>{evolucion.medico || "Profesional no registrado"}</strong>
                          </div>
                          <button type="button" onClick={() => {
                            setEvolucionSeleccionada(evolucion);
                            detalleEvolucionRef.current?.showModal();
                          }}>
                            <Icon name="eye" size={15} /> Ver
                          </button>
                        </article>
                      ))
                  ) : (
                    <p className="internacion-evolucion-vacia">
                      {notasPaciente.length ? "No hay anotaciones que coincidan con los filtros." : "Aún no hay evoluciones médicas registradas para este paciente."}
                    </p>
                  )}
                </div>
                </aside>
                </div>
                <dialog
                  ref={detalleEvolucionRef}
                  className="internacion-nota-dialogo"
                  aria-labelledby="internacion-nota-titulo"
                  onClose={() => setEvolucionSeleccionada(null)}
                  onClick={(evento) => {
                    if (evento.target === evento.currentTarget) detalleEvolucionRef.current?.close();
                  }}
                >
                  {evolucionSeleccionada && (
                    <>
                      <header>
                        <div>
                          <span>EVOLUCIÓN MÉDICA</span>
                          <h3 id="internacion-nota-titulo">Anotación médica</h3>
                          <small>{pacienteActual.paciente}</small>
                        </div>
                        <button type="button" aria-label="Cerrar anotación" onClick={() => detalleEvolucionRef.current?.close()}>
                          <Icon name="close" size={18} />
                        </button>
                      </header>
                      <div className="internacion-nota-contenido">
                        <div className="internacion-nota-metadatos">
                          <span><small>Fecha y hora</small><strong>{new Date(evolucionSeleccionada.fecha).toLocaleString("es-BO", { dateStyle: "medium", timeStyle: "short" })}</strong></span>
                          <span><small>Profesional</small><strong>{evolucionSeleccionada.medico || "Profesional no registrado"}</strong></span>
                        </div>
                        <h4>Contenido de la anotación</h4>
                        <p>{evolucionSeleccionada.texto}</p>
                      </div>
                    </>
                  )}
                </dialog>
              </article>
            </article>
          )}
          {subvistaAtencion === "evolucion" && (
            <article className="internacion-evolucion-panel" aria-label="Seguimiento clínico del paciente">
              <div className="enfermeria-registros-vitales">
                <SignosMedicoInternacion key={pacienteActual.id} paciente={pacienteActual}
                  unidad={esPacienteUci(pacienteActual) ? "uci" : "internacion"} />
                <BalanceMedicoInternacion key={`balance-${pacienteActual.id}`} pacienteId={pacienteActual.id} />
              </div>
            </article>
          )}
          {subvistaAtencion === "atencion" && (
            <article
              className="internacion-ordenes-panel"
              aria-label="Órdenes médicas"
            >
              <header className="internacion-ordenes-cabecera">
                <div>
                  <span>ÓRDENES MÉDICAS</span>
                  <h3>Indicaciones para {pacienteActual.paciente}</h3>
                </div>
                <label className="internacion-ordenes-buscador">
                  <Icon name="search" size={17} />
                  <input
                    value={busquedaOrden}
                    onChange={(evento) => setBusquedaOrden(evento.target.value)}
                    placeholder="Buscar una orden médica"
                    aria-label="Buscar orden médica"
                  />
                  {busquedaOrden && (
                    <button
                      type="button"
                      aria-label="Limpiar búsqueda"
                      onClick={() => setBusquedaOrden("")}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  )}
                </label>
              </header>
              <div className="internacion-ordenes-acciones">
                <button
                  type="button"
                  className="orden-medicamentos"
                  onClick={() => abrirNuevaOrden("medicamentos")}
                >
                  <Icon name="fileText" size={17} /> Medicamentos
                </button>
                <button
                  type="button"
                  className="orden-laboratorio"
                  onClick={() => abrirNuevaOrden("laboratorio")}
                >
                  <Icon name="lab" size={17} /> Orden de laboratorio
                </button>
                <button type="button" className="orden-dietas" onClick={() => { setBusquedaOrden(""); setFiltroOrden("dieta"); dietasDialogoRef.current?.showModal(); }}>
                  <Icon name="utensils" size={17} /> Dietas
                </button>
              </div>
              <dialog
                ref={dietasDialogoRef}
                className="internacion-dietas-dialogo"
                aria-labelledby="internacion-dietas-titulo"
                onClick={(evento) => {
                  if (evento.target === evento.currentTarget) dietasDialogoRef.current?.close();
                }}
              >
                <header>
                  <div>
                    <span>INDICACIÓN NUTRICIONAL</span>
                    <h3 id="internacion-dietas-titulo">Seleccionar dieta</h3>
                    <p>Elige la dieta que se añadirá a las indicaciones de {pacienteActual.paciente}.</p>
                  </div>
                  <button type="button" aria-label="Cerrar dietas" onClick={() => dietasDialogoRef.current?.close()}>×</button>
                </header>
                <label className="internacion-dietas-buscador">
                  <Icon name="search" size={17} />
                  <input
                    autoFocus
                    value={busquedaOrden}
                    onChange={(evento) => setBusquedaOrden(evento.target.value)}
                    placeholder="Buscar dieta por nombre o tipo"
                    aria-label="Buscar dieta"
                  />
                </label>
                <div className="internacion-dietas-resultados" aria-label="Dietas disponibles para ordenar">
                  {dietasCoincidentes.length ? dietasCoincidentes.map((dieta) => (
                    <button type="button" key={dieta.id} disabled={guardandoOrden} onClick={() => ordenarDieta(dieta.nombre)}>
                      <span><strong>{dieta.nombre}</strong><small>{dieta.tipo} · {dieta.consistencia}</small></span>
                      <b>Ordenar dieta <Icon name="chevronRight" size={15} /></b>
                    </button>
                  )) : <p className="internacion-dietas-sin-resultados">No hay dietas que coincidan con la búsqueda.</p>}
                </div>
                <footer>
                  <button type="button" onClick={() => dietasDialogoRef.current?.close()}>Cancelar</button>
                </footer>
              </dialog>
              {errorOrden && <p role="alert" className="int-orden-error">{errorOrden}</p>}
              <div className="internacion-ordenes-contenido">
                <div className="internacion-ordenes-listado">
                  <div className="internacion-ordenes-listado-cabecera">
                    <div>
                      <strong>Historial de indicaciones</strong>
                      <small>
                        Activa o inactiva indicaciones conservando su historial.
                      </small>
                    </div>
                    <div role="group" aria-label="Filtrar órdenes">
                      <button
                        type="button"
                        className={filtroOrden === "todas" ? "activa" : ""}
                        onClick={() => setFiltroOrden("todas")}
                      >
                        Todas
                      </button>
                      <button
                        type="button"
                        className={
                          filtroOrden === "medicamentos" ? "activa" : ""
                        }
                        onClick={() => setFiltroOrden("medicamentos")}
                      >
                        Medicamentos
                      </button>
                      <button
                        type="button"
                        className={
                          filtroOrden === "laboratorio" ? "activa" : ""
                        }
                        onClick={() => setFiltroOrden("laboratorio")}
                      >
                        Laboratorio
                      </button>
                      <button
                        type="button"
                        className={
                          filtroOrden === "imagenologia" ? "activa" : ""
                        }
                        onClick={() => setFiltroOrden("imagenologia")}
                      >
                        Imagenología
                      </button>
                      <button type="button" className={filtroOrden === 'dieta' ? 'activa' : ''} onClick={() => setFiltroOrden('dieta')}>Dietas</button>
                    </div>
                  </div>
                  {ordenesVisibles.length ? (
                    <ul>
                      {ordenesVisibles.map((orden) => (
                        <li key={orden.id} className={`int-orden-fila ${orden.activa ? '' : 'int-orden-fila-inactiva'}`}>
                          <button
                            type="button"
                            className="internacion-orden-seleccionable"
                            onClick={() => setOrdenSeleccionada(orden)}
                          >
                            <span className={`tipo-${orden.tipo}`}>
                              <Icon
                                name={
                                  orden.tipo === "laboratorio"
                                    ? "lab"
                                    : orden.tipo === "imagenologia"
                                      ? "image"
                                      : "fileText"
                                }
                                size={16}
                              />
                            </span>
                            <div>
                              <strong>{nombreTipoOrden[orden.tipo]} <span className={`int-orden-estado ${orden.activa ? 'activa' : 'inactiva'}`}>{orden.activa ? 'Activa' : 'Inactiva'}</span></strong>
                              <small>{orden.detalle}</small>
                            </div>
                            <time>{orden.fecha}</time>
                            <Icon name="chevronRight" size={17} />
                          </button>
                          <button type="button" className={`int-orden-cambiar ${orden.activa ? 'inactivar' : 'activar'}`} onClick={() => setOrdenCambio(orden)} aria-label={`${orden.activa ? 'Inactivar' : 'Activar'} orden: ${orden.detalle}`}><Icon name={orden.activa ? 'close' : 'check'} size={14} />{orden.activa ? 'Inactivar' : 'Activar'}</button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="internacion-ordenes-vacio">
                      <Icon name="fileText" size={22} />
                      <span>
                        {busquedaOrden || filtroOrden !== "todas"
                          ? "No se encontraron órdenes con este filtro."
                          : "Aún no hay órdenes médicas registradas."}
                      </span>
                    </div>
                  )}
                </div>
                <aside
                  className="internacion-ordenes-activas"
                  aria-label="Órdenes activas del paciente"
                >
                  <header>
                    <div>
                      <span>ACTIVAS</span>
                      <h4>Órdenes del paciente</h4>
                    </div>
                    <b>{ordenesActivas.length}</b>
                  </header>
                  {ordenesActivas.length ? (
                    <ul>
                      {ordenesActivas.map((orden) => (
                        <li key={orden.id}>
                          <span className={`tipo-${orden.tipo}`}>
                            <Icon
                              name={
                                orden.tipo === "laboratorio"
                                  ? "lab"
                                  : orden.tipo === "imagenologia"
                                    ? "image"
                                    : "fileText"
                              }
                              size={14}
                            />
                          </span>
                          <div>
                            <strong>{nombreTipoOrden[orden.tipo]}</strong>
                            <small>{orden.detalle}</small>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="internacion-ordenes-activas-vacio">
                      <Icon name="check" size={20} />
                      <span>Las órdenes activas aparecerán aquí.</span>
                    </div>
                  )}
                </aside>
              </div>
              {tipoNuevaOrden === "medicamentos" && (
                <div
                  className="internacion-nueva-orden"
                  role="dialog"
                  aria-label={`Registrar orden de ${nombreTipoOrden[tipoNuevaOrden].toLocaleLowerCase("es")}`}
                >
                  <div>
                    <strong>
                      Nueva orden: {nombreTipoOrden[tipoNuevaOrden]}
                    </strong>
                    <button
                      type="button"
                      aria-label="Cancelar"
                      onClick={() => setTipoNuevaOrden(null)}
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>
                  <textarea
                    value={detalleNuevaOrden}
                    onChange={(evento) =>
                      setDetalleNuevaOrden(evento.target.value)
                    }
                    placeholder="Ej.: Paracetamol 500 mg, vía oral, cada 8 horas."
                    autoFocus
                  />
                  <footer>
                    <button
                      type="button"
                      onClick={() => setTipoNuevaOrden(null)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="primario"
                      onClick={registrarOrden}
                      disabled={guardandoOrden || !detalleNuevaOrden.trim()}
                    >
                      <Icon name="plus" size={16} /> Registrar orden
                    </button>
                  </footer>
                </div>
              )}
              {tipoNuevaOrden === "imagenologia" && (
                <div
                  className="orden-medica-dialogo-fondo"
                  role="presentation"
                  onMouseDown={(evento) => {
                    if (evento.target === evento.currentTarget)
                      setTipoNuevaOrden(null);
                  }}
                >
                  <section
                    className="internacion-imagenologia-vacia"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Orden de imagenología"
                    onKeyDown={(evento) => {
                      if (evento.key === "Escape") setTipoNuevaOrden(null);
                    }}
                  >
                    <button
                      type="button"
                      aria-label="Cerrar orden de imagenología"
                      onClick={() => setTipoNuevaOrden(null)}
                      autoFocus
                    >
                      <Icon name="close" size={18} />
                    </button>
                  </section>
                </div>
              )}
              {ordenSeleccionada && (
                <div
                  className="orden-medica-dialogo-fondo"
                  role="presentation"
                  onMouseDown={(evento) => {
                    if (evento.target === evento.currentTarget)
                      setOrdenSeleccionada(null);
                  }}
                >
                  <section
                    className="orden-medica-dialogo"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="orden-medica-dialogo-titulo"
                  >
                    <header>
                      <span className={`tipo-${ordenSeleccionada.tipo}`}>
                        <Icon
                          name={
                            ordenSeleccionada.tipo === "laboratorio"
                              ? "lab"
                              : ordenSeleccionada.tipo === "imagenologia"
                                ? "image"
                                : "fileText"
                          }
                          size={20}
                        />
                      </span>
                      <div>
                        <p>ORDEN MÉDICA</p>
                        <h3 id="orden-medica-dialogo-titulo">
                          {nombreTipoOrden[ordenSeleccionada.tipo]}
                        </h3>
                        <small>{ordenSeleccionada.fecha}</small>
                      </div>
                      <button
                        type="button"
                        aria-label="Cerrar detalle de orden"
                        onClick={() => setOrdenSeleccionada(null)}
                      >
                        <Icon name="close" size={18} />
                      </button>
                    </header>
                    <div className="orden-medica-dialogo-contenido">
                      <span className={`int-orden-estado ${ordenSeleccionada.activa ? 'activa' : 'inactiva'}`}>{ordenSeleccionada.activa ? 'Activa' : 'Inactiva'}</span>
                      <p className="int-orden-detalle">{ordenSeleccionada.detalle}</p>
                      <h4>Historial de la orden</h4>
                      <ol className="int-orden-historial">{ordenSeleccionada.historial.map((cambio, indice) => <li key={indice}><strong>{indice === 0 ? 'Registrada' : cambio.activa ? 'Reactivada' : 'Inactivada'}</strong><small>{new Date(cambio.fecha).toLocaleString('es-BO')} · {cambio.medico}</small><p>{cambio.motivo}</p></li>)}</ol>
                    </div>
                    <footer>
                      <button type="button" className="int-orden-cambiar" onClick={() => setOrdenCambio(ordenSeleccionada)}>{ordenSeleccionada.activa ? 'Inactivar orden' : 'Activar orden'}</button>
                      <button
                        type="button"
                        onClick={() => setOrdenSeleccionada(null)}
                      >
                        Cerrar
                      </button>
                    </footer>
                  </section>
                </div>
              )}
            </article>
          )}
          {subvistaAtencion === "resultados" && (
            <article
              className="internacion-resultados-panel"
              aria-label="Resultados clínicos"
            >
              <header>
                <div>
                  <span>RESULTADOS CLÍNICOS</span>
                  <h3>Estudios disponibles del paciente</h3>
                  <p>
                    Consulta los informes y resultados emitidos durante la
                    internación.
                  </p>
                </div>
              </header>
              <ResultadosEstudiosInternacion key={pacienteActual.id} paciente={pacienteActual} />
            </article>
          )}
          {subvistaAtencion === "historia" && (
            <article
              className="internacion-historia-panel"
              aria-label="Resumen de historia clínica"
            >
              <header>
                <div>
                  <span>HISTORIA CLÍNICA</span>
                  <h3>Antecedentes y registros del paciente</h3>
                  <p>
                    Consulta la información clínica disponible durante esta
                    atención.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoriaClinicaAbierta(true)}
                >
                  <Icon name="fileText" size={16} /> Ver historia clínica
                  completa
                </button>
              </header>
              <div className="internacion-historia-grid">
                <section className="internacion-historia-alertas">
                  <h4>Alertas y antecedentes</h4>
                  <div>
                    <span>ALERGIAS</span>
                    <strong>{pacienteActual.antecedentes?.alergicos || "Sin alergias registradas"}</strong>
                  </div>
                  <div>
                    <span>ANTECEDENTES RELEVANTES</span>
                    <strong>{Object.values(pacienteActual.antecedentes ?? {}).some(Boolean) ? "Ver antecedentes en Atención médica" : "Sin antecedentes relevantes registrados"}</strong>
                  </div>
                  <div>
                    <span>DIAGNÓSTICO DE INGRESO</span>
                    <strong>
                      {pacienteActual.motivo || "Sin diagnóstico registrado"}
                    </strong>
                  </div>
                </section>
                <section className="internacion-historia-registros">
                  <header>
                    <h4>Últimos registros clínicos</h4>
                    <small>Vista previa de la historia</small>
                  </header>
                  <ul>
                    <li>
                      <time>Hoy</time>
                      <div>
                        <strong>Ingreso a internación</strong>
                        <small>
                          Sala {pacienteActual.sala || "—"} · Cama{" "}
                          {pacienteActual.cama || "—"}
                        </small>
                      </div>
                    </li>
                    <li>
                      <time>
                        {fecha(
                          pacienteActual.fechaIngreso || pacienteActual.fecha,
                        )}
                      </time>
                      <div>
                        <strong>Registro de admisión</strong>
                        <small>
                          Paciente admitido por{" "}
                          {pacienteActual.medico || "médico responsable"}.
                        </small>
                      </div>
                    </li>
                  </ul>
                </section>
              </div>
            </article>
          )}
        </section>
        {ordenCambio && <EstadoOrdenInternacionDialogo key={ordenCambio.id} paciente={pacienteActual} orden={ordenCambio} onCerrar={() => setOrdenCambio(null)} />}
        {tipoNuevaOrden === "laboratorio" && (
          <HojaLaboratorios
            permitirEstudiosLocales
            paciente={pacienteActual.paciente}
            onCerrar={() => setTipoNuevaOrden(null)}
            onAceptar={async (items) => {
              const previa = leerSolicitudesLaboratorio().find(s => s.consultaId === `internacion-${pacienteActual.id}` && s.estado === 'pendiente' && s.estudios.length === items.length && items.every(item => s.estudios.some(e => e.id === item.id)));
              const solicitud = previa ?? crearSolicitudLaboratorio(
                {
                  profesionalId: pacienteActual.profesionalId,
                  pacienteId: pacienteActual.pacienteId,
                  paciente: pacienteActual.paciente,
                  ci: pacienteActual.ci,
                  medico: pacienteActual.medico || "",
                  consultaId: `internacion-${pacienteActual.id}`,
                },
                items,
                "internacion",
                {
                  solicitadoPor:
                    pacienteActual.medico || "Médico de internación",
                },
              );
              const detalle = items.map((item) => item.nombre).join(" · ");
              if (!await guardarNuevaOrden('laboratorio', detalle, solicitud.id)) throw new Error('No se pudo guardar la indicación en la internación. Reintenta para conservar su estado.');
              setTipoNuevaOrden(null);
            }}
          />
        )}
        {historiaClinicaAbierta && (
          <HistoriaHojeable
            paciente={
              {
                nombre: pacienteActual.paciente,
                ci: pacienteActual.ci,
                edad: 34,
                fechaNacimiento: "18 de agosto de 1992",
                numeroHistoria: `HC-${pacienteActual.ci}`,
                datoRelevante: "Alergias: ninguna registrada",
                estado: "Al día",
              } satisfies PacienteHistoria
            }
            onCerrar={() => setHistoriaClinicaAbierta(false)}
          />
        )}
      </section>
    );
  }

  return (
    <section
      className="internacion-medica"
      aria-label="Atención médica de internación"
    >
      <section className="internacion-medica-listado">
        <header>
          <div className="internacion-medica-titulo">
            <h3>
              {subvista === "internados"
                ? "Pacientes en sala de internación"
                : "Historial completo de internaciones"}
            </h3>
            <div className="internacion-medica-herramientas">
              <label>
                <Icon name="search" size={17} />
                <input
                  value={busqueda}
                  onChange={(evento) => setBusqueda(evento.target.value)}
                  placeholder="Buscar por paciente, CI, sala o cama"
                  aria-label="Buscar paciente"
                />
                {busqueda && (
                  <button
                    type="button"
                    className="internacion-limpiar-busqueda"
                    onClick={() => setBusqueda("")}
                    aria-label="Limpiar búsqueda"
                  >
                    <Icon name="close" size={15} />
                  </button>
                )}
              </label>
              {subvista === "internados" && area !== "uci" && (
                <button
                  type="button"
                  className="internacion-nueva"
                  onClick={() => setInternandoPaciente(true)}
                >
                  <Icon name="plus" size={16} /> Internar paciente
                </button>
              )}
            </div>
          </div>
        </header>
        {visibles.length > 0 ? (
          <div
            className={subvista === "altas" ? "internacion-medica-tabla altas" : "internacion-medica-tabla"}
            role="table"
            aria-label="Listado de pacientes"
          >
            <div
              className={`internacion-medica-fila encabezado ${subvista === "altas" ? "altas" : ""}`}
              role="row"
            >
              {subvista === "internados" ? (
                <>
                  <span role="columnheader">Sala</span>
                  <span role="columnheader">Cama</span>
                </>
              ) : (
                <span role="columnheader">Sala y cama</span>
              )}
              <span role="columnheader" className="internacion-columna-texto internacion-columna-paciente">Paciente</span>
              <span role="columnheader">Historia clínica</span>
              <span role="columnheader" className="internacion-columna-texto">Médico</span>
              <span role="columnheader">Fecha de ingreso</span>
              {subvista === "altas" && <span role="columnheader">Fecha de alta</span>}
              <span role="columnheader">Estado</span>
              <span role="columnheader">Acciones</span>
            </div>
            {visibles.map((registro) => (
              <article
                className={`internacion-medica-fila ${subvista === "altas" ? "altas" : ""}`}
                role="row"
                key={registro.id}
              >
                {subvista === "internados" ? (
                  <>
                    <div role="cell" className="internacion-medica-ubicacion">
                      <strong>{registro.sala || "—"}</strong>
                    </div>
                    <div role="cell" className="internacion-medica-cama">
                      <strong>{registro.cama || "—"}</strong>
                    </div>
                  </>
                ) : (
                  <div role="cell" className="internacion-medica-sala-cama">
                    <strong>
                      {registro.sala || "—"} · {registro.cama || "—"}
                    </strong>
                  </div>
                )}
                <div role="cell" className="internacion-medica-paciente internacion-columna-texto">
                  <span>
                    <Icon name="patient" size={19} />
                  </span>
                  <div>
                    <strong>{registro.paciente}</strong>
                  </div>
                </div>
                <div role="cell">
                  <strong>HC-{registro.ci || "S/R"}</strong>
                </div>
                <div role="cell" className="internacion-columna-texto">
                  <strong>{registro.medico || "Sin asignar"}</strong>
                </div>
                <div role="cell">
                  <strong>
                    {fecha(registro.fechaIngreso || registro.fecha)}
                  </strong>
                </div>
                {subvista === "altas" && (
                  <div role="cell">
                    <strong>{registro.estado === "confirmada" ? "En internación" : fecha(registro.fechaAlta)}</strong>
                  </div>
                )}
                <div role="cell">
                  <em className={registro.estado === "confirmada" ? "activo" : "alta"}>
                    {registro.estado === "confirmada"
                      ? "Internado"
                      : "Alta registrada"}
                  </em>
                </div>
                <div role="cell" className="internacion-medica-accion">
                  <button
                    type="button"
                    className={
                      subvista === "internados"
                        ? "internacion-atender"
                        : "internacion-ver"
                    }
                    onClick={() =>
                      subvista === "internados"
                        ? abrirAtencion(registro)
                        : setPacienteSeleccionado(registro)
                    }
                  >
                    <Icon
                      name={subvista === "internados" ? "userCheck" : "eye"}
                      size={16}
                    />
                    {subvista === "internados" ? "Atender" : "Ver"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="internacion-medica-vacio">
            <Icon
              name={subvista === "internados" ? "patient" : "check"}
              size={30}
            />
            <strong>
              {busqueda
                ? "No hay coincidencias"
                : subvista === "internados"
                  ? "No hay pacientes internados"
                  : "No hay internaciones registradas"}
            </strong>
            <small>
              {busqueda
                ? "Prueba con otro nombre, CI, sala o cama."
                : subvista === "internados"
                  ? "Los pacientes aparecerán aquí cuando Enfermería confirme su ingreso y asigne una cama."
                  : "Aquí se muestran todos los ingresos confirmados, activos y dados de alta, sin límite de mes o año."}
            </small>
          </div>
        )}
      </section>
      {pacienteSeleccionado && confirmacionAlta(pacienteSeleccionado, () => setPacienteSeleccionado(null))}
      {pacienteSeleccionado && (
        <div
          className="internacion-medica-modal-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget)
              setPacienteSeleccionado(null);
          }}
        >
          <section
            className="internacion-medica-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ficha-internacion-titulo"
          >
            <header>
              <div>
                <p>FICHA DE INTERNACIÓN</p>
                <h3 id="ficha-internacion-titulo">
                  {pacienteSeleccionado.paciente}
                </h3>
                <small>CI {pacienteSeleccionado.ci || "Sin documento"}</small>
              </div>
              <button
                type="button"
                aria-label="Cerrar ficha"
                onClick={() => setPacienteSeleccionado(null)}
              >
                <Icon name="close" size={19} />
              </button>
            </header>
            <dl>
              <div>
                <dt>Ubicación</dt>
                <dd>
                  Sala {pacienteSeleccionado.sala || "—"} · Cama{" "}
                  {pacienteSeleccionado.cama || "—"}
                </dd>
              </div>
              <div>
                <dt>Tipo de sala</dt>
                <dd>{pacienteSeleccionado.tipoSala || "Sin registro"}</dd>
              </div>
              <div>
                <dt>Médico responsable</dt>
                <dd>{pacienteSeleccionado.medico || "Sin registro"}</dd>
              </div>
              <div>
                <dt>Fecha de ingreso</dt>
                <dd>
                  {fecha(
                    pacienteSeleccionado.fechaIngreso ||
                      pacienteSeleccionado.fecha,
                  )}
                </dd>
              </div>
              <div className="internacion-medica-modal-ancho">
                <dt>Estado de la internación</dt>
                <dd>{pacienteSeleccionado.estado === "confirmada" ? "Internado" : "Alta registrada"}</dd>
              </div>
              <div className="internacion-medica-modal-ancho">
                <dt>Fecha de alta</dt>
                <dd>{pacienteSeleccionado.estado === "confirmada" ? "En internación" : fecha(pacienteSeleccionado.fechaAlta)}</dd>
              </div>
              <div className="internacion-medica-modal-ancho">
                <dt>Motivo de ingreso</dt>
                <dd>
                  {pacienteSeleccionado.motivo || "Sin motivo registrado"}
                </dd>
              </div>
            </dl>
            <footer>
              <button
                type="button"
                onClick={() => setPacienteSeleccionado(null)}
              >
                Cerrar
              </button>
              {pacienteSeleccionado.estado === "confirmada" && (
                <button
                  type="button"
                  className="internacion-medica-modal-primario"
                  aria-haspopup="dialog"
                  onClick={solicitarAlta}
                >
                  <Icon name="check" size={16} /> Registrar alta
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
      {internandoPaciente && (
        <InternacionModal
          onCerrar={() => setInternandoPaciente(false)}
          onRegistrada={() => setInternandoPaciente(false)}
        />
      )}
    </section>
  );
}
