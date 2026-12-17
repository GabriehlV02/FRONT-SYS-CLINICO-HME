import { createPortal } from "react-dom";
import { FotoActivoRegistro } from "./FotoActivoRegistro";
import { notificar } from "../../radius/componentes/Notificaciones";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Icon from "../../radius/componentes/Icono";
import { apiFetch } from "../../radius/api";
import "./InventarioActivos.css";

type Activo = { id: number; nombre: string; tipo: string; cantidad: number; marca: string | null; medidas: string | null; codigo: string; piezas: number; observaciones: string | null; tiene_foto: number };
type Pagina = { data: Activo[]; total: number; page: number; last_page: number; marcas: string[]; tipos: string[]; almacen_id?: number | null };

const columnas = ["Foto", "Nombre", "Cantidad", "Marca", "Dimensiones o medidas", "Código", "Piezas", "Descripción u observaciones"];

async function respuesta<T>(r: Response): Promise<T> {
  if (r.status >= 500) throw new Error("El inventario no está disponible temporalmente. Reintenta en unos momentos.");
  const datos = await r.json().catch(() => { throw new Error("No se pudo consultar el inventario. Revisa la conexión y vuelve a intentar."); });
  if (!r.ok) throw new Error(String(Object.values(datos.errors || {}).flat()[0] || datos.message || "No se pudo completar la operación."));
  return datos as T;
}

function FotoActivo({ activo, base }: { activo: Activo; base: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!activo.tiene_foto) return;
    const controller = new AbortController();
    let objeto = "";
    void apiFetch(`${base}/${activo.id}/foto`, { signal: controller.signal }).then(async r => {
      if (!r.ok) return;
      const blob = await r.blob();
      if (!controller.signal.aborted) { objeto = URL.createObjectURL(blob); setUrl(objeto); }
    }).catch(() => {});
    return () => { controller.abort(); if (objeto) URL.revokeObjectURL(objeto); };
  }, [activo.id, activo.tiene_foto, base]);
  return url ? <a href={url} target="_blank" rel="noreferrer" aria-label={`Ver foto de ${activo.nombre}`}><img className="ia-foto" src={url} alt={activo.nombre} /></a> : <span className="ia-sin-foto" title="Sin foto disponible"><Icon name="asset" size={22} /></span>;
}

const tamanosPagina = [5, 10, 20] as const;
type FilasPorPagina = (typeof tamanosPagina)[number] | 50;

export function InventarioActivos({ area = "Triaje de emergencias", areaId = "emergencias", filasPorPagina: filasIniciales = 50, ajustarFilas = false, accionesEn, ocultarTitulo = false }: { filasPorPagina?: FilasPorPagina; ajustarFilas?: boolean; ocultarTitulo?: boolean; accionesEn?: HTMLElement | null; area?: string; areaId?: "emergencias" | "triaje-ambulatorio" | "internacion" | "uci" | "quirofano" | "ambulancia" } = {}) {
  const base = areaId === "emergencias" ? "/api/v1/emergencias/activos" : `/api/v1/inventario/${areaId}/activos`;
  const [buscar, setBuscar] = useState("");
  const [marca, setMarca] = useState("");
  const [tipo, setTipo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [filasElegidas, setFilasElegidas] = useState<FilasPorPagina>(filasIniciales);
  const filasPorPagina = ajustarFilas ? filasElegidas : filasIniciales;
  const [revision, setRevision] = useState(0);
  const [datos, setDatos] = useState<Pagina>({ data: [], total: 0, page: 1, last_page: 1, marcas: [], tipos: [] });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const guardandoRef = useRef(false);
  const [errorRegistro, setErrorRegistro] = useState("");
  const [exportando, setExportando] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const [archivoFoto, setArchivoFoto] = useState<File | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const botonRegistrar = useRef<HTMLButtonElement>(null);
  const params = new URLSearchParams({ buscar: buscar.trim(), marca, tipo });
  const consulta = params.toString();
  useEffect(() => {
    if (error) notificar("error", "Inventario de activos", error);
  }, [error]);
  useEffect(() => {
    if (!cargando && !error && !datos.almacen_id) {
      notificar("advertencia", "Almacén no asignado", "Asigna un almacén al servicio en Enfermera administradora para registrar activos.");
    }
  }, [cargando, error, datos.almacen_id]);
  useEffect(() => {
    const controller = new AbortController();
    setCargando(true); setError("");
    const timer = window.setTimeout(() => {
      const filasApi = 50;
      const desplazamiento = (pagina - 1) * filasPorPagina;
      const paginaApi = Math.floor(desplazamiento / filasApi) + 1;
      const inicio = desplazamiento % filasApi;
      const leerPagina = (numero: number) => apiFetch(`${base}?${consulta}&page=${numero}`, { signal: controller.signal }).then(respuesta<Pagina>);
      void leerPagina(paginaApi).then(async d => {
        const ultima = Math.max(1, Math.ceil(d.total / filasPorPagina));
        if (controller.signal.aborted) return;
        if (pagina > ultima) {
          setPagina(ultima);
          return;
        }
        // Una página de 20 puede cruzar el límite de 50 registros de la API.
        const filas = inicio + filasPorPagina > filasApi && paginaApi < d.last_page
          ? [...d.data, ...(await leerPagina(paginaApi + 1)).data]
          : d.data;
        if (!controller.signal.aborted) {
          setDatos({ ...d, data: filas.slice(inicio, inicio + filasPorPagina), page: pagina, last_page: ultima });
        }
      }).catch(e => { if (!controller.signal.aborted) setError(e.message); }).finally(() => { if (!controller.signal.aborted) setCargando(false); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [consulta, pagina, revision, base, filasPorPagina]);
  useEffect(() => {
    if (!abierto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    modal.current?.showModal();
    return () => { document.body.style.overflow = anterior; botonRegistrar.current?.focus(); };
  }, [abierto]);
  const cerrar = () => { if (!guardandoRef.current) { setAbierto(false); setArchivoFoto(null); } };
  const registrar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    if (guardandoRef.current || procesandoFoto) return;
    const body = new FormData(evento.currentTarget);
    if (archivoFoto) body.set("foto", archivoFoto);
    guardandoRef.current = true; setGuardando(true); setErrorRegistro("");
    try {
      await respuesta(await apiFetch(base, { method: "POST", body }));
      setAbierto(false); setArchivoFoto(null); setPagina(1); setRevision(v => v + 1); setAviso("Activo registrado correctamente.");
    } catch (e) { setErrorRegistro((e as Error).message); }
    finally { guardandoRef.current = false; setGuardando(false); }
  };
  const exportar = async () => {
    if (exportando) return;
    setExportando(true); setError("");
    try {
      let filas: Activo[] = [];
      let ultima = 1;
      for (let p = 1; p <= ultima; p++) {
        const lote = await respuesta<Pagina>(await apiFetch(`${base}?${consulta}&page=${p}`));
        filas = [...filas, ...lote.data]; ultima = lote.last_page;
      }
      const logo = new Image();
      await new Promise<void>((resolve, reject) => {
        logo.onload = () => resolve();
        logo.onerror = () => reject(new Error("No se pudo cargar el logo del hospital para el reporte."));
        logo.src = "/logo-hospital-reportes.png";
      });
      const { crearReporteActivosPdf } = await import("./reporteActivosPdf");
      const fecha = new Date();
      const doc = await crearReporteActivosPdf({ activos: filas, servicio: area, logo, buscar, tipo, marca, fecha });
      const fechaArchivo = fecha.toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
      doc.save(`reporte-activos-fijos-${areaId}-${fechaArchivo}.pdf`);
    } catch (e) { setError((e as Error).message); }
    finally { setExportando(false); }
  };
  const botonActualizar = <button type="button" className="ia-reintentar" disabled={cargando || exportando} onClick={() => setRevision(v => v + 1)}><Icon name="refresh" size={16} />{cargando ? "Actualizando…" : "Reintentar"}</button>;
  const filtrado = Boolean(buscar || marca || tipo);
  return <section className={`em-panel em-inventario-general ia-panel ${(areaId !== "emergencias" || ocultarTitulo) ? "ia-sin-cabecera" : ""}`} aria-label={(areaId !== "emergencias" || ocultarTitulo) ? "Inventario de activos" : undefined} aria-labelledby={(areaId !== "emergencias" || ocultarTitulo) ? undefined : "ia-titulo"}>
    {(areaId !== "emergencias" || ocultarTitulo) ? (accionesEn ? createPortal(botonActualizar, accionesEn) : null) : <header className="ia-cabecera"><div className="ia-titulo-acciones"><h2 id="ia-titulo"><Icon name="asset" size={22} /> Inventario de activos</h2>{botonActualizar}</div></header>}
    <div className="ia-filtros">
      <label className="ia-buscar"><span>Buscar activo</span><div><Icon name="search" size={18} /><input type="search" placeholder="Nombre, código, marca u observaciones…" maxLength={180} value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(1); }} /></div></label>
      <label>Tipo<select value={tipo} onChange={e => { setTipo(e.target.value); setPagina(1); }}><option value="">Todos los tipos</option>{datos.tipos.map(t => <option key={t}>{t}</option>)}</select></label>
      <label>Marca<select value={marca} onChange={e => { setMarca(e.target.value); setPagina(1); }}><option value="">Todas las marcas</option>{datos.marcas.map(m => <option key={m}>{m}</option>)}</select></label>
      <div className="ia-acciones">
      <button type="button" className="ia-exportar" onClick={() => void exportar()} disabled={exportando || cargando || Boolean(error)}><Icon name="fileText" size={17} />{exportando ? "Exportando…" : "Exportar reporte PDF"}</button>
      <button ref={botonRegistrar} type="button" className="ia-registrar" disabled={cargando || Boolean(error) || !datos.almacen_id} onClick={() => { setErrorRegistro(""); setAbierto(true); }}><span aria-hidden="true">+</span> Registrar activo fijo</button>
      {!cargando && !error && !datos.almacen_id && <small role="status">Asigna un almacén al servicio en Enfermera administradora para registrar activos.</small>}
    </div>
      {filtrado && <button type="button" className="ia-limpiar" onClick={() => { setBuscar(""); setMarca(""); setTipo(""); setPagina(1); }}>Limpiar filtros</button>}
    </div>
    {aviso && <p role="status" className="ia-exito">{aviso}</p>}
    <div className="em-activos-tabla-scroll" role="region" aria-label="Tabla de inventario de activos" tabIndex={0} aria-busy={cargando}>
      <table className="em-activos-tabla"><caption className="em-activos-caption">Equipos y bienes de {area}</caption><thead><tr>{columnas.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead><tbody>
        {cargando || error || !datos.data.length ? <tr><td colSpan={8}><div className="em-activos-vacio" aria-label={!cargando && !error && !filtrado ? "Sin registros" : undefined}>{(cargando || error || filtrado) && <strong>{cargando ? "Cargando activos…" : error ? "No se pudo consultar el inventario" : "No hay activos con estos filtros"}</strong>}</div></td></tr> : datos.data.map(a => <tr key={a.id}><td><FotoActivo activo={a} base={base} /></td><td><strong>{a.nombre}</strong><small className="ia-tipo">{a.tipo}</small></td><td>{a.cantidad}</td><td>{a.marca || "—"}</td><td>{a.medidas || "—"}</td><td><span className="ia-codigo">{a.codigo}</span></td><td>{a.piezas}</td><td className="ia-observaciones">{a.observaciones || "—"}</td></tr>)}
      </tbody></table>
    </div>
    <footer className="ia-paginacion"><span>{cargando ? "Consultando…" : `${datos.total} ${datos.total === 1 ? "activo" : "activos"}${filtrado ? " encontrados" : " registrados"}`}</span><div>
      {ajustarFilas && <label className="ia-filas-por-pagina">
        Filas por página
        <select aria-label={`Filas por página de ${area}`} value={filasPorPagina} onChange={evento => {
          const seleccion = tamanosPagina.find(tamano => String(tamano) === evento.target.value);
          if (seleccion === undefined) return;
          setFilasElegidas(seleccion);
          setPagina(1);
        }}>
          {tamanosPagina.map(tamano => <option key={tamano} value={tamano}>{tamano}</option>)}
        </select>
      </label>}
      <button type="button" disabled={cargando || pagina <= 1} onClick={() => setPagina(p => p - 1)}>Anterior</button><span>Página {datos.page} de {datos.last_page}</span><button type="button" disabled={cargando || pagina >= datos.last_page} onClick={() => setPagina(p => p + 1)}>Siguiente</button>
    </div></footer>
    {abierto && <dialog ref={modal} className="ia-modal" aria-labelledby="ia-registro-titulo" onCancel={e => { if (e.target !== e.currentTarget) return; e.preventDefault(); cerrar(); }}><form onSubmit={evento => void registrar(evento)}>
      <header><div><small>INVENTARIO DE ACTIVOS</small><h2 id="ia-registro-titulo">Registrar activo</h2></div><button type="button" aria-label="Cerrar registro" disabled={guardando} onClick={cerrar}>×</button></header>
      <div className="ia-modal-cuerpo"><fieldset disabled={guardando} className="ia-formulario"><legend className="em-activos-caption">Datos del activo</legend>
        <div className="ia-datos-activo"><div className="ia-seccion-titulo"><span>01</span><div><h3>Datos del activo</h3><p>Identifica el equipo y sus características.</p></div></div>
        <label>Nombre *<input name="nombre" required maxLength={180} autoFocus placeholder="Nombre del equipo o bien" /></label>
        <label>Cantidad *<input name="cantidad" type="number" required min={0} max={1000000} step={1} defaultValue={1} /></label>
        <label>Código *<input name="codigo" required maxLength={80} placeholder="Ej. TRI-001" /><small>Identificador único del activo.</small></label>
        <label>Tipo *<input name="tipo" required maxLength={120} list="ia-tipos-opciones" placeholder="Selecciona o escribe un tipo" /><datalist id="ia-tipos-opciones">{[...new Set(["Equipo médico", "Mobiliario", "Instrumental", "Equipo electrónico", "Otros", ...datos.tipos])].map(t => <option key={t} value={t} />)}</datalist></label>
        <label>Marca<input name="marca" maxLength={120} placeholder="Marca o fabricante" /></label>
        <label>Piezas por unidad *<input name="piezas" type="number" required min={1} max={1000000} step={1} defaultValue={1} /></label>
        <label className="ia-ancho">Dimensiones o medidas<input name="medidas" maxLength={180} placeholder="Ej. 120 × 60 × 80 cm" /></label>
        <label className="ia-ancho">Descripción u observaciones<textarea name="observaciones" maxLength={5000} rows={3} placeholder="Características, componentes u observaciones del activo" /></label>
        </div>
        <div className="ia-columna-foto"><div className="ia-seccion-titulo"><span>02</span><div><h3>Referencia visual</h3><p>Facilita la identificación del equipo.</p></div></div><FotoActivoRegistro valor={archivoFoto} onChange={setArchivoFoto} disabled={guardando} onOcupado={setProcesandoFoto} /></div>
      </fieldset></div>
      {errorRegistro && <p role="alert" className="ia-error">{errorRegistro}</p>}
      <footer><button type="button" onClick={cerrar} disabled={guardando}>Cancelar</button><button type="submit" className="ia-registrar" disabled={guardando || procesandoFoto}>{guardando ? "Guardando…" : "Guardar activo"}</button></footer>
    </form></dialog>}
  </section>;
}
