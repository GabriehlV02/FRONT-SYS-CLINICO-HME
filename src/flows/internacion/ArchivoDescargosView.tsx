import { useEffect, useState } from "react";
import { apiFetch } from "../../radius/api";
import { obtenerEpisodios } from "../consultorio/registroHistoria";
import { prepararDescargosHistoricos, type DescargoHistorico } from "./registroDescargos";

const ruta = "/api/v1/farmacia/descargos/historicos";
async function consultar<T>(url: string, init?: RequestInit): Promise<T> {
  const respuesta = await apiFetch(url, init);
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(Object.values(datos.errors || {}).flat().join(" ") || datos.message || "No se pudo consultar el historial compartido.");
  return datos as T;
}

export function ArchivoDescargosView() {
  const [registros, setRegistros] = useState<DescargoHistorico[]>([]);
  const [pagina, setPagina] = useState(1), [ultima, setUltima] = useState(1);
  const [revision, setRevision] = useState(0), [cargando, setCargando] = useState(true);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState(""), [mensaje, setMensaje] = useState("");
  const [errorConsulta, setErrorConsulta] = useState("");
  const [seleccionado, setSeleccionado] = useState<DescargoHistorico | null>(null);

  useEffect(() => {
    let vigente = true, leyendo = false;
    const cargar = async () => {
      if (leyendo) return;
      leyendo = true;
      try {
        const datos = await consultar<{ data: DescargoHistorico[]; last_page: number }>(`${ruta}?page=${pagina}`);
        if (vigente) { setRegistros(datos.data); setUltima(datos.last_page); setErrorConsulta(""); }
      } catch (causa) { if (vigente) setErrorConsulta(causa instanceof Error ? causa.message : "No se pudo consultar el historial."); }
      finally { leyendo = false; if (vigente) setCargando(false); }
    };
    setRegistros([]); setCargando(true);
    void cargar();
    const intervalo = window.setInterval(() => { if (!document.hidden) void cargar(); }, 15000);
    const enfocar = () => void cargar();
    window.addEventListener("focus", enfocar);
    return () => { vigente = false; window.clearInterval(intervalo); window.removeEventListener("focus", enfocar); };
  }, [pagina, revision]);

  async function importar() {
    if (importando) return;
    setError(""); setMensaje("");
    let importados = 0, existentes = 0;
    try {
      const preparados = prepararDescargosHistoricos(obtenerEpisodios());
      if (!preparados.registros.length) {
        setMensaje(preparados.sinReceta.length ? `Hay ${preparados.sinReceta.length} registros locales sin su receta. Se conservan en este navegador y requieren revisión.` : "No hay registros antiguos para importar en este navegador.");
        return;
      }
      if (!window.confirm(`Importar ${preparados.registros.length} registros históricos al servidor. No modifica existencias ni elimina los originales de este navegador. ¿Continuar?`)) return;
      setImportando(true);
      const conflictos: string[] = [];
      for (let indice = 0; indice < preparados.registros.length; indice += 50) {
        const resultado = await consultar<{ importados: number; existentes: number; conflictos: string[] }>(ruta, {
          method: "POST", body: JSON.stringify({ registros: preparados.registros.slice(indice, indice + 50) }),
        });
        importados += resultado.importados; existentes += resultado.existentes; conflictos.push(...resultado.conflictos);
      }
      setMensaje(`${importados} importados; ${existentes} ya estaban guardados. Los originales se conservan en este navegador.${preparados.sinReceta.length ? ` ${preparados.sinReceta.length} registros sin receta requieren revisión.` : ""}`);
      if (conflictos.length) setError(`No se sobrescribieron estos registros porque difieren del servidor: ${conflictos.join(", ")}.`);
    } catch (causa) {
      setMensaje(`${importados} importados; ${existentes} ya guardados. Puedes reintentar; los originales se conservan.`);
      setError(causa instanceof Error ? causa.message : "No se pudo importar el historial.");
    } finally { setImportando(false); setRevision(actual => actual + 1); }
  }

  return <section className="fi-panel" aria-label="Historial antiguo compartido">
    <header className="fi-encabezado"><div><h2>Historial antiguo compartido</h2><p>Registros importados de navegadores anteriores. Solo consulta; no modifica existencias.</p></div>
      <button type="button" disabled={importando} onClick={() => void importar()}>{importando ? "Importando…" : "Importar historial de este navegador"}</button>
    </header>
    {error && <p role="alert" className="fi-error">{error}</p>}
    {errorConsulta && <p role="alert" className="fi-error">{errorConsulta}</p>}
    {mensaje && <p role="status">{mensaje}</p>}
    {cargando ? <p role="status">Consultando historial…</p> : <div className="fi-tabla-wrap"><table className="fi-tabla">
      <thead><tr><th>Código</th><th>Paciente</th><th>Estado</th><th>Responsable original</th><th>Fecha</th><th>Productos</th></tr></thead>
      <tbody>{registros.map(registro => <tr key={registro.id}>
        <td><button type="button" onClick={() => setSeleccionado(registro)}>{registro.codigo}</button></td>
        <td>{registro.paciente}<small>{registro.ci}</small></td><td>{registro.estado === "recibido" ? "Recibido" : "Anulado"}</td>
        <td>{registro.responsable || "Sin registro"}</td><td>{registro.fechaEstado ? new Date(registro.fechaEstado).toLocaleString("es-BO") : "Sin fecha registrada"}</td><td>{registro.medicamentos.length}</td>
      </tr>)}</tbody>
    </table>{!registros.length && !errorConsulta && <p>No hay registros antiguos importados.</p>}</div>}
    <nav aria-label="Páginas del historial antiguo"><button type="button" disabled={pagina <= 1 || cargando} onClick={() => setPagina(actual => actual - 1)}>Anterior</button><span> Página {pagina} de {ultima} </span><button type="button" disabled={pagina >= ultima || cargando} onClick={() => setPagina(actual => actual + 1)}>Siguiente</button></nav>
    {seleccionado && <section aria-label={`Detalle de ${seleccionado.codigo}`}><h3>{seleccionado.codigo} · {seleccionado.paciente}</h3><ul>{seleccionado.medicamentos.map((item, indice) => <li key={indice}>{item.nombre} · {item.cantidad || "Sin cantidad registrada"} · {[item.dosis, item.frecuencia, item.via].filter(Boolean).join(" · ")}</li>)}</ul><button type="button" onClick={() => setSeleccionado(null)}>Cerrar detalle</button></section>}
  </section>;
}
