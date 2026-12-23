import { historialDietas, registrarDietaInternacion, type RegistroInternacion } from "../internacion/registroInternaciones";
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
        ariaLabel="Subvistas de Nutrición"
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
            <button type="button" onClick={() => { setErrorDieta(""); setCreando(true); }}>
              <Icon name="plus" size={16} /> Crear dieta
            </button>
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

function RegistroDieta({ paciente, cerrar }: { paciente: RegistroInternacion; cerrar: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [activas] = useState(() => leerCatalogoDietas().filter(d => d.estado === "Activa"));
  const [id, elegir] = useState("");
  const [entregada, confirmar] = useState(false);
  const [guardando, guardar] = useState(false);
  const [error, avisar] = useState("");
  const dieta = activas.find(d => String(d.id) === id);
  useEffect(() => {
    const nodo = modal.current!;
    nodo.showModal();
    return () => nodo.close();
  }, []);
  async function registrar(event: FormEvent) {
    event.preventDefault();
    if (!dieta || guardando) return;
    const { nombre, tipo, consistencia, restricciones } = dieta;
    guardar(true);
    try {
      await registrarDietaInternacion(paciente, { nombre, tipo, consistencia, restricciones }, entregada);
      cerrar();
    } catch (e) {
      avisar(e instanceof Error ? e.message : "No se pudo registrar la dieta.");
      guardar(false);
    }
  }
  return (
    <dialog ref={modal} className="registro-dieta" aria-labelledby="registro-dieta-titulo"
      onCancel={e => { e.preventDefault(); if (!guardando) cerrar(); }}>
      <form onSubmit={registrar}>
        <h2 id="registro-dieta-titulo"><Icon name="utensils" size={22} /> Registrar dieta</h2>
        <div className="registro-dieta-paciente">
          <strong>{paciente.paciente}</strong>
          <span>CI {paciente.ci} · Habitación {paciente.sala} · Cama {paciente.cama}</span>
        </div>
        {paciente.dietaRegistrada && <p>Dieta actual <b>{paciente.dietaRegistrada.nombre}</b>.</p>}
        <label>Dieta indicada
          <select required value={id} disabled={guardando || !activas.length} onChange={e => { elegir(e.target.value); confirmar(false); }}>
            <option value="">{activas.length ? "Selecciona una dieta" : "No hay dietas activas"}</option>
            {activas.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
          </select>
        </label>
        {dieta && <div className="registro-dieta-detalle">
          <b>{dieta.tipo} · {dieta.consistencia}</b>
          <p>{dieta.descripcion}</p>
          <p><strong>Restricciones</strong> · {dieta.restricciones || "Sin registrar"}</p>
        </div>}
        {dieta && <label className="nutri-confirmar">
          <input type="checkbox" checked={entregada} disabled={guardando}
            onChange={e => confirmar(e.target.checked)} />
          <span>Confirmo que entregué esta dieta al paciente ahora.</span>
        </label>}
        <small>{entregada ? "Se guardará una entrega con la fecha y hora actuales." : "Se guardará solo la indicación, sin contar una entrega."}</small>
        {error && <p role="alert">{error}</p>}
        <div className="nutricion-opciones">
          <button type="submit" disabled={!dieta || guardando}><Icon name="check" size={16} />{guardando ? "Guardando…" : entregada ? "Registrar entrega" : "Guardar dieta"}</button>
          <button type="button" disabled={guardando} onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </dialog>
  );
}

function HistorialDietas({ paciente, registros }: { paciente: RegistroInternacion; registros: RegistroInternacion[] }) {
  const filas = registros
    .filter(r => r.id === paciente.id || (paciente.pacienteId && r.pacienteId === paciente.pacienteId))
    .flatMap(r => historialDietas(r).map((d, i) => ({
      ...d, clave: r.id + "-" + i, actual: r.id === paciente.id,
      instante: d.fecha ? new Date(d.fecha) : null,
    })))
    .reverse()
    .sort((a, b) => (b.instante?.getTime() ?? 0) - (a.instante?.getTime() ?? 0));
  const cantidad = filas.filter(d => d.entregada).length;
  const zona = "America/La_Paz";
  return (
    <section className="nutri-historial" aria-label="Historial de dietas">
      <div className="nutri-vista-barra">
        <h3>Historial de dietas</h3>
        <span>{cantidad} {cantidad === 1 ? "entrega confirmada" : "entregas confirmadas"}</span>
      </div>
      <div className="cocina-tabla-desplazable" tabIndex={0} role="region" aria-label="Dietas por fecha y hora">
        <table>
          <thead><tr>{["Fecha", "Hora", "Dieta", "Tipo", "Consistencia", "Internación", "Estado"].map(t => <th scope="col" key={t}>{t}</th>)}</tr></thead>
          <tbody>
            {filas.map(d => <tr key={d.clave}>
              <td>{d.instante?.toLocaleDateString("es-BO", { timeZone: zona }) ?? "Sin fecha"}</td>
              <td>{d.instante?.toLocaleTimeString("es-BO", { timeZone: zona, hour12: false }) ?? "—"}</td>
              <td><strong>{d.nombre}</strong></td>
              <td>{d.tipo}</td>
              <td>{d.consistencia}</td>
              <td>{d.actual ? "Actual" : "Anterior"}</td>
              <td><span className={d.entregada ? "nutri-entregada" : "nutri-indicada"}>{d.entregada ? "Entregada" : "Solo indicada"}</span></td>
            </tr>)}
            {!filas.length && <tr><td colSpan={7}>Aún no hay dietas registradas para este paciente.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PacientesInternados() {
  const [registro, seleccionarRegistro] = useState<RegistroInternacion | null>(null);
  const [guardada, setGuardada] = useState(false);
  const [original, setOriginal] = useState("");
  const [confirmarSalida, setConfirmarSalida] = useState(false);
  const tituloNota = useRef<HTMLHeadingElement>(null);
  const [seleccion, setSeleccion] = useState<{ id: string; editar: boolean } | null>(null);
  const [nota, setNota] = useState("");
  const [error, setError] = useState("");
  const [bloqueado, setBloqueado] = useState(false);
  const registros = useInternacionesVinculadas();
  const internados = registros.filter(
    (r) => r.estado === "confirmada",
  );
  const [buscar, setBuscar] = useState("");
  const paciente = internados.find(p => p.id === seleccion?.id);
  function abrir(id: string, editar: boolean) {
    setSeleccion({ id, editar });
    setError("");
    setBloqueado(false);
    try {
      const texto = sessionStorage.getItem("cocina.valoracion." + id) ?? "";
      setOriginal(texto);
      setNota(texto);
    } catch {
      setNota("");
      setBloqueado(true);
      setError("No se pudo consultar la valoración en esta pestaña.");
    }
    setGuardada(false);
    setConfirmarSalida(false);
  }
  function guardarNota(event: FormEvent) {
    event.preventDefault();
    if (!paciente || !seleccion?.editar || bloqueado || !nota.trim()) return;
    try {
      sessionStorage.setItem("cocina.valoracion." + paciente.id, nota.trim());
      setGuardada(true);
      setError("");
      setNota(nota.trim());
      setOriginal(nota.trim());
      setSeleccion({ id: paciente.id, editar: false });
    } catch {
      setError("No se pudo guardar la valoración en esta pestaña.");
    }
  }
  useEffect(() => {
    if (seleccion) tituloNota.current?.focus();
  }, [seleccion]);

  if (seleccion) {
    const editando = seleccion.editar;
    function volver(descartar = false) {
      if (editando && !bloqueado && nota !== original && !descartar) {
        setConfirmarSalida(true);
        return;
      }
      setSeleccion(null);
      setNota("");
      setOriginal("");
    }
    return (
      <section className="nutri-ficha" aria-labelledby="titulo-valoracion">
        <div className="nutri-vista-barra">
          <button type="button" onClick={() => volver()}>
            <Icon name="chevronLeft" size={17} /> Volver a pacientes
          </button>
          <span>{editando ? "Edición" : "Solo lectura"}</span>
        </div>
        <h2 ref={tituloNota} tabIndex={-1} id="titulo-valoracion">
          <Icon name="clipboardMedical" size={24} /> Valoración nutricional
        </h2>
        {paciente ? <>
          <dl className="nutri-identidad">
            <div><dt>Paciente</dt><dd>{paciente.paciente}</dd></div>
            <div><dt>Cédula de identidad</dt><dd>{paciente.ci || "Sin registro"}</dd></div>
            <div><dt>Habitación</dt><dd>{paciente.sala || "—"}</dd></div>
            <div><dt>Cama</dt><dd>{paciente.cama || "—"}</dd></div>
          </dl>
          {!editando && <HistorialDietas paciente={paciente} registros={registros} />}
          <form onSubmit={guardarNota}>
            <div className="nutri-vista-barra">
              <h3 id="nutri-nota">Observaciones nutricionales</h3>
              {editando && <small>{nota.length} / 3000</small>}
            </div>
            {editando ? (
              <textarea aria-labelledby="nutri-nota" aria-describedby="nutri-alcance" required
                rows={9} maxLength={3000} disabled={bloqueado} value={nota}
                placeholder="Registra las observaciones de la valoración y los aspectos que requieren seguimiento."
                onChange={e => { setNota(e.target.value); setConfirmarSalida(false); }} />
            ) : !bloqueado && <p className="nutri-lectura">{nota || "Aún no hay una valoración en esta pestaña."}</p>}
            {guardada && <strong role="status">Valoración guardada en esta pestaña.</strong>}
            {error && <p role="alert">{error}</p>}
            <div className="nutri-vista-barra nutri-acciones">
              <small id="nutri-alcance">La nota se conserva hasta cerrar esta pestaña. No se incorpora al expediente ni cambia la dieta indicada.</small>
              {editando ? (
                <button className="nutri-primario" type="submit" disabled={bloqueado || !nota.trim()}>
                  <Icon name="check" size={17} /> Guardar valoración
                </button>
              ) : (
                <button key="editar" className="nutri-primario" type="button" disabled={bloqueado} onClick={() => abrir(paciente.id, true)}>
                  <Icon name="edit" size={17} /> {nota ? "Editar valoración" : "Registrar valoración"}
                </button>
              )}
            </div>
          </form>
        </> : <p role="alert">La internación ya no está disponible.</p>}
        {confirmarSalida && <div className="nutri-aviso" role="alert">
          <strong>Hay cambios sin guardar.</strong>
          <button type="button" onClick={() => setConfirmarSalida(false)}>Seguir editando</button>
          <button type="button" onClick={() => volver(true)}>Descartar y volver</button>
        </div>}
      </section>
    );
  }

  const visibles = internados.filter((p) =>
    `${p.paciente} ${p.ci} ${p.sala} ${p.cama}`
      .toLocaleLowerCase("es")
      .includes(buscar.toLocaleLowerCase("es")),
  );
  return (
    <div className="cocina-internacion-panel nutri-pacientes-panel">
      <div className="nutri-pacientes-barra">
        <div className="nutri-pacientes-titulo"><span className="nutri-pacientes-icono" aria-hidden="true"><Icon name="utensils" size={23} /></span><div><h3>Pacientes internados</h3><p>{internados.length} {internados.length === 1 ? 'paciente internado' : 'pacientes internados'} · Registro y valoración nutricional</p></div></div>
        <label className="nutri-pacientes-buscar"><Icon name="search" size={18} /><input
          aria-label="Buscar paciente internado"
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
          placeholder="Buscar paciente, CI o cama"
        />{buscar && <button type="button" aria-label="Limpiar búsqueda de pacientes" onClick={() => setBuscar('')}><Icon name="close" size={15} /></button>}</label>
      </div>
      <div className="nutri-pacientes-resumen"><span><i aria-hidden="true" />{internados.filter(p => !!p.dietaRegistrada?.nombre).length} con dieta registrada</span><span className="pendientes"><i aria-hidden="true" />{internados.filter(p => !p.dietaRegistrada?.nombre).length} sin dieta registrada</span>{buscar && <small>{visibles.length} {visibles.length === 1 ? 'resultado' : 'resultados'}</small>}</div>
      <div className="cocina-tabla-desplazable" tabIndex={0} role="region" aria-label="Tabla de cocina, desplazamiento horizontal"><table>
        <thead>
          <tr>
            <th scope="col">Paciente</th>
            <th scope="col">CI</th>
            <th scope="col">Habitación / cama</th>
            <th scope="col">Dieta indicada</th>
            <th scope="col">Opciones</th>
          </tr>
        </thead>
        <tbody>
          {visibles.map((p) => (
            <tr key={p.id}>
              <th scope="row"><div className="nutri-paciente-nombre"><span aria-hidden="true"><Icon name="patient" size={20} /></span><strong>{p.paciente}</strong></div></th>
              <td className="nutri-paciente-ci">{p.ci || 'Sin registro'}</td>
              <td><span className="nutri-paciente-cama"><Icon name="building" size={15} />{[p.sala, p.cama].filter(Boolean).join(" / ") || 'Sin asignar'}</span></td>
              <td>{p.dietaRegistrada?.nombre ? <span className="nutri-paciente-dieta registrada"><Icon name="utensils" size={14} />{p.dietaRegistrada.nombre}</span> : <span className="nutri-paciente-dieta pendiente"><i aria-hidden="true" />Sin dieta registrada</span>}</td>
              <td>
                <div className="nutricion-opciones">
                  <button type="button" className="nutri-registrar" aria-label={`Registrar dieta de ${p.paciente}`} onClick={() => seleccionarRegistro(p)}>
                    <Icon name="utensils" size={16} /> Registrar dieta
                  </button>
                  <button type="button" className="nutri-valorar" aria-label={`Registrar valoración nutricional de ${p.paciente}`} onClick={() => abrir(p.id, true)}>
                    <Icon name="audit" size={16} /> Valoración
                  </button>
                  <button type="button" className="nutri-ver" aria-label={`Ver valoración nutricional de ${p.paciente}`} onClick={() => abrir(p.id, false)}>
                    <Icon name="eye" size={16} /> Ver
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {!visibles.length && (
            <tr>
              <td colSpan={5}>
                <div className="cocina-internacion-vacio nutri-pacientes-vacio"><Icon name={buscar ? 'search' : 'patient'} size={28} /><strong>{buscar ? 'No encontramos pacientes' : 'Sin pacientes internados'}</strong><small>{buscar ? 'Prueba con otro nombre, CI o cama.' : 'Los pacientes con internación confirmada aparecerán aquí.'}</small>{buscar && <button type="button" onClick={() => setBuscar('')}>Limpiar búsqueda</button>}</div>
              </td>
            </tr>
          )}
        </tbody>
      </table></div>
      {registro && <RegistroDieta paciente={registro} cerrar={() => seleccionarRegistro(null)} />}

    </div>
  );
}

function Reportes() {
  const internados = useInternacionesVinculadas().filter(
    (registro) => registro.estado === "confirmada",
  );
  const fecha = new Date().toLocaleDateString("es-BO", { timeZone: "America/La_Paz" });
  const columnas = ["Paciente", "Habitación / cama", "Turno", "Dieta indicada", "Raciones", "Estado de entrega"];
  const filas = internados.map((p) => ({
    id: p.id,
    valores: [p.paciente, [p.sala, p.cama].filter(Boolean).join(" / ") || "—",
      "—", p.dietaRegistrada?.nombre || "—", "—", "Sin registro"],
  }));
  const [error, setError] = useState("");
  async function exportar() {
    setError("");
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"), import("jspdf-autotable"),
      ]);
      const pdf = new jsPDF({ orientation: "landscape" });
      pdf.text("Alimentación de pacientes internados · " + fecha, 14, 16);
      pdf.setFontSize(10);
      pdf.text("Sin registro indica que no hay datos disponibles para confirmar la entrega.", 14, 24);
      autoTable(pdf, { startY: 30, head: [columnas], body: filas.map(fila => fila.valores) });
      pdf.save("alimentacion-internacion.pdf");
    } catch {
      setError("No se pudo generar el reporte. Inténtalo de nuevo.");
    }
  }
  return (
    <div className="cocina-internacion-panel">
      <header style={{ justifyContent: "flex-end" }}>
        <button type="button" disabled={!filas.length} onClick={exportar}>Exportar reporte</button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="cocina-internacion-kpis">
        {["Raciones entregadas hoy", "Pacientes atendidos", "Entregas pendientes"].map(titulo => (
          <article key={titulo}>
            <small>{titulo}</small>
            <b aria-label="Sin datos">—</b>
          </article>
        ))}
      </div>
      <h4>Detalle por paciente · {fecha}</h4>
      <div className="cocina-tabla-desplazable reporte-internacion-tabla" tabIndex={0} role="region" aria-label="Detalle de alimentación">
        <table aria-label="Alimentación de pacientes internados">
          <thead><tr>{columnas.map(titulo => <th scope="col" key={titulo}>{titulo}</th>)}</tr></thead>
          <tbody>
            {filas.map(fila => (
              <tr key={fila.id}>
                {fila.valores.map((valor, i) => <td key={columnas[i]}>{valor}</td>)}
              </tr>
            ))}
            {!filas.length && (
              <tr><td colSpan={columnas.length}>
                <div className="cocina-internacion-vacio">
                  <Icon name="utensils" size={28} />
                  <strong>No hay internaciones confirmadas</strong>
                  <small>Los pacientes aparecerán aquí al confirmar su internación.</small>
                </div>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="cocina-internacion-ayuda">El guion indica que no hay datos disponibles para confirmar las entregas.</p>
    </div>
  );
}
