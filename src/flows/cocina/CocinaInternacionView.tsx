import { useInternacionesVinculadas } from "../internacion/useInternacionesVinculadas";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Icon from "../../radius/componentes/Icono";
import { HorizontalSubvistaNav } from "../../ui/components/HorizontalSubvistaNav";
import "./CocinaInternacionView.css";
import "./NutricionVisual.css";

type Vista = "pacientes" | "dietas" | "reportes";
export type Dieta = {
  id: number;
  nombre: string;
  tipo: string;
  descripcion: string;
  consistencia: string;
  restricciones: string;
  estado: "Activa" | "Inactiva";
};

export const DIETAS_INICIALES: Dieta[] = [
  {
    id: 1,
    nombre: "Dieta normal",
    tipo: "General",
    descripcion: "Alimentación completa sin restricciones específicas.",
    consistencia: "Sólida",
    restricciones: "Ninguna",
    estado: "Activa",
  },
  {
    id: 2,
    nombre: "Dieta blanda",
    tipo: "Terapéutica",
    descripcion: "Preparaciones suaves y de fácil digestión.",
    consistencia: "Blanda",
    restricciones: "Evitar frituras y condimentos",
    estado: "Activa",
  },
  {
    id: 3,
    nombre: "Dieta líquida",
    tipo: "Transición",
    descripcion: "Líquidos claros y preparaciones coladas.",
    consistencia: "Líquida",
    restricciones: "Sin sólidos",
    estado: "Activa",
  },
  {
    id: 4,
    nombre: "Dieta hiposódica",
    tipo: "Terapéutica",
    descripcion: "Alimentación con contenido reducido de sodio.",
    consistencia: "Sólida",
    restricciones: "Sodio controlado",
    estado: "Activa",
  },
  {
    id: 5,
    nombre: "Dieta para diabético",
    tipo: "Terapéutica",
    descripcion: "Control de carbohidratos simples y porciones.",
    consistencia: "Sólida",
    restricciones: "Sin azúcar añadida",
    estado: "Activa",
  },
];
const CLAVE_DIETAS = "hme:cocina:dietas:v1";
export const leerCatalogoDietas = (): Dieta[] => {
  try {
    const guardadas = window.localStorage.getItem(CLAVE_DIETAS);
    if (guardadas) return JSON.parse(guardadas) as Dieta[];
    window.localStorage.setItem(CLAVE_DIETAS, JSON.stringify(DIETAS_INICIALES));
  } catch { /* Usa el catálogo base si el almacenamiento no está disponible. */ }
  return DIETAS_INICIALES;
};

export function CocinaInternacionView({ vistaInicial = "pacientes", onVistaChange }: { vistaInicial?: Vista; onVistaChange?: (vista: Vista) => void } = {}) {
  const [vista, setVista] = useState<Vista>(vistaInicial);
  const [dietas, setDietas] = useState<Dieta[]>(leerCatalogoDietas);
  const [busqueda, setBusqueda] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState("");
  const [errorDieta, setErrorDieta] = useState("");
  const modalRef = useRef<HTMLFormElement>(null);
  const [creando, setCreando] = useState(false);
  const formularioInicial: Omit<Dieta, "id"> = {
    nombre: "",
    tipo: "General",
    descripcion: "",
    consistencia: "Sólida",
    restricciones: "",
    estado: "Activa",
  };
  const [nuevaDieta, setNuevaDieta] =
    useState<Omit<Dieta, "id">>(formularioInicial);
  const dietasFiltradas = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase("es");
    return dietas.filter((dieta) =>
      (!tipoFiltro || dieta.tipo === tipoFiltro) && (!estadoFiltro || dieta.estado === estadoFiltro) && [
        dieta.nombre,
        dieta.tipo,
        dieta.descripcion,
        dieta.consistencia,
        dieta.restricciones,
      ].some((valor) => valor.toLocaleLowerCase("es").includes(termino)),
    );
  }, [busqueda, dietas, tipoFiltro, estadoFiltro]);
  useEffect(() => { setVista(vistaInicial); }, [vistaInicial]);
  useEffect(() => {
    if (!creando) return;
    const previo = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modalRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => { document.body.style.overflow = overflow; previo?.focus(); };
  }, [creando]);

  const crearDieta = (event: FormEvent) => {
    event.preventDefault();
    if (!nuevaDieta.nombre.trim()) { setErrorDieta("Escribe el nombre de la dieta."); return; }
    const actualizadas: Dieta[] = [...dietas, { ...nuevaDieta, nombre: nuevaDieta.nombre.trim(), id: Math.max(0, ...dietas.map(dieta => dieta.id)) + 1, estado: "Activa" }];
    try { window.localStorage.setItem(CLAVE_DIETAS, JSON.stringify(actualizadas)); }
    catch { setErrorDieta("No se pudo guardar la dieta en este navegador. Inténtalo nuevamente."); return; }
    setDietas(actualizadas);
    setNuevaDieta(formularioInicial);
    setCreando(false);
  };

  return (
    <section className="cocina-internacion">
      <HorizontalSubvistaNav
        className="recepcion-subvistas cocina-internacion-subvistas"
        ariaLabel="Subvistas de cocina internación"
      >
        {(
          [
            [
              "pacientes",
              "Pacientes internados",
              "patient",
              "Dietas y entregas del turno",
            ],
            [
              "dietas",
              "Nutrición",
              "utensils",
              "Catálogo y creación de dietas",
            ],
            [
              "reportes",
              "Reportes",
              "audit",
              "Consumo y entregas de alimentación",
            ],
          ] as const
        ).map(([id, nombre, icono, descripcion]) => (
          <button
            key={id}
            type="button"
            className={vista === id ? "activo" : ""}
            onClick={() => { setVista(id); onVistaChange?.(id); }}
          >
            <span>
              <Icon name={icono} size={17} />
            </span>
            <strong>{nombre}</strong>
            <small>{descripcion}</small>
          </button>
        ))}
      </HorizontalSubvistaNav>

      {vista === "pacientes" && <PacientesInternados />}
      {vista === "dietas" && (
        <div className="cocina-internacion-panel dietas-panel">
          <header>
            <span className="nutricion-cabecera-icono" aria-hidden="true"><Icon name="utensils" size={26} /></span>
            <div>
              <p>CATÁLOGO NUTRICIONAL</p>
              <h3>Dietas disponibles</h3>
              <small>
                Consulta y administra las dietas que pueden recetarse o
                asignarse a un paciente.
              </small>
            </div>
            <button type="button" onClick={() => { setErrorDieta(""); setCreando(true); }}>
              <Icon name="plus" size={16} /> Crear dieta
            </button>
          </header>
          <div className="nutricion-indicadores"><article><span>Dietas registradas</span><strong>{dietas.length}</strong><small>Catálogo nutricional</small></article><article><span>Dietas activas</span><strong>{dietas.filter(dieta => dieta.estado === "Activa").length}</strong><small>Disponibles para indicar</small></article><article><span>Tipos de alimentación</span><strong>{new Set(dietas.map(dieta => dieta.tipo)).size}</strong><small>Según el catálogo registrado</small></article></div>
          <div className="dietas-herramientas">
            <label>
              <Icon name="search" size={17} />
              <input
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar por nombre, consistencia o indicación"
                aria-label="Buscar dieta"
              />
            </label>
            <label className="nutricion-selector"><span>Tipo de dieta</span><select aria-label="Filtrar por tipo de dieta" value={tipoFiltro} onChange={e => setTipoFiltro(e.target.value)}><option value="">Todos los tipos</option>{[...new Set(dietas.map(dieta => dieta.tipo))].map(tipo => <option key={tipo}>{tipo}</option>)}</select></label>
            <label className="nutricion-selector"><span>Estado</span><select aria-label="Filtrar por estado" value={estadoFiltro} onChange={e => setEstadoFiltro(e.target.value)}><option value="">Todos</option><option>Activa</option><option>Inactiva</option></select></label>
            <span>
              {dietasFiltradas.length} dieta
              {dietasFiltradas.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="dietas-tabla-contenedor">
            <div className="cocina-tabla-desplazable" tabIndex={0} role="region" aria-label="Tabla de cocina, desplazamiento horizontal"><table>
              <thead>
                <tr>
                  <th>Dieta</th>
                  <th>Tipo</th>
                  <th>Descripción</th>
                  <th>Consistencia</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {dietasFiltradas.map((dieta) => (
                  <tr key={dieta.id}>
                    <td>
                      <div className="nutricion-dieta-nombre"><span aria-hidden="true"><Icon name="utensils" size={17} /></span><strong>{dieta.nombre}</strong></div>
                    </td>
                    <td><span className="nutricion-tipo">{dieta.tipo}</span></td>
                    <td><span>{dieta.descripcion}</span><small className="nutricion-restricciones"><b>Restricciones:</b> {dieta.restricciones || "Sin registrar"}</small></td>
                    <td>
                      <span className="dieta-consistencia">
                        {dieta.consistencia}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`dieta-estado ${dieta.estado.toLowerCase()}`}
                      >
                        {dieta.estado}
                      </span>
                    </td>
                  </tr>
                ))}
                {dietasFiltradas.length === 0 && (
                  <tr>
                    <td colSpan={5}>
                      <div className="cocina-internacion-vacio">
                        <Icon name="search" size={27} />
                        <strong>No encontramos dietas</strong>
                        <small>
                          Prueba con otro nombre, consistencia o indicación.
                        </small>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table></div>
          </div>
        </div>
      )}
      {vista === "reportes" && <Reportes />}

      {creando && (
        <div
          className="dieta-modal-fondo"
          role="presentation"
          onKeyDown={evento => {
            if (evento.key === "Escape") setCreando(false);
            if (evento.key === "Tab") { const controles = modalRef.current?.querySelectorAll<HTMLElement>("button,input,select,textarea"); if (!controles?.length) return; if (evento.shiftKey && document.activeElement === controles[0]) { evento.preventDefault(); controles[controles.length - 1].focus(); } else if (!evento.shiftKey && document.activeElement === controles[controles.length - 1]) { evento.preventDefault(); controles[0].focus(); } }
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreando(false);
          }}
        >
          <form
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            className="dieta-modal"
            onSubmit={crearDieta}
            aria-label="Crear dieta"
          >
            <header>
              <div>
                <p>NUEVA DIETA</p>
                <h3>Crear dieta</h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setCreando(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </header>
            <div className="dieta-modal-fila dieta-modal-datos-principales">
              <label>
                Nombre de la dieta
                <input
                  required
                  autoFocus
                  value={nuevaDieta.nombre}
                  onChange={(event) =>
                    setNuevaDieta({ ...nuevaDieta, nombre: event.target.value })
                  }
                  placeholder="Ej. Dieta renal"
                />
              </label>
              <label>
                Tipo
                <select
                  value={nuevaDieta.tipo}
                  onChange={(event) =>
                    setNuevaDieta({ ...nuevaDieta, tipo: event.target.value })
                  }
                >
                  <option>General</option>
                  <option>Terapéutica</option>
                  <option>Transición</option>
                  <option>Pediátrica</option>
                  <option>Especial</option>
                </select>
              </label>
              <label>
                Consistencia
                <select
                  value={nuevaDieta.consistencia}
                  onChange={(event) =>
                    setNuevaDieta({
                      ...nuevaDieta,
                      consistencia: event.target.value,
                    })
                  }
                >
                  <option>Sólida</option>
                  <option>Blanda</option>
                  <option>Líquida</option>
                  <option>Semilíquida</option>
                  <option>Mixta</option>
                </select>
              </label>
            </div>
            <label>
              Descripción
              <textarea
                required
                value={nuevaDieta.descripcion}
                onChange={(event) =>
                  setNuevaDieta({
                    ...nuevaDieta,
                    descripcion: event.target.value,
                  })
                }
                placeholder="Describe brevemente la composición de la dieta"
              />
            </label>
            <div className="dieta-modal-fila">
              <label>
                Restricciones
                <input
                  required
                  value={nuevaDieta.restricciones}
                  onChange={(event) =>
                    setNuevaDieta({
                      ...nuevaDieta,
                      restricciones: event.target.value,
                    })
                  }
                  placeholder="Ej. Sin sodio añadido"
                />
              </label>
            </div>
            {errorDieta && <p className="nutricion-error" role="alert">{errorDieta}</p>}
            <footer>
              <button type="button" onClick={() => setCreando(false)}>
                Cancelar
              </button>
              <button type="submit">
                <Icon name="plus" size={16} /> Crear dieta
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}

function PacientesInternados() {
  const internados = useInternacionesVinculadas().filter(
    (r) => r.estado === "confirmada",
  );
  const [buscar, setBuscar] = useState("");
  const visibles = internados.filter((p) =>
    `${p.paciente} ${p.ci} ${p.sala} ${p.cama}`
      .toLocaleLowerCase("es")
      .includes(buscar.toLocaleLowerCase("es")),
  );
  return (
    <div className="cocina-internacion-panel">
      <header>
        <div>
          <p>PACIENTES INTERNADOS</p>
          <h3>Pacientes para alimentación</h3>
        </div>
      </header>
      <div className="cocina-internacion-filtros">
        <input
          aria-label="Buscar paciente internado"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar paciente, CI o cama"
        />
      </div>
      <div className="cocina-tabla-desplazable" tabIndex={0} role="region" aria-label="Tabla de cocina, desplazamiento horizontal"><table>
        <thead>
          <tr>
            <th>Paciente</th>
            <th>CI</th>
            <th>Habitación / cama</th>
            <th>Dieta indicada</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((p) => (
            <tr key={p.id}>
              <td>{p.paciente}</td>
              <td>{p.ci}</td>
              <td>{[p.sala, p.cama].filter(Boolean).join(" / ")}</td>
              <td>Sin indicación nutricional registrada</td>
            </tr>
          ))}
          {!visibles.length && (
            <tr>
              <td colSpan={4}>
                No hay pacientes internados con estos criterios.
              </td>
            </tr>
          )}
        </tbody>
      </table></div>
    </div>
  );
}

function Reportes() {
  return (
    <div className="cocina-internacion-panel">
      <header>
        <div>
          <p>REPORTES DE INTERNACIÓN</p>
          <h3>Consumo y entregas de alimentación</h3>
        </div>
        <button>Exportar reporte</button>
      </header>
      <div className="cocina-internacion-kpis">
        <article>
          <small>Raciones entregadas hoy</small>
          <b>0</b>
        </article>
        <article>
          <small>Pacientes atendidos</small>
          <b>0</b>
        </article>
        <article>
          <small>Entregas pendientes</small>
          <b>0</b>
        </article>
      </div>
      <p className="cocina-internacion-ayuda">
        El reporte consolidará raciones por fecha, turno, tipo de dieta y
        paciente internado.
      </p>
    </div>
  );
}
