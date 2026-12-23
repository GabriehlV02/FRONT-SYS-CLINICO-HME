import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "../../radius/api";
import { leerSesion } from "../../radius/types/sesion";
import Icon, { type IconName } from "../../radius/componentes/Icono";
import { HorizontalSubvistaNav } from "../../ui/components/HorizontalSubvistaNav";
import { EstadoVencimiento } from "../../ui/components/EstadoVencimiento";
import { ReportesFarmaciaView } from "./ReportesFarmaciaView";
import { RegistroMedicamentos } from "./RegistroMedicamentos";
import { notificar } from "../../radius/componentes/Notificaciones";
import "../recepcion/RecepcionView.css";
import "../cocina/CocinaVentasView.css";
import "./AdministracionFarmaciaView.css";
import "./RegistroMedicamentosCompacto.css";

type SucursalFarmacia = { id: number; nombre: string };
type AlmacenFarmacia = { id: number; nombre: string };
type ExistenciaFarmacia = {
  detalle?: { descripcion: string | null; presentacion: string; codigo_barras: string | null; precio_1: string; precio_2: string; generico: string };
  concentraciones?: { componente?: string | null; familia: string; concentracion: string; unidad_concentracion: string }[];
  id: number;
  nombre: string;
  fabricante?: string | null;
  codigo: string;
  unidad: string;
  disponible: number;
  minimo: number | null;
  fechaVencimiento?: string | null;
};
type ProductoFarmacia = {
  id: string;
  codigo: string;
  nombre: string;
  generico?: string | null;
  marca?: string | null;
  presentacion?: string | null;
  tipo: "producto" | "insumo";
  categoria: string;
  precio: number;
  stock: number;
};
type Vista =
  | "almacen"
  | "movimientos"
  | "ventas"
  | "ingresos"
  | "reportes"
  | "configuracion";
const subvistas: {
  id: Vista;
  nombre: string;
  icono: IconName;
  descripcion: string;
}[] = [
  {
    id: "almacen",
    nombre: "Almacén",
    icono: "building",
    descripcion: "Existencias y niveles de stock.",
  },
  {
    id: "movimientos",
    nombre: "Movimientos",
    icono: "audit",
    descripcion: "Kardex y trazabilidad de inventario.",
  },
  {
    id: "ventas",
    nombre: "Ventas",
    icono: "asset",
    descripcion: "Ventas y comprobantes de farmacia.",
  },
  {
    id: "ingresos",
    nombre: "Ingresos",
    icono: "package",
    descripcion: "Recepción y alta de productos.",
  },
  {
    id: "reportes",
    nombre: "Reportes",
    icono: "fileText",
    descripcion: "Ventas y descargos por período.",
  },
  {
    id: "configuracion",
    nombre: "Configuración",
    icono: "settings",
    descripcion: "Parámetros operativos del área.",
  },
];
export function AdministracionFarmaciaView({ soloAlmacen = false }: { soloAlmacen?: boolean }) {
  const [subvista, setSubvista] = useState<Vista>("almacen");
  const navegacion = (
    <HorizontalSubvistaNav
      className="recepcion-subvistas"
      ariaLabel="Subvistas de Administración Farmacia"
    >
      {subvistas.filter(item => !soloAlmacen || item.id === "almacen").map((item) => (
        <button
          key={item.id}
          className={subvista === item.id ? "activo" : ""}
          onClick={() => setSubvista(item.id)}
        >
          <span>
            <Icon name={item.icono} size={17} />
          </span>
          <strong>{item.nombre}</strong>
          <small>{item.descripcion}</small>
        </button>
      ))}
    </HorizontalSubvistaNav>
  );
  return (
    <section className="recepcion-vista farmacia-admin-vista">
      {subvista !== "almacen" && <div className="cocina-subvista-cabecera">{navegacion}</div>}
      {subvista === "almacen" && <AlmacenFarmaciaView navegacion={navegacion} />}
      {subvista === "movimientos" && <Movimientos />}
      {subvista === "ventas" && <Ventas />}
      {subvista === "ingresos" && <Ingresos />}
      {subvista === "reportes" && <ReportesFarmaciaView />}
      {subvista === "configuracion" && <Configuracion />}
    </section>
  );
}
export function AlmacenFarmaciaView({ navegacion }: { navegacion?: ReactNode }) {
  const [registrando, setRegistrando] = useState(false);
  const [itemEditando, setItemEditando] = useState<number | null>(null);
  const [revisionAlmacen, setRevisionAlmacen] = useState(0);

  return <div className="farmacia-admin-vista">
    <Almacen onEditar={setItemEditando} revision={revisionAlmacen} onRegistrar={() => setRegistrando(true)} navegacion={navegacion} />
    {(registrando || itemEditando !== null) && <ModalRegistroItem itemId={itemEditando ?? undefined} onCerrar={() => { setRegistrando(false); setItemEditando(null); }} onRegistrado={() => {
      setRegistrando(false);
      setItemEditando(null);
      setRevisionAlmacen(n => n + 1);
      notificar("exito", itemEditando !== null ? "Ítem actualizado" : "Ítem registrado", "Se guardaron los datos del producto.");
    }} />}
  </div>;
}
function ModalRegistroItem({ itemId, onCerrar, onRegistrado }: { itemId?: number; onCerrar: () => void; onRegistrado: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { modal.current?.showModal(); requestAnimationFrame(() => { modal.current?.querySelector<HTMLButtonElement>(".farmacia-registro-modal-cabecera button")?.focus({ preventScroll: true }); const cuerpo = modal.current?.querySelector(".registro-medicamentos"); if (cuerpo) cuerpo.scrollTop = 0; }); }, []);
  return createPortal(<dialog ref={modal} className="farmacia-registro-modal" aria-label={itemId ? "Editar ítem" : "Registrar ítem"} onCancel={e => { e.preventDefault(); if (!ocupado) onCerrar(); }}>
    <header className="farmacia-registro-modal-cabecera"><h2>{itemId ? "Editar ítem" : "Registrar ítem"}</h2><button type="button" aria-label="Cerrar registro" disabled={ocupado} onClick={onCerrar}><Icon name="close" size={20} /></button></header>
    <RegistroMedicamentos itemId={itemId} onOcupado={setOcupado} onRegistrado={onRegistrado} />
  </dialog>, document.body);
}
function DetalleItemFarmacia({ item, onCerrar }: { item: ExistenciaFarmacia; onCerrar: () => void }) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => { modal.current?.showModal(); requestAnimationFrame(() => { modal.current?.querySelector<HTMLButtonElement>(".farmacia-registro-modal-cabecera button")?.focus({ preventScroll: true }); const cuerpo = modal.current?.querySelector(".registro-medicamentos"); if (cuerpo) cuerpo.scrollTop = 0; }); }, []);
  const dato = (titulo: string, valor: string | number | null | undefined) => <div><dt>{titulo}</dt><dd>{valor ?? "No registrado"}</dd></div>;
  return createPortal(<dialog ref={modal} className="farmacia-registro-modal farmacia-detalle-item" aria-label="Datos del ítem" onCancel={e => { e.preventDefault(); onCerrar(); }}>
    <header className="farmacia-registro-modal-cabecera"><div><small>Información del ítem</small><h2>{item.nombre}</h2></div><button type="button" aria-label="Cerrar" onClick={onCerrar}><Icon name="close" size={20} /></button></header>
    <div className="farmacia-detalle-cuerpo"><div className="farmacia-detalle-stock"><Icon name="package" size={28} /><div><small>Stock en los almacenes seleccionados</small><strong>{item.disponible.toLocaleString("es-BO")} {item.unidad}</strong></div><EstadoVencimiento fecha={item.fechaVencimiento} /></div>
    <section><h3>Identificación</h3><dl>{dato("Nombre comercial",item.nombre)}{dato("Genérico",item.detalle?.generico)}{dato("Laboratorio / fabricante",item.fabricante)}{dato("Código de barras",item.detalle?.codigo_barras || item.codigo)}{dato("Descripción impuestos",item.detalle?.descripcion)}{dato("Presentación",item.detalle?.presentacion)}</dl></section>
    <section><h3>Familia y concentraciones</h3>{item.concentraciones?.length ? <dl>{item.concentraciones.map((c,i) => <div key={i}><dt>{c.familia}</dt><dd>{c.componente && <strong>{c.componente} · </strong>}{c.concentracion} {c.unidad_concentracion}</dd></div>)}</dl> : <p>No se registraron concentraciones.</p>}</section>
    <section><h3>Precios y existencias</h3><dl>{dato("Precio de venta 1",item.detalle ? "Bs " + Number(item.detalle.precio_1).toFixed(2) : null)}{dato("Precio de venta 2",item.detalle ? "Bs " + Number(item.detalle.precio_2).toFixed(2) : null)}{dato("Stock mínimo",item.minimo ?? "No definido")}{dato("Próximo vencimiento",item.fechaVencimiento || "Sin fecha")}</dl></section></div>
  </dialog>, document.body);
}
function Vacio({
  icono,
  titulo,
  detalle,
}: {
  icono: IconName;
  titulo: string;
  detalle: string;
}) {
  return (
    <div className="cocina-vacio">
      <Icon name={icono} size={27} />
      <strong>{titulo}</strong>
      <small>{detalle}</small>
    </div>
  );
}
function ItemsVenta() {
  const [productos, setProductos] = useState<ProductoFarmacia[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("todos");
  const [categoria, setCategoria] = useState("todas");
  const [disponibilidad, setDisponibilidad] = useState("todas");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {

    const controlador = new AbortController();
    setCargando(true);
    void apiFetch("/api/v1/farmacia/productos", { signal: controlador.signal })
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        if (!respuesta.ok)
          throw new Error(datos.message || "No se pudieron cargar los productos.");
        if (!controlador.signal.aborted) {
          setProductos(datos.data || []);
          setError("");
        }
      })
      .catch((causa: Error) => {
        if (!controlador.signal.aborted) {
          setProductos([]);
          setError(causa.message || "No se pudieron cargar los productos.");
        }
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargando(false);
      });
    return () => controlador.abort();
  }, [version]);

  const categorias = [...new Set(productos.map((producto) => producto.categoria))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "es"));
  const productosFiltrados = productos.filter((producto) => {
    const texto = `${producto.nombre} ${producto.codigo} ${producto.generico || ""} ${producto.marca || ""} ${producto.presentacion || ""}`
      .toLocaleLowerCase("es")
      .includes(busqueda.trim().toLocaleLowerCase("es"));
    const coincideTipo = tipo === "todos" || producto.tipo === tipo;
    const coincideCategoria =
      categoria === "todas" || producto.categoria === categoria;
    const tieneStock = Number(producto.stock) > 0;
    const coincideDisponibilidad =
      disponibilidad === "todas" ||
      (disponibilidad === "disponibles" && tieneStock) ||
      (disponibilidad === "agotados" && !tieneStock);
    return (
      texto && coincideTipo && coincideCategoria && coincideDisponibilidad
    );
  });

  return (
    <section className="cocina-subvista">
      <header>
        <button type="button">
          <Icon name="plus" size={16} /> Nuevo producto
        </button>
      </header>
      <div className="farmacia-catalogo-filtros">
        <label className="farmacia-catalogo-busqueda">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar por producto, código, marca o presentación"
            aria-label="Buscar productos de farmacia"
          />
        </label>
        <label>
          Tipo
          <select value={tipo} onChange={(evento) => setTipo(evento.target.value)}>
            <option value="todos">Todos</option>
            <option value="producto">Productos</option>
            <option value="insumo">Insumos</option>
          </select>
        </label>
        <label>
          Categoría
          <select
            value={categoria}
            onChange={(evento) => setCategoria(evento.target.value)}
          >
            <option value="todas">Todas</option>
            {categorias.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          Disponibilidad
          <select
            value={disponibilidad}
            onChange={(evento) => setDisponibilidad(evento.target.value)}
          >
            <option value="todas">Todas</option>
            <option value="disponibles">Con existencias</option>
            <option value="agotados">Agotados</option>
          </select>
        </label>
        <button
          className="farmacia-catalogo-actualizar"
          type="button"
          onClick={() => setVersion((actual) => actual + 1)}
          disabled={cargando}
        >
          <Icon name="refresh" size={16} /> Actualizar
        </button>
      </div>
      {error && (
        <p className="farmacia-catalogo-error" role="alert">
          {error}
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Producto</th>
            <th>Código</th>
            <th>Presentación</th>
            <th>Precio</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {cargando ? (
            <tr>
              <td colSpan={5}>
                <Vacio icono="refresh" titulo="Cargando productos" detalle="Consultando el catálogo de farmacia." />
              </td>
            </tr>
          ) : productosFiltrados.length ? (
            productosFiltrados.map((producto) => (
              <tr key={producto.id}>
                <td>
                  <strong>{producto.nombre}</strong>
                  {producto.marca && <small>{producto.marca}</small>}
                </td>
                <td>{producto.codigo}</td>
                <td>{producto.presentacion || producto.categoria || "—"}</td>
                <td>Bs {Number(producto.precio || 0).toFixed(2)}</td>
                <td>
                  <span
                    className={`farmacia-catalogo-estado ${Number(producto.stock) > 0 ? "disponible" : "agotado"}`}
                  >
                    {Number(producto.stock) > 0 ? "Disponible" : "Agotado"}
                  </span>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={5}>
                <Vacio
                  icono="package"
                  titulo={productos.length ? "No hay coincidencias" : "No hay productos para mostrar"}
                  detalle={productos.length ? "Prueba cambiando la búsqueda o los filtros." : "Los productos habilitados para venta aparecerán en este catálogo."}
                />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
function Almacen({ onEditar, onRegistrar, revision, navegacion }: { onEditar: (id: number) => void; onRegistrar: () => void; revision: number; navegacion?: ReactNode }) {
  const [itemDetalle, setItemDetalle] = useState<ExistenciaFarmacia | null>(null);
  const [sucursales, setSucursales] = useState<SucursalFarmacia[]>([]);
  const [sucursalId, setSucursalId] = useState("");
  const [almacenes, setAlmacenes] = useState<AlmacenFarmacia[]>([]);
  const [almacenesSeleccionados, setAlmacenesSeleccionados] = useState<
    string[]
  >([]);
  const [existencias, setExistencias] = useState<ExistenciaFarmacia[]>([]);
  const [busquedaExistencias, setBusquedaExistencias] = useState("");
  const [fabricanteExistencias, setFabricanteExistencias] = useState("");
  const [paginaExistencias, setPaginaExistencias] = useState(1);
  const [cargandoSucursales, setCargandoSucursales] = useState(true);
  const [cargandoAlmacenes, setCargandoAlmacenes] = useState(false);
  const [cargandoExistencias, setCargandoExistencias] = useState(false);
  const [error, setError] = useState("");
  const idsSeleccionados = almacenesSeleccionados.join(",");

  useEffect(() => {
    const controlador = new AbortController();
    void apiFetch("/api/farmacia/tomi/sucursales", {
      signal: controlador.signal,
    })
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        if (!respuesta.ok)
          throw new Error(
            datos.message || "No se pudieron cargar las sucursales.",
          );
        const lista: SucursalFarmacia[] = datos.data || [];
        setSucursales(lista);
        setSucursalId((actual) => actual || String(lista[0]?.id || ""));
      })
      .catch((error) => {
        if (!controlador.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las sucursales.",
          );
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargandoSucursales(false);
      });
    return () => controlador.abort();
  }, []);

  useEffect(() => {
    if (!sucursalId) {
      setAlmacenes([]);
      setAlmacenesSeleccionados([]);
      setExistencias([]);
      return;
    }
    const controlador = new AbortController();
    setCargandoAlmacenes(true);
    setAlmacenes([]);
    setAlmacenesSeleccionados([]);
    setExistencias([]);
    setError("");
    void apiFetch("/api/farmacia/tomi/sucursales/" + sucursalId, {
      signal: controlador.signal,
    })
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        if (!respuesta.ok)
          throw new Error(
            datos.message || "No se pudieron cargar los almacenes.",
          );
        const lista: AlmacenFarmacia[] = datos.data?.almacenes || [];
        setAlmacenes(lista);
        setAlmacenesSeleccionados(lista.map((item) => String(item.id)));
      })
      .catch((error) => {
        if (!controlador.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar los almacenes.",
          );
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargandoAlmacenes(false);
      });
    return () => controlador.abort();
  }, [sucursalId]);

  useEffect(() => {
    if (!sucursalId || !almacenesSeleccionados.length) {
      setExistencias([]);
      return;
    }
    const controlador = new AbortController();
    const parametros = new URLSearchParams({ sucursal_id: sucursalId });
    almacenesSeleccionados.forEach((id) =>
      parametros.append("almacenes[]", id),
    );
    setCargandoExistencias(true);
    setError("");
    void apiFetch(
      "/api/v1/farmacia/almacen/existencias?" + parametros.toString(),
      { signal: controlador.signal },
    )
      .then(async (respuesta) => {
        const datos = await respuesta.json();
        if (!respuesta.ok)
          throw new Error(
            datos.message || "No se pudieron consultar las existencias.",
          );
        setExistencias(datos.data || []);
      })
      .catch((error) => {
        if (!controlador.signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "No se pudieron consultar las existencias.",
          );
      })
      .finally(() => {
        if (!controlador.signal.aborted) setCargandoExistencias(false);
      });
    return () => controlador.abort();
  }, [sucursalId, idsSeleccionados, revision]);

  const alternarAlmacen = (id: string) =>
    setAlmacenesSeleccionados((actual) =>
      actual.includes(id)
        ? actual.filter((item) => item !== id)
        : [...actual, id],
    );
  const seleccionarTodos = () =>
    setAlmacenesSeleccionados((actual) =>
      actual.length === almacenes.length
        ? []
        : almacenes.map((item) => String(item.id)),
    );

  const fabricantes = [...new Set(existencias.map((item) => item.fabricante?.trim()).filter((item): item is string => Boolean(item)))].sort((a, b) => a.localeCompare(b, "es"));
  const coincidenciasExistencias = existencias.filter((item) => {
    const consulta = busquedaExistencias.trim().toLocaleLowerCase("es");
    const coincideTexto = !consulta || `${item.nombre} ${item.codigo} ${item.fabricante || ""}`.toLocaleLowerCase("es").includes(consulta);
    const coincideFabricante = !fabricanteExistencias || item.fabricante?.trim() === fabricanteExistencias;
    return coincideTexto && coincideFabricante;
  });
  const paginasExistencias = Math.max(1, Math.ceil(coincidenciasExistencias.length / 10));
  const paginaActual = Math.min(paginaExistencias, paginasExistencias);
  const existenciasPagina = coincidenciasExistencias.slice((paginaActual - 1) * 10, paginaActual * 10);

  useEffect(() => {
    setPaginaExistencias(1);
  }, [sucursalId, idsSeleccionados, busquedaExistencias, fabricanteExistencias]);

  return (
    <section className="cocina-subvista farmacia-admin-almacen">
      <div className={navegacion ? "farmacia-almacen-cabecera" : "farmacia-almacen-controles"}>
      {navegacion}
      <div className="farmacia-admin-almacen-filtros">
        <label className="farmacia-admin-sucursal">
          Sucursal
          <select
            value={sucursalId}
            disabled={cargandoSucursales || !sucursales.length}
            onChange={(evento) => setSucursalId(evento.target.value)}
          >
            <option value="">
              {cargandoSucursales
                ? "Cargando sucursales…"
                : "Selecciona una sucursal"}
            </option>
            {sucursales.map((sucursal) => (
              <option key={sucursal.id} value={sucursal.id}>
                {sucursal.nombre}
              </option>
            ))}
          </select>
        </label>
        <details className="farmacia-almacenes-combo" onKeyDown={evento => { if (evento.key === "Escape") { evento.currentTarget.open = false; evento.currentTarget.querySelector("summary")?.focus(); } }} onBlur={evento => {
          const selector = evento.currentTarget;
          requestAnimationFrame(() => {
            if (!selector.contains(document.activeElement)) selector.open = false;
          });
        }}>
          <summary aria-label="Seleccionar almacenes"><span>{cargandoAlmacenes ? "Cargando almacenes…" : almacenesSeleccionados.length === 1 ? almacenes.find(a => almacenesSeleccionados.includes(String(a.id)))?.nombre || "1 almacén seleccionado" : almacenesSeleccionados.length ? `${almacenesSeleccionados.length} almacenes seleccionados` : "Seleccionar almacenes"}</span><Icon name="chevronDown" size={16} /></summary>
        <fieldset className="farmacia-admin-almacenes">
          <legend>
            Almacenes <span>{almacenesSeleccionados.length} seleccionados</span>
          </legend>
          {cargandoAlmacenes ? (
            <small>Cargando almacenes…</small>
          ) : almacenes.length ? (
            <>
              <div className="farmacia-admin-almacenes-lista">
                {almacenes.map((almacen) => (
                  <label key={almacen.id}>
                    <input
                      type="checkbox"
                      checked={almacenesSeleccionados.includes(
                        String(almacen.id),
                      )}
                      onChange={() => alternarAlmacen(String(almacen.id))}
                    />
                    {almacen.nombre}
                  </label>
                ))}
              </div>
              <button
                type="button"
                className="farmacia-admin-almacenes-todos"
                onClick={seleccionarTodos}
              >
                {almacenesSeleccionados.length === almacenes.length
                  ? "Quitar selección"
                  : "Seleccionar todos"}
              </button>
            </>
          ) : (
            <small>
              {sucursalId
                ? "Esta sucursal no tiene almacenes activos."
                : "Selecciona una sucursal para ver sus almacenes."}
            </small>
          )}
        </fieldset>
        </details>
      </div>
      </div>
      {error && (
        <p className="farmacia-admin-almacen-error" role="alert">
          {error}
        </p>
      )}
      <div className="farmacia-admin-existencias-filtros">
        <label className="farmacia-admin-existencias-busqueda">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={busquedaExistencias}
            onChange={(evento) => setBusquedaExistencias(evento.target.value)}
            placeholder="Buscar producto, código o fabricante"
            aria-label="Buscar existencias"
          />
        </label>
        <label>
          Fabricante
          <select value={fabricanteExistencias} onChange={(evento) => setFabricanteExistencias(evento.target.value)}>
            <option value="">Todos los fabricantes</option>
            {fabricantes.map((fabricante) => <option key={fabricante} value={fabricante}>{fabricante}</option>)}
          </select>
        </label>
        <button type="button" className="farmacia-registrar-item" onClick={onRegistrar}><Icon name="plus" size={17} /> Registrar ítem</button>
      </div>
      <div className="farmacia-admin-almacen-tabla">
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Fabricante</th>
              <th>Código</th>
              <th>Disponible</th>
              <th>Mínimo</th>
              <th>Estado vencimiento</th>
              <th>Estado</th>
              <th>Opciones</th>
            </tr>
          </thead>
          <tbody>
            {cargandoExistencias ? (
              <tr>
                <td colSpan={8} className="farmacia-admin-almacen-mensaje">
                  Consultando existencias…
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={8} className="farmacia-admin-almacen-mensaje">
                  No se pudieron cargar las existencias.
                </td>
              </tr>
            ) : !almacenesSeleccionados.length ? (
              <tr>
                <td colSpan={8} className="farmacia-admin-almacen-mensaje">
                  Selecciona al menos un almacén para consultar el stock.
                </td>
              </tr>
            ) : coincidenciasExistencias.length ? (
              existenciasPagina.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.nombre}</strong>
                  </td>
                  <td>{item.fabricante || "Sin fabricante"}</td>
                  <td>{item.codigo}</td>
                  <td>
                    {item.disponible.toLocaleString("es-BO")} {item.unidad}
                  </td>
                  <td>
                    {item.minimo === null
                      ? "No definido"
                      : item.minimo + " " + item.unidad}
                  </td>
                  <td><EstadoVencimiento fecha={item.fechaVencimiento} /></td>
                  <td>
                    <span
                      className={
                        "farmacia-admin-stock " +
                        (item.disponible > 0 ? "disponible" : "agotado")
                      }
                    >
                      {item.disponible > 0 ? "Disponible" : "Agotado"}
                    </span>
                  </td>
                  <td><button type="button" className="farmacia-ver-item" onClick={() => onEditar(item.id)} aria-label={"Editar " + item.nombre}><Icon name="edit" size={16} /> Editar</button> <button type="button" className="farmacia-ver-item" onClick={() => setItemDetalle(item)}><Icon name="eye" size={16} /> Ver ítem</button></td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="farmacia-admin-almacen-mensaje">
                  {existencias.length ? "No hay existencias que coincidan con los filtros." : "No hay existencias en los almacenes seleccionados."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {itemDetalle && <DetalleItemFarmacia item={itemDetalle} onCerrar={() => setItemDetalle(null)} />}
      {!cargandoExistencias && !error && coincidenciasExistencias.length > 0 && (
        <nav className="farmacia-admin-existencias-paginacion" aria-label="Paginación de existencias">
          <span>Mostrando {(paginaActual - 1) * 10 + 1}–{Math.min(paginaActual * 10, coincidenciasExistencias.length)} de {coincidenciasExistencias.length} productos</span>
          <div>
            <button type="button" disabled={paginaActual <= 1} onClick={() => setPaginaExistencias((pagina) => Math.max(1, pagina - 1))}>Anterior</button>
            <strong>Página {paginaActual} de {paginasExistencias}</strong>
            <button type="button" disabled={paginaActual >= paginasExistencias} onClick={() => setPaginaExistencias((pagina) => Math.min(paginasExistencias, pagina + 1))}>Siguiente</button>
          </div>
        </nav>
      )}
    </section>
  );
}
function Movimientos() {
  return (
    <section className="cocina-subvista">
      <header>
        <div>
          <p>MOVIMIENTOS</p>
          <h2>Kardex de farmacia</h2>
          <small>Historial de entradas, salidas, devoluciones y ajustes.</small>
        </div>
        <button>Exportar kardex</button>
      </header>
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Tipo</th>
            <th>Producto</th>
            <th>Cantidad</th>
            <th>Responsable</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={5}>
              <Vacio
                icono="audit"
                titulo="No hay movimientos registrados"
                detalle="Cada operación de farmacia quedará registrada en este historial."
              />
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
function Ventas() {
  return (
    <section className="cocina-subvista">
      <header>
        <div>
          <p>VENTAS</p>
          <h2>Ventas y comprobantes de farmacia</h2>
          <small>
            Resumen de operaciones realizadas desde el punto de venta.
          </small>
        </div>
        <button>Ver ventas del día</button>
      </header>
      <div className="cocina-kpis">
        <article>
          <small>Ventas del día</small>
          <b>Bs 0.00</b>
        </article>
        <article>
          <small>Comprobantes emitidos</small>
          <b>0</b>
        </article>
        <article>
          <small>Ticket promedio</small>
          <b>Bs 0.00</b>
        </article>
      </div>
      <p className="cocina-ayuda">
        Las ventas se originan desde Farmacia y se consolidarán por caja, turno
        y responsable.
      </p>
    </section>
  );
}
function Ingresos() {
  return (
    <section className="cocina-subvista">
      <header>
        <div>
          <p>INGRESOS</p>
          <h2>Recepción de productos</h2>
          <small>
            Registra compras, transferencias y devoluciones al almacén.
          </small>
        </div>
        <button>
          <Icon name="plus" size={16} /> Nuevo ingreso
        </button>
      </header>
      <table>
        <thead>
          <tr>
            <th>Documento</th>
            <th>Origen</th>
            <th>Fecha</th>
            <th>Productos</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td colSpan={5}>
              <Vacio
                icono="package"
                titulo="No hay ingresos registrados"
                detalle="Los productos recibidos en farmacia aparecerán aquí."
              />
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
function Configuracion() {
  return (
    <section className="cocina-subvista">
      <header>
        <div>
          <p>CONFIGURACIÓN</p>
          <h2>Parámetros de farmacia</h2>
          <small>Define almacén, caja, alertas y responsable del área.</small>
        </div>
      </header>
      <div className="cocina-config">
        <label>
          Almacén principal
          <select>
            <option>Almacén Farmacia Central</option>
          </select>
        </label>
        <label>
          Caja asociada
          <select>
            <option>Caja 02 · Farmacia</option>
          </select>
        </label>
        <label>
          Stock mínimo por defecto
          <input defaultValue="10" type="number" />
        </label>
        <label>
          Responsable
          <input defaultValue="Administrador" />
        </label>
        <button>Guardar configuración</button>
      </div>
    </section>
  );
}
