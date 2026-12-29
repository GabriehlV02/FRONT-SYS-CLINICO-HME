import { VencimientoMedicamento } from "../../../ui/components/VencimientoMedicamento";
import { claseVencimiento } from "../../../ui/components/semaforoMedicamentos";
import { usePagosAutomaticos } from "../../../utils/usePagosAutomaticos";
import { PagoCocina, condicionCocinaInicial } from "../../cocina/PagoCocina";
import { SelectorHorarioConsulta } from "./SelectorHorarioConsulta";
import {
  useProfesionales,
  etiquetaProfesional,
} from "../../../radius/profesionales";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import ModalRegistroPaciente from "../../../radius/vistas/pacientes/ModalRegistroPaciente";
import { usePacientes } from "../../../radius/vistas/pacientes/usePacientes";
import { nombrePacienteClinico } from "../../../radius/vistas/pacientes/pacientesApi";
import Icon from "../../../radius/componentes/Icono";
import { notificar } from "../../../radius/componentes/Notificaciones";
import { apiContableFetch, apiFetch } from "../../../radius/api";
import "./CajaImagenologiaDemo.css";
import "./CatalogoTarjetas.css";
import "./HistorialConsumoPanel.css";
import "./PagoRecepcionPanel.css";
import "./ConsultaModalVisual.css";
import "./CarritoVentaVisual.css";
import "./CajaProfesional.css";
import { SelectorMetodoPago } from "./SelectorMetodoPago";
import { SelectorLoteVenta, type LoteVenta } from "./SelectorLoteVenta";
import { InternacionModal } from "./InternacionModal";
import { SolicitudLaboratorioRecepcion } from "./SolicitudLaboratorioRecepcion";
import { agruparPrescripcionesConsulta, type PrescripcionConsulta } from "./prescripcionesConsulta";
import { coincideBusquedaFarmacia, estadoVentaFarmacia } from '../../farmacia/estadoVentaFarmacia';
import '../../farmacia/FarmaciaVentaVisual.css';
type Tipo = "Producto" | "Insumo" | "Servicio";
type Item = {
  id: string;
  nombre: string;
  tipo: Tipo;
  codigo: string;
  precio: number;
  precioDisponible?: boolean;
  marca?: string | null;
  precioPendiente?: boolean;
  stock?: number;
  stockMinimo?: number;
  fechaVencimiento?: string;
  lotes?: LoteVenta[];
  loteId?: number;
  categoria?: string;
  tipoServicio?: string;
  subcategoria?: string;
};
const catalogoEjemplo: Item[] = [
  {
    id: "demo-prod-1",
    codigo: "DEMO-PRO-001",
    nombre: "Paracetamol 500 mg",
    tipo: "Producto",
    categoria: "Farmacia",
    precio: 2.5,
    stock: 120,
  },
  {
    id: "demo-prod-2",
    codigo: "DEMO-PRO-002",
    nombre: "Ibuprofeno 400 mg",
    tipo: "Producto",
    categoria: "Farmacia",
    precio: 3,
    stock: 80,
  },
  {
    id: "demo-prod-3",
    codigo: "DEMO-PRO-003",
    nombre: "Alcohol antiséptico 70%",
    tipo: "Producto",
    categoria: "Farmacia",
    precio: 18,
    stock: 35,
  },
  {
    id: "demo-ins-1",
    codigo: "DEMO-INS-001",
    nombre: "Jeringa descartable 5 ml",
    tipo: "Insumo",
    categoria: "Material médico",
    precio: 3.5,
    stock: 100,
  },
  {
    id: "demo-ins-2",
    codigo: "DEMO-INS-002",
    nombre: "Guantes de examen",
    tipo: "Insumo",
    categoria: "Material médico",
    precio: 2,
    stock: 160,
  },
  {
    id: "demo-ins-3",
    codigo: "DEMO-INS-003",
    nombre: "Gasas estériles",
    tipo: "Insumo",
    categoria: "Material médico",
    precio: 8,
    stock: 45,
  },
  {
    id: "demo-srv-1",
    codigo: "DEMO-SRV-001",
    nombre: "Hemograma completo",
    tipo: "Servicio",
    categoria: "Laboratorio",
    precio: 60,
  },
  {
    id: "demo-srv-2",
    codigo: "DEMO-SRV-002",
    nombre: "Glucosa en sangre",
    tipo: "Servicio",
    categoria: "Laboratorio",
    precio: 35,
  },
  {
    id: "demo-srv-3",
    codigo: "DEMO-SRV-003",
    nombre: "Electrocardiograma",
    tipo: "Servicio",
    categoria: "Cardiología",
    precio: 120,
  },
  {
    id: "demo-srv-4",
    codigo: "DEMO-SRV-004",
    nombre: "Curación ambulatoria",
    tipo: "Servicio",
    categoria: "Enfermería",
    precio: 50,
  },
];
type Linea = Item & {
  prescripcionId?: string;
  cantidad: number;
  citaId?: number;
  servicioIdConsulta?: number;
  pacienteIdConsulta?: string;
  estudioImagen?: string;
  piezaImagen?: string;
};
type Pago = { id: number; metodo: string; monto: string };
type CajaVenta = {
  id: number;
  nombre: string;
  codigo: string;
  sucursal_id: number;
  sucursal: string;
  almacenes: { id: number; nombre: string }[];
};
type ClienteVenta = {
  id: string;
  paciente_id?: string;
  nit_ci: string | null;
  nombre_razon_social: string;
  telefono: string | null;
  correo: string | null;
};

function SelectorContexto({
  etiqueta,
  valor,
  opciones,
  onCambiar,
}: {
  etiqueta: string;
  valor: string;
  opciones: string[];
  onCambiar: (valor: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="punto-selector-contexto">
      <span>{etiqueta}</span>
      <button
        type="button"
        className={`punto-selector-disparador ${abierto ? "abierto" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        onClick={() => setAbierto((actual) => !actual)}
      >
        {valor}
        <Icon name="chevronDown" size={15} />
      </button>
      {abierto && (
        <div
          className="punto-selector-opciones"
          role="listbox"
          aria-label={`Seleccionar ${etiqueta}`}
        >
          {opciones.map((opcion) => (
            <button
              key={opcion}
              type="button"
              role="option"
              aria-selected={opcion === valor}
              className={opcion === valor ? "seleccionada" : ""}
              onClick={() => {
                onCambiar(opcion);
                setAbierto(false);
              }}
            >
              {opcion}
              {opcion === valor && <Icon name="check" size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const escaparRegex = (texto: string) =>
  texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const normalizarTexto = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

function BuscadorConsulta({ etiqueta, valor, opciones, seleccionar, limpiar, deshabilitado = false }: {
  etiqueta: string;
  valor: string;
  opciones: { id: string; nombre: string }[];
  seleccionar: (id: string) => void;
  limpiar: () => void;
  deshabilitado?: boolean;
}) {
  const id = useId();
  const [texto, setTexto] = useState(valor);
  const [abierto, setAbierto] = useState(false);
  const [indice, setIndice] = useState(0);
  useEffect(() => { if (valor) setTexto(valor); }, [valor]);
  const coincidencias = opciones.filter((opcion) => normalizarTexto(opcion.nombre).includes(normalizarTexto(texto.trim()))).slice(0, 30);
  const elegir = (opcion: { id: string; nombre: string }) => {
    setTexto(opcion.nombre);
    setAbierto(false);
    seleccionar(opcion.id);
  };
  return (
    <div className="punto-consulta-buscador">
      <input role="combobox" aria-label={etiqueta} aria-expanded={abierto} aria-controls={id} aria-autocomplete="list"
        aria-activedescendant={abierto && coincidencias[indice] ? `${id}-${indice}` : undefined}
        disabled={deshabilitado} value={texto} placeholder={`Buscar ${etiqueta.toLocaleLowerCase("es")}`}
        onFocus={() => { setAbierto(true); setIndice(0); }}
        onBlur={() => window.setTimeout(() => setAbierto(false), 150)}
        onChange={(evento) => { setTexto(evento.target.value); setIndice(0); setAbierto(true); if (valor) limpiar(); }}
        onKeyDown={(evento) => {
          if (evento.key === "ArrowDown") { evento.preventDefault(); setAbierto(true); setIndice((actual) => Math.min(actual + 1, coincidencias.length - 1)); }
          if (evento.key === "ArrowUp") { evento.preventDefault(); setIndice((actual) => Math.max(actual - 1, 0)); }
          if (evento.key === "Enter" && abierto) { evento.preventDefault(); if (coincidencias[indice]) elegir(coincidencias[indice]); }
          if (evento.key === "Escape") setAbierto(false);
        }} />
      {abierto && <div className="punto-consulta-resultados" id={id} role="listbox">
        {coincidencias.length ? coincidencias.map((opcion, posicion) => <button type="button" role="option" id={`${id}-${posicion}`} aria-selected={posicion === indice} key={opcion.id} onMouseDown={(evento) => evento.preventDefault()} onClick={() => elegir(opcion)}>{opcion.nombre}</button>) : <span>Sin coincidencias</span>}
      </div>}
    </div>
  );
}
const resaltarCoincidencia = (texto: string, consulta: string): ReactNode => {
  const termino = consulta.trim();
  if (!termino) return texto;
  const partes = texto.split(new RegExp(`(${escaparRegex(termino)})`, "ig"));
  return partes.map((parte, indice) =>
    parte.toLocaleLowerCase("es") === termino.toLocaleLowerCase("es") ? (
      <strong className="cliente-texto-coincidente" key={indice}>
        {parte}
      </strong>
    ) : (
      parte
    ),
  );
};
type VentaHistorial = {
  id: string;
  codigo: string;
  estado: string;
  total: string | number;
  fecha: string;
  sucursal: string | null;
  caja: string | null;
  cajero: string;
  pagos: { metodo: string; monto: string | number }[] | null;
  cambio: string | number | null;
  detalles: {
    nombre_item: string;
    cantidad: string | number;
    precio_unitario: string | number;
    total: string | number;
  }[];
};
type ConsumoHistorial = {
  id: string;
  n: string;
  fecha: string;
  total: string;
  estado: "Pagado" | "No pagado" | "Anulado" | "Pre venta";
  detalle: string;
  datos: DetalleConsumo;
};
type ItemConsumo = {
  concepto: string;
  cantidad: number;
  unitario: string;
  total: string;
};
type DetalleConsumo = {
  items: ItemConsumo[];
  pagado: string;
  pagos: string[];
  cajero: string;
  caja: string;
  sucursal: string;
};

const formatoImporte = (valor: string | number) => Number(valor).toFixed(2);
const dinero = (n: number) => `Bs ${n.toFixed(2)}`;
const precioMostrado = (item: Item) => item.precioPendiente ? "Sin precio" : dinero(item.precio);
const alertasInventario = (item: Item) => {
  const alertas: {
    tipo: "stock" | "vencimiento";
    texto: string;
    nivel: "bajo" | "proximo" | "vencido";
  }[] = [];
  if (
    item.stock !== undefined &&
    item.stockMinimo !== undefined &&
    item.stock <= item.stockMinimo
  )
    alertas.push({
      tipo: "stock",
      texto: `Stock bajo: ${item.stock} de mínimo ${item.stockMinimo}`,
      nivel: "bajo",
    });

  return alertas;
};
const pagoNuevo = (id: number): Pago => ({ id, metodo: "Efectivo", monto: "" });

export function CajaRecepcionView({
  onAbrirCuenta,
  onAgendarCirugia,
  onConsultaExterna,
  farmacia = false,
  cocina = false,
  navegacion,
}: {
  onAbrirCuenta?: (
    origen: "emergencias" | "internacion",
    paciente: string,
  ) => void;
  onAgendarCirugia?: () => void;
  onConsultaExterna?: () => void;
  farmacia?: boolean;
  cocina?: boolean;
  navegacion?: ReactNode;
}) {
  const [condicionCocina, setCondicionCocina] = useState(condicionCocinaInicial);
  const { medicos, resolver, errorProfesionales } = useProfesionales();
  const medicosPorEspecialidad: Record<string, string[]> = Object.fromEntries(
    [...new Set(medicos.flatMap((p) => p.especialidades))].map((e) => [
      e,
      medicos
        .filter((p) => p.especialidades.includes(e))
        .map((profesional) => profesional.id),
    ]),
  );
  const { pacientes: fichasPacientes, errorPacientes } = usePacientes();
  const pacientesRegistrados = fichasPacientes.map((p) => ({
    id: p.id,
    nombre: nombrePacienteClinico(p),
    ci: p.ci,
  }));
  const [busqueda, setBusqueda] = useState(""),
    [tipo, setTipo] = useState<"Todos" | Tipo>("Todos"),
    [lineas, setLineas] = useState<Linea[]>([]),
    [paciente, setPaciente] = useState(""),
    [ciPaciente, setCiPaciente] = useState(""),
    [historialAbierto, setHistorialAbierto] = useState(true),
    [filtroHistorial, setFiltroHistorial] = useState("Todos"),
    [mostrandoLaboratorio, setMostrandoLaboratorio] = useState(false),
    [mostrandoInternacion, setMostrandoInternacion] = useState(false),
    [mostrandoNuevoPaciente, setMostrandoNuevoPaciente] = useState(false),
    [registroPacienteParaCobro, setRegistroPacienteParaCobro] = useState(false),
    [mostrandoCotizacion, setMostrandoCotizacion] = useState(false),
    [modo, setModo] = useState<"inicio" | "buscar" | "registrar">("inicio"),
    [pagos, setPagos] = useState<Pago[]>([pagoNuevo(1)]),
    [descuento, setDescuento] = useState(""),
    [errorAviso, setErrorAviso] = useState("");
  const [buscadorAbierto, setBuscadorAbierto] = useState(false);
  const buscarProductoRef = useRef<HTMLInputElement>(null);
  const cajaFarmaciaRef = useRef<HTMLSelectElement>(null);
  const almacenFarmaciaRef = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (!farmacia) return;
    const enfocar = (evento: KeyboardEvent) => {
      if (evento.key !== 'F2' || document.querySelector('dialog[open], [aria-modal="true"]')) return;
      evento.preventDefault(); buscarProductoRef.current?.focus();
    };
    window.addEventListener('keydown', enfocar);
    return () => window.removeEventListener('keydown', enfocar);
  }, [farmacia]);
  const setMensaje = (
    texto: string,
    tipo: "exito" | "error" | "advertencia" = "exito",
  ) => {
    setErrorAviso(tipo === "exito" ? "" : texto);
    if (texto)
      notificar(
        tipo,
        tipo === "exito"
          ? farmacia ? "Farmacia" : cocina ? "Cocina" : "Recepción"
          : tipo === "error"
            ? "No se pudo completar"
            : "Revisa los datos",
        texto,
      );
  };
  const [catalogo, setCatalogo] = useState<Item[]>([]);
  const serviciosConsulta = catalogo.filter((item) => item.tipo === "Servicio" && /^servicio-\d+$/.test(item.id) && normalizarTexto(item.tipoServicio || "").includes("consulta"));
  const [servicioConsultaId, setServicioConsultaId] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let ejecutando = false;
    const recuperar = async () => {
      if (ejecutando || controller.signal.aborted) return;
      ejecutando = true;
      try {
        const respuesta = await apiFetch('/api/v1/recepcion/ordenes/recuperar', { method: 'POST', signal: controller.signal });
        if (!respuesta.ok) return;
        const resultado = await respuesta.json() as { ventas_revisadas: number; pendientes: number };
        if (!controller.signal.aborted && resultado.ventas_revisadas > 0 && resultado.pendientes === 0) {
          notificar('exito', 'Órdenes recuperadas', 'Se sincronizaron las órdenes pendientes de ventas anteriores.');
          window.dispatchEvent(new Event('pacientes:actualizados'));
        }
      } catch { /* Se volverá a intentar mientras recepción esté abierta. */ }
      finally { ejecutando = false; }
    };
    void recuperar();
    const intervalo = window.setInterval(() => { void recuperar(); }, 30000);
    return () => { controller.abort(); window.clearInterval(intervalo); };
  }, []);
  const [almacenVentaId, setAlmacenVentaId] = useState("");
  const [preventaActiva, setPreventaActiva] = useState<{ id: string; revision: number } | null>(null);
  const solicitudPreventa = useRef(crypto.randomUUID());
  const [cargandoPreventa, setCargandoPreventa] = useState(false);
  const preventaEnCurso = useRef(false);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(false);
  const [catalogoSolicitado, setCatalogoSolicitado] = useState(false);
  const [recargaCatalogo, setRecargaCatalogo] = useState(0);
  useEffect(() => {
    if (!catalogoSolicitado) return;
    if (farmacia && !almacenVentaId) { setCatalogo([]); return; }
    const controller = new AbortController();
    setCargandoCatalogo(true);
    setCatalogo([]);
    apiFetch(almacenVentaId ? `/api/catalogo?almacen_id=${encodeURIComponent(almacenVentaId)}&solo_vendibles=1` : "/api/catalogo", { signal: controller.signal })
      .then(async (r) => {
        const respuesta = await r.json();
        if (!r.ok)
          throw new Error(
            respuesta.message || "No se pudo consultar el catálogo compartido.",
          );
        return respuesta.data as (Omit<Item, "tipo"> & { tipo: string; fabricante?: string | null; laboratorio?: string | null; precio1?: string | number | null })[];
      })
      .then((datos) =>
        !controller.signal.aborted && setCatalogo([
          ...datos.map((i) => ({
            ...i,
            marca: i.marca?.trim() || i.fabricante?.trim() || i.laboratorio?.trim() || null,
            precio: Number(i.precio ?? 0),
            precioDisponible: i.precio != null && Number.isFinite(Number(i.precio)) && Number(i.precio) >= 0,
            precioPendiente: farmacia && i.tipo !== "servicio" && (i.precio1 === null || i.precio == null),
            tipo: (i.tipo === "servicio"
              ? "Servicio"
              : i.tipo === "insumo"
                ? "Insumo"
                : "Producto") as Tipo,
          })),
        ]),
      )
      .catch(() => {
        if (!controller.signal.aborted) {
          setCatalogo([]);
          notificar(
            "advertencia",
            "Catálogo no disponible",
            "No se pudo cargar el catálogo. Revisa la conexión e intenta nuevamente.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoCatalogo(false);
      });
    return () => controller.abort();
  }, [catalogoSolicitado, recargaCatalogo, almacenVentaId, farmacia]);
  const solicitarCatalogo = () => setCatalogoSolicitado(true);
  const [imagenParaAgregar, setImagenParaAgregar] = useState<Item | null>(null);
  const [consultaParaAgendar, setConsultaParaAgendar] = useState<Item | null>(
    null,
  );
  const [especialidadConsulta, setEspecialidadConsulta] =
    useState("Medicina Interna");
  const [medicoConsulta, setMedicoConsulta] = useState("");
  const [guardandoConsulta, setGuardandoConsulta] = useState(false);
  const guardandoConsultaRef = useRef(false);
  const [pagosConsulta, setPagosConsulta] = useState<Pago[]>([pagoNuevo(1)]);
  const [asignacionUsuario, setAsignacionUsuario] = useState<{ caja_id: number; almacen_id: number } | null>(null);
  const [asignacionCargada, setAsignacionCargada] = useState(false);
  const [cobroConsultaPendiente, setCobroConsultaPendiente] = useState<Record<string, unknown> | null>(null);
  const [errorCobroConsulta, setErrorCobroConsulta] = useState("");
  const [lugarConsulta, setLugarConsulta] = useState<{ sucursalId?: number; consultorioId?: number; sucursal?: string; consultorio?: string }>({});
  useEffect(() => { setFechaConsulta(""); setHoraConsulta(""); setLugarConsulta({}); }, [medicoConsulta]);
  const [fechaConsulta, setFechaConsulta] = useState("");
  const [calendarioConsultaAbierto, setCalendarioConsultaAbierto] = useState(false);
  const [horaConsulta, setHoraConsulta] = useState("");
  const [precioConsulta, setPrecioConsulta] = useState(80);
  const [cajasVenta, setCajasVenta] = useState<CajaVenta[]>([]);
  const [cajaVentaId, setCajaVentaId] = useState("");
  const claveSolicitudVenta = 'recepcion_solicitud_venta_pendiente';
  const solicitudVenta = useRef(sessionStorage.getItem(claveSolicitudVenta) || crypto.randomUUID());
  const [verificandoVenta, setVerificandoVenta] = useState(Boolean(sessionStorage.getItem(claveSolicitudVenta)));
  const cajaVenta = cajasVenta.find((caja) => String(caja.id) === cajaVentaId);
  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/v1/recepcion/ventas/opciones", { signal: controller.signal })
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        if (!respuesta.ok)
          throw new Error(datos.message || "No se pudieron cargar las cajas.");
        setAsignacionUsuario(datos.asignacion_usuario || null);
        setAsignacionCargada(true);
        return datos.data as CajaVenta[];
      })
      .then((cajas) => {
        setCajasVenta(cajas);
        if (cajas.length === 1) {
          setCajaVentaId(String(cajas[0].id));
          if (cajas[0].almacenes.length === 1)
            setAlmacenVentaId(String(cajas[0].almacenes[0].id));
        }
      })
      .catch(() => {
        setAsignacionCargada(true);
        /* Las opciones pueden no estar disponibles durante las pruebas de frontend. */
      });
    return () => controller.abort();
  }, []);
  const [clienteSeleccionado, setClienteSeleccionado] =
    useState<ClienteVenta | null>(null);
  const seleccionClienteVersion = useRef(0);
  useEffect(() => {
    setLineas(actual => actual.filter(linea => !linea.prescripcionId));
  }, [clienteSeleccionado?.id]);
  const [ventasPaciente, setVentasPaciente] = useState<VentaHistorial[]>([]);
  const [prescripcionesConsulta, setPrescripcionesConsulta] = useState<PrescripcionConsulta[]>([]);
  const gruposPrescripciones = useMemo(() => agruparPrescripcionesConsulta(prescripcionesConsulta.filter(orden => orden.tipo === "Laboratorio" || orden.tipo === "Imagenología")), [prescripcionesConsulta]);
  useEffect(() => {
    if (gruposPrescripciones.length && almacenVentaId && !farmacia && !cocina) setCatalogoSolicitado(true);
  }, [gruposPrescripciones.length, almacenVentaId, farmacia, cocina]);
  const [detallePrescripciones, setDetallePrescripciones] = useState<{ lineas: Linea[]; paciente: string; clienteId: string; version: number; cajaId: string; almacenId: string } | null>(null);
  const detallePrescripcionesRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = detallePrescripcionesRef.current;
    if (detallePrescripciones && dialogo && !dialogo.open) dialogo.showModal();
    else if (!detallePrescripciones && dialogo?.open) dialogo.close();
  }, [detallePrescripciones]);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState("");
  const [revisionHistorial, setRevisionHistorial] = useState(0);
  useEffect(() => {
    const pendiente = sessionStorage.getItem(claveSolicitudVenta);
    if (!pendiente) return;
    const controller = new AbortController();
    apiFetch(`/api/v1/recepcion/ventas/solicitud/${encodeURIComponent(pendiente)}`, { signal: controller.signal })
      .then(async respuesta => {
        if (!respuesta.ok) return;
        const resultado = await respuesta.json() as { data?: { codigo?: string } };
        if (!resultado.data || controller.signal.aborted) return;
        sessionStorage.removeItem(claveSolicitudVenta);
        solicitudVenta.current = crypto.randomUUID();
        setMensaje(`${resultado.data.codigo || 'La venta'} ya fue registrada. Revisa su orden antes de cobrar nuevamente.`, 'advertencia');
        setRecargaCatalogo(valor => valor + 1);
        setRevisionHistorial(valor => valor + 1);
      })
      .catch(() => { /* Se conserva la solicitud para evitar un cobro duplicado. */ })
      .finally(() => { if (!controller.signal.aborted) setVerificandoVenta(false); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setVentasPaciente([]);
    setPrescripcionesConsulta([]);
    setConsumoSeleccionado(null);
    setFiltroHistorial("Todos");
    setErrorHistorial("");
    if (!clienteSeleccionado?.id || !clienteSeleccionado.paciente_id) {
      setCargandoHistorial(false);
      return () => controller.abort();
    }
    setCargandoHistorial(true);
    apiFetch(
      `/api/v1/recepcion/clientes/${encodeURIComponent(clienteSeleccionado.id)}/ventas`,
      { signal: controller.signal },
    )
      .then(async (respuesta) => {
        const resultado = await respuesta.json();
        if (!respuesta.ok)
          throw new Error(
            resultado.message || "No se pudo cargar el historial de ventas.",
          );
        if (!controller.signal.aborted) {
          setVentasPaciente(resultado.data);
          setPrescripcionesConsulta(resultado.prescripciones ?? []);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setErrorHistorial(
            error.message || "No se pudo cargar el historial de ventas.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoHistorial(false);
      });
    return () => controller.abort();
  }, [
    clienteSeleccionado?.id,
    clienteSeleccionado?.paciente_id,
    revisionHistorial,
  ]);
  const [datosFactura, setDatosFactura] = useState({
    nitCi: "",
    razonSocial: "",
    nitCiOriginal: "",
  });
  const [registroCliente, setRegistroCliente] = useState({
    nombre: "",
    nitCi: "",
    telefono: "",
    correo: "",
  });
  const [busquedaCliente, setBusquedaCliente] = useState("");
  const [clientesEncontrados, setClientesEncontrados] = useState<
    ClienteVenta[]
  >([]);
  const [buscandoClientes, setBuscandoClientes] = useState(false);
  const [guardandoCliente, setGuardandoCliente] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const [errorCliente, setErrorCliente] = useState("");
  const [tipoEstudioImagen, setTipoEstudioImagen] = useState("Rayos X");
  const [piezaEstudioImagen, setPiezaEstudioImagen] = useState("Tórax");
  const [otraPiezaImagen, setOtraPiezaImagen] = useState("");
  const [consumoSeleccionado, setConsumoSeleccionado] =
    useState<ConsumoHistorial | null>(null);
  const [carritoAbierto, setCarritoAbierto] = useState(true);
  const sugerenciasId = useId();
  const historialPaciente: ConsumoHistorial[] = ventasPaciente.map((venta) => {
    const pagos = venta.pagos;
    const fecha = new Date(venta.fecha.replace(" ", "T"));
    const estado =
      venta.estado === "COMPLETADA"
        ? "Pagado"
        : venta.estado === "ANULADA"
          ? "Anulado"
          : "Pre venta";
    return {
      id: venta.id,
      n: venta.codigo,
      fecha: Number.isNaN(fecha.getTime())
        ? venta.fecha
        : new Intl.DateTimeFormat("es-BO", {
            dateStyle: "medium",
            timeStyle: "short",
          }).format(fecha),
      total: formatoImporte(venta.total),
      estado,
      detalle:
        venta.detalles.length === 1
          ? "1 producto o servicio"
          : `${venta.detalles.length} productos o servicios`,
      datos: {
        cajero: venta.cajero || "No registrado",
        caja: venta.caja || "No registrada",
        sucursal: venta.sucursal || "No registrada",
        pagado: pagos
          ? formatoImporte(
              pagos.reduce((total, pago) => total + Number(pago.monto), 0) -
                Number(venta.cambio || 0),
            )
          : "No registrado",
        pagos: pagos
          ? pagos.map(
              (pago) => `${pago.metodo} · Bs. ${formatoImporte(pago.monto)}`,
            )
          : ["Método no registrado"],
        items: venta.detalles.map((item) => ({
          concepto: item.nombre_item,
          cantidad: Number(item.cantidad),
          unitario: formatoImporte(item.precio_unitario),
          total: formatoImporte(item.total),
        })),
      },
    };
  });
  useEffect(() => {
    if (modo !== "buscar") return;
    const termino = busquedaCliente.trim().toLocaleLowerCase("es");
    setClientesEncontrados(
      termino.length < 2
        ? []
        : fichasPacientes
            .filter((p) =>
              `${nombrePacienteClinico(p)} ${p.ci}`
                .toLocaleLowerCase("es")
                .includes(termino),
            )
            .slice(0, 8)
            .map((p) => ({
              id: "paciente:" + p.id,
              paciente_id: p.id,
              nombre_razon_social: nombrePacienteClinico(p),
              nit_ci: p.ci,
              telefono: p.telefono || null,
              correo: null,
            })),
    );
    setBuscandoClientes(false);
    setErrorCliente(errorPacientes);
  }, [modo, busquedaCliente, fichasPacientes, errorPacientes]);
  useEffect(() => {
    const actualizarPrecio = () => {
      try {
        const asociaciones = JSON.parse(
          localStorage.getItem("clinico_recepcion_funciones_items_v1") || "[]",
        ) as Array<{
          funcionalidad?: string;
          precio?: number;
          activo?: boolean;
        }>;
        const asociacion = asociaciones.find(
          (actual) =>
            actual.activo && actual.funcionalidad === "Agenda de pacientes",
        );
        setPrecioConsulta(Number(asociacion?.precio) || 80);
      } catch {
        setPrecioConsulta(80);
      }
    };
    actualizarPrecio();
    window.addEventListener("storage", actualizarPrecio);
    return () => window.removeEventListener("storage", actualizarPrecio);
  }, []);

  const resultados = useMemo(
    () =>
      catalogo.filter(
        (i) =>
          ((!cocina && !farmacia) ||
            i.tipo === "Producto" ||
            i.tipo === "Insumo") &&
          (tipo === "Todos" || i.tipo === tipo) &&
          (farmacia ? coincideBusquedaFarmacia(`${i.nombre} ${i.codigo} ${i.tipo} ${i.categoria || ''} ${i.marca || ''}`, busqueda) : `${i.nombre} ${i.codigo} ${i.tipo} ${i.categoria || ""} ${i.marca || ""}`
            .toLowerCase()
            .includes(busqueda.toLowerCase())),
      ),
    [busqueda, tipo, farmacia, cocina, catalogo],
  );
  const subtotal = lineas.reduce((t, i) => t + i.precio * i.cantidad, 0),
    rebaja = Math.min(Math.max(Number(descuento) || 0, 0), subtotal),
    total = subtotal - rebaja,
    pagado = pagos.reduce((t, p) => t + Math.max(Number(p.monto) || 0, 0), 0),
    pendiente = Math.max(Math.round((total - pagado) * 100), 0) / 100,
    cambio = Math.max(Math.round((pagado - total) * 100), 0) / 100;
  usePagosAutomaticos(total, pagos, setPagos);
  usePagosAutomaticos(serviciosConsulta.find(servicio => servicio.id === servicioConsultaId)?.precio || 0, pagosConsulta, setPagosConsulta, !guardandoConsulta && !cobroConsultaPendiente);
  const lotesDisponibles = (item: Item): LoteVenta[] => (catalogo.find(actual => actual.id === item.id)?.lotes ?? item.lotes ?? [])
    .filter(lote => String(lote.almacenId) === almacenVentaId);
  const loteSeleccionado = (item: Item): LoteVenta | undefined => {
    const lotes = lotesDisponibles(item);
    return item.loteId !== undefined ? lotes.find(lote => lote.id === item.loteId) : lotes.find(lote => lote.vendible && lote.stock > 0);
  };
  const stockDisponible = (item: Item): number => {
    if (item.tipo === "Servicio") return Infinity;
    const lote = loteSeleccionado(item);
    if (lote) return lote.vendible ? Math.max(0, Math.floor(lote.stock)) : 0;
    if (!farmacia) return Infinity;
    const stock = Number(catalogo.find(actual => actual.id === item.id)?.stock ?? 0);
    return Number.isFinite(stock) ? Math.max(0, Math.floor(stock)) : 0;
  };
  const stockExcedido = lineas.find(linea => linea.cantidad > stockDisponible(linea));
  const lotePendiente = !cocina ? lineas.find(linea => linea.tipo !== "Servicio" && !loteSeleccionado(linea)?.vendible) : undefined;
  const estadoFarmacia = estadoVentaFarmacia({ caja: !!cajaVentaId, almacen: !!almacenVentaId, productos: lineas.length, cliente: !!clienteSeleccionado, pendiente, stockExcedido: stockExcedido?.nombre, lotePendiente: lotePendiente?.nombre, procesando: cobrando || verificandoVenta || cargandoPreventa });
  const continuarFarmacia = () => {
    if (!cajaVentaId) { cajaFarmaciaRef.current?.focus(); return; }
    if (!almacenVentaId) { almacenFarmaciaRef.current?.focus(); return; }
    solicitarCatalogo(); setTipo('Todos'); setCarritoAbierto(false); buscarProductoRef.current?.focus();
  };
  const avisarStock = (item: Item) => {
    const disponible = stockDisponible(item);
    const enCarrito = lineas.find(linea => linea.id === item.id)?.cantidad ?? 0;
    setMensaje(disponible <= 0
      ? `No se puede agregar ${item.nombre}: no hay existencias disponibles en el almacén seleccionado.`
      : `No se puede superar el stock de ${item.nombre}. Disponible: ${disponible} unidad(es). Ya tienes ${enCarrito} en el carrito.`, "advertencia");
  };
  const agregar = (i: Item) => {
    const existente = lineas.find(linea => linea.id === i.id);
    if (existente?.prescripcionId) return setMensaje("La cantidad está definida en la prescripción. No agregues el mismo artículo por separado.", "advertencia");
    const maximo = stockDisponible(existente ?? i);
    if ((existente?.cantidad ?? 0) + 1 > maximo) { avisarStock(existente ?? i); return; }
    setLineas((a) =>
      a.some((x) => x.id === i.id)
        ? a.map((x) => (x.id === i.id ? { ...x, cantidad: Math.min(maximo, x.cantidad + 1) } : x))
        : [...a, { ...i, cantidad: 1 }],
    );
    setBusqueda("");
    setBuscadorAbierto(false);
    setCarritoAbierto(true);
    setMensaje(`${i.nombre} agregado al carrito.`);
  };
  const prepararAgregar = (item: Item) => {
    // Una consulta no es un ítem de venta genérico: requiere una cita asociada.
    // El id procede del catálogo contable y no siempre se llama "consulta".
    const esConsultaMedica =
      item.tipo === "Servicio" &&
      normalizarTexto(item.tipoServicio || "").includes("consulta");
    if (esConsultaMedica) {
      setConsultaParaAgendar(item);
      setServicioConsultaId(item.id);
      setEspecialidadConsulta("");
      setMedicoConsulta("");
      setFechaConsulta("");
      setHoraConsulta("");
      return;
    }
    agregar(item);
  };
  const abrirConsultaExterna = () => {
    solicitarCatalogo();
    const consulta = catalogo.find(
      (item) =>
        item.tipo === "Servicio" &&
        /consulta.*medic|medic.*consulta/.test(normalizarTexto(item.nombre)),
    ) || {
      id: "consulta-externa-demo",
      nombre: "Consulta médica",
      tipo: "Servicio" as Tipo,
      codigo: "SRV-CONS-EXT",
      precio: precioConsulta,
    };
    setConsultaParaAgendar(consulta);
    setServicioConsultaId("");
    setEspecialidadConsulta("");
    setMedicoConsulta("");
    setFechaConsulta("");
    setHoraConsulta("");
  };
  const agendarConsulta = async (accion: "carrito" | "cobrar" = "cobrar") => {
    if (accion === "carrito" && cobroConsultaPendiente) return;
    if (!consultaParaAgendar || !servicioConsultaId || !fechaConsulta || !horaConsulta)
      return setMensaje(
        "Selecciona especialidad, médico, fecha y hora para continuar.",
        "advertencia",
      );
    const servicioConsulta = serviciosConsulta.find((servicio) => servicio.id === servicioConsultaId);
    if (!servicioConsulta) return setMensaje("Selecciona un servicio de consulta disponible.", "advertencia");
    if (accion === "cobrar" && !asignacionUsuario) return setErrorCobroConsulta(asignacionCargada ? "El usuario debe tener una sola caja y almacén asignados. Solicita revisar sus asignaciones." : "Espera mientras se consultan las asignaciones del usuario.");
    const pagosParaConsulta = pagosConsulta.map((pago) => ({ metodo: pago.metodo, monto: pagosConsulta.length === 1 && pago.monto === "" ? servicioConsulta.precio : Number(pago.monto) }));
    const centavos = (valor: number) => Math.round(valor * 100);
    if (accion === "cobrar" && !cobroConsultaPendiente && (pagosParaConsulta.some((pago) => !Number.isFinite(pago.monto) || pago.monto <= 0 || Math.abs(pago.monto * 100 - centavos(pago.monto)) > 0.000001) || pagosParaConsulta.reduce((suma, pago) => suma + centavos(pago.monto), 0) !== centavos(servicioConsulta.precio))) return setErrorCobroConsulta("Los importes deben ser mayores a cero y sumar exactamente el total de la consulta.");
    const ficha = fichasPacientes.find((p) => p.ci === ciPaciente),
      profesional = resolver(medicoConsulta);
    if (!ficha || !profesional)
      return setMensaje(
        "Selecciona un paciente registrado y un médico activo.",
        "advertencia",
      );
    if (!clienteSeleccionado || String(clienteSeleccionado.paciente_id) !== String(ficha.id)) return setMensaje("Selecciona al paciente en la venta antes de agendar la consulta.", "advertencia");
    if (guardandoConsultaRef.current) return;
    guardandoConsultaRef.current = true;
    setGuardandoConsulta(true);
    try {
      let cobro = cobroConsultaPendiente;
      if (!cobro) {
      const r = await apiFetch("/api/citas", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: JSON.stringify({
          paciente_id: ficha.id,
          profesional_id: profesional.id,
          servicio_id: Number(servicioConsulta.id.slice(9)),
          doctor: profesional.nombre,
          especialidad: especialidadConsulta,
          sucursal_id: lugarConsulta.sucursalId, consultorio_id: lugarConsulta.consultorioId,
          fecha: fechaConsulta,
          hora: horaConsulta,
          estado: "por_confirmar",
        }),
      });
      const d = await r.json();
      if (!r.ok)
        throw new Error(
          Object.values(d.errors || {})
            .flat()
            .join(" ") ||
            d.message ||
            "No se pudo agendar la consulta.",
        );
      const citaId = Number(d.data?.id ?? d.id);
      if (!Number.isSafeInteger(citaId) || citaId < 1) throw new Error("La consulta se registro, pero no se recibio su identificador. Revisa las consultas antes de volver a agendar.");
      if (accion === "carrito") {
        setLineas((actuales) => [...actuales, {
          ...servicioConsulta, id: "consulta-" + citaId,
          nombre: servicioConsulta.nombre + " - " + fechaConsulta + " " + horaConsulta,
          cantidad: 1, citaId, servicioIdConsulta: Number(servicioConsulta.id.slice(9)),
          pacienteIdConsulta: String(ficha.id),
        }]);
        setErrorCobroConsulta("");
        setPagosConsulta([pagoNuevo(1)]);
        setMensaje("Consulta agendada y agregada al carrito. Puedes seguir agregando productos y servicios antes de cobrar.", "exito");
        setConsultaParaAgendar(null);
        return;
      }
      cobro = {
        solicitud_id: solicitudVenta.current, cliente_id: clienteSeleccionado.id,
        usar_asignacion_usuario: true, descuento: 0,
        pagos: pagosParaConsulta,
        detalles: [{ servicio_id: Number(servicioConsulta.id.slice(9)), cita_id: citaId, cantidad: 1, precio_unitario: servicioConsulta.precio }],
      };
      setCobroConsultaPendiente(cobro);
      }
      sessionStorage.setItem(claveSolicitudVenta, String(cobro.solicitud_id));
      const respuestaVenta = await apiFetch("/api/v1/recepcion/ventas", { method: "POST", body: JSON.stringify(cobro) });
      const venta = await respuestaVenta.json();
      if (!respuestaVenta.ok || !venta.data) {
        const detalle = Object.values(venta.errors || {}).flat()[0];
        throw new Error(String(detalle || venta.message || "No se pudo registrar el cobro."));
      }
      sessionStorage.removeItem(claveSolicitudVenta);
      solicitudVenta.current = crypto.randomUUID();
      setCobroConsultaPendiente(null);
      setPagosConsulta([pagoNuevo(1)]);
      setErrorCobroConsulta("");
      setRecargaCatalogo((valor) => valor + 1);
      setRevisionHistorial((valor) => valor + 1);
      setMensaje(venta.ordenes_pendientes ? "Cobro registrado. La confirmación está pendiente de sincronización; no repitas el cobro." : `${venta.data.codigo || "Venta"} registrada y consulta confirmada.`, venta.ordenes_pendientes ? "advertencia" : "exito");
      setConsultaParaAgendar(null);
    } catch (e) {
      setErrorCobroConsulta((e as Error).message);
      return;
    } finally {
      guardandoConsultaRef.current = false;
      setGuardandoConsulta(false);
    }
  };
  const agregarEstudioImagen = () => {
    if (!imagenParaAgregar) return;
    const pieza =
      piezaEstudioImagen === "Otra"
        ? otraPiezaImagen.trim()
        : piezaEstudioImagen;
    if (!pieza)
      return setMensaje("Indica la pieza o región del estudio.", "advertencia");
    const linea: Linea = {
      ...imagenParaAgregar,
      id: `${imagenParaAgregar.id}-${tipoEstudioImagen}-${pieza}`,
      nombre: `${tipoEstudioImagen} · ${pieza}`,
      estudioImagen: tipoEstudioImagen,
      piezaImagen: pieza,
      cantidad: 1,
    };
    setLineas((actuales) => {
      const existente = actuales.find((actual) => actual.id === linea.id);
      return existente
        ? actuales.map((actual) =>
            actual.id === linea.id
              ? { ...actual, cantidad: actual.cantidad + 1 }
              : actual,
          )
        : [...actuales, linea];
    });
    setMensaje(`${linea.nombre} agregado al carrito.`);
    setImagenParaAgregar(null);
  };
  const cantidad = (id: string, d: number) => {
    const linea = lineas.find(actual => actual.id === id);
    if (!linea || linea.citaId || linea.prescripcionId) return;
    if (d > 0 && linea.cantidad + d > stockDisponible(linea)) { avisarStock(linea); return; }
    setErrorAviso("");
    setLineas((a) =>
      a
        .map((x) =>
          x.id === id && !x.citaId ? { ...x, cantidad: Math.max(0, d > 0 ? Math.min(stockDisponible(x), x.cantidad + d) : x.cantidad + d) } : x,
        )
        .filter((x) => x.cantidad),
    );
  };
  const escribirCantidad = (id: string, valor: string) => {
    // El teclado numérico y los pegados se normalizan a dígitos; no se admiten
    // signos, decimales ni notación científica para las unidades vendidas.
    if (!/^\d+$/.test(valor)) return;
    const nuevaCantidad = Number(valor);
    if (
      !Number.isSafeInteger(nuevaCantidad) ||
      nuevaCantidad < 1 ||
      nuevaCantidad > 100000
    )
      return;
    const lineaActual = lineas.find(linea => linea.id === id);
    if (lineaActual && nuevaCantidad > stockDisponible(lineaActual)) { avisarStock(lineaActual); return; }
    setErrorAviso("");
    setLineas((actual) =>
      actual.map((linea) =>
        linea.id === id && !linea.citaId && !linea.prescripcionId ? { ...linea, cantidad: nuevaCantidad } : linea,
      ),
    );
  };
  const seleccionarCliente = async (cliente: ClienteVenta) => {
    const version = ++seleccionClienteVersion.current;
    setClienteSeleccionado(null);
    setVentasPaciente([]);
    setConsumoSeleccionado(null);
    if (cliente.paciente_id && cliente.id.startsWith("paciente:")) {
      try {
        const respuesta = await apiFetch(
          `/api/v1/pacientes/${cliente.paciente_id}/cliente-contable`,
          { method: "POST", headers: { Accept: "application/json" } },
        );
        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.data)
          throw new Error(
            resultado.message || "No se pudo vincular el paciente para cobro.",
          );
        cliente = resultado.data;
      } catch (causa) {
        if (version === seleccionClienteVersion.current)
          setErrorCliente((causa as Error).message);
        return;
      }
    }
    if (version !== seleccionClienteVersion.current) return;
    setPreventaActiva(null);
    setClienteSeleccionado(cliente);
    setPaciente(cliente.nombre_razon_social);
    setCiPaciente(cliente.nit_ci || "");
    setDatosFactura({
      nitCi: cliente.nit_ci || "",
      razonSocial: cliente.nombre_razon_social,
      nitCiOriginal: cliente.nit_ci || "",
    });
    setHistorialAbierto(true);
    setBusquedaCliente("");
    setRegistroCliente({ nombre: "", nitCi: "", telefono: "", correo: "" });
    setErrorCliente("");
    setModo("inicio");
  };

  const guardarCliente = async () => {
    if (!registroCliente.nombre.trim()) {
      setErrorCliente("Ingresa el nombre o razón social del cliente.");
      return;
    }

    setGuardandoCliente(true);
    setErrorCliente("");
    try {
      const respuesta = await apiContableFetch("/v1/clientes", {
        method: "POST",
        body: JSON.stringify({
          nombre_razon_social: registroCliente.nombre.trim(),
          nit_ci: registroCliente.nitCi.trim() || null,
          telefono: registroCliente.telefono.trim() || null,
          correo: registroCliente.correo.trim() || null,
        }),
      });
      const resultado = (await respuesta.json()) as {
        data?: ClienteVenta;
        message?: string;
        errors?: Record<string, string[]>;
      };
      if (!respuesta.ok || !resultado.data) {
        const detalle = Object.values(resultado.errors || {}).flat()[0];
        throw new Error(
          detalle || resultado.message || "No se pudo registrar el cliente.",
        );
      }
      seleccionarCliente(resultado.data);
    } catch (error) {
      setErrorCliente(
        error instanceof Error
          ? error.message
          : "No se pudo registrar el cliente.",
      );
    } finally {
      setGuardandoCliente(false);
    }
  };
  const realizarPreVenta = async () => {
    if (lineas.some(linea => linea.prescripcionId)) return setMensaje("Las prescripciones ya están pendientes de pago. Confirma su cobro directamente.", "advertencia");
    if (preventaEnCurso.current || cobrando || cargandoPreventa || !lineas.length) return;
    if (!clienteSeleccionado || !cajaVentaId || !almacenVentaId) return setMensaje("Selecciona el paciente, la caja y el almacen antes de guardar la preventa.", "advertencia");
    if (lotePendiente) return setMensaje(`Selecciona un lote disponible de ${lotePendiente.nombre}.`, "advertencia");
    preventaEnCurso.current = true;
    setCargandoPreventa(true);
    try {
      const respuesta = await apiFetch("/api/v1/recepcion/preventas", { method: "POST", body: JSON.stringify({
        solicitud_id: solicitudPreventa.current,
        cliente_id: clienteSeleccionado.id,
        caja_id: Number(cajaVentaId), almacen_id: Number(almacenVentaId), descuento: rebaja,
        ...(farmacia ? { origen: "farmacia" } : {}),
        ...(preventaActiva ? { preventa_id: preventaActiva.id, preventa_revision: preventaActiva.revision } : {}),
        detalles: lineas.map(linea => ({ ...(linea.tipo === 'Servicio' ? { servicio_id: linea.servicioIdConsulta ?? Number(linea.id.slice(9)) } : { item_id: Number(linea.id.slice(5)), lote_id: loteSeleccionado(linea)?.id }), cantidad: linea.cantidad, precio_unitario: linea.precio, ...(linea.citaId ? { cita_id: linea.citaId } : {}) })),
        pagos: [],
      }) });
      const resultado = await respuesta.json();
      if (!respuesta.ok || !resultado.data) throw new Error(Object.values(resultado.errors || {}).flat()[0] as string || resultado.message || "No se pudo guardar la preventa.");
      solicitudPreventa.current = crypto.randomUUID();
      setPreventaActiva(null);
      setMensaje(`Preventa ${resultado.data.codigo} guardada. Puedes cargarla desde el historial del paciente en cualquier PC.`);
      setRevisionHistorial(valor => valor + 1);
      setLineas([]); setPagos([pagoNuevo(Date.now())]); setDescuento("");
    } catch (causa) { setMensaje(causa instanceof Error ? causa.message : "No se pudo guardar la preventa.", "error"); }
    finally { preventaEnCurso.current = false; setCargandoPreventa(false); }
  };
  const cargarPrescripcion = async (ordenes: PrescripcionConsulta[]) => {
    if (cobrando || cargandoPreventa || !almacenVentaId) {
      setMensaje("Selecciona caja y almacén antes de cargar la prescripción.", "advertencia");
      return;
    }
    const pendientes = ordenes.filter(orden => orden.estado === "No pagado" && !lineas.some(linea => linea.prescripcionId === orden.id));
    if (!pendientes.length) return;
    if (pendientes.some(orden => !orden.item_ref)) {
      setMensaje("Esta prescripción necesita vincularse a un artículo del catálogo antes del cobro. Revisa su configuración.", "advertencia");
      return;
    }
    const pacienteActual = clienteSeleccionado?.paciente_id;
    const versionPaciente = seleccionClienteVersion.current;
    setCargandoPreventa(true);
    try {
      const respuesta = await apiFetch(`/api/catalogo?almacen_id=${encodeURIComponent(almacenVentaId)}&solo_vendibles=1`);
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.message || "No se pudo consultar el catálogo.");
      if (versionPaciente !== seleccionClienteVersion.current || pendientes.some(orden => pacienteActual !== orden.paciente_id)) throw new Error("Selecciona nuevamente al paciente de la prescripción.");
      if (preventaActiva) throw new Error("Hay una preventa cargada. Revisa el carrito antes de continuar.");
      const nuevasLineas = pendientes.map(orden => {
        const item = (resultado.data as (Omit<Item, "tipo"> & { tipo: string })[]).find(item => item.id === orden.item_ref);
        if (!item) throw new Error(`${orden.nombre} no está disponible en el almacén seleccionado.`);
        if (item.precio == null || !Number.isFinite(Number(item.precio)) || Number(item.precio) < 0) throw new Error(`Revisa el precio de ${orden.nombre} antes de cobrar.`);
        if (lineas.some(linea => linea.id === item.id)) throw new Error(`${orden.nombre} ya está en el carrito. Revisa el carrito antes de continuar.`);
        return { ...item, tipo: item.tipo === "servicio" ? "Servicio" : item.tipo === "insumo" ? "Insumo" : "Producto", cantidad: Number(orden.cantidad), prescripcionId: orden.id } as Linea;
      });
      if (new Set(nuevasLineas.map(linea => linea.id)).size !== nuevasLineas.length) throw new Error("Hay estudios vinculados al mismo artículo. Revisa su configuración antes de cobrar.");
      setDetallePrescripciones({ lineas: nuevasLineas, paciente: clienteSeleccionado?.nombre_razon_social ?? "", clienteId: clienteSeleccionado?.id ?? "", version: versionPaciente, cajaId: cajaVentaId, almacenId: almacenVentaId });
    } catch (error) { setMensaje(error instanceof Error ? error.message : "No se pudo cargar la prescripción.", "error"); }
    finally { setCargandoPreventa(false); }
  };
  const cargarPreventa = async (id: string) => {
    if (cargandoPreventa || cobrando) return;
    if (lineas.length && !window.confirm("El carrito actual se reemplazara con la preventa. Continuar?")) return;
    setCargandoPreventa(true);
    try {
      const respuesta = await apiFetch(`/api/v1/recepcion/preventas/${encodeURIComponent(id)}`);
      const resultado = await respuesta.json();
      if (!respuesta.ok || !resultado.data) throw new Error(resultado.message || "No se pudo cargar la preventa.");
      const borrador = resultado.data as { id: string; revision: number; cliente_id: string; caja_id: number; almacen_id: number; descuento: number; detalles: { item_id?: number; servicio_id?: number; cita_id?: number; lote_id?: number; cantidad: number; precio_unitario: number }[] };
      if (borrador.cliente_id !== clienteSeleccionado?.id) throw new Error("Selecciona el paciente de esta preventa.");
      const catalogoRespuesta = await apiFetch(`/api/catalogo?almacen_id=${borrador.almacen_id}&solo_vendibles=1`);
      const catalogoDatos = await catalogoRespuesta.json();
      if (!catalogoRespuesta.ok) throw new Error(catalogoDatos.message || "No se pudo actualizar el stock de la preventa.");
      const nuevasLineas: Linea[] = borrador.detalles.map(detalle => {
        const idItem = detalle.servicio_id ? `servicio-${detalle.servicio_id}` : `item-${detalle.item_id}`;
        const item = (catalogoDatos.data as (Omit<Item, 'tipo'> & { tipo: string })[]).find(item => item.id === idItem);
        if (!item) throw new Error("Un articulo de la preventa ya no esta disponible en el catalogo.");
        return { ...item, loteId: detalle.lote_id, tipo: item.tipo === "servicio" ? "Servicio" : item.tipo === "insumo" ? "Insumo" : "Producto", cantidad: detalle.cantidad, ...(detalle.cita_id ? { citaId: detalle.cita_id, servicioIdConsulta: detalle.servicio_id, pacienteIdConsulta: clienteSeleccionado.paciente_id ?? undefined } : {}) } as Linea;
      });
      setCajaVentaId(String(borrador.caja_id)); setAlmacenVentaId(String(borrador.almacen_id));
      setPreventaActiva({ id: borrador.id, revision: borrador.revision });
      solicitudVenta.current = crypto.randomUUID(); solicitudPreventa.current = crypto.randomUUID();
      setLineas(nuevasLineas); setDescuento(String(borrador.descuento)); setPagos([pagoNuevo(Date.now())]);
      setConsumoSeleccionado(null); setCarritoAbierto(true); solicitarCatalogo();
      setMensaje("Preventa cargada con precios y stock actualizados. Revisa el total antes de cobrar.");
    } catch (causa) { setMensaje(causa instanceof Error ? causa.message : "No se pudo cargar la preventa.", "error"); }
    finally { setCargandoPreventa(false); }
  };
  const cobrar = async () => {
    if (lotePendiente) { setMensaje(`Selecciona un lote disponible de ${lotePendiente.nombre}.`, "advertencia"); return; }
    if (!lineas.length || (!cocina && pendiente > 0) || verificandoVenta || cobrando || cargandoPreventa) return;
    if (stockExcedido) { avisarStock(stockExcedido); return; }
    if (cocina && condicionCocina.aCuenta && !condicionCocina.usuarioId) {
      setMensaje("Selecciona al personal que debe la venta antes de registrarla a cuenta.", "advertencia");
      return;
    }
    if (
      lineas.some(
        (linea) =>
          !((['Producto', 'Insumo'].includes(linea.tipo) && /^item-\d+$/.test(linea.id)) || (linea.tipo === 'Servicio' && (/^servicio-\d+$/.test(linea.id) || (/^consulta-\d+$/.test(linea.id) && Boolean(linea.citaId) && Number.isSafeInteger(linea.servicioIdConsulta) && Number(linea.servicioIdConsulta) > 0)))),
      )
    ) {
      setMensaje(
        "El carrito contiene un artículo de ejemplo o no disponible para la venta.",
        "advertencia",
      );
      return;
    }
    if (!cajaVentaId || !almacenVentaId) {
      setMensaje(
        "Selecciona una caja y un almacén asignados antes de cobrar.",
        "advertencia",
      );
      return;
    }
    if (!clienteSeleccionado && !cocina) {
      setMensaje(
        "Busca o registra un cliente antes de cobrar la venta.",
        "advertencia",
      );
      return;
    }
    if (lineas.some(linea => linea.tipo === 'Servicio') && !clienteSeleccionado?.paciente_id) {
      setMensaje(
        "Selecciona al paciente y verifica su CI antes de cobrar el estudio de imagenología.",
        "advertencia",
      );
      return;
    }
    if (lineas.some((linea) => linea.pacienteIdConsulta && linea.pacienteIdConsulta !== String(clienteSeleccionado?.paciente_id))) {
      setMensaje("La consulta pertenece a otro paciente. Selecciona el paciente correspondiente antes de cobrar.", "advertencia");
      return;
    }
    setCobrando(true);
    setMensaje("");
    try {
      sessionStorage.setItem(claveSolicitudVenta, solicitudVenta.current);
      const respuesta = await apiFetch("/api/v1/recepcion/ventas", {
        method: "POST",
        body: JSON.stringify({
          solicitud_id: solicitudVenta.current,
          ...(farmacia ? { origen: "farmacia" } : {}),
          ...(preventaActiva ? { preventa_id: preventaActiva.id, preventa_revision: preventaActiva.revision } : {}),
          cliente_id: clienteSeleccionado?.id,
          ...(cocina ? { origen: "cocina", a_cuenta: condicionCocina.aCuenta, ...(condicionCocina.aCuenta ? { usuario_deudor_id: condicionCocina.usuarioId } : {}) } : {}),
          caja_id: Number(cajaVentaId),
          almacen_id: Number(almacenVentaId),
          descuento: rebaja,
          pagos: cocina ? (condicionCocina.aCuenta ? [] : [{ metodo: condicionCocina.metodo, monto: total.toFixed(2) }]) : pagos
            .filter((pago) => Number(pago.monto) > 0)
            .map((pago) => ({ metodo: pago.metodo, monto: pago.monto })),
          detalles: lineas.map((linea) => ({
            ...(linea.prescripcionId ? { prescripcion_id: linea.prescripcionId } : {}),
            ...(linea.tipo === 'Servicio' ? { servicio_id: linea.servicioIdConsulta ?? Number(linea.id.slice(9)) } : { item_id: Number(linea.id.slice(5)), lote_id: loteSeleccionado(linea)?.id }),
            cantidad: linea.cantidad,
            ...(linea.citaId ? { cita_id: linea.citaId } : {}),
            precio_unitario: linea.precio,
          })),
        }),
      });
      const resultado = (await respuesta.json()) as {
        data?: { codigo?: string };
        ordenes_pendientes?: boolean;
        message?: string;
        errors?: Record<string, string[]>;
      };
      if (!respuesta.ok || !resultado.data) {
        const detalle = Object.values(resultado.errors || {}).flat()[0];
        throw new Error(
          detalle || resultado.message || "No se pudo registrar la venta.",
        );
      }

      setMensaje(
        cocina && condicionCocina.aCuenta ? `${resultado.data.codigo || "Venta"} registrada a cuenta de ${condicionCocina.nombre}. Deuda: ${dinero(total)}.` : resultado.ordenes_pendientes ? `${resultado.data.codigo || 'Venta'} cobrada. La sincronizacion clinica esta pendiente; no repitas el cobro.` : `${resultado.data.codigo || "Venta"} registrada correctamente.`,
        resultado.ordenes_pendientes ? 'advertencia' : 'exito',
      );
      sessionStorage.removeItem(claveSolicitudVenta);
      solicitudVenta.current = crypto.randomUUID();
      setPreventaActiva(null);
      setRecargaCatalogo((valor) => valor + 1);
      setRevisionHistorial((valor) => valor + 1);
      if (cocina) setCondicionCocina(condicionCocinaInicial);
      setLineas([]);
      setPagos([pagoNuevo(Date.now())]);
      setDescuento("");
    } catch (error) {
      if (farmacia && error instanceof Error && /stock|existencias|vencid/i.test(error.message)) setRecargaCatalogo(valor => valor + 1);
      setMensaje(
        error instanceof Error
          ? error.message
          : "No se pudo registrar la venta.",
        "error",
      );
    } finally {
      setCobrando(false);
    }
  };
  const replegarSidebarAlOperar = () => {
    if (!farmacia && !cocina)
      window.dispatchEvent(new Event("clinico:replegar-sidebar"));
  };
  const detalleConsumoSeleccionado = consumoSeleccionado?.datos ?? null;
  return (
    <section
      className={`punto-pos ${farmacia || cocina ? "punto-pos-farmacia" : "caja-profesional"} ${farmacia ? 'farmacia-punto-venta' : ''}`}
      onClickCapture={(evento) => {
        if ((evento.target as HTMLElement).closest("button"))
          replegarSidebarAlOperar();
      }}
    >
      <dialog ref={detallePrescripcionesRef} className="detalle-prescripciones" aria-labelledby="detalle-prescripciones-titulo" onClose={() => setDetallePrescripciones(null)} onClick={evento => { if (evento.target === evento.currentTarget) setDetallePrescripciones(null); }}>
        {detallePrescripciones && <>
          <header><div><h2 id="detalle-prescripciones-titulo">Detalle de estudios para cobrar</h2><p>{detallePrescripciones.paciente}</p></div><button type="button" aria-label="Cerrar detalle" onClick={() => setDetallePrescripciones(null)}>×</button></header>
          <div className="detalle-prescripciones-tabla"><table><caption>Estudios prescritos pendientes de pago</caption><thead><tr><th>Estudio</th><th>Cantidad</th><th>Precio unitario</th><th>Subtotal</th></tr></thead><tbody>{detallePrescripciones.lineas.map(linea => <tr key={linea.prescripcionId}><td>{linea.nombre}</td><td>{linea.cantidad}</td><td>{dinero(Number(linea.precio))}</td><td>{dinero(Math.round(Number(linea.precio) * 100) * linea.cantidad / 100)}</td></tr>)}</tbody></table></div>
          <div className="detalle-prescripciones-total"><span>Total de estos estudios</span><strong>{dinero(detallePrescripciones.lineas.reduce((total, linea) => total + Math.round(Number(linea.precio) * 100) * linea.cantidad, 0) / 100)}</strong></div>
          <p className="detalle-prescripciones-aviso">Continuarán pendientes de pago hasta confirmar el cobro en caja.{lineas.length > 0 && " Se agregarán a los artículos que ya están en el carrito."}</p>
          <footer><button type="button" onClick={() => setDetallePrescripciones(null)}>Cancelar</button><button type="button" className="detalle-prescripciones-continuar" onClick={() => {
            if (detallePrescripciones.version !== seleccionClienteVersion.current || detallePrescripciones.clienteId !== clienteSeleccionado?.id || detallePrescripciones.cajaId !== cajaVentaId || detallePrescripciones.almacenId !== almacenVentaId || preventaActiva || cobrando) {
              setDetallePrescripciones(null); setMensaje("Cambió el paciente, la caja o el almacén. Vuelve a cargar los estudios.", "advertencia"); return;
            }
            if (detallePrescripciones.lineas.some(nueva => lineas.some(actual => actual.id === nueva.id))) {
              setDetallePrescripciones(null); setMensaje("Un estudio ya está en el carrito. Revisa el detalle antes de continuar.", "advertencia"); return;
            }
            setLineas(actual => [...actual, ...detallePrescripciones.lineas]);
            solicitudVenta.current = crypto.randomUUID(); setCarritoAbierto(true); setDetallePrescripciones(null);
            setMensaje("Estudios cargados. Revisa el pago y pulsa Confirmar cobro para finalizar.");
          }}>Continuar al cobro</button></footer>
        </>}
      </dialog>
      {consumoSeleccionado && detalleConsumoSeleccionado && (
        <div
          className="punto-detalle-consumo-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget)
              setConsumoSeleccionado(null);
          }}
        >
          <section
            className={`punto-detalle-consumo estado-${consumoSeleccionado.estado.toLowerCase().replace(" ", "-")}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="detalle-consumo-titulo"
          >
            {consumoSeleccionado.estado === "Pre venta" && <button type="button" className="punto-preventa" disabled={cargandoPreventa || cobrando} onClick={() => void cargarPreventa(consumoSeleccionado.id)}>{cargandoPreventa ? "Cargando..." : "Cargar preventa al carrito"}</button>}
            <header className="punto-detalle-consumo-cabecera">
              <div>
                <span>DETALLE DE CONSUMO</span>
                <h3 id="detalle-consumo-titulo">N.º {consumoSeleccionado.n}</h3>
                <small>
                  {paciente || "Paciente no identificado"} · HC-
                  {ciPaciente || "004821"}
                </small>
              </div>
              <div className="punto-detalle-consumo-importe">
                <span
                  className={`estado-${consumoSeleccionado.estado.toLowerCase().replace(" ", "-")}`}
                >
                  {consumoSeleccionado.estado}
                </span>
                <strong>Bs. {consumoSeleccionado.total}</strong>
              </div>
              <button
                type="button"
                aria-label="Cerrar detalle"
                onClick={() => setConsumoSeleccionado(null)}
              >
                <Icon name="close" size={19} />
              </button>
            </header>
            <div className="punto-detalle-consumo-resumen">
              <span>
                <b>Fecha</b>
                {consumoSeleccionado.fecha}
              </span>
              <span>
                <b>Sucursal</b>
                {detalleConsumoSeleccionado.sucursal}
              </span>
              <span>
                <b>Caja</b>
                {detalleConsumoSeleccionado.caja}
              </span>
              <span>
                <b>Cobró</b>
                {detalleConsumoSeleccionado.cajero}
              </span>
            </div>
            <section
              className="punto-detalle-consumo-items"
              aria-label="Ítems del consumo"
            >
              <div className="punto-detalle-consumo-titulo">
                <span>CONSUMO REGISTRADO</span>
                <small>{consumoSeleccionado.detalle}</small>
              </div>
              <div className="punto-detalle-consumo-tabla">
                <div className="punto-detalle-consumo-tabla-cabecera">
                  <span>Ítem</span>
                  <span>Cant.</span>
                  <span>P. unit.</span>
                  <span>Total</span>
                </div>
                {detalleConsumoSeleccionado.items.map((item, indice) => (
                  <div
                    className="punto-detalle-consumo-tabla-fila"
                    key={`${item.concepto}-${indice}`}
                  >
                    <strong>{item.concepto}</strong>
                    <span>{item.cantidad}</span>
                    <span>Bs. {item.unitario}</span>
                    <b>Bs. {item.total}</b>
                  </div>
                ))}
              </div>
            </section>
            <section className="punto-detalle-consumo-pago">
              <div>
                <span>Total a pagar</span>
                <strong>Bs. {consumoSeleccionado.total}</strong>
              </div>
              <div>
                <span>Total pagado</span>
                <strong>
                  {detalleConsumoSeleccionado.pagado === "No registrado"
                    ? "No registrado"
                    : `Bs. ${detalleConsumoSeleccionado.pagado}`}
                </strong>
              </div>
              <div className="punto-detalle-consumo-metodos">
                <span>
                  Método{detalleConsumoSeleccionado.pagos.length > 1 ? "s" : ""}{" "}
                  de pago
                </span>
                {detalleConsumoSeleccionado.pagos.map((metodo, indice) => (
                  <b key={indice}>{metodo}</b>
                ))}
              </div>
            </section>
            <footer>
              <button
                type="button"
                onClick={() => setConsumoSeleccionado(null)}
              >
                Cerrar
              </button>
            </footer>
          </section>
        </div>
      )}
      {consultaParaAgendar && (
        <div
          className="punto-imagen-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget && !guardandoConsulta && !cobroConsultaPendiente)
              setConsultaParaAgendar(null);
          }}
        >
          <div className="punto-consulta-distribucion">
          <form
            className="punto-imagen-modal punto-consulta-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Agendar consulta ambulatoria"
            onSubmit={(evento) => {
              evento.preventDefault();
              agendarConsulta();
            }}
          >
            <header>
              <div>
                <span>CONSULTA AMBULATORIA</span>
                <h3><span className="consulta-modal-emblema" aria-hidden="true"><Icon name="calendar" size={23} /></span>Agendar consulta</h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                disabled={guardandoConsulta || Boolean(cobroConsultaPendiente)}
                onClick={() => setConsultaParaAgendar(null)}
              >
                ×
              </button>
            </header>
            <div className="consulta-modal-scroll" role="region" aria-label="Datos y cobro de la consulta" tabIndex={0}>
            <fieldset className="punto-consulta-campos" disabled={guardandoConsulta || Boolean(cobroConsultaPendiente)}>
            <h4><Icon name="userMedical" size={18} />Datos de la consulta</h4>
            <label className="punto-consulta-ancho">
              Paciente registrado
              <BuscadorConsulta etiqueta="Paciente registrado"
                valor={pacientesRegistrados.find((ficha) => ficha.ci === ciPaciente) ? `${pacientesRegistrados.find((ficha) => ficha.ci === ciPaciente)?.nombre} · CI ${ciPaciente}` : ""}
                opciones={pacientesRegistrados.map((ficha) => ({ id: String(ficha.id), nombre: `${ficha.nombre} · CI ${ficha.ci}` }))}
                limpiar={() => { seleccionClienteVersion.current++; setClienteSeleccionado(null); setCiPaciente(""); }}
                seleccionar={(id) => {
                  const ficha = fichasPacientes.find(
                    (actual) => String(actual.id) === id,
                  );
                  if (!ficha) return;
                  setPaciente(nombrePacienteClinico(ficha));
                  setCiPaciente(ficha.ci);
                  void seleccionarCliente({
                    id: `paciente:${ficha.id}`,
                    paciente_id: ficha.id,
                    nit_ci: ficha.ci,
                    nombre_razon_social: nombrePacienteClinico(ficha),
                    telefono: ficha.telefono || null,
                    correo: null,
                  });
                }} />
            </label>
            <small className="punto-consulta-ayuda">
              Solo se muestran pacientes registrados en el sistema.
            </small>
            {errorProfesionales && <p role="alert">{errorProfesionales}</p>}
            <label className="consulta-servicio-campo">
              Servicio de consulta
              <BuscadorConsulta etiqueta="Servicio de consulta" valor={serviciosConsulta.find((servicio) => servicio.id === servicioConsultaId) ? `${serviciosConsulta.find((servicio) => servicio.id === servicioConsultaId)?.nombre} - ${dinero(serviciosConsulta.find((servicio) => servicio.id === servicioConsultaId)?.precio || 0)}` : ""} opciones={serviciosConsulta.map((servicio) => ({ id: servicio.id, nombre: `${servicio.nombre} - ${dinero(servicio.precio)}` }))} seleccionar={setServicioConsultaId} limpiar={() => setServicioConsultaId("")} />
            </label>
            <label>
              Especialidad
              <BuscadorConsulta etiqueta="Especialidad" valor={especialidadConsulta} opciones={Object.keys(medicosPorEspecialidad).map((especialidad) => ({ id: especialidad, nombre: especialidad }))}
                limpiar={() => { setEspecialidadConsulta(""); setMedicoConsulta(""); }}
                seleccionar={(especialidad) => {
                  setEspecialidadConsulta(especialidad);
                  setMedicoConsulta("");
                }} />
            </label>
            <label>
              Médico
              <BuscadorConsulta key={especialidadConsulta} etiqueta="Médico" valor={medicos.find((profesional) => profesional.id === medicoConsulta)?.nombre || ""} opciones={(medicosPorEspecialidad[especialidadConsulta] || []).map((id) => ({ id, nombre: medicos.find((profesional) => profesional.id === id)?.nombre || "" }))} seleccionar={setMedicoConsulta} limpiar={() => setMedicoConsulta("")} deshabilitado={!especialidadConsulta} />
            </label>
            {!cargandoCatalogo && serviciosConsulta.length === 0 && <small className="punto-consulta-ayuda">No hay servicios activos de tipo consulta registrados en el contable.</small>}
            <button type="button" className="punto-consulta-abrir-calendario" aria-haspopup="dialog" onClick={() => setCalendarioConsultaAbierto(true)}>
              <span><strong>Fecha y hora</strong><br />{fechaConsulta && horaConsulta ? `${fechaConsulta.split("-").reverse().join("/")} · ${horaConsulta}` : "Seleccionar en el calendario"}</span>
              <span className="consulta-modal-calendario-accion"><Icon name="calendar" size={17} /> Abrir calendario</span>
            </button>
            {calendarioConsultaAbierto && <SelectorHorarioConsulta
              valor={{ fecha: fechaConsulta, hora: horaConsulta, medico: medicoConsulta, especialidad: especialidadConsulta, ...lugarConsulta }}
              medicos={medicos}
              onCerrar={() => setCalendarioConsultaAbierto(false)}
              onConfirmar={seleccion => { setLugarConsulta(seleccion); setFechaConsulta(seleccion.fecha); setHoraConsulta(seleccion.hora); setMedicoConsulta(seleccion.medico); setEspecialidadConsulta(seleccion.especialidad); setCalendarioConsultaAbierto(false); }}
            />}
            {lugarConsulta.consultorio && <small className="punto-consulta-ayuda">{lugarConsulta.sucursal} · {lugarConsulta.consultorio}</small>}
            <h4 className="consulta-modal-seccion-cobro"><Icon name="asset" size={18} />Datos del cobro</h4>
            <div className="punto-consulta-pagos">
              {pagosConsulta.map((pago, indice) => (
                <div className="punto-consulta-pago" key={pago.id}>
                  <div className="punto-consulta-pago-cabecera"><strong>Pago {indice + 1}</strong>{pagosConsulta.length > 1 && <button type="button" aria-label={`Quitar pago ${indice + 1}`} onClick={() => setPagosConsulta((actuales) => actuales.filter((actual) => actual.id !== pago.id))}>Quitar</button>}</div>
                  <label>Método de pago
                    <select value={pago.metodo} onChange={(evento) => setPagosConsulta((actuales) => actuales.map((actual) => actual.id === pago.id ? { ...actual, metodo: evento.target.value } : actual))}>
                      <option>Efectivo</option><option>QR</option><option>Tarjeta</option><option>Transferencia</option>
                    </select>
                  </label>
                  <label>Monto (Bs)
                    <input type="number" min="0.01" step="0.01" value={pago.monto} placeholder={pagosConsulta.length === 1 ? String(serviciosConsulta.find((servicio) => servicio.id === servicioConsultaId)?.precio || "0.00") : "0.00"} onChange={(evento) => setPagosConsulta((actuales) => actuales.map((actual) => actual.id === pago.id ? { ...actual, monto: evento.target.value } : actual))} />
                  </label>
                </div>
              ))}
              {pagosConsulta.length < 10 && <button type="button" className="punto-consulta-agregar-pago" onClick={() => setPagosConsulta((actuales) => [...actuales, { ...pagoNuevo(Date.now()), metodo: "QR" }])}><span aria-hidden="true">+</span> Añadir otro método de pago</button>}
            </div>
            <div className="punto-consulta-total"><div><span>Total a cobrar</span><small>Importe del servicio seleccionado</small></div><strong>{dinero(serviciosConsulta.find((servicio) => servicio.id === servicioConsultaId)?.precio || 0)}</strong></div>
            </fieldset>
            </div>
            {errorCobroConsulta && <p role="alert">{errorCobroConsulta}{cobroConsultaPendiente && " La cita ya fue registrada. Reintenta el mismo cobro sin volver a agendar."}</p>}
            <footer>
              <button
                type="button"
                disabled={guardandoConsulta || Boolean(cobroConsultaPendiente)}
                className="consulta-cancelar"
                onClick={() => setConsultaParaAgendar(null)}
              >
                Cancelar
              </button>
              <button className="consulta-agendar" type="button" disabled={guardandoConsulta || Boolean(cobroConsultaPendiente)} onClick={() => agendarConsulta("carrito")} title="Agendar y agregar al carrito para pagar al finalizar">Agendar</button>
              <button className="punto-imagen-primario" type="submit" disabled={guardandoConsulta}>
                <Icon name="check" size={16} /> {guardandoConsulta ? "Procesando..." : cobroConsultaPendiente ? "Reintentar cobro" : "Agendar y cobrar"}
              </button>
            </footer>
          </form>
          </div>
        </div>
      )}
      {imagenParaAgregar && (
        <div
          className="punto-imagen-fondo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget)
              setImagenParaAgregar(null);
          }}
        >
          <form
            className="punto-imagen-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Detalle del estudio de imagenología"
            onSubmit={(evento) => {
              evento.preventDefault();
              agregarEstudioImagen();
            }}
          >
            <header>
              <div>
                <span>IMAGENOLOGÍA</span>
                <h3>Detalle del estudio</h3>
                <small>
                  Define la modalidad y la pieza antes de agregarla al cobro.
                </small>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setImagenParaAgregar(null)}
              >
                ×
              </button>
            </header>
            <label>
              Tipo de estudio
              <select
                value={tipoEstudioImagen}
                onChange={(evento) => setTipoEstudioImagen(evento.target.value)}
              >
                <option>Rayos X</option>
                <option>Tomografía</option>
                <option>Ecocardiograma</option>
                <option>Otro estudio de imagen</option>
              </select>
            </label>
            <label>
              Pieza o región
              <select
                value={piezaEstudioImagen}
                onChange={(evento) =>
                  setPiezaEstudioImagen(evento.target.value)
                }
              >
                <option>Tórax</option>
                <option>Brazo</option>
                <option>Antebrazo</option>
                <option>Mano</option>
                <option>Pierna</option>
                <option>Rodilla</option>
                <option>Pie</option>
                <option>Craneo</option>
                <option>Abdomen</option>
                <option>Columna</option>
                <option>Pelvis</option>
                <option>Otra</option>
              </select>
            </label>
            {piezaEstudioImagen === "Otra" && (
              <label>
                Especifica la pieza
                <input
                  required
                  autoFocus
                  value={otraPiezaImagen}
                  onChange={(evento) => setOtraPiezaImagen(evento.target.value)}
                  placeholder="Ej. hombro izquierdo"
                />
              </label>
            )}
            <footer>
              <button type="button" onClick={() => setImagenParaAgregar(null)}>
                Cancelar
              </button>
              <button className="punto-imagen-primario" type="submit">
                <Icon name="plus" size={16} /> Agregar al cobro ·{" "}
                {dinero(imagenParaAgregar.precio)}
              </button>
            </footer>
          </form>
        </div>
      )}
      {mostrandoLaboratorio && (
        <SolicitudLaboratorioRecepcion
          onVentaRegistrada={() => { setRevisionHistorial(n => n + 1); setRecargaCatalogo(n => n + 1); }}
          paciente={
            paciente && ciPaciente
              ? {
                  id: fichasPacientes.find((p) => p.ci === ciPaciente)?.id,
                  nombre: paciente,
                  ci: ciPaciente,
                }
              : null
          }
          pacientes={pacientesRegistrados}
          onSeleccionar={(p) => {
            setPaciente(p.nombre);
            setCiPaciente(p.ci);
            setHistorialAbierto(true);
            setModo("inicio");
          }}
          onCerrar={() => setMostrandoLaboratorio(false)}
        />
      )}
      {mostrandoInternacion && (
        <InternacionModal
          pacienteInicial={
            paciente && ciPaciente ? { nombre: paciente, ci: ciPaciente } : null
          }
          onRegistrada={(registro) =>
            setMensaje(`Preinternación registrada para ${registro.paciente}.`)
          }
          onCerrar={() => setMostrandoInternacion(false)}
        />
      )}
      {mostrandoNuevoPaciente && (
        <ModalRegistroPaciente
          onCerrar={() => setMostrandoNuevoPaciente(false)}
          onRegistrado={(p) => {
            setPaciente(nombrePacienteClinico(p));
            setCiPaciente(p.ci);
            if (registroPacienteParaCobro)
              void seleccionarCliente({
                id: "paciente:" + p.id,
                paciente_id: p.id,
                nombre_razon_social: nombrePacienteClinico(p),
                nit_ci: p.ci,
                telefono: p.telefono || null,
                correo: null,
              });
            setMensaje("Paciente registrado en la ficha clínica compartida.");
          }}
        />
      )}
      {mostrandoCotizacion && (
        <div
          className="punto-cotizacion-fondo"
          role="presentation"
          onClick={() => setMostrandoCotizacion(false)}
        >
          <section
            className="punto-cotizacion-modal punto-documentos-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Documentos y consentimientos"
            onClick={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <small>GESTIÓN DOCUMENTAL</small>
                <h2>Documentos y consentimientos</h2>
                <p>
                  Completa los datos una sola vez y reutilízalos en todos los
                  documentos.
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar documentos"
                onClick={() => setMostrandoCotizacion(false)}
              >
                ×
              </button>
            </header>
            <section className="documentos-lista">
              <div>
                <h3>Documentos disponibles</h3>
                <span>Selecciona los documentos que deseas preparar</span>
              </div>
              <label>
                <input type="checkbox" defaultChecked /> Consentimiento
                informado
              </label>
              <label>
                <input type="checkbox" /> Autorización de procedimiento
              </label>
              <label>
                <input type="checkbox" /> Ficha de datos del paciente
              </label>
              <label>
                <input type="checkbox" /> Documento personalizado
              </label>
            </section>
            {lineas.length ? (
              <div className="punto-cotizacion-lineas">
                {lineas.map((linea) => (
                  <div key={linea.id}>
                    <span>
                      {linea.cantidad} × {linea.nombre}
                    </span>
                    <strong>{dinero(linea.cantidad * linea.precio)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <p>Agrega productos o servicios al carrito para cotizar.</p>
            )}
            <footer>
              <button
                type="button"
                className="documentos-cancelar"
                onClick={() => setMostrandoCotizacion(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMensaje(
                    "Datos preparados para los documentos seleccionados.",
                  );
                  setMostrandoCotizacion(false);
                }}
              >
                Preparar documentos
              </button>
            </footer>
          </section>
        </div>
      )}
      <div className="punto-pos-superior">
        {navegacion}
        <header className="punto-pos-cabecera punto-pos-contexto">
          <div className="punto-contexto">
            <label>
              <span>Caja y sucursal</span>
              <select
                value={cajaVentaId}
                ref={cajaFarmaciaRef}
                onChange={(evento) => {
                  const id = evento.target.value;
                  const caja = cajasVenta.find(
                    (actual) => String(actual.id) === id,
                  );
                  setCajaVentaId(id);
                  setAlmacenVentaId(
                    caja?.almacenes.length === 1
                      ? String(caja.almacenes[0].id)
                      : "",
                  );
                }}
              >
                <option value="">Selecciona una caja</option>
                {cajasVenta.map((caja) => (
                  <option key={caja.id} value={caja.id}>
                    {caja.sucursal} · {caja.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Almacén</span>
              <select
                value={almacenVentaId}
                ref={almacenFarmaciaRef}
                onChange={(evento) => setAlmacenVentaId(evento.target.value)}
                disabled={!cajaVenta}
              >
                <option value="">Selecciona un almacén</option>
                {cajaVenta?.almacenes.map((almacen) => (
                  <option key={almacen.id} value={almacen.id}>
                    {almacen.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>
      </div>
      {farmacia && <div className={`farmacia-guia-venta ${estadoFarmacia.paso === 'listo' ? 'lista' : ''}`} role="status"><span className="farmacia-guia-icono" aria-hidden="true"><Icon name={estadoFarmacia.paso === 'listo' ? 'check' : 'pill'} size={19} /></span><div><strong>{!cajaVentaId || !almacenVentaId ? 'Prepara tu punto de venta' : 'Venta de farmacia'}</strong><span>{estadoFarmacia.mensaje}</span></div><span className="farmacia-guia-pasos"><span className={cajaVentaId && almacenVentaId ? 'completo' : ''}>1. Caja y almacén</span><span className={lineas.length ? 'completo' : ''}>2. Productos</span><span className={clienteSeleccionado ? 'completo' : ''}>3. Paciente</span></span></div>}
      <div
        className={`punto-pos-layout ${paciente ? (historialAbierto ? "con-historial" : "historial-plegado") : ""}`}
      >
        {paciente && (
          <aside className="punto-historial-paciente historial-consumo-panel" aria-label="Historial de consumo del paciente">
            <button
              className="punto-historial-control"
              type="button"
              aria-expanded={historialAbierto}
              aria-label={
                historialAbierto
                  ? "Ocultar historial del paciente"
                  : "Mostrar historial del paciente"
              }
              title={
                historialAbierto ? "Ocultar historial" : "Mostrar historial"
              }
              onClick={() => setHistorialAbierto((abierto) => !abierto)}
            >
              <Icon
                name={historialAbierto ? "chevronLeft" : "chevronRight"}
                size={16}
              />
              {historialAbierto && <><span>Historial de consumo</span><small>Ocultar</small></>}
            </button>
            {historialAbierto && (
              <div className="punto-historial-contenido punto-historial-nuevo">
                <header>
                  <span className="historial-consumo-avatar" aria-hidden="true"><Icon name="patient" size={23} /></span>
                  <div>
                    <h3>{paciente}</h3>
                    {ciPaciente && <span className="historial-consumo-documento"><Icon name="userCheck" size={13} /> CI {ciPaciente}</span>}
                  </div>
                </header>
                <label className="historial-consumo-filtro">
                <select
                  value={filtroHistorial}
                  onChange={(e) => setFiltroHistorial(e.target.value)}
                  aria-label="Filtrar cuentas históricas"
                >
                  <option>Todos</option>
                  <option>Pagado</option>
                  <option>No pagado</option>
                  <option>Anulado</option>
                  <option>Pre venta</option>
                </select>
                </label>
                <div className="punto-historial-lista">
                  {gruposPrescripciones.filter(grupo => (filtroHistorial === "Todos" || filtroHistorial === grupo.ordenes[0].estado) && !farmacia).map(grupo => {
                    const orden = grupo.ordenes[0];
                    const estudios = orden.tipo === "Laboratorio" || orden.tipo === "Imagenología";
                    const consultandoPrecios = !catalogoSolicitado || cargandoCatalogo;
                    const precios = grupo.ordenes.map(estudio => {
                      const item = catalogo.find(item => item.id === estudio.item_ref);
                      return item && item.precioDisponible !== false && Number.isFinite(item.precio) && item.precio >= 0 ? Math.round(item.precio * 100) : null;
                    });
                    const totalGrupo = precios.every(precio => precio !== null) ? precios.reduce<number>((total, precio, indice) => total + precio! * Number(grupo.ordenes[indice].cantidad), 0) / 100 : null;
                    return (
                    <article key={grupo.id} className={`historial-prescripcion estado-${orden.estado.toLowerCase().replace(" ", "-")}`}>
                      <div className="historial-prescripcion-cabecera">
                        <div><small>{orden.tipo === "Laboratorio" ? "Laboratorios" : orden.tipo}</small><strong>{estudios ? `${grupo.ordenes.length} estudio${grupo.ordenes.length === 1 ? " solicitado" : "s solicitados"}` : orden.nombre}</strong></div>
                        <span className="punto-historial-estado">{orden.estado}</span>
                      </div>
                      {estudios && <ul className="historial-prescripcion-estudios">{grupo.ordenes.map((estudio, indice) => <li key={estudio.id}><span>{estudio.nombre}{Number(estudio.cantidad) > 1 && <small> × {estudio.cantidad}</small>}</span>{orden.estado === "No pagado" && <span className="historial-prescripcion-precio">{consultandoPrecios ? "…" : precios[indice] !== null ? dinero(precios[indice]! * Number(estudio.cantidad) / 100) : "Sin precio"}</span>}</li>)}</ul>}
                      <div className="historial-prescripcion-datos">
                        <span>Consulta externa</span>
                        <span><b>Médico:</b> {orden.doctor}</span>
                        {!estudios && <span><b>Cantidad:</b> {orden.cantidad}</span>}
                      </div>
                      <footer className="historial-prescripcion-pie">
                        {orden.estado === "No pagado" && <div className="historial-prescripcion-total"><span>Total a pagar</span><strong>{consultandoPrecios ? "Consultando…" : totalGrupo !== null ? dinero(totalGrupo) : "Precio no disponible"}</strong></div>}
                        <small>{new Date(orden.created_at.replace(" ", "T")).toLocaleDateString("es-BO")}</small>
                        {orden.estado === "No pagado" && <button type="button" disabled={cobrando || cargandoPreventa || grupo.ordenes.every(orden => lineas.some(linea => linea.prescripcionId === orden.id))} onClick={() => void cargarPrescripcion(grupo.ordenes)}>Cobrar</button>}
                      </footer>
                    </article>
                  );})}
                  {cargandoHistorial && (
                    <div className="historial-consumo-mensaje" role="status"><span className="historial-consumo-mensaje-icono"><Icon name="refresh" size={22} /></span><strong>Consultando historial</strong><p>Cargando las ventas del paciente…</p></div>
                  )}
                  {errorHistorial && (
                    <p role="alert">
                      {errorHistorial}{" "}
                      <button
                        type="button"
                        onClick={() =>
                          setRevisionHistorial((valor) => valor + 1)
                        }
                      >
                        Reintentar
                      </button>
                    </p>
                  )}
                  {!cargandoHistorial &&
                    !errorHistorial &&
                    !clienteSeleccionado?.paciente_id && (
                      <div className="historial-consumo-mensaje">
                        <span className="historial-consumo-mensaje-icono"><Icon name="fileText" size={24} /></span>
                        <strong>Historial aún no disponible</strong>
                        <p>Selecciona un paciente registrado para consultar sus ventas y pagos.</p>
                      </div>
                    )}
                  {!cargandoHistorial &&
                    !errorHistorial &&
                    clienteSeleccionado?.paciente_id &&
                    !gruposPrescripciones.some(grupo => (filtroHistorial === "Todos" || filtroHistorial === grupo.ordenes[0].estado) && !farmacia) &&
                    !historialPaciente.some(
                      (c) =>
                        filtroHistorial === "Todos" ||
                        c.estado === filtroHistorial,
                    ) && <div className="historial-consumo-mensaje"><span className="historial-consumo-mensaje-icono"><Icon name="fileText" size={24} /></span><strong>{filtroHistorial === "Todos" ? "Sin ventas registradas" : "Sin ventas en este estado"}</strong><p>{filtroHistorial === "Todos" ? "Las ventas del paciente aparecerán aquí cuando se registren." : "Prueba seleccionando otro estado para consultar el historial."}</p></div>}
                  {historialPaciente
                    .filter(
                      (c) =>
                        filtroHistorial === "Todos" ||
                        c.estado === filtroHistorial,
                    )
                    .map((c) => (
                      <article
                        key={c.id}
                        className={`estado-${c.estado.toLowerCase().replace(" ", "-")}`}
                        role="button"
                        tabIndex={0}
                        aria-label={`Ver detalle del consumo ${c.n}`}
                        onClick={() => setConsumoSeleccionado(c)}
                        onKeyDown={(evento) => {
                          if (evento.key === "Enter" || evento.key === " ") {
                            evento.preventDefault();
                            setConsumoSeleccionado(c);
                          }
                        }}
                      >
                        <div>
                          <strong>N.º {c.n}</strong>
                          <small>{c.datos.sucursal}</small>
                        </div>
                        <span className="punto-historial-estado">
                          {c.estado}
                        </span>
                        <p>
                          <Icon name="chevronRight" size={14} /> Cajero/a:{" "}
                          {c.datos.cajero}
                          <br />
                          <em>{c.detalle}</em>
                        </p>
                        <footer>
                          <small>{c.fecha}</small>
                          <b>Bs. {c.total}</b>
                        </footer>
                      </article>
                    ))}
                </div>
              </div>
            )}
          </aside>
        )}
        <section
          className={`punto-catalogo ${carritoAbierto ? "vista-carrito" : ""}`}
        >
          {cargandoCatalogo && <p role="status">Cargando catálogo…</p>}
          <div className="punto-busquedas" onBlur={evento => { if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) setBuscadorAbierto(false); }}>
            <div className="punto-buscador-sugerencias">
            <label>
              <Icon name="search" size={17} />
              <input
                ref={buscarProductoRef}
                value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setBuscadorAbierto(true); }}
                onFocus={() => { solicitarCatalogo(); setBuscadorAbierto(true); }}
                onKeyDown={evento => {
                  if (evento.key === "Escape") setBuscadorAbierto(false);
                  if (evento.key === "ArrowDown" && buscadorAbierto && busqueda.trim()) {
                    const opcion = evento.currentTarget.closest(".punto-buscador-sugerencias")?.querySelector<HTMLButtonElement>('[role="option"]');
                    if (opcion) { evento.preventDefault(); opcion.focus(); }
                    return;
                  }
                  if (evento.key !== "Enter" || evento.nativeEvent.isComposing || evento.repeat) return;
                  evento.preventDefault();
                  const codigo = busqueda.trim();
                  if (!codigo) return;
                  const coincidencias = catalogo.filter(item => item.codigo === codigo && (!farmacia || item.tipo === "Producto" || item.tipo === "Insumo"));
                  if (coincidencias.length === 1) {
                    prepararAgregar(coincidencias[0]);
                  } else {
                    setBuscadorAbierto(true);
                    setMensaje(cargandoCatalogo ? "El catálogo se está cargando. Vuelve a escanear en un momento." : coincidencias.length > 1 ? "Hay varios productos con ese código. Selecciona el producto en los resultados." : "No se encontró un producto con ese código en el catálogo disponible. Revisa la caja y el almacén seleccionados.", "advertencia");
                  }
                }}
                aria-expanded={Boolean(carritoAbierto && buscadorAbierto && busqueda.trim())}
                role="combobox"
                aria-autocomplete="list"
                aria-controls={carritoAbierto && buscadorAbierto && busqueda.trim() ? sugerenciasId : undefined}
                aria-label="Buscar producto o servicio"
                placeholder={farmacia ? "Buscar producto por nombre, código, laboratorio o categoría…" : "Buscar producto por nombre, código o categoría…"}
              />
            </label>
            {carritoAbierto && buscadorAbierto && busqueda.trim() && (
              <div
                className="punto-buscador-carrito-resultados"
                id={sugerenciasId}
                role="listbox"
                aria-label="Productos encontrados"
              >
                {resultados.slice(0, 14).map((item) => (
                      <button
                        type="button"
                        role="option"
                        key={item.id}
                        aria-selected={false}
                        onKeyDown={evento => {
                          const grupo = evento.currentTarget.closest(".punto-buscador-sugerencias");
                          const opciones = Array.from(grupo?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
                          const indice = opciones.indexOf(evento.currentTarget);
                          if (evento.key === "Escape" || (evento.key === "ArrowUp" && indice === 0)) {
                            evento.preventDefault(); grupo?.querySelector<HTMLInputElement>("input")?.focus();
                            if (evento.key === "Escape") setBuscadorAbierto(false);
                          } else if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
                            evento.preventDefault(); opciones[(indice + (evento.key === "ArrowDown" ? 1 : -1) + opciones.length) % opciones.length]?.focus();
                          }
                        }}
                        title={stockDisponible(item) <= 0 ? "Sin existencias: pulsa para ver el motivo" : undefined}
                        onClick={() => prepararAgregar(item)}
                      >
                        <span className={item.tipo !== "Servicio" ? "punto-producto-empresa" : undefined}>{item.nombre}{item.tipo !== "Servicio" && <small>Fabricante: {item.marca || "No registrado"}</small>}</span>
                        <small>{precioMostrado(item)}</small>
                      </button>
                ))}
                {!resultados.length && (
                  <p>Sin coincidencias para esta búsqueda.</p>
                )}
              </div>
            )}
            </div>
            {!farmacia && !cocina && (
              <button
                className="punto-accion-laboratorio"
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setMostrandoLaboratorio(true);
                  setMensaje("");
                }}
              >
                <Icon name="lab" size={16} /> Laboratorio
              </button>
            )}
            {!farmacia && !cocina && onConsultaExterna && (
              <button
                className="punto-accion-consulta-externa"
                type="button"
                onClick={abrirConsultaExterna}
              >
                <Icon name="calendar" size={16} /> Consulta externa
              </button>
            )}
            {!farmacia && !cocina && (
              <button
                className="punto-accion-cirugia"
                type="button"
                onClick={onAgendarCirugia}
              >
                <Icon name="calendar" size={16} /> Agendar cirugía
              </button>
            )}
            {!farmacia && !cocina && (
              <button
                className="punto-accion-internacion"
                type="button"
                aria-haspopup="dialog"
                onClick={() => {
                  setMensaje("");
                  setMostrandoInternacion(true);
                }}
              >
                <Icon name="plus" size={16} /> Internación
              </button>
            )}
          </div>
          {(farmacia || cocina) && <div className="punto-catalogo-filtros">
            <div className="punto-categorias">
              <button
                className={`punto-boton-carrito ${carritoAbierto ? "activo" : ""}`}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={carritoAbierto}
                onClick={() => setCarritoAbierto((abierto) => !abierto)}
              >
                <Icon name="asset" size={16} />
                <span>Carrito</span>
                {lineas.length > 0 && (
                  <b>
                    {lineas.reduce((total, linea) => total + linea.cantidad, 0)}
                  </b>
                )}
              </button>
              {(farmacia || cocina
                ? (["Todos", "Producto", "Insumo"] as const)
                : (["Todos", "Producto", "Insumo", "Servicio"] as const)
              ).map((o) => (
                <button
                  type="button"
                  className={!carritoAbierto && tipo === o ? "activo" : ""}
                  key={o}
                  onClick={() => {
                    solicitarCatalogo();
                    setCarritoAbierto(false);
                    setTipo(o);
                  }}
                >
                  {o}
                </button>
              ))}
            </div>
            <button
              className="punto-actualizar-catalogo"
              type="button"
              disabled={cargandoCatalogo}
              onClick={() => { solicitarCatalogo(); setRecargaCatalogo((v) => v + 1); }}
            >
              <Icon name="refresh" size={15} /> Actualizar
            </button>
          </div>}
          {carritoAbierto && (
            <section
              className="punto-carrito-flotante"
              role={farmacia ? 'region' : 'dialog'}
              aria-label="Carrito de venta"
            >
              <div className="carrito-venta-tabla-scroll">
              <table className="carrito-venta-tabla" aria-label="Detalle de la venta">
                <colgroup><col style={{width: '30%'}} /><col style={{width: '24%'}} /><col style={{width: '13%'}} /><col style={{width: '16%'}} /><col style={{width: '12%'}} /><col style={{width: '5%'}} /></colgroup>
                <thead><tr><th scope="col">Producto / servicio</th><th scope="col">Vencimiento</th><th scope="col">Precio unitario</th><th scope="col">Cantidad</th><th scope="col">Total</th><th scope="col" aria-label="Quitar producto">{farmacia ? <Icon name="trash" size={15} /> : <span className="carrito-accion-label">Quitar</span>}</th></tr></thead>
                <tbody>
                {lineas.map((i) => (
                  <tr key={i.id}>
                    <td><div className="carrito-producto-identidad"><span className="carrito-producto-icono"><Icon name={i.tipo === "Servicio" ? "stethoscope" : i.tipo === "Insumo" ? "syringe" : "pill"} size={19} /></span><div><strong>{i.nombre}</strong>{i.tipo !== "Servicio" && <small>Fabricante: {i.marca || "No registrado"}</small>}<small>{i.tipo}{farmacia ? ` · Disponible: ${stockDisponible(i)}` : catalogo.find(item => item.id === i.id)?.categoria ? ` · ${catalogo.find(item => item.id === i.id)?.categoria}` : ""}</small></div></div></td>
                    <td>{i.tipo !== "Servicio" ? <SelectorLoteVenta producto={i.nombre} lotes={lotesDisponibles(i)} valor={loteSeleccionado(i)?.id} sinAlmacen={!almacenVentaId} onChange={loteId => {
                      setLineas(actuales => actuales.map(linea => linea.id === i.id ? { ...linea, loteId } : linea));
                      setErrorAviso("");
                    }} /> : <span className="carrito-venta-no-aplica">No aplica</span>}</td>
                    <td className="carrito-venta-precio">{precioMostrado(i)}</td>
                    <td><div className="carrito-venta-cantidad">
                      <button type="button" aria-label={`Reducir cantidad de ${i.nombre}`} disabled={Boolean(i.citaId || i.prescripcionId)} onClick={() => cantidad(i.id, -1)}>
                        −
                      </button>
                      <input
                        className="punto-cantidad-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        aria-label={`Cantidad de ${i.nombre}`}
                        disabled={Boolean(i.citaId || i.prescripcionId)}
                        value={String(i.cantidad)}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => escribirCantidad(i.id, e.target.value)}
                      />
                      <button type="button" aria-label={`Aumentar cantidad de ${i.nombre}`} disabled={Boolean(i.citaId || i.prescripcionId)} title={farmacia ? `Stock disponible: ${stockDisponible(i)}` : undefined} onClick={() => cantidad(i.id, 1)}>
                        +
                      </button>
                    </div></td>
                    <td className="carrito-venta-importe">{i.precioPendiente ? "Sin precio" : dinero(i.precio * i.cantidad)}</td>
                    <td>
                      <button
                        className="punto-quitar"
                        type="button"
                        aria-label={`Quitar ${i.nombre} del carrito`}
                        onClick={() =>
                          setLineas((a) => a.filter((x) => x.id !== i.id))
                        }
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
                {lineas.length === 0 && <tr><td colSpan={6} className="carrito-venta-vacio">{farmacia ? <div className="farmacia-carrito-vacio"><span aria-hidden="true"><Icon name="pill" size={29} /></span><strong>Tu carrito está vacío</strong><p>Selecciona el almacén y busca los productos que necesitas vender.</p><button type="button" className="farmacia-empezar-venta" onClick={continuarFarmacia}><Icon name={!cajaVentaId || !almacenVentaId ? 'warehouse' : 'plus'} size={16} />{!cajaVentaId ? 'Seleccionar caja' : !almacenVentaId ? 'Seleccionar almacén' : 'Agregar productos'}</button></div> : 'Agrega productos o servicios para iniciar la venta.'}</td></tr>}
                </tbody>
              </table>
              </div>
              <section className="punto-resumen punto-resumen-carrito">
                <div className="punto-total">
                  <span>{!farmacia && !cocina ? `Subtotal (${lineas.length} ítems)` : "Subtotal a pagar"}</span>
                  <b>{!farmacia && !cocina ? "Total a pagar: " : ""}{dinero(total)}</b>
                </div>
              </section>
            </section>
          )}
          {(errorAviso || errorPacientes) && (
            <p className="punto-aviso" role="alert">
              {errorAviso || errorPacientes}
            </p>
          )}

          <div className="punto-tarjetas catalogo-clinico-tarjetas">
            {resultados.map((i) => (
              <article key={i.id} className={i.tipo !== "Servicio" ? claseVencimiento(i.fechaVencimiento) : undefined}>
                <div className="punto-tarjeta-info">
                  <small>{i.codigo}</small>
                  <strong>{i.nombre}</strong>
                  {i.tipo !== "Servicio" && <small>Fabricante: {i.marca || "No registrado"}</small>}
                  <div className="catalogo-clinico-detalles">
                    {i.stock !== undefined ? (
                      <span className="catalogo-clinico-vencimiento">
                        <VencimientoMedicamento fecha={i.fechaVencimiento} />
                      </span>
                    ) : (
                      <span>{i.tipo}</span>
                    )}
                    {i.stock !== undefined && (
                      <span
                        className={
                          "catalogo-clinico-stock" +
                          (i.stock <= 0 ? " agotado" : "")
                        }
                      >
                        Stock <b>{i.stock}</b>
                      </span>
                    )}
                  </div>
                  {farmacia && alertasInventario(i).length > 0 && (
                    <div
                      className="punto-alertas-inventario"
                      aria-label={`Alertas de ${i.nombre}`}
                    >
                      {alertasInventario(i).map((alerta) => (
                        <span key={alerta.tipo} className={alerta.nivel}>
                          <Icon
                            name={
                              alerta.tipo === "stock" ? "package" : "calendar"
                            }
                            size={13}
                          />
                          {alerta.texto}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <footer>
                  <div>
                    <b>{precioMostrado(i)}</b>
                    <small>Precio de venta</small>
                  </div>
                  <button
                    type="button"
                    aria-label={`Agregar ${i.nombre}`}
                    title={stockDisponible(i) <= 0 ? "Sin existencias: pulsa para ver el motivo" : undefined}
                    onClick={() => prepararAgregar(i)}
                  >
                    <Icon name="plus" size={16} /> Agregar
                  </button>
                </footer>
              </article>
            ))}
          </div>
        </section>
        <aside className="punto-carrito pago-recepcion-panel">
          <header>
            <div>
              <p>
                {cocina
                  ? "CARRITO DE COCINA"
                  : farmacia
                    ? "CARRITO DE FARMACIA"
                    : "CARRITO DE VENTA"}
              </p>
              <strong>
                {lineas.reduce((t, i) => t + i.cantidad, 0)} productos
              </strong>
            </div>
            <Icon name="asset" size={24} />
          </header>
          {!cocina && <section className={`punto-cliente${clienteSeleccionado ? " cliente-tarjeta-seleccionada" : ""}`}>
            {!clienteSeleccionado && modo === "inicio" && (
              <div className="cliente-acciones">
                <button
                  type="button"
                  onClick={() => {
                    setErrorCliente("");
                    setModo("buscar");
                  }}
                >
                  <Icon name="search" size={15} /> Buscar paciente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegistroPacienteParaCobro(true);
                    setMostrandoNuevoPaciente(true);
                    setMensaje("");
                  }}
                >
                  <Icon name="plus" size={15} /> Registrar paciente
                </button>
              </div>
            )}
            {!clienteSeleccionado && modo === "buscar" && (
              <div className="cliente-busqueda">
                <label>
                  <Icon name="search" size={16} />
                  <input
                    autoFocus
                    value={busquedaCliente}
                    onChange={(e) => setBusquedaCliente(e.target.value)}
                    placeholder="Buscar por nombre, CI/NIT, celular o correo"
                  />
                </label>
                {!!errorCliente && (
                  <p className="cliente-error" role="alert">
                    {errorCliente}
                  </p>
                )}
                {buscandoClientes && (
                  <p className="cliente-ayuda">Buscando clientes...</p>
                )}
                {!!busquedaCliente && !buscandoClientes && !errorCliente && (
                  <div
                    className="cliente-coincidencias"
                    role="listbox"
                    aria-label="Coincidencias de clientes"
                  >
                    {clientesEncontrados.length ? (
                      clientesEncontrados.map((cliente) => (
                        <button
                          type="button"
                          role="option"
                          key={cliente.id}
                          onClick={() => seleccionarCliente(cliente)}
                        >
                          <span className="cliente-coincidencia-linea">
                            <span className="cliente-nombre-coincidencia">
                              {resaltarCoincidencia(
                                cliente.nombre_razon_social,
                                busquedaCliente,
                              )}
                            </span>
                            <small>
                              {cliente.nit_ci
                                ? resaltarCoincidencia(
                                    cliente.nit_ci,
                                    busquedaCliente,
                                  )
                                : "Sin CI"}
                            </small>
                          </span>
                        </button>
                      ))
                    ) : (
                      <p>
                        No hay coincidencias. Puedes registrar al paciente para
                        esta venta.
                      </p>
                    )}
                  </div>
                )}
                <button
                  className="cliente-secundario"
                  type="button"
                  onClick={() => {
                    setBusquedaCliente("");
                    setClientesEncontrados([]);
                    setModo("inicio");
                  }}
                >
                  Cancelar
                </button>
              </div>
            )}
            {!clienteSeleccionado && modo === "registrar" && (
              <div className="cliente-formulario">
                <small>
                  El registro es solo comercial; no crea una ficha clínica.
                </small>
                <input
                  placeholder="Nombre o razón social *"
                  value={registroCliente.nombre}
                  onChange={(e) =>
                    setRegistroCliente((actual) => ({
                      ...actual,
                      nombre: e.target.value,
                    }))
                  }
                />
                <input
                  placeholder="CI / NIT"
                  value={registroCliente.nitCi}
                  onChange={(e) =>
                    setRegistroCliente((actual) => ({
                      ...actual,
                      nitCi: e.target.value,
                    }))
                  }
                />
                <input
                  placeholder="Número de celular"
                  value={registroCliente.telefono}
                  onChange={(e) =>
                    setRegistroCliente((actual) => ({
                      ...actual,
                      telefono: e.target.value,
                    }))
                  }
                />
                <input
                  type="email"
                  placeholder="Correo electrónico"
                  value={registroCliente.correo}
                  onChange={(e) =>
                    setRegistroCliente((actual) => ({
                      ...actual,
                      correo: e.target.value,
                    }))
                  }
                />
                {!!errorCliente && (
                  <p className="cliente-error" role="alert">
                    {errorCliente}
                  </p>
                )}
                <div>
                  <button
                    type="button"
                    disabled={guardandoCliente}
                    onClick={() => void guardarCliente()}
                  >
                    {guardandoCliente ? "Guardando..." : "Guardar cliente"}
                  </button>
                  <button
                    className="cliente-secundario"
                    type="button"
                    onClick={() => setModo("inicio")}
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            {clienteSeleccionado && (
              <div className="cliente-resumen">
                <div className="cliente-paciente-factura">
                  <div className="cliente-tarjeta-identidad"><span className="cliente-tarjeta-avatar" aria-hidden="true"><Icon name="patient" size={21} /></span><b>{clienteSeleccionado.nombre_razon_social}</b></div>
                  <button
                    className="cliente-cambiar"
                    type="button"
                    onClick={() => {
                      seleccionClienteVersion.current++;
                      setClienteSeleccionado(null);
                      setDatosFactura({
                        nitCi: "",
                        razonSocial: "",
                        nitCiOriginal: "",
                      });
                      setPaciente("");
                      setCiPaciente("");
                    }}
                  >
                    <Icon name="refresh" size={13} /> Cambiar
                  </button>
                </div>
                <label className="cliente-documento-factura">
                  <small>CI / NIT para factura</small>
                  <input
                    aria-label="CI o NIT para la factura"
                    value={datosFactura.nitCi}
                    onChange={(evento) =>
                      setDatosFactura((actual) => ({
                        ...actual,
                        nitCi: evento.target.value,
                        razonSocial:
                          actual.nitCi.trim() === actual.nitCiOriginal.trim()
                            ? ""
                            : actual.razonSocial,
                      }))
                    }
                    placeholder="CI / NIT"
                  />
                </label>
                {datosFactura.nitCi.trim() !==
                  datosFactura.nitCiOriginal.trim() && (
                  <label className="cliente-razon-social-factura">
                    <small>Razón social o nombre para factura</small>
                    <input
                      autoFocus
                      aria-label="Razón social o nombre para la factura"
                      value={datosFactura.razonSocial}
                      onChange={(evento) =>
                        setDatosFactura((actual) => ({
                          ...actual,
                          razonSocial: evento.target.value,
                        }))
                      }
                      placeholder="Escribe el nombre que saldrá en la factura"
                    />
                  </label>
                )}
              </div>
            )}
          </section>}
          <div className="punto-carrito-lineas">
            {lineas.length
              ? lineas.map((i) => (
                  <article key={i.id} className={i.tipo !== "Servicio" ? claseVencimiento(catalogo.find(item => item.id === i.id)?.fechaVencimiento) : undefined}>
                    <strong>{i.nombre}</strong>
                    {i.tipo !== "Servicio" && <small>Fabricante: {i.marca || "No registrado"}</small>}
                    <small>{precioMostrado(i)} c/u{farmacia ? ` · Disponible: ${stockDisponible(i)}` : ""}</small>
                    {i.tipo !== "Servicio" && <VencimientoMedicamento fecha={catalogo.find(item => item.id === i.id)?.fechaVencimiento} />}
                    <div>
                      <button type="button" disabled={Boolean(i.citaId || i.prescripcionId)} onClick={() => cantidad(i.id, -1)}>
                        −
                      </button>
                      <input
                        className="punto-cantidad-input"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        aria-label={`Cantidad de ${i.nombre}`}
                        disabled={Boolean(i.citaId || i.prescripcionId)}
                        value={String(i.cantidad)}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => escribirCantidad(i.id, e.target.value)}
                      />
                      <button type="button" disabled={Boolean(i.citaId || i.prescripcionId)} title={farmacia ? `Stock disponible: ${stockDisponible(i)}` : undefined} onClick={() => cantidad(i.id, 1)}>
                        +
                      </button>
                      <span>{i.precioPendiente ? "Sin precio" : dinero(i.precio * i.cantidad)}</span>
                      <button
                        className="punto-quitar"
                        type="button"
                        onClick={() =>
                          setLineas((a) => a.filter((x) => x.id !== i.id))
                        }
                      >
                        ×
                      </button>
                    </div>
                  </article>
                ))
              : null}
          </div>
          <section className="punto-resumen punto-descuento">
            <label>
              Descuento
              <input
                type="number"
                min="0"
                value={descuento}
                onChange={(e) => setDescuento(e.target.value)}
                placeholder="0.00"
              />
            </label>
          </section>
          {cocina ? <PagoCocina valor={condicionCocina} onChange={setCondicionCocina} total={total} disabled={cobrando || verificandoVenta} /> : <section className="punto-pago-mixto">
            <header>
              <div>
                <strong>{farmacia ? 'Pago de la venta' : 'Pago mixto'}</strong>
                <small>{farmacia ? 'Un método de pago o combina varios' : 'Agrega métodos hasta completar el total'}</small>
              </div>
              <span className="pago-recepcion-insignia"><Icon name="asset" size={21} /></span>
            </header>
            {!farmacia && <div className="caja-monto-a-pagar"><span>Monto a pagar</span><output>{dinero(total)}</output></div>}
            <div className="pago-recepcion-etiquetas" aria-hidden="true"><span>Método de pago</span><span>Monto (Bs)</span></div>
            {pagos.map((p) => (
              <div className="punto-pago-fila" key={p.id}>
                <SelectorMetodoPago
                  valor={p.metodo}
                  onChange={(valor) =>
                    setPagos((a) =>
                      a.map((x) =>
                        x.id === p.id ? { ...x, metodo: valor } : x,
                      ),
                    )
                  }
                />
                <input
                  aria-label={`Monto en bolivianos: ${p.metodo}`}
                  type="number"
                  min="0"
                  step={farmacia ? '0.01' : undefined}
                  value={p.monto}
                  onChange={(e) =>
                    setPagos((a) =>
                      a.map((x) =>
                        x.id === p.id ? { ...x, monto: e.target.value } : x,
                      ),
                    )
                  }
                  placeholder="Monto"
                />
                {pagos.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Eliminar pago por ${p.metodo}`}
                    onClick={() =>
                      setPagos((a) => a.filter((x) => x.id !== p.id))
                    }
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            <button
              className="punto-agregar-pago"
              type="button"
              onClick={() => setPagos((a) => [...a, pagoNuevo(Date.now())])}
            >
              <Icon name="plus" size={15} /> Agregar método de pago
            </button>
            {pagos.some((p) => p.metodo === "QR" && Number(p.monto) > 0) && (
              <button
                className="punto-generar-qr"
                type="button"
                disabled
                title="Disponible cuando se integre la API bancaria"
              >
                Generar QR
              </button>
            )}
            <div className="punto-pago-totales">
              {!farmacia && <><span>Subtotal <b>{dinero(subtotal)}</b></span><span>Descuentos <b>{dinero(rebaja)}</b></span><span className="caja-total-facturado">Total de la venta <b>{dinero(total)}</b></span></>}
              <span className="pago-recepcion-pagado">
                Total pagado <b>{dinero(pagado)}</b>
              </span>
              <span className={`pago-recepcion-saldo${pendiente > 0 ? " con-pendiente" : ""}`}>
                Saldo pendiente <b>{dinero(pendiente)}</b>
              </span>
              {cambio > 0 && (
                <span>
                  Cambio <b>{dinero(cambio)}</b>
                </span>
              )}
            </div>
          </section>}
          {farmacia && <p className={`farmacia-estado-cobro ${estadoFarmacia.paso === 'listo' ? 'lista' : ''}`}><Icon name={estadoFarmacia.paso === 'listo' ? 'check' : 'clipboardMedical'} size={15} />{estadoFarmacia.mensaje}</p>}
          <button
            className="punto-cobrar"
            type="button"
            disabled={(farmacia && estadoFarmacia.paso !== 'listo') || !lineas.length || (cocina ? (total <= 0 || (condicionCocina.aCuenta && !condicionCocina.usuarioId)) : pendiente > 0) || cobrando || verificandoVenta || cargandoPreventa || Boolean(stockExcedido) || Boolean(lotePendiente)}
            onClick={() => void cobrar()}
          >
            <Icon name="check" size={17} />{" "}
            {cobrando ? "Registrando venta..." : cocina ? "Registrar venta" : farmacia ? `Cobrar venta${lineas.length ? ` · ${dinero(total)}` : ''}` : "Confirmar cobro"}
          </button>
          {stockExcedido && <p role="alert">{cargandoCatalogo ? "Actualizando existencias…" : `Revisa ${stockExcedido.nombre}: disponible ${stockDisponible(stockExcedido)}, en el carrito ${stockExcedido.cantidad}. Reduce la cantidad o retira el producto.`}</p>}
          {lotePendiente && <p role="alert">{!almacenVentaId ? "Selecciona el almacén para elegir los lotes de venta." : `Selecciona un lote disponible de ${lotePendiente.nombre}.`}</p>}
          {!cocina && <button
            className="punto-preventa"
            type="button"
            disabled={!lineas.length || cobrando || cargandoPreventa}
            onClick={() => void realizarPreVenta()}
          >
            <Icon name="fileText" size={17} /> {cargandoPreventa ? "Guardando..." : preventaActiva ? "Guardar cambios de preventa" : farmacia ? "Realizar pre venta" : "Generar preventa / cotización"}
            {pendiente > 0 ? ` · Falta ${dinero(pendiente)}` : ""}
          </button>}
        </aside>
      </div>
    </section>
  );
}
