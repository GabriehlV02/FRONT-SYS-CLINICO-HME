import Icon from "../../radius/componentes/Icono";
import { VencimientoMedicamento } from "../../ui/components/VencimientoMedicamento";
import { claseVencimiento } from "../../ui/components/semaforoMedicamentos";
import { useRef, useState } from "react";
import {
  fechaEmergencia,
  itemSeCobraPorHora,
  tiposOrden,
  type CuentaEmergencia,
  type ItemEmergencia,
  type OrdenEmergencia,
} from "./emergenciasApi";

type Guardar = (
  ruta: string,
  body: object,
  mensaje: string,
) => Promise<boolean>;
const estados = {
  pendiente: "Pendiente de aplicación",
  en_curso: "Servicio en curso",
  aplicada: "Aplicación registrada",
  cancelada: "Suspendida",
};
type InventarioAdministracion = { almacenes: { id: number; nombre: string; sucursal: string }[]; almacenId: string; seleccionarAlmacen: (id: string) => void };

export function OrdenesEmergencias({
  cuenta,
  catalogo,
  guardar,
  ocupado,
  enfermeria = false,
  editar,
  soloMedicamentos = false,
  disponibilidad,
  solicitar,
  titulo,
  filtrarEstados = false,
  inventarioAdministracion,
}: {
  cuenta: CuentaEmergencia;
  catalogo: ItemEmergencia[];
  guardar: Guardar;
  ocupado: boolean;
  enfermeria?: boolean;
  editar?: (orden: OrdenEmergencia) => void;
  soloMedicamentos?: boolean;
  disponibilidad?: (orden: OrdenEmergencia) => { disponible: boolean; mensaje: string; pendiente?: boolean; fechaVencimiento?: string | null };
  solicitar?: (orden: OrdenEmergencia) => void;
  titulo?: string;
  filtrarEstados?: boolean;
  inventarioAdministracion?: InventarioAdministracion;
}) {
  const [filtro, setFiltro] = useState(soloMedicamentos ? 'pendiente' : 'todas');
  const ordenesVisibles = (cuenta.ordenes || []).filter(orden => (!soloMedicamentos || orden.tipo === 'medicamento') && (!enfermeria || !['laboratorio', 'imagenologia'].includes(orden.tipo)));
  const pendientes = ordenesVisibles.filter(o => o.estado === 'pendiente').length;
  const filtradas = ordenesVisibles.filter(o => filtro === 'todas' || o.estado === filtro);
  return (
    <section className="em-panel em-ordenes-panel">
      <header className="em-panel-titulo">
        <div>
          <h3>
            {enfermeria && <span className="em-ordenes-titulo-icono" aria-hidden="true"><Icon name={soloMedicamentos ? "package" : "clipboardMedical"} size={19} /></span>}
            {titulo || (soloMedicamentos ? "Medicamentos indicados" : enfermeria
              ? "Indicaciones médicas para enfermería"
              : "Órdenes e indicaciones emitidas")}
          </h3>
          {!enfermeria && (
            <small>Se muestran automáticamente en Triaje de emergencias.</small>
          )}
        </div>
        <b>
          {pendientes} {pendientes === 1 ? 'pendiente' : 'pendientes'}
        </b>
      </header>
      {filtrarEstados && <div className="em-ordenes-filtros" role="group" aria-label={soloMedicamentos ? 'Filtrar medicamentos por estado' : 'Filtrar indicaciones por estado'}>
        {[["todas", "Todas"], ["pendiente", "Pendientes"], ["aplicada", "Cumplidas"]].map(([valor, etiqueta]) => <button key={valor} type="button" aria-pressed={filtro === valor} disabled={ocupado} onClick={() => setFiltro(valor)}>{etiqueta}<span>{valor === 'todas' ? ordenesVisibles.length : ordenesVisibles.filter(o => o.estado === valor).length}</span></button>)}
      </div>}
      <div className="em-ordenes-lista">
      {!filtradas.length && (
        <div className="em-vacio em-ordenes-vacio"><span aria-hidden="true"><Icon name={soloMedicamentos ? "package" : "clipboardMedical"} size={24} /></span><strong>{ordenesVisibles.length ? "Sin registros en este estado" : soloMedicamentos ? "Sin medicamentos indicados" : "Sin indicaciones"}</strong><small>{ordenesVisibles.length ? "Prueba con otro filtro." : "Aparecerán cuando el médico las registre."}</small></div>
      )}
      {[...filtradas].reverse().map((orden) => (
        <OrdenTarjeta
          key={orden.id}
          {...{ orden, cuenta, catalogo, guardar, ocupado, enfermeria, editar, solicitar, inventarioAdministracion }}
          disponibilidad={orden.tipo === 'medicamento' ? disponibilidad?.(orden) : undefined}
        />
      ))}
      </div>
    </section>
  );
}

function OrdenTarjeta({
  orden,
  cuenta,
  catalogo,
  guardar,
  ocupado,
  enfermeria,
  editar,
  disponibilidad,
  solicitar,
  inventarioAdministracion,
}: {
  orden: OrdenEmergencia;
  cuenta: CuentaEmergencia;
  catalogo: ItemEmergencia[];
  guardar: Guardar;
  ocupado: boolean;
  enfermeria: boolean;
  editar?: (orden: OrdenEmergencia) => void;
  disponibilidad?: { disponible: boolean; mensaje: string; pendiente?: boolean; fechaVencimiento?: string | null };
  solicitar?: (orden: OrdenEmergencia) => void;
  inventarioAdministracion?: InventarioAdministracion;
}) {
  const [formulario, setFormulario] = useState(false),
    [revision, setRevision] = useState(orden.revision);
  const [itemId, setItemId] = useState(orden.itemId),
    [cantidad, setCantidad] = useState(""),
    [observacion, setObservacion] = useState("");
  const [busqueda, setBusqueda] = useState(""),
    [suspender, setSuspender] = useState(false),
    [motivo, setMotivo] = useState("");
  const solicitud = useRef(crypto.randomUUID());
  const [cantidadInventario, setCantidadInventario] = useState('');
  const totalAdministraciones = orden.totalAdministraciones || (/^dosis\s+(única|unica)$/iu.test((orden.frecuencia || '').trim()) ? 1 : 0);
  const completada = orden.tipo === 'medicamento' && totalAdministraciones > 0 && orden.aplicaciones.length >= totalAdministraciones;
  const item = catalogo.find((i) => i.id === itemId),
    vigente = !cuenta.fin && orden.estado !== "cancelada" && !completada;
  const consumoActivo = cuenta.consumos.find(
    (c) => c.ordenId === orden.id && c.porHora && !c.fin,
  );
  return (
    <article className={`em-orden-tarjeta estado-${orden.estado} ${orden.tipo === "medicamento" ? claseVencimiento(disponibilidad?.fechaVencimiento ?? item?.fechaVencimiento) : ""}${orden.tipo === 'cuidado' ? ' em-orden-cuidado' : ''}`}>
      <header>
        <div>
          <small>
            {tiposOrden.find((t) => t[0] === orden.tipo)?.[1]} ·{" "}
            {fechaEmergencia(orden.fecha)}
          </small>
          <h4>{orden.tipo === 'cuidado' ? orden.indicaciones || orden.titulo : orden.titulo}</h4>
          {orden.tipo === "medicamento" && <VencimientoMedicamento fecha={disponibilidad?.fechaVencimiento ?? item?.fechaVencimiento} />}{orden.usuario && <small>{orden.usuario}</small>}
        </div>
        <span className="em-etiqueta">{orden.tipo === 'cuidado' ? orden.estado === 'aplicada' ? 'Cumplida' : orden.estado === 'pendiente' ? 'Pendiente' : estados[orden.estado] : estados[orden.estado]}</span>
      </header>
      {orden.tipo !== 'cuidado' && orden.indicaciones && <p className="em-texto-clinico">{orden.indicaciones}</p>}
      <dl className="em-prescripcion">
        {[
          ["Dosis prescrita", orden.dosis],
          ["Vía", orden.via],
          ["Frecuencia", orden.frecuencia],
          ["Duración", orden.duracion],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {orden.tipo === 'medicamento' && <div className="em-administraciones-progreso">
        {totalAdministraciones ? <><strong>{orden.aplicaciones.length} de {totalAdministraciones} administraciones</strong><progress max={totalAdministraciones} value={orden.aplicaciones.length} aria-label="Administraciones completadas" /></> : <p>El médico debe definir el total de administraciones de esta receta antes de aplicarla.</p>}
      </div>}
      {orden.porHora && (
        <small>
          Servicio por tiempo: se calcula desde que enfermería inicia su uso.
        </small>
      )}
      {!!orden.aplicaciones.length && (
        <details>
          <summary>
            {orden.aplicaciones.length} {orden.tipo === 'cuidado' ? 'cumplimiento(s)' : orden.tipo === 'medicamento' ? 'administración(es)' : 'aplicación(es)'} registrada(s)
          </summary>
          {orden.aplicaciones.map((a) => {
            const c = cuenta.consumos.find((i) => i.registroId === a.consumoId);
            return (
              <p key={a.id}>
                {fechaEmergencia(a.fecha)} ·{" "}
                {c
                  ? `${c.nombre} · ${c.porHora ? (c.fin ? "Servicio finalizado" : "En curso") : `${c.cantidad} ${c.unidad}`}`
                  : "Cumplimiento sin consumo"}
                {a.observacion ? ` · ${a.observacion}` : ""}
              </p>
            );
          })}
        </details>
      )}
      {orden.estado === "cancelada" && (
        <small>{orden.historial.at(-1)?.detalle}</small>
      )}
      {!enfermeria && vigente && (
        <div className="em-acciones">
          {orden.estado === "pendiente" && (
            <button disabled={ocupado} onClick={() => editar?.(orden)}>
              Editar indicación
            </button>
          )}
          {orden.estado !== "en_curso" && (
            <button disabled={ocupado} onClick={() => setSuspender(!suspender)}>
              Suspender
            </button>
          )}
        </div>
      )}
      {suspender && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await guardar(
                `/${cuenta.id}/cancelar-orden`,
                { ordenId: orden.id, revision: orden.revision, motivo },
                "Indicación suspendida en enfermería.",
              )
            )
              setSuspender(false);
          }}
        >
          <label>
            Motivo de suspensión
            <textarea
              required
              maxLength={1000}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </label>
          <button disabled={ocupado}>Confirmar suspensión</button>
        </form>
      )}
      {enfermeria && vigente && (
        <>
        {disponibilidad && <p role="status" className={`em-disponibilidad ${disponibilidad.disponible ? 'disponible' : 'faltante'}`}>{disponibilidad.mensaje}</p>}
        <div className="em-acciones">
          {disponibilidad && !disponibilidad.disponible ? <button type="button" disabled={ocupado || disponibilidad.pendiente} onClick={() => solicitar?.(orden)}>{disponibilidad.pendiente ? disponibilidad.mensaje.includes('solicitud pendiente') ? "Solicitud pendiente" : "Disponibilidad sin verificar" : "Solicitar a Farmacia"}</button> : consumoActivo ? (
            <button
              disabled={ocupado}
              onClick={() =>
                void guardar(
                  `/${cuenta.id}/finalizar-consumo`,
                  { registroId: consumoActivo.registroId },
                  "Uso finalizado y consumo calculado.",
                )
              }
            >
              Finalizar uso
            </button>
          ) : (
            <button
              className="em-primario"
              disabled={ocupado || (orden.tipo !== 'cuidado' && !cuenta.signos.length) || (orden.tipo === 'medicamento' && !totalAdministraciones)}
              onClick={() => {
                setFormulario(!formulario);
                setRevision(orden.revision);
                setItemId(orden.itemId);
                setCantidad(['medicamento', 'cuidado'].includes(orden.tipo) ? '1' : '');
                setObservacion("");
                setCantidadInventario('');
                solicitud.current = crypto.randomUUID();
              }}
            >
              {formulario
                ? "Cerrar aplicación"
                : orden.aplicaciones.length
                  ? orden.tipo === 'cuidado' ? "Registrar otro cumplimiento" : "Registrar otra aplicación"
                  : orden.tipo === 'cuidado' ? "Registrar cumplimiento" : "Preparar aplicación"}
            </button>
          )}
        </div>
        </>
      )}
      {enfermeria && formulario && vigente && !consumoActivo && (!disponibilidad || disponibilidad.disponible) && (
        <form
          className="em-aplicar-orden"
          onSubmit={async (e) => {
            e.preventDefault();
            if (disponibilidad && !disponibilidad.disponible) return;
            if (
              await guardar(
                `/${cuenta.id}/aplicar-orden`,
                {
                  ordenId: orden.id,
                  revision,
                  registroId: solicitud.current,
                  itemId,
                  cantidad: Number(cantidad),
                  ...(orden.tipo === 'medicamento' ? { almacenId: Number(inventarioAdministracion?.almacenId), cantidadInventario: Number(cantidadInventario) } : {}),
                  observacion,
                },
                orden.tipo === 'cuidado' ? 'Cumplimiento de indicación médica registrado.' : orden.tipo === 'medicamento' ? 'Administración registrada, inventario descontado e importe cargado a la cuenta.' : "Aplicación registrada en la indicación y en la cuenta.",
              )
            ) {
              setFormulario(false);
              if (orden.tipo === 'medicamento') window.dispatchEvent(new Event('enfermeria:stock-actualizado'));
              solicitud.current = crypto.randomUUID();
            }
          }}
        >
          {revision !== orden.revision && (
            <p className="em-error">
              La indicación cambió. Cierra este formulario y revisa la versión
              actual antes de aplicarla.
            </p>
          )}
          {!orden.itemId && orden.tipo !== 'cuidado' && (
            <>
              <label>
                Buscar ítem utilizado
                <input
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Nombre o código del catálogo"
                />
              </label>
              <label>
                Producto / servicio
                <select
                  value={itemId}
                  onChange={(e) => setItemId(e.target.value)}
                  required={
                    orden.tipo === "medicamento" ||
                    orden.tipo === "servicio" ||
                    orden.porHora
                  }
                >
                  <option value="">Cumplimiento sin consumo</option>
                  {catalogo
                    .filter(
                      (i) =>
                        (!orden.porHora || i.tipo === "servicio") &&
                        (!i.modalidadCobro || itemSeCobraPorHora(i) === !!orden.porHora) &&
                        `${i.nombre} ${i.codigo}`
                          .toLowerCase()
                          .includes(busqueda.toLowerCase()),
                    )
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nombre} · {i.codigo}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
          {orden.itemId && (
            <p>
              Ítem prescrito:{" "}
              {item?.nombre ||
                "No disponible en el catálogo. Actualiza el catálogo antes de aplicar."}
            </p>
          )}
          {orden.tipo === 'medicamento' && <p>Registra una administración según la dosis, vía y frecuencia indicadas por el médico.</p>}
          {orden.tipo === 'medicamento' && <>
            <label>Almacén del que se descuenta<select required value={inventarioAdministracion?.almacenId || ''} onChange={e => inventarioAdministracion?.seleccionarAlmacen(e.target.value)}><option value="">Seleccionar almacén</option>{inventarioAdministracion?.almacenes.map(a => <option key={a.id} value={a.id}>{a.sucursal} · {a.nombre}</option>)}</select></label>
            <label>Cantidad física a descontar ({item?.unidad || 'unidad del catálogo'})<input required type="number" min="0.001" max="100000" step="0.001" value={cantidadInventario} onChange={e => setCantidadInventario(e.target.value)} /></label>
            <small>Indica las unidades realmente utilizadas. Se descontarán del almacén y se cargarán a la cuenta del paciente.</small>
          </>}
          {item && !['medicamento', 'cuidado'].includes(orden.tipo) && (
            <>
              <small>
                Tarifa: Bs {item.precio.toFixed(2)} /{" "}
                {orden.porHora ? "hora · proporcional al uso" : item.unidad}
              </small>
              {!orden.porHora && (
                <label>
                  Cantidad realmente utilizada ({item.unidad})
                  <input
                    required
                    type="number"
                    min="0.001"
                    step="any"
                    max="100000"
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <label>
            Observación de la aplicación
            <textarea
              required={!itemId && !['medicamento', 'cuidado'].includes(orden.tipo)}
              value={observacion}
              maxLength={1000}
              onChange={(e) => setObservacion(e.target.value)}
            />
          </label>
          <button
            className="em-primario"
            disabled={
              ocupado || revision !== orden.revision || (orden.tipo !== 'medicamento' && !!itemId && !item)
            }
          >
            {orden.tipo === 'cuidado' ? 'Confirmar cumplimiento' : orden.tipo === 'medicamento' ? 'Registrar administración' : orden.porHora ? "Iniciar uso y contador" : "Confirmar aplicación"}
          </button>
        </form>
      )}
    </article>
  );
}
