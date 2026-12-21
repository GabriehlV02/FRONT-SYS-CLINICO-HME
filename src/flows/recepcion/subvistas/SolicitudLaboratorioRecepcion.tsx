import { AvisoTemporal } from "../../../radius/componentes/AvisoTemporal";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Icon from "../../../radius/componentes/Icono";
import { leerSesion } from "../../../radius/types/sesion";
import {
  leerCatalogoLaboratorio,
  suscribirCatalogoLaboratorio,
  tiposLaboratorioActivos,
  type ConfiguracionLaboratorio,
} from "../../laboratorio/catalogoLaboratorio";
import {
  crearSolicitudLaboratorio,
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
}: {
  paciente: PacienteSolicitudLaboratorio | null;
  pacientes: PacienteSolicitudLaboratorio[];
  onSeleccionar: (paciente: PacienteSolicitudLaboratorio) => void;
  onCerrar: () => void;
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
  const [busqueda, setBusqueda] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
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

  const activos = useMemo(() => tiposLaboratorioActivos(catalogo), [catalogo]);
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
  const normalizar = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const texto = normalizar(busqueda.trim());
  const visibles = activos.filter(
    (t) =>
      (!categoriaId || t.categoriaId === categoriaId) &&
      normalizar(`${t.codigo} ${t.nombre} ${t.tipoMuestra}`).includes(texto),
  );
  const grupos = catalogo.categorias
    .filter((c) => c.activa)
    .map((c) => ({
      ...c,
      tipos: visibles.filter((t) => t.categoriaId === c.id),
    }))
    .filter((c) => c.tipos.length);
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
    if (
      !solicitud &&
      seleccion.length &&
      !window.confirm("¿Cerrar y descartar la selección de exámenes?")
    )
      return;
    onCerrar();
  };
  const generar = (e: FormEvent) => {
    e.preventDefault();
    if (guardando || solicitud) return;
    if (!paciente?.ci || cambiarPaciente) {
      setError("Selecciona el paciente al que pertenece la solicitud.");
      return;
    }
    if (!elegidos.length) {
      setError("Selecciona al menos un examen.");
      return;
    }
    setGuardando(true);
    try {
      const creada = crearSolicitudLaboratorio(
        {
          pacienteId: paciente.id,
          paciente: paciente.nombre,
          ci: paciente.ci,
          medico: "",
          consultaId: `recepcion-${crypto.randomUUID()}`,
        },
        elegidos,
        "ambulatorio",
        {
          procedencia: "recepcion",
          prioridad: "normal",
          solicitadoPor: leerSesion()?.usuario.nombre || "Recepción",
        },
      );
      setSolicitud(creada);
      setError("");
      setAviso(
        "Solicitud generada. El paciente ya aparece en Laboratorio → Ambulatorios, como pendiente.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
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
        aria-label="Solicitud de laboratorio desde Recepción"
      >
        {solicitud ? <header className="recepcion-lab-cabecera">
          <div>
            <span>
              <Icon name="lab" size={23} />
            </span>
            <div>
              <h2 id="recepcion-lab-titulo">Solicitud de laboratorio</h2>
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
                  <h2>Orden de laboratorio</h2>
                  <p>Hospital María Esperanza</p>
                </div>
                <strong>LAB-{solicitud.id.slice(0, 8).toUpperCase()}</strong>
              </header>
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
                  <dt>Médico solicitante</dt>
                  <dd>{solicitud.medico || "No registrado"}</dd>
                </div>
                <div>
                  <dt>Fecha</dt>
                  <dd>{new Date(solicitud.fecha).toLocaleString("es-BO")}</dd>
                </div>
                <div>
                  <dt>Prioridad</dt>
                  <dd>
                    {solicitud.prioridad === "urgente" ? "Urgente" : "Normal"}
                  </dd>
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
              {solicitud.indicaciones && (
                <p>
                  <strong>Diagnóstico / indicaciones:</strong>{" "}
                  {solicitud.indicaciones}
                </p>
              )}
              <footer>
                Solicitud local · Estado: pendiente ·{" "}
                {solicitud.estudios.length} exámenes
              </footer>
            </article>
            <div className="recepcion-lab-confirmacion">
              <button
                type="button"
                className="lab-boton"
                onClick={() => window.print()}
              >
                <Icon name="fileText" size={16} /> Imprimir solicitud
              </button>
              <button
                type="button"
                className="lab-boton principal"
                onClick={() => {
                  setSolicitud(null);
                  setSeleccion([]);
                  setAviso("");
                  setBusqueda("");
                  setCategoriaId("");
                }}
              >
                Nueva solicitud
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={generar} className="recepcion-lab-formulario">
            <section className="recepcion-lab-paciente">
              {paciente && !cambiarPaciente && <header>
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
              </header>}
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
                    <p>Selecciona un paciente antes de generar la solicitud.</p>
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
            <div className="recepcion-lab-tablero">
              <section className="recepcion-lab-examenes">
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
                  <select
                    aria-label="Filtrar categoría de laboratorio"
                    value={categoriaId}
                    onChange={(e) => setCategoriaId(e.target.value)}
                  >
                    <option value="">Todas las categorías</option>
                    {catalogo.categorias
                      .filter((c) => c.activa)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                  </select>
                </div>
                {grupos.length ? (
                  <div className="lab-catalogo-scroll"><div className="recepcion-lab-grupos">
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
                              <strong title={[`${t.codigo} · ${t.tipoMuestra}`, t.descripcion].filter(Boolean).join(" — ")}>{t.nombre}</strong>
                              <small>{t.codigo}</small></span>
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
                  </div>
                )}
              </section>
              <aside className="recepcion-lab-resumen">
                <header>
                  <h3>Exámenes seleccionados</h3>
                </header>
                {elegidos.length ? (
                  <div className="recepcion-lab-seleccionados">
                    {elegidos.map((t) => (
                      <article key={t.id}>
                        <div>
                          <strong>{t.nombre}</strong>
                        </div>
                        <button
                          type="button"
                          aria-label={`Quitar ${t.nombre} de la solicitud`}
                          onClick={() => elegir(t.id)}
                        >
                          ×
                        </button>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="recepcion-lab-sin-seleccion">
                    Sin selección
                  </p>
                )}
                <div className="lab-decision">
                  <button type="button" className="lab-boton" onClick={salir}>Cancelar</button>
                  <button
                  className="lab-boton principal recepcion-lab-generar"
                  type="submit"
                  disabled={
                    !paciente?.ci ||
                    cambiarPaciente ||
                    !elegidos.length ||
                    guardando
                  }
                >
                  {guardando
                    ? "Generando…"
                    : "Aceptar"}
                </button>
                </div>
              </aside>
            </div>
          </form>
        )}
      </section>
    </dialog>,
    document.body,
  );
}
