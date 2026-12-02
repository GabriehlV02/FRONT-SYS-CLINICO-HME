import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import "./TelefonoInternacional.css";

function banderaPais(codigo?: string) {
  if (!codigo || !/^[A-Z]{2}$/.test(codigo)) return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></svg>;
  return <img className="telefono-pais-bandera" src={`${import.meta.env.BASE_URL}banderas/${codigo.toLowerCase()}.svg`} alt="" width="26" height="26" />;
}

const paises = [
  ["BO", "Bolivia", "591"],
  ["AR", "Argentina", "54"], ["BR", "Brasil", "55"],
  ["CL", "Chile", "56"], ["PE", "Perú", "51"],
  ["PY", "Paraguay", "595"], ["UY", "Uruguay", "598"],
  ["EC", "Ecuador", "593"], ["CO", "Colombia", "57"],
  ["VE", "Venezuela", "58"], ["MX", "México", "52"],
  ["US", "Estados Unidos / Canadá", "1"],
  ["ES", "España", "34"], ["CR", "Costa Rica", "506"],
  ["PA", "Panamá", "507"], ["CU", "Cuba", "53"],
  ["GT", "Guatemala", "502"], ["HN", "Honduras", "504"],
  ["SV", "El Salvador", "503"], ["NI", "Nicaragua", "505"],
  ["DO", "República Dominicana", "1809"],
  ["FR", "Francia", "33"], ["DE", "Alemania", "49"],
  ["IT", "Italia", "39"], ["PT", "Portugal", "351"],
  ["GB", "Reino Unido", "44"], ["CH", "Suiza", "41"],
  ["CN", "China", "86"], ["JP", "Japón", "81"],
  ["KR", "Corea del Sur", "82"], ["IN", "India", "91"],
  ["AU", "Australia", "61"], ["NZ", "Nueva Zelanda", "64"],
  ["BE", "Bélgica", "32"], ["NL", "Países Bajos", "31"],
  ["AT", "Austria", "43"], ["IE", "Irlanda", "353"],
  ["SE", "Suecia", "46"], ["NO", "Noruega", "47"],
  ["DK", "Dinamarca", "45"], ["FI", "Finlandia", "358"],
  ["PL", "Polonia", "48"], ["GR", "Grecia", "30"],
  ["TR", "Turquía", "90"], ["RU", "Rusia", "7"],
  ["IL", "Israel", "972"], ["AE", "Emiratos Árabes Unidos", "971"],
  ["ZA", "Sudáfrica", "27"], ["EG", "Egipto", "20"],
  ["PH", "Filipinas", "63"], ["ID", "Indonesia", "62"],
] as const;

const paisesOrdenados = [...paises].sort((a, b) => {
  if (a[0] === "BO") return -1;
  if (b[0] === "BO") return 1;
  return a[1].localeCompare(b[1], "es");
});

function separarTelefono(valor: string) {
  const limpio = valor.replace(/[^+\d]/g, "");
  if (!limpio.startsWith("+")) return { pais: "BO", prefijo: "591", numero: limpio };
  const pais = [...paises].sort((a, b) => b[2].length - a[2].length)
    .find((opcion) => limpio.startsWith(`+${opcion[2]}`));
  if (pais) return { pais: pais[0], prefijo: pais[2], numero: limpio.slice(pais[2].length + 1) };
  return { pais: "otro", prefijo: "", numero: limpio.slice(1) };
}

export default function TelefonoInternacional({ etiqueta, valor, onChange }: {
  etiqueta: string;
  valor: string;
  onChange: (telefono: string) => void;
}) {
  const id = useId();
  const [datos, setDatos] = useState(() => separarTelefono(valor));
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [posicion, setPosicion] = useState<CSSProperties>({});
  const disparador = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const buscador = useRef<HTMLInputElement>(null);
  const elegido = paises.find((pais) => pais[0] === datos.pais);
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const opciones = paisesOrdenados.filter(([codigo, nombre, prefijo]) =>
    normalizar(`${codigo} ${nombre} +${prefijo}`).includes(normalizar(busqueda.trim())),
  );

  function ubicarMenu() {
    const rect = disparador.current?.getBoundingClientRect();
    if (!rect) return;
    const ancho = Math.min(330, window.innerWidth - 24);
    const debajo = window.innerHeight - rect.bottom - 12;
    const arriba = rect.top - 12;
    const haciaArriba = debajo < 260 && arriba > debajo;
    const altura = Math.min(360, haciaArriba ? arriba - 8 : debajo - 8);
    setPosicion({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - ancho - 12)),
      top: haciaArriba ? undefined : rect.bottom + 8,
      bottom: haciaArriba ? window.innerHeight - rect.top + 8 : undefined,
      width: ancho,
      maxHeight: Math.max(120, altura),
    });
  }

  useEffect(() => {
    if (!abierto) return;
    window.addEventListener("resize", ubicarMenu);
    const cerrarAlDesplazar = (evento: Event) => {
      if (evento.target instanceof Node && menu.current?.contains(evento.target)) return;
      menu.current?.hidePopover();
    };
    window.addEventListener("scroll", cerrarAlDesplazar, true);
    return () => {
      window.removeEventListener("resize", ubicarMenu);
      window.removeEventListener("scroll", cerrarAlDesplazar, true);
    };
  }, [abierto]);

  function seleccionar(pais: string) {
    const opcion = paises.find((item) => item[0] === pais);
    actualizar({ pais, prefijo: opcion?.[2] || "" });
    menu.current?.hidePopover();
    disparador.current?.focus();
  }

  function actualizar(cambios: Partial<typeof datos>) {
    const siguientes = { ...datos, ...cambios };
    setDatos(siguientes);
    onChange(siguientes.numero ? `+${siguientes.prefijo}${siguientes.numero}` : "");
  }

  return <div className="telefono-internacional">
    <label htmlFor={`${id}-numero`}>{etiqueta}</label>
    <div className="telefono-internacional-campos">
      <button
        type="button"
        className="telefono-pais-disparador"
        ref={disparador}
        aria-label={`País y prefijo de ${etiqueta.toLowerCase()}`}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls={`${id}-paises`}
        title={elegido?.[1] || "Otro país"}
        onClick={() => {
          if (abierto) { menu.current?.hidePopover(); return; }
          setBusqueda("");
          ubicarMenu();
          menu.current?.showPopover();
          buscador.current?.focus();
        }}
      >
        <span className="telefono-pais-insignia" aria-hidden="true">{banderaPais(elegido?.[0])}</span>
        <span className="telefono-pais-prefijo">+{datos.prefijo || "…"}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>
      </button>
      <div
        id={`${id}-paises`}
        ref={menu}
        popover="auto"
        role="dialog"
        aria-label={`Seleccionar país de ${etiqueta.toLowerCase()}`}
        className="telefono-pais-menu"
        style={posicion}
        onToggle={(evento) => setAbierto(evento.newState === "open")}
      >
        <div className="telefono-pais-encabezado"><strong>Selecciona un país</strong><span>Prefijo internacional</span></div>
        <div className="telefono-pais-busqueda">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /></svg>
          <input ref={buscador} type="search" aria-label="Buscar país o prefijo" placeholder="Buscar país o prefijo…" value={busqueda} onChange={(evento) => setBusqueda(evento.target.value)} autoComplete="off" />
        </div>
        <div className="telefono-pais-opciones">
          {opciones.map(([codigo, nombre, prefijo]) => <button key={codigo} type="button" aria-pressed={datos.pais === codigo} onClick={() => seleccionar(codigo)}>
            <span className="telefono-pais-insignia" aria-hidden="true">{banderaPais(codigo)}</span>
            <span className="telefono-pais-nombre">{nombre}</span>
            <span className="telefono-pais-codigo">+{prefijo}</span>
            <span className="telefono-pais-marca" aria-hidden="true">{datos.pais === codigo ? "✓" : ""}</span>
          </button>)}
          {!opciones.length && <p className="telefono-pais-vacio" role="status">No encontramos ese país.</p>}
        </div>
        <button className="telefono-pais-otro" type="button" onClick={() => seleccionar("otro")}>Otro país · ingresar prefijo</button>
      </div>
      <input
        id={`${id}-numero`}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        aria-label={`${etiqueta}: número sin prefijo`}
        placeholder="Número de teléfono"
        value={datos.numero}
        pattern="[0-9]+"
        maxLength={Math.max(1, 15 - datos.prefijo.length)}
        onChange={(evento) => {
          const escrito = evento.target.value;
          if (escrito.trim().startsWith("+")) {
            const separado = separarTelefono(escrito);
            if (separado.pais !== "otro") {
              actualizar(separado);
              return;
            }
          }
          actualizar({ numero: escrito.replace(/\D/g, "") });
        }}
      />
    </div>
    {datos.pais === "otro" && <label className="telefono-internacional-prefijo" htmlFor={`${id}-prefijo`}>
      Código internacional
      <span><span aria-hidden="true">+</span><input
        id={`${id}-prefijo`}
        aria-label={`Código internacional de ${etiqueta.toLowerCase()}`}
        type="text"
        inputMode="numeric"
        placeholder="Ej. 353"
        value={datos.prefijo}
        required={Boolean(datos.numero)}
        pattern="[1-9][0-9]{0,3}"
        maxLength={4}
        onChange={(evento) => actualizar({ prefijo: evento.target.value.replace(/\D/g, "") })}
      /></span>
    </label>}
  </div>;
}
