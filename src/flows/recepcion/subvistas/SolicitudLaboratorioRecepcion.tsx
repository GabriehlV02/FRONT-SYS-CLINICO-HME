import { SelectorMetodoPago } from "./SelectorMetodoPago";
import { usePagosAutomaticos } from "../../../utils/usePagosAutomaticos";
import { claveCompraLaboratorio, cobrarCompraLaboratorio, ErrorCobroLaboratorio, totalCompraLaboratorio, type CompraLaboratorio, type PagoLaboratorio } from "./cobroLaboratorio";
import { AvisoTemporal } from "../../../radius/componentes/AvisoTemporal";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Icon from "../../../radius/componentes/Icono";
import { leerSesion } from "../../../radius/types/sesion";
import { apiFetch } from "../../../radius/api";
import { esExamenLaboratorio, type ExamenInventario } from "../../laboratorio/BuscadorExamenInventario";
import {
  leerCatalogoLaboratorio,
  suscribirCatalogoLaboratorio,
  type ConfiguracionLaboratorio,
  type TipoLaboratorio,
} from "../../laboratorio/catalogoLaboratorio";
import {
  crearSolicitudLaboratorio,
  leerSolicitudesLaboratorio,
  type SolicitudLaboratorio,
} from "../../laboratorio/almacenLaboratorio";
import "../../laboratorio/LaboratorioView.css";
import "./SolicitudLaboratorioRecepcion.css";

export type PacienteSolicitudLaboratorio = {
  id?: string;
  nombre: string;
  ci: string;
};

export function SolicitudLaboratorioRecepcion({
  paciente,
  pacientes,
  onSeleccionar,
  onCerrar,
  onVentaRegistrada,
}: {
  paciente: PacienteSolicitudLaboratorio | null;
  pacientes: PacienteSolicitudLaboratorio[];
  onSeleccionar: (paciente: PacienteSolicitudLaboratorio) => void;
  onCerrar: () => void;
  onVentaRegistrada?: () => void;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = ventana.current;
    const focoAnterior = document.activeElement as HTMLElement | null;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogo?.showModal();
    return () => {
      dialogo?.close();
      document.body.style.overflow = overflowAnterior;
      focoAnterior?.focus();
    };
  }, []);
  const [catalogo, setCatalogo] = useState<ConfiguracionLaboratorio>({
    categorias: [],
    tipos: [],
  });
  const [compraPendiente, setCompraPendiente] = useState<CompraLaboratorio | null>(() => { try { const d = sessionStorage.getItem(claveCompraLaboratorio); return d ? JSON.parse(d) : null; } catch { return null; } });
  const [venta, setVenta] = useState<{ codigo: string; total: number } | null>(null);
  const [pagos, setPagos] = useState<PagoLaboratorio[]>([{ id: 1, metodo: "Efectivo", monto: "" }]);
  const bloqueoCobro = useRef(false);
  const [busqueda, setBusqueda] = useState("");
  const [inventario, setInventario] = useState<ExamenInventario[]>([]);
  const [cargandoInventario, setCargandoInventario] = useState(true);
  const [errorInventario, setErrorInventario] = useState("");
  const [recargaInventario, setRecargaInventario] = useState(0);
  const [busquedaPaciente, setBusquedaPaciente] = useState("");
  const [cambiarPaciente, setCambiarPaciente] = useState(!paciente);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [solicitud, setSolicitud] = useState<SolicitudLaboratorio | null>(null);

  useEffect(() => {
    const cargar = () => {
      try {
        const datos = leerCatalogoLaboratorio();
        setCatalogo(datos);
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
    };
    cargar();
    return suscribirCatalogoLaboratorio(cargar);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCargandoInventario(true); setErrorInventario("");
    apiFetch("/api/catalogo", { signal: controller.signal, headers: { Accept: "application/json" } })
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.message || "No se pudo cargar el inventario de laboratorio."); return d.data as ExamenInventario[]; })
      .then(datos => { if (!controller.signal.aborted) setInventario(datos.filter(esExamenLaboratorio)); })
      .catch(e => { if (!controller.signal.aborted) setErrorInventario(e.message); })
      .finally(() => { if (!controller.signal.aborted) setCargandoInventario(false); });
    return () => controller.abort();
  }, [recargaInventario]);
  const activos = useMemo(() => inventario.flatMap((item): TipoLaboratorio[] => {
    const configurado = catalogo.tipos.find(t => t.inventarioId === item.id || t.codigo.toUpperCase() === item.codigo.toUpperCase());
    if (configurado && !configurado.activo) return [];
    return [{ ...(configurado ?? { id: item.id, categoriaId: "", tipoMuestra: "", descripcion: "", activo: true,
      parametros: [{ id: item.id + "-resultado", nombre: item.nombre, tipo: "texto" as const, unidad: "", referencia: "" }] }),
      inventarioId: item.id, codigo: item.codigo, nombre: item.nombre }];
  }), [inventario, catalogo]);
  useEffect(() => {
    const siguientes = seleccion.filter((id) =>
      activos.some((t) => t.id === id),
    );
    if (siguientes.length !== seleccion.length) {
      setSeleccion(siguientes);
      setAviso(
        "Se retiraron exámenes desactivados. Revisa la selección antes de generar la solicitud.",
      );
    }
  }, [activos, seleccion]);
  const elegidos = activos.filter((t) => seleccion.includes(t.id));
  const precios = Object.fromEntries(activos.map(t => [t.id, Number(inventario.find(item => item.id === t.inventarioId)?.precio)]));
  const total = elegidos.reduce((suma, t) => suma + Math.round((precios[t.id] || 0) * 100), 0) / 100;
  const pagado = pagos.reduce((suma, p) => suma + Math.round((Number(p.monto) || 0) * 100), 0) / 100;
  const dinero = (n: number) => "Bs " + n.toFixed(2);
  usePagosAutomaticos(total, pagos, setPagos, !guardando && !compraPendiente && !solicitud);

  const normalizar = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const texto = normalizar(busqueda.trim());
  const visibles = activos.filter(
    (t) =>
      normalizar(`${t.codigo} ${t.nombre} ${t.tipoMuestra}`).includes(texto),
  );
  const grupos = visibles.length ? [{ id: "inventario", nombre: "Análisis del inventario de laboratorio", tipos: visibles }] : [];
  const coincidencias = pacientes.filter((p) =>
    `${p.nombre} ${p.ci}`
      .toLocaleLowerCase()
      .includes(busquedaPaciente.trim().toLocaleLowerCase()),
  );
  const elegir = (id: string) => {
    setSeleccion((actual) =>
      actual.includes(id) ? actual.filter((i) => i !== id) : [...actual, id],
    );
    setAviso("");
  };
  const salir = () => {
    if (guardando || bloqueoCobro.current) return;
    if (
      !solicitud &&
      seleccion.length &&
      !window.confirm("¿Cerrar y descartar la selección de exámenes?")
    )
      return;
    onCerrar();
  };
  async function procesarCompra(compra: CompraLaboratorio) {
    if (bloqueoCobro.current) return;
    bloqueoCobro.current = true; setGuardando(true); setError("");
    try {
      sessionStorage.setItem(claveCompraLaboratorio, JSON.stringify(compra));
      setCompraPendiente(compra);
      const cobrada = await cobrarCompraLaboratorio(compra);
      setVenta({ codigo: cobrada.codigo, total: cobrada.total });
      const consultaId = "venta-" + cobrada.id;
      const existente = leerSolicitudesLaboratorio().find(s => s.consultaId === consultaId);
      const creada = existente ?? await crearSolicitudLaboratorio({ profesionalId: compra.profesionalId, pacienteId: compra.paciente.id,
        paciente: compra.paciente.nombre, ci: compra.paciente.ci, medico: compra.medico, consultaId }, compra.estudios, "ambulatorio",
        { procedencia: "recepcion", indicaciones: compra.indicaciones, prioridad: compra.prioridad, solicitadoPor: compra.solicitadoPor });
      sessionStorage.removeItem(claveCompraLaboratorio); setCompraPendiente(null); setSolicitud(creada);
      setAviso(cobrada.ordenesPendientes ? "Venta cobrada. La orden aparece en Ambulatorios; la sincronización del estudio está pendiente. No repitas el cobro." : "Venta cobrada. Los análisis ya están en Laboratorio → Ambulatorios.");
      onVentaRegistrada?.();
    } catch (causa) {
      if (causa instanceof ErrorCobroLaboratorio && [400, 401, 403, 404, 419, 422].includes(causa.status)) { sessionStorage.removeItem(claveCompraLaboratorio); setCompraPendiente(null); }
      setError((causa as Error).message);
    } finally { bloqueoCobro.current = false; setGuardando(false); }
  }
  const generar = (e: FormEvent) => {
    e.preventDefault();
    if (guardando || solicitud || bloqueoCobro.current) return;
    if (!paciente?.id || !paciente.ci || cambiarPaciente) { setError("Selecciona un paciente registrado antes de cobrar."); return; }
    if (!elegidos.length || total <= 0 || elegidos.some(t => !/^servicio-\d+$/.test(t.inventarioId || "") || !Number.isFinite(precios[t.id]) || precios[t.id] <= 0)) { setError("Selecciona análisis con un precio de venta válido."); return; }
    if (pagos.some(p => !/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(p.monto) || Number(p.monto) <= 0) || Math.round(pagado * 100) < Math.round(total * 100)) { setError("Completa los métodos de pago hasta cubrir el total de la venta."); return; }
    void procesarCompra({ solicitudId: crypto.randomUUID(), paciente: { id: paciente.id, nombre: paciente.nombre, ci: paciente.ci },
      estudios: structuredClone(elegidos), precios, pagos: pagos.map(({ metodo, monto }) => ({ metodo, monto })),
      medico: "", indicaciones: "", prioridad: "normal",
      solicitadoPor: leerSesion()?.usuario.nombre || "Recepción" });
  };

  return createPortal(
    <dialog
      ref={ventana}
      className={solicitud ? "recepcion-lab-modal" : "recepcion-lab-modal lab-selector"}
      aria-labelledby="recepcion-lab-titulo"
      onCancel={(e) => {
        e.preventDefault();
        salir();
      }}
    >
      <section
        className="recepcion-lab"
        aria-label="Venta de laboratorio desde Recepción"
      >
        {solicitud ? <header className="recepcion-lab-cabecera">
          <div>
            <span>
              <Icon name="lab" size={23} />
            </span>
            <div>
              <h2 id="recepcion-lab-titulo">Venta de laboratorio</h2>
              <p>Selecciona al paciente y los exámenes que necesita.</p>
            </div>
          </div>
          <button
            type="button"
            className="lab-boton"
            aria-label="Cerrar solicitud de laboratorio"
            onClick={salir}
          >
            <Icon name="close" size={18} /> Cerrar
          </button>
        </header> : <h2 className="lab-sr" id="recepcion-lab-titulo">Solicitud de laboratorio</h2>}
        {aviso &&
          (aviso.startsWith("Se retiraron") ? (
            <p className="lab-mensaje" role="status">
              {aviso}
            </p>
          ) : (
            <AvisoTemporal mensaje={aviso} />
          ))}
        {error && (
          <p className="lab-error" role="alert">
            {error}
          </p>
        )}
        {solicitud ? (
          <>
            <article
              className="recepcion-lab-comprobante"
              id="recepcion-lab-impresion"
            >
              <header>
                <div>
                  <h2>Venta de laboratorio cobrada</h2>
                  <p>Hospital María Esperanza</p>
                </div>
                <strong>{venta?.codigo || "Venta confirmada"}</strong>
              </header>
              <p className="recepcion-lab-total-cobrado">Total cobrado: <strong>{dinero(venta?.total || 0)}</strong></p>
              <dl>
                <div>
                  <dt>Paciente</dt>
                  <dd>{solicitud.paciente}</dd>
                </div>
                <div>
                  <dt>CI</dt>
                  <dd>{solicitud.ci}</dd>
                </div>

                <div>
                  <dt>Fecha</dt>
                  <dd>{new Date(solicitud.fecha).toLocaleString("es-BO")}</dd>
                </div>

                <div>
                  <dt>Registrado por</dt>
                  <dd>{solicitud.solicitadoPor}</dd>
                </div>
              </dl>
              <table>
                <thead>
                  <tr>
                    <th>Examen solicitado</th>
                    <th>Parámetros</th>
                  </tr>
                </thead>
                <tbody>
                  {solicitud.estudios.map((t) => (
                    <tr key={t.id}>
                      <td>{t.nombre}</td>
                      <td>
                        {t.resultados.map((r) => r.parametro).join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <footer>
                Cobrado · Pendiente de atención en Ambulatorios ·{" "}
                {solicitud.estudios.length} exámenes
              </footer>
            </article>
            <div className="recepcion-lab-confirmacion">
              <button
                type="button"
                className="lab-boton"
                onClick={() => window.print()}
              >
                <Icon name="fileText" size={16} /> Imprimir comprobante
              </button>
              <button
                type="button"
                className="lab-boton principal"
                onClick={() => {
                  setSolicitud(null); setVenta(null); setPagos([{ id: 1, metodo: "Efectivo", monto: "" }]);
                  setSeleccion([]);
                  setAviso("");
                  setBusqueda("");
                }}
              >
                Nueva venta
              </button>
            </div>
          </>
        ) : compraPendiente ? <section className="recepcion-lab-cobro-pendiente"><h3>{venta ? "Cobro confirmado" : "Cobro pendiente de confirmar"}</h3><p>{compraPendiente.paciente.nombre} · {dinero(totalCompraLaboratorio(compraPendiente))}</p><p>Completa esta operación antes de iniciar otra venta. Al reintentar se utiliza el mismo cobro.</p><button type="button" className="lab-boton principal" disabled={guardando} onClick={() => void procesarCompra(compraPendiente)}>{guardando ? "Procesando…" : "Completar operación pendiente"}</button></section> : (
          <form onSubmit={generar} className="recepcion-lab-formulario">
            <div className="recepcion-lab-tablero">
            <section className="recepcion-lab-paciente">
              <header>
                <h3>Paciente de la venta</h3>
                {paciente && !cambiarPaciente && (
                  <button
                    className="recepcion-lab-enlace"
                    type="button"
                    onClick={() => {
                      setCambiarPaciente(true);
                      setBusquedaPaciente("");
                    }}
                  >
                    Cambiar paciente
                  </button>
                )}
              </header>
              {paciente && !cambiarPaciente ? (
                <div className="recepcion-lab-identidad">
                  <Icon name="patient" size={22} />
                  <div>
                    <strong>{paciente.nombre}</strong>
                    <small>CI {paciente.ci}</small>
                  </div>
                  <span>Ambulatorio</span>
                </div>
              ) : (
                <div className="recepcion-lab-buscar-paciente">
                  <label>
                    <input
                      value={busquedaPaciente}
                      onChange={(e) => setBusquedaPaciente(e.target.value)}
                      aria-label="Buscar paciente" placeholder="Buscar paciente por nombre o CI"
                    />
                  </label>
                  {busquedaPaciente.trim() ? (
                    <div className="recepcion-lab-coincidencias">
                      {coincidencias.length ? (
                        coincidencias.map((p) => (
                          <button
                            key={p.ci}
                            type="button"
                            onClick={() => {
                              onSeleccionar(p);
                              setCambiarPaciente(false);
                              setBusquedaPaciente("");
                              setError("");
                            }}
                          >
                            <span>
                              <strong>{p.nombre}</strong>
                              <small>CI {p.ci}</small>
                            </span>
                            <Icon name="chevronRight" size={16} />
                          </button>
                        ))
                      ) : (
                        <p>No se encontraron pacientes con esa búsqueda.</p>
                      )}
                    </div>
                  ) : (
                    <p>Selecciona un paciente antes de cobrar.</p>
                  )}
                  {paciente && (
                    <button
                      type="button"
                      className="recepcion-lab-enlace"
                      onClick={() => setCambiarPaciente(false)}
                    >
                      Conservar paciente actual
                    </button>
                  )}
                </div>
              )}
            </section>
              <section className="recepcion-lab-examenes">
                <header>
                  <h3>Exámenes disponibles</h3>
                  <span>{cargandoInventario ? "Cargando…" : activos.length + " análisis activos"}</span>
                </header>
                <div className="recepcion-lab-filtros">
                  <label>
                    <span className="lab-sr">Buscar examen</span>
                    <Icon name="search" size={16} />
                    <input
                      aria-label="Buscar examen de laboratorio"
                      value={busqueda}
                      onChange={(e) => setBusqueda(e.target.value)}
                      placeholder="Buscar por nombre, código o muestra"
                    />
                  </label>

                </div>
                {errorInventario ? <p className="lab-error" role="alert">{errorInventario} <button type="button" className="lab-boton" onClick={() => setRecargaInventario(n => n + 1)}>Reintentar</button></p> : cargandoInventario ? <p role="status">Consultando análisis del inventario…</p> : grupos.length ? (
                  <div className="lab-catalogo-scroll"><div className="recepcion-lab-grupos recepcion-lab-configurados">
                    {grupos.map((c) => (
                      <section key={c.id}>
                        <header>
                          <h4>{c.nombre}</h4>
                        </header>
                        {c.tipos.map((t) => (
                          <label
                            key={t.id}
                            className={
                              seleccion.includes(t.id) ? "seleccionado" : ""
                            }
                          >
                            <input
                              type="checkbox"
                              checked={seleccion.includes(t.id)}
                              onChange={() => elegir(t.id)}
                            />
                            <span>
                              <strong title={[t.codigo, t.tipoMuestra, t.descripcion].filter(Boolean).join(" - ")}>{t.nombre}</strong>
                            </span><strong className="recepcion-lab-precio">{Number.isFinite(precios[t.id]) ? dinero(precios[t.id]) : "Sin precio"}</strong>
                          </label>
                        ))}
                      </section>
                    ))}
                  </div></div>
                ) : (
                  <div className="recepcion-lab-vacio">
                    <Icon name="lab" size={26} />
                    <strong>
                      {activos.length ? "No hay coincidencias" : "No hay exámenes activos"}
                    </strong>
                    <p>
                      {activos.length
                        ? "Cambia la búsqueda."
                        : "Registra y activa los análisis desde Inventario → Laboratorio."}
                    </p>
                  </div>
                )}
              </section>
              <aside className="recepcion-lab-resumen">
                <header>
                  <h3>Resumen de venta</h3>
                  <span>{elegidos.length}</span>
                </header>
                {elegidos.length ? (
                  <div className="recepcion-lab-seleccionados">
                    {elegidos.map((t) => (
                      <article key={t.id}>
                        <div>
                          <strong>{t.nombre}</strong>
                          <small>{dinero(precios[t.id])}</small>
                        </div>
                        <button
                          type="button"
                          aria-label={`Quitar ${t.nombre} de la venta`}
                          onClick={() => elegir(t.id)}
                        >
                          ×
                        </button>
                      </article>
                    ))}
                  </div>
                ) : null}
                <div className="recepcion-lab-conteo"><span>Total a cobrar</span><strong>{dinero(total)}</strong></div>
                <section className="recepcion-lab-pagos" aria-label="Pago de laboratorio"><h4>Pago mixto</h4>
                  {pagos.map((p, i) => <div className="recepcion-lab-pago-fila" key={p.id}><SelectorMetodoPago valor={p.metodo} onChange={metodo => setPagos(actual => actual.map(x => x.id === p.id ? { ...x, metodo } : x))} /><label>Monto (Bs)<input aria-label={"Monto del pago " + (i + 1)} type="number" min="0.01" step="0.01" value={p.monto} onChange={e => setPagos(actual => actual.map(x => x.id === p.id ? { ...x, monto: e.target.value } : x))} /></label>{pagos.length > 1 && <button type="button" className="lab-boton" aria-label={"Quitar pago " + (i + 1)} onClick={() => setPagos(actual => actual.filter(x => x.id !== p.id))}>×</button>}</div>)}
                  {pagos.length < 10 && <button type="button" className="lab-boton" onClick={() => setPagos(actual => [...actual, { id: Date.now(), metodo: "QR", monto: "" }])}>+ Agregar método de pago</button>}
                  <p>Total pagado <strong>{dinero(pagado)}</strong></p><p>{pagado > total ? "Cambio" : "Saldo pendiente"} <strong>{dinero(Math.abs(total - pagado))}</strong></p>
                </section>
                <button
                  className="lab-boton principal recepcion-lab-generar"
                  type="submit"
                  disabled={
                    !paciente?.id ||
                    !paciente?.ci ||
                    cambiarPaciente ||
                    !elegidos.length ||
                    total <= 0 || pagado < total ||
                    guardando
                  }
                >
                  {guardando
                    ? "Cobrando…"
                    : "Cobrar venta de laboratorio"}
                </button>
                <small className="recepcion-lab-pendiente">
                  Al confirmar el cobro se enviará a Laboratorio → Ambulatorios.
                </small>
              </aside>
            </div>
          </form>
        )}
      </section>
    </dialog>,
    document.body,
  );
}
