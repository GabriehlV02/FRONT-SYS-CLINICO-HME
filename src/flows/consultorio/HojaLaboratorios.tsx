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
  area = "laboratorio",
  pendienteDePago = false,
}: {
  paciente: string;
  onCerrar: () => void;
  onAceptar: (items: ItemEmergencia[]) => void | Promise<void>;
  permitirEstudiosLocales?: boolean;
  soloSolicitud?: boolean;
  seleccionInicial?: string[];
  area?: "laboratorio" | "imagenologia";
  pendienteDePago?: boolean;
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
        }).catch(() => { if (vigente) setError('No se pudo consultar el catálogo compartido. Puedes usar los tipos configurados en Laboratorio.'); });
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
                i.tipo === "servicio" && (area === "laboratorio" ? /laboratorio/i : /imagen|radiolog|rayos|ecograf|ecocardio|tomograf|resonancia/i).test(`${i.categoria || ''} ${i.tipoServicio || ''}`),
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
  }, [permitirEstudiosLocales, soloSolicitud, area]);
  const elegidos = useMemo(
    () => catalogo.filter((i) => seleccion.includes(i.id)),
    [catalogo, seleccion],
  );
  const grupos = useMemo(
    () =>
      catalogo.reduce<Record<string, ItemEmergencia[]>>((acc, item) => {
        (acc[item.grupo || (area === "laboratorio" ? "Otros laboratorios" : "Imagenología")] ||= []).push(item);
        return acc;
      }, {}),
    [catalogo, area],
  );
  const total = elegidos.reduce((s, i) => s + i.precio, 0);
  return (
    <div className="hoja-lab-fondo" role="presentation" onMouseDown={() => { if (!guardando) onCerrar(); }}>
      <section
        className="hoja-lab"
        role="dialog"
        aria-modal="true"
        aria-label={`Orden de ${area === "laboratorio" ? "laboratorio" : "imagenología"} de ${paciente}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <strong>{area === "laboratorio" ? "Orden de laboratorio" : "Orden de imagenología"}</strong>
            <small>
              {paciente} ·{" "}
              {permitirEstudiosLocales
                ? "Tipos configurados en Laboratorio"
                : "Estudios registrados en Contabilidad"}
            </small>
          </div>
          <button type="button" aria-label="Cerrar orden" disabled={guardando} onClick={onCerrar}>
            ×
          </button>
        </header>
        <div className="hoja-lab-contenido">
          {pendienteDePago && <p role="note">Esta prescripción quedará pendiente de pago. Recepción debe cobrarla antes de realizar el estudio.</p>}
          {cargando && <p>Cargando estudios…</p>}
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
          <button type="button" className="hoja-lab-cancelar" disabled={guardando} onClick={onCerrar}>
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
            {guardando ? "Guardando…" : pendienteDePago ? "Guardar prescripción" : "Aceptar"}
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
