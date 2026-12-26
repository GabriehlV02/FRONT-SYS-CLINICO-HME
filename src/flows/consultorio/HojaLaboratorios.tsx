import { useEffect, useMemo, useState } from "react";
import {
  apiEmergencias,
  type ItemEmergencia,
} from "../emergencias/emergenciasApi";
import "./HojaLaboratorios.css";
import {
  leerCatalogoLaboratorio,
  suscribirCatalogoLaboratorio,
  tiposLaboratorioActivos,
} from "../laboratorio/catalogoLaboratorio";

export function HojaLaboratorios({
  paciente,
  onCerrar,
  onAceptar,
  permitirEstudiosLocales = false,
  soloSolicitud = false,
  seleccionInicial = [],
}: {
  paciente: string;
  onCerrar: () => void;
  onAceptar: (items: ItemEmergencia[]) => void | Promise<void>;
  permitirEstudiosLocales?: boolean;
  soloSolicitud?: boolean;
  seleccionInicial?: string[];
}) {
  const [catalogo, setCatalogo] = useState<ItemEmergencia[]>([]);
  const [seleccion, setSeleccion] = useState<string[]>(seleccionInicial);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    if (permitirEstudiosLocales) {
      let vigente = true;
      let centrales: ItemEmergencia[] = [];
      const cargar = () => {
        if (!vigente) return;
        try {
          const configuracion = leerCatalogoLaboratorio();
          const items: ItemEmergencia[] = tiposLaboratorioActivos(
            configuracion,
          ).map((t) => ({
            id: t.id,
            codigo: t.codigo,
            nombre: t.nombre,
            tipo: "servicio",
            unidad: "",
            precio: 0,
            categoria: "Laboratorio",
            grupo:
              configuracion.categorias.find((c) => c.id === t.categoriaId)
                ?.nombre || "Otros laboratorios",
          }));
          const nombres = new Set(items.map(item => item.nombre.trim().toLocaleUpperCase('es')));
          const combinados = [...items, ...centrales.filter(item => !nombres.has(item.nombre.trim().toLocaleUpperCase('es')))];
          setCatalogo(combinados);
          setSeleccion((actual) =>
            actual.filter((id) => combinados.some((i) => i.id === id)),
          );
          setError("");
        } catch (e) {
          setError((e as Error).message);
        }
        setCargando(false);
      };
      cargar();
      const cancelarSuscripcion = suscribirCatalogoLaboratorio(cargar);
      if (soloSolicitud) {
        void apiEmergencias<ItemEmergencia[]>('/catalogo').then(items => {
          centrales = items.filter(item => item.tipo === 'servicio' && /laboratorio/i.test(`${item.categoria || ''} ${item.tipoServicio || ''}`));
          cargar();
        }).catch(() => { if (vigente) setError('No se pudo consultar el catálogo compartido. Puedes usar los tipos configurados en este equipo.'); });
      }
      return () => { vigente = false; cancelarSuscripcion(); };
    }
    let activo = true;
    apiEmergencias<ItemEmergencia[]>("/catalogo")
      .then((items) => {
        if (activo)
          setCatalogo(
            items.filter(
              (i) =>
                i.tipo === "servicio" && /laboratorio/i.test(`${i.categoria || ''} ${i.tipoServicio || ''}`),
            ),
          );
      })
      .catch((e) => {
        if (activo)
          setError(
            permitirEstudiosLocales
              ? "El catálogo no está disponible. Puedes agregar estudios para probar la orden local."
              : (e as Error).message,
          );
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [permitirEstudiosLocales, soloSolicitud]);
  const elegidos = useMemo(
    () => catalogo.filter((i) => seleccion.includes(i.id)),
    [catalogo, seleccion],
  );
  const grupos = useMemo(
    () =>
      catalogo.reduce<Record<string, ItemEmergencia[]>>((acc, item) => {
        (acc[item.grupo || "Otros laboratorios"] ||= []).push(item);
        return acc;
      }, {}),
    [catalogo],
  );
  const total = elegidos.reduce((s, i) => s + i.precio, 0);
  return (
    <div className="hoja-lab-fondo" role="presentation" onMouseDown={onCerrar}>
      <section
        className="hoja-lab"
        role="dialog"
        aria-modal="true"
        aria-label={`Orden de laboratorio de ${paciente}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <strong>Orden de laboratorio</strong>
            <small>
              {paciente} ·{" "}
              {permitirEstudiosLocales
                ? "Tipos configurados en Laboratorio"
                : "Estudios registrados en Contabilidad"}
            </small>
          </div>
          <button type="button" aria-label="Cerrar orden" onClick={onCerrar}>
            ×
          </button>
        </header>
        <div className="hoja-lab-contenido">
          {cargando && <p>Cargando laboratorios…</p>}
          {error && <p role="alert">{error}</p>}
          {!cargando && !error && !catalogo.length && (
            <section className="hoja-lab-vacio">
              <span aria-hidden="true">⌁</span>
              <div>
                <strong>Catálogo sin estudios disponibles</strong>
                <p>
                  {permitirEstudiosLocales
                    ? "Crea y activa un tipo desde Laboratorio → Configuración de laboratorios para comenzar a solicitar estudios."
                    : "No hay servicios de laboratorio activos en el catálogo contable."}
                </p>
              </div>
            </section>
          )}
          <div className="hoja-lab-grupos">
            {Object.entries(grupos).map(([grupo, items]) => (
              <section key={grupo}>
                <h3>{grupo}</h3>
                {items?.map((item) => (
                  <label key={item.id}>
                    <input
                      type="checkbox"
                      checked={seleccion.includes(item.id)}
                      onChange={() =>
                        setSeleccion((actual) =>
                          actual.includes(item.id)
                            ? actual.filter((id) => id !== item.id)
                            : [...actual, item.id],
                        )
                      }
                    />
                    {!permitirEstudiosLocales && !soloSolicitud && (
                      <span className="hoja-lab-precio">
                        {item.precio.toFixed(2)}
                      </span>
                    )}
                    <span>{item.nombre}</span>
                  </label>
                ))}
              </section>
            ))}
          </div>
        </div>
        <aside className="hoja-lab-acciones">
          <button
            type="button"
            className="hoja-lab-deseleccionar"
            onClick={() => setSeleccion([])}
          >
            Deseleccionar
          </button>
          <button
            type="button"
            className="hoja-lab-imprimir"
            onClick={() => window.print()}
            disabled={!elegidos.length}
          >
            Imprimir
          </button>
          <button type="button" className="hoja-lab-cancelar" onClick={onCerrar}>
            Cancelar
          </button>
          <button
            type="button"
            className="hoja-lab-aceptar"
            disabled={!elegidos.length || guardando}
            onClick={async () => {
              setGuardando(true);
              try {
                await onAceptar(elegidos);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setGuardando(false);
              }
            }}
          >
            Aceptar
          </button>
          <div className="hoja-lab-total">
            <small>
              {permitirEstudiosLocales || soloSolicitud
                ? "Estudios seleccionados"
                : "Monto total"}
            </small>
            <strong>
              {permitirEstudiosLocales || soloSolicitud
                ? elegidos.length
                : "Bs. " + total.toFixed(2)}
            </strong>
          </div>
        </aside>
      </section>
    </div>
  );
}
