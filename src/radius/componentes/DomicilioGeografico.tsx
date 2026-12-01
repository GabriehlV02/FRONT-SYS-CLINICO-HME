import { useEffect, useId, useState } from "react";
import catalogo from "../../utils/geografiaDomicilio.json";
import "./DomicilioGeografico.css";

type Localidades = Record<string, string[]>;
const cache = new Map<string, Localidades>();
const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");

export default function DomicilioGeografico({ pais, departamento, ciudad, onChange }: {
  pais: string;
  departamento: string;
  ciudad: string;
  onChange: (datos: { pais: string; departamento: string; ciudad: string }) => void;
}) {
  const id = useId();
  const elegido = catalogo.find((opcion) => opcion.nombre === pais);
  const region = elegido?.regiones.find((opcion) => opcion.nombre === departamento);
  const [datos, setDatos] = useState<{ codigo: string; localidades: Localidades } | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const codigo = elegido?.codigo;

  useEffect(() => {
    setError(false);
    if (!codigo) { setCargando(false); return; }
    const guardado = cache.get(codigo);
    if (guardado) { setDatos({ codigo, localidades: guardado }); setCargando(false); return; }
    const controller = new AbortController();
    setCargando(true);
    fetch(`${import.meta.env.BASE_URL}geografia/${codigo}.json`, { signal: controller.signal })
      .then(async (respuesta) => {
        if (!respuesta.ok) throw new Error("No se pudo cargar el catálogo");
        return await respuesta.json() as Localidades;
      })
      .then((localidades) => {
        if (controller.signal.aborted) return;
        cache.set(codigo, localidades);
        setDatos({ codigo, localidades });
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [codigo, intento]);

  const localidades = datos && datos.codigo === codigo && region ? datos.localidades[region.id] || [] : [];
  const coincidencias = localidades.filter((nombre) => normalizar(nombre).includes(normalizar(ciudad))).slice(0, 60);
  const etiquetaRegion = elegido?.etiqueta || "Departamento / estado / región";
  const etiquetaCiudad = codigo === "ES" ? "Provincia o ciudad" : codigo === "GB" ? "Condado o ciudad" : "Ciudad / localidad";

  return <>
    <label htmlFor={`${id}-pais`}>País *
      <select id={`${id}-pais`} required value={pais} onChange={(evento) => onChange({ pais: evento.target.value, departamento: "", ciudad: "" })}>
        {catalogo.map((opcion) => <option key={opcion.codigo} value={opcion.nombre}>{opcion.nombre}</option>)}
        <option value="Otro">Otro país</option>
      </select>
    </label>
    <label htmlFor={`${id}-region`}>{etiquetaRegion} *
      {elegido ? <select id={`${id}-region`} required value={departamento} onChange={(evento) => onChange({ pais, departamento: evento.target.value, ciudad: "" })}>
        <option value="" disabled>Selecciona {etiquetaRegion.toLocaleLowerCase("es")}</option>
        {elegido.regiones.map((opcion) => <option key={opcion.id} value={opcion.nombre}>{opcion.nombre}</option>)}
      </select> : <input id={`${id}-region`} required maxLength={80} value={departamento} placeholder="Escribe la región" onChange={(evento) => onChange({ pais, departamento: evento.target.value, ciudad: "" })} />}
    </label>
    <label htmlFor={`${id}-ciudad`}>{etiquetaCiudad}
      <input
        id={`${id}-ciudad`}
        list={`${id}-localidades`}
        value={ciudad}
        disabled={!departamento}
        placeholder={departamento ? "Busca o escribe una localidad" : "Primero selecciona una región"}
        autoComplete="off"
        maxLength={100}
        aria-describedby={`${id}-ayuda`}
        onChange={(evento) => onChange({ pais, departamento, ciudad: evento.target.value })}
      />
      <datalist id={`${id}-localidades`}>{coincidencias.map((nombre) => <option key={nombre} value={nombre} />)}</datalist>
      <span className="domicilio-geografico-ayuda" id={`${id}-ayuda`} aria-live="polite">
        {cargando ? "Cargando sugerencias…" : error ? <>No se cargaron las sugerencias. Puedes escribir la ciudad. <button type="button" onClick={() => setIntento((actual) => actual + 1)}>Reintentar</button></> : departamento ? "Escribe para buscar; si no aparece, ingrésala manualmente." : "Las sugerencias dependen del país y la región."}
      </span>
    </label>
  </>;
}
