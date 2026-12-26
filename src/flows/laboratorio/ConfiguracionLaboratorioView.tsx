import { MigracionLaboratorio } from "./MigracionLaboratorio";
import { BuscadorExamenInventario } from "./BuscadorExamenInventario";
import { createPortal } from "react-dom";
import { ValoresReferenciaView, cargarReferencias, type ReferenciaGuardada } from "./ValoresReferenciaView";
import { AvisoTemporal } from "../../radius/componentes/AvisoTemporal";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Icon from "../../radius/componentes/Icono";
import {
  guardarCategoriaLaboratorio,
  guardarTipoLaboratorio,
  leerCatalogoLaboratorio,
  suscribirCatalogoLaboratorio,
  type CategoriaLaboratorio,
  type ConfiguracionLaboratorio,
  type ParametroLaboratorio,
  type TipoLaboratorio,
} from "./catalogoLaboratorio";
import "./LaboratorioView.css";
import "./ConfiguracionLaboratorioView.css";
import { ReferenciaLaboratorio } from "./ReferenciaLaboratorio";
import { EditorFormulaLaboratorio } from "./EditorFormulaLaboratorio";

export function ConfiguracionLaboratorioView() {
  const [catalogo, setCatalogo] = useState<ConfiguracionLaboratorio>({
    categorias: [],
    tipos: [],
  });
  const [vista, setVista] = useState<"tipos" | "categorias" | "referencias">("tipos");
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("todos");
  const [tipo, setTipo] = useState<TipoLaboratorio | null>(null);
  const [categoria, setCategoria] = useState<CategoriaLaboratorio | null>(null);
  const [modificado, setModificado] = useState(false);
  const [focoReferencias, setFocoReferencias] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  useEffect(() => {
    const cargar = () => {
      try {
        setCatalogo(leerCatalogoLaboratorio());
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
    };
    cargar();
    return suscribirCatalogoLaboratorio(cargar);
  }, []);
  const continuar = () =>
    !modificado ||
    window.confirm("Hay cambios sin guardar. ¿Quieres descartarlos?");
  const editarTipo = (nuevo: TipoLaboratorio | null, referencias = false) => {
    if (!continuar()) return;
    setFocoReferencias(referencias);
    setTipo(nuevo);
    setModificado(false);
    setMensaje("");
  };
  const editarCategoria = (nueva: CategoriaLaboratorio | null) => {
    if (!continuar()) return;
    setCategoria(nueva);
    setModificado(false);
    setMensaje("");
  };
  const cambiarVista = (nueva: typeof vista) => {
    if (!continuar()) return;
    setVista(nueva);
    setTipo(null);
    setCategoria(null);
    setModificado(false);
    setBusqueda("");
    setMensaje("");
  };
  const operar = async (accion: () => Promise<void>, texto: string) => {
    try {
      await accion();
      setMensaje(texto);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const visibles = catalogo.tipos.filter(
    (t) =>
      `${t.codigo} ${t.nombre}`
        .toLocaleLowerCase()
        .includes(busqueda.trim().toLocaleLowerCase()) &&
      (estado === "todos" || t.activo === (estado === "activo")),
  );
  const categorias = catalogo.categorias.filter((c) =>
    c.nombre.toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase()),
  );
  const nuevoTipo = (): TipoLaboratorio => ({
    id: crypto.randomUUID(),
    codigo: "",
    nombre: "",
    categoriaId: "",
    tipoMuestra: "",
    descripcion: "",
    activo: true,
    parametros: [
      {
        id: crypto.randomUUID(),
        nombre: "",
        tipo: "numero",
        unidad: "",
        referencia: "",
      },
    ],
  });

  return (
    <section
      className="laboratorio-vista lab-configuracion"
      aria-label="Configuración de laboratorios"
    >
      <header className="lab-cabecera">
        <div>
          <h2>Configuración de laboratorios</h2>
          <p>
            Define los exámenes y los parámetros que se registrarán en sus
            resultados.
          </p>
        </div>
      </header>
      <MigracionLaboratorio />
      <nav className="lab-config-nav" aria-label="Configuración de laboratorios">
        <button
          type="button"
          aria-pressed={vista === "tipos"}
          className={vista === "tipos" ? "activo" : ""}
          onClick={() => cambiarVista("tipos")}
        >
          <span>
            <Icon name="lab" size={17} />
          </span>
          <strong>Tipos de laboratorio</strong>
          <b>{catalogo.tipos.length}</b>
        </button>

        <button type="button" aria-pressed={vista === "referencias"} className={vista === "referencias" ? "activo" : ""} onClick={() => cambiarVista("referencias")}><span><Icon name="settings" size={17} /></span><strong>Valores de referencia</strong></button>
      </nav>
      {vista === "referencias" ? <ValoresReferenciaView /> : <>
      <div className="lab-filtros">
        <label className="lab-busqueda">
          <Icon name="search" size={17} />
          <input
            aria-label={
              vista === "tipos"
                ? "Buscar tipo de laboratorio"
                : "Buscar categoría"
            }
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder={
              vista === "tipos"
                ? "Buscar por código o nombre"
                : "Buscar categoría"
            }
          />
        </label>
        {vista === "tipos" && (
          <>

            <label>
              Estado
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
              >
                <option value="todos">Todos</option>
                <option value="activo">Activos</option>
                <option value="inactivo">Inactivos</option>
              </select>
            </label>
            <button type="button" className="lab-boton principal" onClick={() => editarTipo(nuevoTipo())}><Icon name="plus" size={15} /> Crear tipo de laboratorio</button>
          </>
        )}
      </div>
      {error && (
        <p className="lab-error" role="alert">
          {error}
        </p>
      )}
      {mensaje && <AvisoTemporal mensaje={mensaje} />}
      <div
        className={`lab-config-tablero ${categoria ? "con-editor" : ""}`}
      >
        <section className="lab-bandeja panel">
          <header>
            <h3>
              {vista === "tipos"
                ? "Catálogo de exámenes"
                : "Categorías de laboratorio"}
            </h3>
            <span>
              {vista === "tipos" ? visibles.length : categorias.length}{" "}
              registros
            </span>
          </header>
          <div className="lab-tabla-scroll">
            <table>
              <thead>
                <tr>
                  {vista === "tipos" ? (
                    <>
                      <th>Código</th>
                      <th>Nombre</th>
                      <th>Muestra</th>
                      <th>Parámetros</th>
                    </>
                  ) : (
                    <>
                      <th>Nombre</th>
                      <th>Descripción</th>
                      <th>Tipos asociados</th>
                    </>
                  )}
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {vista === "tipos"
                  ? visibles.map((t) => (
                      <tr
                        key={t.id}
                        className={tipo?.id === t.id ? "seleccionada" : ""}
                      >
                        <td>
                          <small>{t.codigo}</small>
                        </td>
                        <td>
                          <strong>{t.nombre}</strong>
                        </td>

                        <td>{t.tipoMuestra || "Sin especificar"}</td>
                        <td>
                          <small>
                            {t.parametros.length}{" "}
                            {t.parametros.length === 1
                              ? "parámetro"
                              : "parámetros"}
                          </small>
                          <small>
                            {
                              t.parametros.filter((p) => p.referencia.trim())
                                .length
                            }
                            /{t.parametros.length} con referencia
                          </small>
                        </td>
                        <td>
                          <span
                            className={`lab-estado ${t.activo ? "completado" : "pendiente"}`}
                          >
                            {t.activo ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        <td>
                          <div className="lab-config-acciones">
                            <button
                              type="button"
                              className="lab-boton"
                              aria-label={`Editar ${t.nombre}`}
                              onClick={() => editarTipo(t)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="lab-config-enlace"
                              aria-label={`Configurar referencias de ${t.nombre}`}
                              onClick={() => editarTipo(t, true)}
                            >
                              Referencias
                            </button>
                            <button
                              type="button"
                              className="lab-config-enlace"
                              aria-label={`${t.activo ? "Desactivar" : "Activar"} ${t.nombre}`}
                              disabled={tipo?.id === t.id}
                              onClick={() =>
                                operar(
                                  () =>
                                    guardarTipoLaboratorio({
                                      ...t,
                                      activo: !t.activo,
                                    }),
                                  t.activo
                                    ? "Tipo de laboratorio desactivado."
                                    : "Tipo de laboratorio activado.",
                                )
                              }
                            >
                              {t.activo ? "Desactivar" : "Activar"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  : categorias.map((c) => (
                      <tr
                        key={c.id}
                        className={categoria?.id === c.id ? "seleccionada" : ""}
                      >
                        <td>
                          <strong>{c.nombre}</strong>
                        </td>
                        <td>{c.descripcion || "—"}</td>
                        <td>
                          {
                            catalogo.tipos.filter((t) => t.categoriaId === c.id)
                              .length
                          }
                        </td>
                        <td>
                          <span
                            className={`lab-estado ${c.activa ? "completado" : "pendiente"}`}
                          >
                            {c.activa ? "Activa" : "Inactiva"}
                          </span>
                        </td>
                        <td>
                          <div className="lab-config-acciones">
                            <button
                              type="button"
                              className="lab-boton"
                              aria-label={`Editar categoría ${c.nombre}`}
                              onClick={() => editarCategoria(c)}
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              className="lab-config-enlace"
                              disabled={categoria?.id === c.id}
                              aria-label={`${c.activa ? "Desactivar" : "Activar"} categoría ${c.nombre}`}
                              onClick={() =>
                                operar(
                                  () =>
                                    guardarCategoriaLaboratorio({
                                      ...c,
                                      activa: !c.activa,
                                    }),
                                  c.activa
                                    ? "Categoría desactivada. Sus tipos no estarán disponibles en nuevas órdenes."
                                    : "Categoría activada.",
                                )
                              }
                            >
                              {c.activa ? "Desactivar" : "Activar"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {!(vista === "tipos" ? visibles.length : categorias.length) && (
            <div className="lab-vacio">
              <Icon name="lab" size={28} />
              <strong>No hay registros con estos filtros</strong>
              <p>Cambia la búsqueda o crea un registro.</p>
            </div>
          )}
        </section>
        {vista === "tipos" && tipo && (
          <ModalTipoLaboratorio onCerrar={() => editarTipo(null)}>
          <EditorTipo
            key={tipo.id}
            inicial={tipo}
            existente={catalogo.tipos.some((t) => t.id === tipo.id)}
            categorias={catalogo.categorias}
            catalogo={catalogo.tipos}
            focoReferencias={focoReferencias}
            onCambio={() => setModificado(true)}
            onCerrar={() => editarTipo(null)}
            onGuardado={() => {
              setTipo(null);
              setModificado(false);
              setMensaje(
                "Tipo de laboratorio guardado correctamente.",
              );
            }}
          />
          </ModalTipoLaboratorio>
        )}
        {vista === "categorias" && categoria && (
          <EditorCategoria
            key={categoria.id}
            inicial={categoria}
            existente={catalogo.categorias.some((c) => c.id === categoria.id)}
            onCambio={() => setModificado(true)}
            onCerrar={() => editarCategoria(null)}
            onGuardado={() => {
              setCategoria(null);
              setModificado(false);
              setMensaje("Categoría de laboratorio guardada.");
            }}
          />
        )}
      </div>
      </>}
    </section>
  );
}

function ModalTipoLaboratorio({ children, onCerrar }: { children: ReactNode; onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const elemento = dialogo.current;
    elemento?.showModal();
    return () => { elemento?.close(); };
  }, []);
  return createPortal(
    <dialog ref={dialogo} className="lab-configuracion lab-tipo-modal" aria-label="Configurar tipo de laboratorio"
      onCancel={e => { e.preventDefault(); onCerrar(); }}>
      {children}
    </dialog>, document.body,
  );
}

function EditorTipo({
  inicial,
  existente,
  categorias,
  catalogo,
  focoReferencias,
  onCambio,
  onCerrar,
  onGuardado,
}: {
  inicial: TipoLaboratorio;
  existente: boolean;
  categorias: CategoriaLaboratorio[];
  catalogo: TipoLaboratorio[];
  focoReferencias: boolean;
  onCambio: () => void;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [tipo, setTipo] = useState(() => structuredClone(inicial));
  const [revisionInicial] = useState(() => leerCatalogoLaboratorio().revision);
  const [guardando, setGuardando] = useState(false);
  const [analisisAbiertos, setAnalisisAbiertos] = useState<Set<string>>(() => new Set(focoReferencias && inicial.parametros[0] ? [inicial.parametros[0].id] : []));
  const [referencias, setReferencias] = useState<ReferenciaGuardada[]>([]);
  const [seleccionReferencia, setSeleccionReferencia] = useState<Record<string, string>>({});
  const [errorReferencias, setErrorReferencias] = useState("");
  useEffect(() => {
    let activo = true;
    cargarReferencias().then(datos => { if (activo) setReferencias(datos.filter(r => r.activo)); })
      .catch(e => { if (activo) setErrorReferencias(e.message); });
    return () => { activo = false; };
  }, []);
  const [error, setError] = useState("");
  const formulario = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (focoReferencias)
      formulario.current
        ?.querySelector<HTMLElement>(
          ".lab-config-referencia:not(.lab-config-formula) select, .lab-config-referencia:not(.lab-config-formula) textarea",
        )
        ?.focus();
  }, [focoReferencias]);
  const cambiar = (nuevo: TipoLaboratorio) => {
    setTipo(nuevo);
    onCambio();
    setError("");
  };
  const parametro = (
    id: string,
    campo: keyof ParametroLaboratorio,
    valor: string,
  ) =>
    cambiar({
      ...tipo,
      parametros: tipo.parametros.map((p) =>
        p.id === id ? { ...p, [campo]: valor } : p,
      ),
    });
  const mover = (indice: number, direccion: number) => {
    const nuevos = [...tipo.parametros];
    [nuevos[indice], nuevos[indice + direccion]] = [
      nuevos[indice + direccion],
      nuevos[indice],
    ];
    cambiar({ ...tipo, parametros: nuevos });
  };
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (!tipo.inventarioId) throw new Error("Selecciona un examen registrado en el inventario.");
      if (guardando) return;
      setGuardando(true);
      await guardarTipoLaboratorio(tipo, revisionInicial);
      onGuardado();
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setGuardando(false);
    }
  };
  return (
    <aside
      className="lab-detalle panel lab-config-editor"
      aria-label={
        existente ? `Editar ${inicial.nombre}` : "Crear tipo de laboratorio"
      }
    >
      <header>
        <div>
          <h3>
            {existente
              ? "Editar tipo de laboratorio"
              : "Crear tipo de laboratorio"}
          </h3>
          <p>Examen y parámetros del resultado</p>
        </div>
        <button
          type="button"
          className="lab-cerrar"
          aria-label="Cerrar configuración del tipo"
          onClick={onCerrar}
        >
          ×
        </button>
      </header>
      <form ref={formulario} onSubmit={guardar}>
        <div className="lab-config-campos">
          <BuscadorExamenInventario valor={tipo} onSeleccionar={item => cambiar({ ...tipo, inventarioId: item.id, codigo: item.codigo, nombre: item.nombre })} onLimpiar={() => cambiar({ ...tipo, inventarioId: undefined, codigo: "", nombre: "" })} />
          <label>
            Tipo de muestra
            <input
              maxLength={80}
              value={tipo.tipoMuestra}
              onChange={(e) =>
                cambiar({ ...tipo, tipoMuestra: e.target.value })
              }
              placeholder="Ej. Sangre, orina"
            />
          </label>
        </div>
        <label className="lab-observacion">
          Descripción
          <textarea
            value={tipo.descripcion}
            onChange={(e) => cambiar({ ...tipo, descripcion: e.target.value })}
            placeholder="Descripción o indicaciones del examen"
          />
        </label>
        <fieldset className="lab-config-informacion-examen lab-config-opciones-examen">
          <legend>Opciones del examen</legend>
          <div className="lab-config-opciones-en-linea">
            {([['Notas', 'mostrarNotas', 'notas'], ['Metodología', 'mostrarMetodologia', 'metodologia']] as const).map(([nombre, habilitado, texto]) => (
              <label key={habilitado} className="lab-config-activo">
                <input type="checkbox" checked={tipo[habilitado] ?? Boolean(tipo[texto])}
                  onChange={e => cambiar({ ...tipo, [habilitado]: e.target.checked })} />{nombre}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="lab-config-parametros-titulo"><h4>Análisis del laboratorio</h4><span>{tipo.parametros.length}</span></div>
        <p className="lab-config-ayuda">Agrega todos los análisis de este examen y guarda la configuración completa. El orden de los análisis será el orden de los resultados.</p>
        {errorReferencias && <p role="alert" className="lab-error">{errorReferencias}</p>}
        <datalist id="categorias-analisis-laboratorio">{[...new Set([...categorias.map(c => c.nombre), ...catalogo.flatMap(t => t.parametros.map(p => p.categoria || "")), ...tipo.parametros.map(p => p.categoria || "")])].filter(Boolean).map(nombre => <option key={nombre} value={nombre} />)}</datalist>
        {tipo.parametros.map((p, indice) => (
          <fieldset key={p.id} className="lab-config-parametro">
            <legend>Análisis {indice + 1}{p.nombre ? " · " + p.nombre : ""}</legend>
            <div className="lab-config-campos lab-config-analisis-esenciales">
              <label>Nombre
                <input required maxLength={120} value={p.nombre} onChange={e => parametro(p.id, "nombre", e.target.value)} placeholder="Ej. Creatinina" />
              </label>
              <label>Categoría
                <input maxLength={100} value={p.categoria || ""} list="categorias-analisis-laboratorio" onChange={e => parametro(p.id, "categoria", e.target.value)} placeholder="Ej. Bioquímica" />
              </label>
              <label>Valor de referencia
                <input maxLength={2000} value={p.referencia} list={"referencias-" + p.id} placeholder="Ej. 0.7 - 1.3 mg/dL"
                  onChange={e => {
                    const valor = e.target.value;
                    const ref = referencias.find(r => r.numerico === (p.tipo === "numero") && (r.nombre === valor || r.referencia === valor));
                    setSeleccionReferencia(actual => ({ ...actual, [p.id]: ref?.id || "" }));
                    cambiar({ ...tipo, parametros: tipo.parametros.map(actual => actual.id === p.id ? {
                      ...actual, referencia: ref?.referencia ?? valor,
                      rangoReferencia: ref?.rango ?? undefined,
                      ...(ref ? { unidad: ref.unidad, tipo: ref.numerico ? "numero" as const : "texto" as const } : {}),
                    } : actual) });
                  }} />
                <datalist id={"referencias-" + p.id}>{referencias.filter(r => r.numerico === (p.tipo === "numero")).map(r => <option key={r.id} value={r.referencia} label={r.nombre} />)}</datalist>
              </label>
            </div>
            <div className="lab-config-tarjeta-acciones">
              <span>{p.formula ? "Con fórmula" : ""}</span>
              <button type="button" className="lab-boton" aria-expanded={analisisAbiertos.has(p.id)} aria-controls={"detalles-" + p.id}
                aria-label={(analisisAbiertos.has(p.id) ? "Ocultar" : "Mostrar") + " opciones del análisis " + (indice + 1)}
                onClick={() => setAnalisisAbiertos(actual => { const nuevo = new Set(actual); if (nuevo.has(p.id)) nuevo.delete(p.id); else nuevo.add(p.id); return nuevo; })}>
                {analisisAbiertos.has(p.id) ? "Ocultar" : "Fórmula y opciones"}
              </button>
            </div>
            {analisisAbiertos.has(p.id) && <div id={"detalles-" + p.id} className="lab-config-detalles-analisis">
            <EditorFormulaLaboratorio
              parametro={p}
              estudio={tipo}
              catalogo={catalogo}
              onCambio={(formula) =>
                cambiar({
                  ...tipo,
                  parametros: tipo.parametros.map((actual) =>
                    actual.id === p.id
                      ? {
                          ...actual,
                          formula,
                          ...(formula ? { tipo: "numero" as const } : {}),
                        }
                      : actual,
                  ),
                })
              }
            />
            <details className="lab-opciones-avanzadas" open={focoReferencias || undefined}>
              <summary>Unidad y referencia detallada (opcional)</summary>
            <div className="lab-config-campos">
              <label>
                Tipo de resultado
                <select
                  disabled={!!p.formula}
                  value={p.tipo}
                  onChange={(e) =>
                    cambiar({
                      ...tipo,
                      parametros: tipo.parametros.map((actual) =>
                        actual.id === p.id
                          ? {
                              ...actual,
                              tipo: e.target
                                .value as ParametroLaboratorio["tipo"],
                              rangoReferencia:
                                e.target.value === "texto"
                                  ? undefined
                                  : actual.rangoReferencia,
                            }
                          : actual,
                      ),
                    })
                  }
                >
                  <option value="numero">Numérico</option>
                  <option value="texto">Texto / cualitativo</option>
                </select>
              </label>
              <label>
                Unidad de medida
                <input
                  maxLength={40}
                  value={p.unidad}
                  onChange={(e) => parametro(p.id, "unidad", e.target.value)}
                  placeholder="Ej. mg/dL"
                />
              </label>

            </div>
            <label>Valor de referencia guardado
              <select value={seleccionReferencia[p.id] || ""} onChange={e => {
                const id = e.target.value;
                setSeleccionReferencia(actual => ({ ...actual, [p.id]: id }));
                const ref = referencias.find(r => r.id === id);
                if (ref) cambiar({ ...tipo, parametros: tipo.parametros.map(actual => actual.id === p.id
                  ? { ...actual, unidad: ref.unidad, referencia: ref.referencia, rangoReferencia: ref.rango ?? undefined }
                  : actual) });
              }}>
                <option value="">Configurar manualmente</option>
                {referencias.filter(r => r.numerico === (p.tipo === "numero")).map(r => <option key={r.id} value={r.id}>{r.nombre}{r.unidad ? " · " + r.unidad : ""}</option>)}
              </select>
            </label>
            {errorReferencias && <p role="alert">{errorReferencias}</p>}
            <ReferenciaLaboratorio key={p.id + (seleccionReferencia[p.id] || "")}
              referencia={p.referencia}
              rango={p.rangoReferencia}
              numerico={p.tipo === "numero"}
              onCambio={(referencia, rangoReferencia) =>
                cambiar({
                  ...tipo,
                  parametros: tipo.parametros.map((actual) =>
                    actual.id === p.id
                      ? { ...actual, referencia, rangoReferencia }
                      : actual,
                  ),
                })
              }
            />
            <div className="lab-config-campos una-columna">
              <label>
                Nota de referencia
                <input
                  maxLength={400}
                  value={p.notaReferencia || ""}
                  onChange={(e) =>
                    parametro(p.id, "notaReferencia", e.target.value)
                  }
                  placeholder="Contexto: edad, sexo u objetivo clínico"
                />
              </label>
            </div>
            </details>
            </div>}
            <div className="lab-config-orden">
              <button
                type="button"
                disabled={indice === 0}
                onClick={() => mover(indice, -1)}
                aria-label={`Subir parámetro ${indice + 1}`}
              >
                ↑ Subir
              </button>
              <button
                type="button"
                disabled={indice === tipo.parametros.length - 1}
                onClick={() => mover(indice, 1)}
                aria-label={`Bajar parámetro ${indice + 1}`}
              >
                ↓ Bajar
              </button>
              <button
                type="button"
                disabled={tipo.parametros.length === 1}
                className="lab-config-quitar"
                onClick={() =>
                  cambiar({
                    ...tipo,
                    parametros: tipo.parametros.filter((r) => r.id !== p.id),
                  })
                }
                aria-label={`Quitar parámetro ${indice + 1}`}
              >
                Quitar
              </button>
            </div>
          </fieldset>
        ))}
        <button
          type="button"
          className="lab-agregar"
          onClick={() =>
            cambiar({
              ...tipo,
              parametros: [
                ...tipo.parametros,
                {
                  id: crypto.randomUUID(),
                  nombre: "",
                  tipo: "numero",
                  unidad: "",
                  referencia: "",
                },
              ],
            })
          }
        >
          <Icon name="plus" size={15} /> Agregar análisis
        </button>
        <label className="lab-config-activo">
          <input
            type="checkbox"
            checked={tipo.activo}
            onChange={(e) => cambiar({ ...tipo, activo: e.target.checked })}
          />{" "}
          Tipo de laboratorio activo
        </label>
        {error && (
          <p role="alert" className="lab-error">
            {error}
          </p>
        )}
        <footer className="lab-acciones">
          <button type="button" className="lab-boton" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" disabled={guardando} className="lab-boton principal">
            Guardar toda la configuración
          </button>
        </footer>
      </form>
    </aside>
  );
}

function EditorCategoria({
  inicial,
  existente,
  onCambio,
  onCerrar,
  onGuardado,
}: {
  inicial: CategoriaLaboratorio;
  existente: boolean;
  onCambio: () => void;
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [categoria, setCategoria] = useState({ ...inicial });
  const [revisionInicial] = useState(() => leerCatalogoLaboratorio().revision);
  const [error, setError] = useState("");
  const primerCampo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    primerCampo.current?.focus();
  }, []);
  const cambiar = (nueva: CategoriaLaboratorio) => {
    setCategoria(nueva);
    onCambio();
    setError("");
  };
  return (
    <aside
      className="lab-detalle panel lab-config-editor"
      aria-label={
        existente
          ? `Editar categoría ${inicial.nombre}`
          : "Crear categoría de laboratorio"
      }
    >
      <header>
        <h3>{existente ? "Editar categoría" : "Crear categoría"}</h3>
        <button
          type="button"
          className="lab-cerrar"
          aria-label="Cerrar configuración de categoría"
          onClick={onCerrar}
        >
          ×
        </button>
      </header>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await guardarCategoriaLaboratorio(categoria, revisionInicial);
            onGuardado();
          } catch (error) {
            setError((error as Error).message);
          }
        }}
      >
        <div className="lab-config-campos una-columna">
          <label>
            Nombre de la categoría
            <input
              ref={primerCampo}
              required
              maxLength={100}
              value={categoria.nombre}
              onChange={(e) =>
                cambiar({ ...categoria, nombre: e.target.value })
              }
              placeholder="Ej. Inmunología"
            />
          </label>
        </div>
        <label className="lab-observacion">
          Descripción
          <textarea
            value={categoria.descripcion}
            onChange={(e) =>
              cambiar({ ...categoria, descripcion: e.target.value })
            }
          />
        </label>
        <label className="lab-config-activo">
          <input
            type="checkbox"
            checked={categoria.activa}
            onChange={(e) =>
              cambiar({ ...categoria, activa: e.target.checked })
            }
          />{" "}
          Categoría activa
        </label>
        <p className="lab-config-ayuda">
          Al desactivarla, sus tipos dejarán de aparecer en las nuevas órdenes.
          Las solicitudes existentes conservarán sus resultados.
        </p>
        {error && (
          <p className="lab-error" role="alert">
            {error}
          </p>
        )}
        <footer className="lab-acciones">
          <button type="button" className="lab-boton" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" className="lab-boton principal">
            Guardar categoría
          </button>
        </footer>
      </form>
    </aside>
  );
}
