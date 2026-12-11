import { jsPDF } from "jspdf";
import autoTable, { type UserOptions } from "jspdf-autotable";
import { useState } from "react";
import Icon, { type IconName } from "../../radius/componentes/Icono";
import { fechaISOEnBolivia } from "../../utils/fechaBolivia";
import { nombreCubiculo } from "./cubiculos";
import { camposEvaluacion, cantidadFacturableEmergencia, fechaEmergencia, nombrePaciente, tiposOrden, type CuentaEmergencia } from "./emergenciasApi";
import "./DetalleHistorialEmergencias.css";

type Campo = [etiqueta: string, valor: string];
type Seccion = { titulo: string; icono: IconName; tono: string; registros: Campo[][] };

const etiquetas: Record<string, string> = {
  ...Object.fromEntries(camposEvaluacion),
  documento: "Documento de identidad",
  historiaClinica: "N.º de historia clínica",
  nacimiento: "Fecha de nacimiento",
  direccion: "Dirección",
  telefono: "Teléfono",
  medicoAdmision: "Médico de admisión",
  familiar: "Acompañante o responsable",
  referenciaFamiliar: "Número de referencia",
  condicionEgreso: "Condición de egreso",
  causaEgreso: "Causa de egreso",
  observacionEgreso: "Observación de egreso",
  via: "Vía",
  duracion: "Duración",
  codigo: "Código",
  observacion: "Observación",
};

const metadatos = new Set(["id", "revision", "cuentaId", "pacienteId", "registroId", "autorId", "consumoId", "itemId", "ordenId"]);

function campos(datos: object, prefijo = ""): Campo[] {
  return Object.entries(datos).flatMap(([clave, valor]): Campo[] => {
    if (metadatos.has(clave) || valor == null || valor === "") return [];
    const palabras = clave.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ");
    const etiqueta = prefijo + (etiquetas[clave] ?? palabras.charAt(0).toUpperCase() + palabras.slice(1).toLowerCase());
    if (Array.isArray(valor)) {
      return valor.flatMap((registro, indice) => campos(registro, `${etiqueta} ${indice + 1} · `));
    }
    if (typeof valor === "object") return campos(valor, clave === "campos" || clave === "valores" ? prefijo : `${etiqueta} · `);
    if (typeof valor === "boolean") return [[etiqueta, valor ? "Sí" : "No"]];
    const texto = String(valor);
    return [[etiqueta, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(texto) ? fechaEmergencia(texto) : texto]];
  });
}

function camposSignos({ fecha, observacion, valores, mediciones = [] }: CuentaEmergencia["signos"][number]): Campo[] {
  const camposMedidos = new Set(mediciones.flatMap(({ id, nombre }) => [id, nombre]));
  return [
    ["Fecha y hora", fechaEmergencia(fecha)],
    ...mediciones.map(({ nombre, valor, unidad }): Campo => [nombre, `${valor} ${unidad ?? ""}`.trim()]),
    ...campos(Object.fromEntries(Object.entries(valores).filter(([clave]) => !camposMedidos.has(clave)))),
    ...campos({ observacion }),
  ];
}

function DatosRegistro({ registro }: { registro: Campo[] }) {
  return (
    <dl className="em-historial-datos">
      {registro.map(([etiqueta, valor], indice) => (
        <div key={indice} className={valor.length > 90 ? "em-historial-dato-extenso" : undefined}>
          <dt>{etiqueta}</dt>
          <dd>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function tablaSignos(registros: Campo[][]) {
  const columnas = [...new Set(registros.flatMap(registro => registro.map(([etiqueta]) => etiqueta)))];
  const filas = registros.map(registro => {
    const valores = new Map(registro);
    return columnas.map(columna => valores.get(columna) ?? "—");
  });
  return { columnas, filas };
}

function TablaHistorial({ columnas, filas, etiqueta }: { columnas: string[]; filas: string[][]; etiqueta: string }) {
  return (
    <div className="em-historial-tabla" role="region" aria-label={etiqueta} tabIndex={0}>
      <table>
        <thead><tr>{columnas.map(columna => <th scope="col" key={columna}>{columna}</th>)}</tr></thead>
        <tbody>
          {filas.map((fila, indice) => (
            <tr key={indice}>{fila.map((valor, columna) => <td key={columna}>{valor}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function tablaUsos(cuenta: CuentaEmergencia) {
  const registros = new Map((cuenta.registrosEnfermeria ?? [])
    .filter(({ tipo }) => tipo === "insumo" || tipo === "medicamento" || tipo === "procedimiento")
    .map(registro => [registro.id, registro]));
  const aplicaciones = new Map((cuenta.ordenes ?? []).flatMap(orden =>
    (orden.aplicaciones ?? []).map(aplicacion => [aplicacion.consumoId || aplicacion.id, { orden, aplicacion }] as const),
  ));
  const consumos = new Map(cuenta.consumos.map((consumo, indice) => [consumo.registroId || `consumo-${indice}`, consumo]));
  const ids = new Set([...consumos.keys(), ...registros.keys(), ...aplicaciones.keys()]);
  const ordenes = new Map((cuenta.ordenes ?? []).map(orden => [orden.id, orden]));
  const formatoCantidad = new Intl.NumberFormat("es-BO", { maximumFractionDigits: 3 });
  const tipos = new Map(tiposOrden.map(([clave, etiqueta]) => [clave, etiqueta] as const));
  const usos = Array.from(ids, id => {
    const consumo = consumos.get(id);
    const registro = registros.get(id);
    const relacionada = aplicaciones.get(id);
    const aplicacion = relacionada?.aplicacion;
    const orden = relacionada?.orden ?? ordenes.get(registro?.ordenId ?? consumo?.ordenId ?? "");
    const inicio = consumo?.inicio || registro?.fecha || aplicacion?.fecha || "";
    const cantidad = consumo?.porHora
      ? cantidadFacturableEmergencia(consumo, Date.parse(cuenta.fin || consumo.fin || inicio))
      : consumo?.cantidad ?? registro?.cantidad ?? aplicacion?.cantidad;
    const unidad = consumo?.porHora ? "h facturables" : consumo?.unidad || registro?.unidad;
    const tipo = registro?.tipo === "medicamento" || orden?.tipo === "medicamento" ? "Medicamento"
      : registro?.tipo === "insumo" || consumo?.tipo === "producto" ? "Insumo"
      : registro?.tipo === "procedimiento" ? "Procedimiento"
      : orden ? tipos.get(orden.tipo) ?? orden.tipo : consumo?.tipoServicio || "Servicio / equipo";
    const responsable = registro?.usuario || aplicacion?.usuario || "—";
    const observacion = registro?.observacion || aplicacion?.observacion || "—";
    return { inicio, fila: [
      inicio ? fechaEmergencia(inicio) : "—",
      consumo?.codigo || "—",
      consumo?.nombre || registro?.detalle || orden?.titulo || "Sin detalle",
      tipo,
      cantidad != null && Number.isFinite(cantidad) ? [formatoCantidad.format(cantidad), unidad].filter(Boolean).join(" ") : "—",
      responsable,
      observacion,
    ] };
  });
  usos.sort((a, b) => a.inicio.localeCompare(b.inicio));
  return {
    columnas: ["Fecha y hora", "Código", "Ítem utilizado", "Tipo", "Cantidad / unidad", "Responsable", "Observación"],
    filas: usos.map(({ fila }) => fila),
  };
}

export default function DetalleHistorialEmergencias({ cuenta, edad, onVolver }: {
  cuenta: CuentaEmergencia;
  edad: string;
  onVolver: () => void;
}) {
  const [descargando, setDescargando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState("");
  const paciente = nombrePaciente(cuenta);
  const seccion = (titulo: string, icono: IconName, tono: string, registros: object[] = []): Seccion => ({
    titulo, icono, tono, registros: registros.map(registro => campos(registro)).filter(registro => registro.length),
  });
  const resumen: Seccion[] = [
    { titulo: "Paciente y admisión", icono: "patient", tono: "azul", registros: [[
      ["Cubículo", nombreCubiculo(cuenta.cubiculo)],
      ["Edad", edad],
      ["Ingreso", fechaEmergencia(cuenta.inicio)],
      ["Cierre de la atención", cuenta.fin ? fechaEmergencia(cuenta.fin) : "Sin registro"],
      ...campos(cuenta.identidad ?? {}),
    ]] },
    seccion("Egreso", "logout", "verde", cuenta.cierre ? [cuenta.cierre] : []),
  ];
  const usos = tablaUsos(cuenta);
  const signos: Seccion = { titulo: "Signos vitales", icono: "heartbeat", tono: "rosa", registros: cuenta.signos.map(camposSignos) };
  const detalles = [
    signos,
    seccion("Evaluaciones clínicas", "stethoscope", "violeta", cuenta.evaluaciones),
    seccion("Órdenes e indicaciones médicas", "clipboardMedical", "violeta", cuenta.ordenes),
    seccion("Registros de enfermería", "syringe", "verde", cuenta.registrosEnfermeria),
    seccion("Balance hídrico", "monitorVitals", "azul", cuenta.balanceHidrico),
    seccion("Traslado en ambulancia", "ambulance", "rosa", cuenta.trasladoAmbulancia ? [cuenta.trasladoAmbulancia] : []),
    seccion("Equipos pendientes", "asset", "ambar", cuenta.equiposPendientes),
    seccion("Resumen de cobro", "cash", "verde", cuenta.resumenCobro ? [cuenta.resumenCobro] : []),
    seccion("Pagos", "cash", "verde", cuenta.pagos),
  ];
  const conRegistros = detalles.filter(({ registros }) => registros.length);
  const sinRegistros = detalles.filter(({ registros }) => !registros.length);

  async function descargar() {
    setDescargando(true);
    setErrorDescarga("");
    try {
      const respuesta = await fetch("/logo-hospital-reportes.png");
      if (!respuesta.ok) throw new Error("No se pudo cargar el logo del hospital.");
      const logo = new Uint8Array(await respuesta.arrayBuffer());
      guardarFicha(logo);
    } catch (error) {
      setErrorDescarga(error instanceof Error ? error.message : "No se pudo descargar el PDF.");
    } finally {
      setDescargando(false);
    }
  }

  function guardarFicha(logo: Uint8Array) {
    const pdf = new jsPDF();
    const margen = 10;
    const ancho = pdf.internal.pageSize.getWidth() - margen * 2;
    const alto = pdf.internal.pageSize.getHeight();
    const imagen = pdf.getImageProperties(logo);
    const escalaLogo = Math.min(32 / imagen.width, 13 / imagen.height);
    const altoLogo = imagen.height * escalaLogo;
    const azul: [number, number, number] = [29, 57, 110];
    const gris: [number, number, number] = [93, 111, 134];
    const generado = new Date();
    const emitido = generado.toLocaleString("es-BO", { dateStyle: "short", timeStyle: "short", timeZone: "America/La_Paz" });
    pdf.setFontSize(9);
    const nombre = pdf.splitTextToSize(`Paciente: ${paciente}`, ancho) as string[];
    const inicioContenido = 26 + nombre.length * 4;
    let y = inicioContenido;
    const titulo = ({ titulo }: Seccion, colSpan: number) => ({
      content: titulo,
      colSpan,
    });
    const agregarTabla = (opciones: UserOptions) => autoTable(pdf, {
      startY: y,
      margin: { top: inicioContenido, bottom: 15, left: margen, right: margen },
      theme: "grid",
      tableLineColor: [185, 202, 222],
      tableLineWidth: .2,
      styles: { fontSize: 8, overflow: "linebreak", cellPadding: 1.5, textColor: [54, 72, 96], lineColor: [207, 219, 233], lineWidth: .15 },
      alternateRowStyles: { fillColor: [244, 247, 251] },
      headStyles: { fillColor: azul, textColor: 255, fontStyle: "bold", lineColor: [74, 101, 145], lineWidth: .15 },
      rowPageBreak: "avoid",
      ...opciones,
      didDrawPage: ({ cursor }) => { if (cursor) y = cursor.y + 3; },
    });

    const [admision, egreso] = resumen;
    const datosAdmision = admision.registros[0];
    const datosEgreso = egreso.registros[0] ?? [["Sin registros", ""]];
    agregarTabla({
      head: [[titulo(admision, 2), titulo(egreso, 2)]],
      body: Array.from({ length: Math.max(datosAdmision.length, datosEgreso.length) }, (_, i) => [
        ...(datosAdmision[i] ?? ["", ""]), ...(datosEgreso[i] ?? ["", ""]),
      ]),
      columnStyles: {
        0: { cellWidth: 34, fontStyle: "bold" },
        1: { cellWidth: ancho / 2 - 34 },
        2: { cellWidth: 34, fontStyle: "bold" },
        3: { cellWidth: ancho / 2 - 34 },
      },
    });
    agregarTabla({
      head: [[{ content: "Insumos, medicamentos y servicios utilizados", colSpan: usos.columnas.length }], usos.columnas],
      body: usos.filas.length ? usos.filas : [[{ content: "No hay usos registrados en esta atención.", colSpan: usos.columnas.length }]],
      columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 22 }, 3: { cellWidth: 22 }, 4: { cellWidth: 24 }, 5: { cellWidth: 23 } },
    });

    for (const seccion of conRegistros) {
      if (seccion === signos) {
        const { columnas, filas } = tablaSignos(seccion.registros);
        const anchoColumna = Math.max(25, (ancho - 37) / Math.max(1, columnas.length - 1));
        agregarTabla({
          head: [[titulo(seccion, columnas.length)], columnas],
          body: filas,
          horizontalPageBreak: true,
          horizontalPageBreakRepeat: 0,
          columnStyles: Object.fromEntries(columnas.map((_, i) => [i, { cellWidth: i === 0 ? 37 : anchoColumna }])),
        });
      } else {
        agregarTabla({
          head: [[titulo(seccion, 2)]],
          body: seccion.registros.flatMap((registro, i) => [
            ...(seccion.registros.length > 1 ? [[{ content: `Registro ${i + 1}`, colSpan: 2, styles: { fillColor: "#eaf2f8", fontStyle: "bold" as const } }]] : []),
            ...registro,
          ]),
          columnStyles: { 0: { cellWidth: 55, fontStyle: "bold" } },
        });
      }
    }
    if (sinRegistros.length) {
      agregarTabla({
        head: [["Secciones sin registros"]],
        body: [[sinRegistros.map(({ titulo }) => titulo).join(" · ")]],
      });
    }

    const paginas = pdf.getNumberOfPages();
    for (let pagina = 1; pagina <= paginas; pagina++) {
      pdf.setPage(pagina);
      pdf.setFillColor(...azul);
      pdf.rect(0, 0, pdf.internal.pageSize.getWidth(), 1, "F");
      pdf.addImage(logo, "PNG", margen, 11 - altoLogo / 2, imagen.width * escalaLogo, altoLogo, "logo-hospital-reportes");
      pdf.setTextColor(...azul);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("Ficha de atención de emergencias", 47, 9);
      pdf.setFont("helvetica", "normal");
      pdf.setTextColor(...gris);
      pdf.setFontSize(7);
      pdf.text("Triaje emergencias | Historial de atención", 47, 14);
      pdf.setFontSize(6.5);
      pdf.text(`Emitido: ${emitido}`, margen + ancho, 8, { align: "right" });
      pdf.setDrawColor(214, 224, 237);
      pdf.line(margen, 20, margen + ancho, 20);
      pdf.setFontSize(9);
      pdf.text(nombre, margen, 25);
      pdf.setFontSize(8);
      pdf.text(`Página ${pagina} de ${paginas}`, margen + ancho, alto - 7, { align: "right" });
    }
    pdf.save(`Ficha-atencion-emergencias-${fechaISOEnBolivia(generado)}.pdf`);
  }

  return (
    <section className="em-historial-ficha" aria-labelledby="em-historial-ficha-titulo">
      <header className="em-historial-cabecera">
        <button type="button" className="em-historial-volver" onClick={onVolver}>
          <Icon name="chevronLeft" size={16} /> Historial
        </button>
        <div className="em-historial-identidad">
          <h2 id="em-historial-ficha-titulo">Ficha de atención de emergencias</h2>
          <p>{paciente}</p>
        </div>
        <button type="button" className="em-historial-descargar" onClick={descargar} disabled={descargando}>
          <Icon name="download" size={17} /> {descargando ? "Preparando PDF…" : "Descargar PDF"}
        </button>
      </header>
      {errorDescarga && <p className="em-historial-error" role="alert">{errorDescarga}</p>}
      <div className="em-historial-resumen">
        {resumen.map(({ titulo, icono, tono, registros }) => (
          <section className="em-historial-ficha-seccion" data-tono={tono} key={titulo}>
            <h3><Icon name={icono} size={16} /> {titulo}</h3>
            {registros.length ? <DatosRegistro registro={registros[0]} /> : <p>Sin registros</p>}
          </section>
        ))}
      </div>
      <section className="em-historial-ficha-seccion" data-tono="ambar">
        <h3>
          <Icon name="package" size={16} /> Insumos, medicamentos y servicios utilizados
          <span className="em-historial-recuento">{usos.filas.length} {usos.filas.length === 1 ? "registro" : "registros"}</span>
        </h3>
        {usos.filas.length
          ? <TablaHistorial {...usos} etiqueta="Insumos, medicamentos y servicios utilizados" />
          : <p>No hay usos registrados en esta atención.</p>}
      </section>
      {conRegistros.map(({ titulo, icono, tono, registros }) => (
        <details className="em-historial-ficha-seccion" data-tono={tono} key={titulo} open={titulo === signos.titulo}>
          <summary>
            <Icon name={icono} size={16} />
            <h3>{titulo}</h3>
            <span className="em-historial-recuento">{registros.length} {registros.length === 1 ? "registro" : "registros"}</span>
            <Icon name="chevronDown" size={15} className="em-historial-indicador" />
          </summary>
          {titulo === signos.titulo
            ? <TablaHistorial {...tablaSignos(registros)} etiqueta="Mediciones de signos vitales" />
            : registros.map((registro, indice) => <DatosRegistro key={indice} registro={registro} />)}
        </details>
      ))}
      {sinRegistros.length > 0 && (
        <details className="em-historial-ficha-seccion em-historial-vacias">
          <summary>
            <Icon name="fileText" size={16} /> Secciones sin registros
            <Icon name="chevronDown" size={15} className="em-historial-indicador" />
          </summary>
          <ul>{sinRegistros.map(({ titulo }) => <li key={titulo}>{titulo}</li>)}</ul>
        </details>
      )}
    </section>
  );
}
