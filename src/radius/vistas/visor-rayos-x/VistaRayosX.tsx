import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { listarPacientes } from "../pacientes/pacientesApi";
import Icon from "../../componentes/Icono";
import { notificar } from "../../componentes/Notificaciones";
import { apiFetch } from "../../api";
import {
  obtenerArchivoEstudio,
  obtenerEstudioSeleccionado,
  obtenerEstudios,
  type EstudioDemo,
} from "../../datos/almacenDemo";
import {
  importarEstudio,
  type ResultadoImportacion,
} from "./importadorEstudios";
import type { SerieDicom } from "./seriesDicom";
import VisorDicom, { type ControlDicom } from "./VisorDicom";
import { crearPlantillaRadiografiaPdf } from "./PlantillaRadiografiaPdf";
import { recortarBordesNegros } from "./recorteRadiografia";
import "./VistaRayosX.css";
import "./HistorialPaciente.css";

type Estudio = {
  id: string;
  titulo: string;
  paciente: string;
  categoria: string;
  mime: string;
  url: string;
  creadaEn: string;
};
type EstudioOrthanc = {
  id: string;
  patientIdDicom: string;
  patientName: string;
  descripcion: string;
  fechaEstudio: string;
  modalidades: string[];
  accessionNumber: string;
  studyInstanceUid?: string;
};

type ModalidadVisor = "Radiografía" | "Tomografía" | "Ecografía";
const correspondeModalidad = (categoria: string, modalidad: ModalidadVisor) => {
  const valor = categoria
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (modalidad === "Tomografía") return /tomograf|\btac\b|\bct\b/.test(valor);
  if (modalidad === "Ecografía") return /ecograf|ultrason|\bus\b/.test(valor);
  return /radiograf|rayos|\brx\b|\bcr\b|\bdx\b|\bdr\b/.test(valor);
};

export default function VistaRayosX({
  modalidad = "Radiografía",
  estudioAsignado,
}: {
  modalidad?: ModalidadVisor;
  estudioAsignado?: EstudioDemo;
}) {
  const [estudios, setEstudios] = useState<Estudio[]>([]),
    [estudiosOrthanc, setEstudiosOrthanc] = useState<EstudioOrthanc[]>([]),
    [actual, setActual] = useState<Estudio | null>(null),
    [dicomFiles, setDicomFiles] = useState<File[]>([]);
  const [seriesDicom, setSeriesDicom] = useState<SerieDicom[]>([]);
  const [serieActiva, setSerieActiva] = useState("");
  const [zoom, setZoom] = useState(1),
    [brillo, setBrillo] = useState(100),
    [contraste, setContraste] = useState(100),
    [rotacion, setRotacion] = useState(0),
    [invertido, setInvertido] = useState(false),
    [reflejado, setReflejado] = useState(false);
  const [panel, setPanel] = useState(!estudioAsignado),
    [posicion, setPosicion] = useState({ x: 0, y: 0 }),
    [arrastrando, setArrastrando] = useState<"mover" | "ventana" | null>(null);
  const [cargando, setCargando] = useState(false),
    [mensajeCarga, setMensajeCarga] = useState(""),
    [errorCarga, setErrorCarga] = useState(""),
    [corte, setCorte] = useState({ actual: 1, total: 1 }),
    [pantallaCompleta, setPantallaCompleta] = useState(false),
    [reproduciendo, setReproduciendo] = useState(false),
    [zoomDicom, setZoomDicom] = useState(1),
    [arrastrandoArchivo, setArrastrandoArchivo] = useState(false);
  const archivo = useRef<HTMLInputElement>(null),
    carpeta = useRef<HTMLInputElement>(null),
    dicomControl = useRef<ControlDicom | null>(null),
    estacion = useRef<HTMLElement>(null);
  const gesto = useRef({
    x: 0,
    y: 0,
    posX: 0,
    posY: 0,
    brillo: 100,
    contraste: 100,
  });
  const ultimoClickDerecho = useRef(0);
  const esDicom = dicomFiles.length > 0;
  const lienzo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (modalidad === "Tomografía" && esDicom && !cargando) {
      lienzo.current?.focus({ preventScroll: true });
    }
  }, [modalidad, esDicom, cargando]);
  useEffect(() => {
    const url = actual?.url;
    return () => { if (url?.startsWith("blob:")) URL.revokeObjectURL(url); };
  }, [actual?.url]);

  useEffect(() => {
    if (
      !reproduciendo ||
      modalidad === "Radiografía" ||
      !esDicom ||
      corte.total < 2
    )
      return;
    const intervalo = window.setInterval(
      () => dicomControl.current?.siguienteCorte(),
      modalidad === "Ecografía" ? 90 : 120,
    );
    return () => window.clearInterval(intervalo);
  }, [reproduciendo, modalidad, esDicom, corte.total]);

  useEffect(() => {
    carpeta.current?.setAttribute("webkitdirectory", "");
    carpeta.current?.setAttribute("directory", "");
    if (estudioAsignado) { setEstudios([]); return; }
    setEstudios(
      obtenerEstudios()
        .filter((e) => correspondeModalidad(e.categoria, modalidad))
        .map((e) => ({
          id: e.id,
          titulo: e.titulo,
          paciente: e.paciente,
          categoria: e.categoria,
          mime: e.mime,
          url: "",
          creadaEn: e.creadaEn,
        })),
    );
  }, [modalidad, estudioAsignado]);
  useEffect(() => {
    const actualizarPantallaCompleta = () =>
      setPantallaCompleta(document.fullscreenElement === estacion.current);
    document.addEventListener("fullscreenchange", actualizarPantallaCompleta);
    actualizarPantallaCompleta();
    return () =>
      document.removeEventListener(
        "fullscreenchange",
        actualizarPantallaCompleta,
      );
  }, []);
  const restablecerRaster = () => {
    setZoom(1);
    setBrillo(100);
    setContraste(100);
    setRotacion(0);
    setInvertido(false);
    setReflejado(false);
    setPosicion({ x: 0, y: 0 });
  };
  const restablecer = () => {
    if (esDicom) {
      dicomControl.current?.restablecer();
      setBrillo(100);
      setContraste(100);
      setReflejado(false);
    } else restablecerRaster();
  };
  const alCambiarCorte = useCallback(
    (actualCorte: number, total: number) =>
      setCorte({ actual: actualCorte, total }),
    [],
  );
  const alCambiarZoomDicom = useCallback(
    (valor: number) => setZoomDicom(valor),
    [],
  );
  const navegarCorte = (indice: number) => {
    setReproduciendo(false);
    dicomControl.current?.irACorte(indice);
  };
  const enfocarCorte = (indice: number) => {
    navegarCorte(indice);
    lienzo.current?.focus({ preventScroll: true });
  };

  const cargarResultado = (
    resultado: ResultadoImportacion,
    nombre: string,
    datos?: EstudioDemo,
  ) => {
    const series = resultado.series ?? [];
    const serie = series.reduce<SerieDicom | undefined>((principal, candidata) =>
      !principal || candidata.archivos.length > principal.archivos.length ? candidata : principal, undefined);
    setSeriesDicom(series);
    setSerieActiva(serie?.id ?? "");
    setReproduciendo(false);
    if (resultado.dicom.length) {
      const archivos = serie?.archivos ?? resultado.dicom;
      setDicomFiles(archivos);
      setActual({
        id: datos?.id || `dicom-${Date.now()}`,
        titulo: datos?.titulo || nombre,
        paciente: datos?.paciente || "Estudio local",
        categoria: datos?.categoria || modalidad,
        mime: "application/dicom",
        url: "",
        creadaEn: datos?.creadaEn || new Date().toISOString(),
      });
      setCorte({ actual: Math.floor(archivos.length / 2) + 1, total: archivos.length });
      setMensajeCarga(
        `${resultado.dicom.length} imagen${resultado.dicom.length === 1 ? "" : "es"} DICOM cargadas${resultado.omitidos ? ` · ${resultado.omitidos} archivos auxiliares omitidos` : ""}.`,
      );
    } else if (resultado.imagenes.length) {
      const file = resultado.imagenes[0];
      setDicomFiles([]);
      setActual({
        id: datos?.id || `local-${Date.now()}`,
        titulo: datos?.titulo || file.name,
        paciente: datos?.paciente || "Prueba local",
        categoria: datos?.categoria || modalidad,
        mime: file.type,
        url: URL.createObjectURL(file),
        creadaEn: datos?.creadaEn || new Date().toISOString(),
      });
      setMensajeCarga(
        `${resultado.imagenes.length} imagen${resultado.imagenes.length === 1 ? "" : "es"} encontrada${resultado.imagenes.length === 1 ? "" : "s"}. Mostrando la primera.`,
      );
    } else
      throw new Error(
        `No se encontraron imágenes compatibles con ${modalidad.toLowerCase()} en la selección.`,
      );
    restablecerRaster();
  };
  const procesarSeleccion = async (lista: FileList | null) => {
    if (!lista?.length) return;
    void abrirPantallaCompleta();
    const seleccion = Array.from(lista);
    setCargando(true);
    setErrorCarga("");
    setMensajeCarga(
      `Analizando ${seleccion.length === 1 ? seleccion[0].name : `${seleccion.length} archivos`}…`,
    );
    try {
      setEstudiosOrthanc([]);
      const resultado = await importarEstudio(seleccion, modalidad === "Tomografía");
      cargarResultado(
        resultado,
        seleccion.length === 1
          ? seleccion[0].name
          : (
              seleccion[0] as File & { webkitRelativePath?: string }
            ).webkitRelativePath?.split("/")[0] || "Estudio DICOM",
      );
    } catch (error) {
      const detalle =
        error instanceof Error
          ? error.message
          : "Revise el archivo seleccionado.";
      setMensajeCarga("");
      setErrorCarga(detalle);
      notificar("error", "No se pudo abrir el estudio", detalle);
    } finally {
      setCargando(false);
    }
  };
  const manejarArrastre = (e: ReactDragEvent<HTMLDivElement>) => {
    if (modalidad !== "Radiografía") return;
    e.preventDefault();
    if (e.type === "dragenter" || e.type === "dragover") {
      setArrastrandoArchivo(true);
    } else if (e.type === "dragleave") {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
        setArrastrandoArchivo(false);
      }
    } else if (e.type === "drop") {
      setArrastrandoArchivo(false);
      void procesarSeleccion(e.dataTransfer.files);
    }
  };
  const manejarAtajos = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const destino = e.target;
    if (
      destino instanceof HTMLElement &&
      (destino.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(destino.tagName))
    )
      return;
    const tecla = e.key.toLowerCase();
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      cambiarZoom(1.2);
    } else if (e.key === "-") {
      e.preventDefault();
      cambiarZoom(1 / 1.2);
    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      if (!esDicom) return;
      if (modalidad !== "Tomografía" && (e.key === "ArrowUp" || e.key === "ArrowDown")) return;
      e.preventDefault();
      navegarCorte(corte.actual - 1 + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1));
    } else if (tecla === "r") {
      e.preventDefault();
      rotar(90);
    } else if (tecla === "i") {
      e.preventDefault();
      negativo();
    } else if (tecla === "0") {
      e.preventDefault();
      restablecer();
    } else if (tecla === "f" && actual) {
      e.preventDefault();
      void alternarPantallaCompleta();
    }
  };
  const abrirEstudioGuardado = useCallback(
    async (estudio: EstudioDemo) => {
      if (!correspondeModalidad(estudio.categoria, modalidad)) return;
      void abrirPantallaCompleta();
      setEstudiosOrthanc([]);
      setCargando(true);
      setErrorCarga("");
      setMensajeCarga(
        `Descargando y preparando ${estudio.nombreArchivo}. Esto puede tardar unos minutos…`,
      );
      try {
        const file = await obtenerArchivoEstudio(estudio),
          resultado = await importarEstudio([file], modalidad === "Tomografía");
        cargarResultado(resultado, estudio.nombreArchivo, estudio);
      } catch (error) {
        const detalle =
          error instanceof Error
            ? error.message
            : "Revise el archivo seleccionado.";
        setMensajeCarga("");
        setErrorCarga(detalle);
        notificar("error", "No se pudo abrir el estudio", detalle);
      } finally {
        setCargando(false);
      }
    },
    [modalidad],
  );
  const abrirEstudioOrthanc = async (estudio: EstudioOrthanc) => {
    if (!correspondeModalidad(estudio.modalidades.join(" "), modalidad)) return;
    void abrirPantallaCompleta();
    setCargando(true);
    setErrorCarga("");
    setMensajeCarga(
      `Descargando ${estudio.descripcion || "estudio DICOM"}. Esto puede tardar unos minutos…`,
    );
    try {
      const respuesta = await apiFetch(
        `/api/orthanc/estudios/${encodeURIComponent(estudio.id)}/archivo`,
      );
      if (!respuesta.ok) {
        const datos = await respuesta.json().catch(() => ({}));
        throw new Error(
          datos.message || "No se pudo obtener el estudio desde Orthanc.",
        );
      }
      const blob = await respuesta.blob();
      setMensajeCarga("Preparando las series DICOM para su visualización…");
      const file = new File([blob], `orthanc-${estudio.id}.zip`, {
          type: "application/zip",
        }),
        resultado = await importarEstudio([file], modalidad === "Tomografía"),
        fecha = /^\d{8}$/.test(estudio.fechaEstudio)
          ? `${estudio.fechaEstudio.slice(0, 4)}-${estudio.fechaEstudio.slice(4, 6)}-${estudio.fechaEstudio.slice(6, 8)}T00:00:00`
          : new Date().toISOString();
      cargarResultado(resultado, file.name, {
        id: estudio.id,
        pacienteId: estudio.patientIdDicom,
        paciente: estudio.patientName || "Paciente sin nombre",
        titulo:
          estudio.descripcion ||
          estudio.modalidades.join(", ") ||
          "Estudio radiográfico",
        categoria: estudio.modalidades.join(", ") || "DICOM",
        descripcion: estudio.accessionNumber,
        nombreArchivo: file.name,
        mime: "application/zip",
        creadaEn: fecha,
      });
    } catch (error) {
      const detalle =
        error instanceof Error
          ? error.message
          : "No se pudo obtener el estudio del servidor.";
      setMensajeCarga("");
      setErrorCarga(detalle);
      notificar("error", "No se pudo abrir desde Orthanc", detalle);
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    if (estudioAsignado) return;
    const seleccionado = obtenerEstudioSeleccionado();
    if (seleccionado && correspondeModalidad(seleccionado.categoria, modalidad))
      void abrirEstudioGuardado(seleccionado);
  }, [abrirEstudioGuardado, modalidad, estudioAsignado]);
  useEffect(() => {
    if (estudioAsignado) return;
    const id = localStorage.getItem("radiuus_orthanc_estudio");
    if (!id) return;
    localStorage.removeItem("radiuus_orthanc_estudio");
    void (async () => {
      const respuesta = await apiFetch("/api/orthanc/estudios"),
        lista = await respuesta.json().catch(() => []);
      if (!respuesta.ok)
        throw new Error(
          lista.message || "No se pudo consultar el historial del paciente.",
        );
      const seleccionado = (lista as EstudioOrthanc[]).find((e) => e.id === id);
      if (!seleccionado)
        throw new Error("El estudio seleccionado ya no está disponible.");
      if (!correspondeModalidad(seleccionado.modalidades.join(" "), modalidad))
        throw new Error(
          `El estudio seleccionado no corresponde a ${modalidad.toLowerCase()}.`,
        );
      const idPaciente = seleccionado.patientIdDicom.trim().toUpperCase(),
        nombre = seleccionado.patientName.trim().toUpperCase(),
        idGenerico =
          !idPaciente ||
          ["NUEVOID", "NEWID", "UNKNOWN", "DESCONOCIDO"].includes(
            idPaciente.replace(/[^A-Z0-9]/g, ""),
          ),
        historial = (lista as EstudioOrthanc[])
          .filter(
            (e) =>
              correspondeModalidad(e.modalidades.join(" "), modalidad) &&
              (idGenerico
                ? e.patientName.trim().toUpperCase() === nombre
                : e.patientIdDicom.trim().toUpperCase() === idPaciente &&
                  e.patientName.trim().toUpperCase() === nombre),
          )
          .sort((a, b) => b.fechaEstudio.localeCompare(a.fechaEstudio));
      setEstudiosOrthanc(historial);
      await abrirEstudioOrthanc(seleccionado);
    })().catch((error) =>
      notificar(
        "error",
        "No se pudo abrir el historial DICOM",
        error instanceof Error ? error.message : "Intente nuevamente.",
      ),
    );
  }, [modalidad, estudioAsignado]);

  useEffect(() => {
    if (!estudioAsignado) return;
    const controller = new AbortController();
    let urlPdf = "";
    setCargando(true); setErrorCarga(""); setMensajeCarga("Preparando el estudio asignado para el visualizador…");
    void (async () => {
      const respuesta = await apiFetch(`/api/v1/estudios/${encodeURIComponent(estudioAsignado.id)}/archivo`, { signal: controller.signal });
      if (!respuesta.ok) throw new Error("No se pudo abrir el estudio asignado. Vuelve al listado e intenta nuevamente.");
      const blob = await respuesta.blob();
      if (controller.signal.aborted) return;
      if (blob.type.split(";")[0] === "application/pdf") {
        urlPdf = URL.createObjectURL(blob); setDicomFiles([]);
        setActual({ id: estudioAsignado.id, titulo: estudioAsignado.titulo, paciente: estudioAsignado.paciente, categoria: estudioAsignado.categoria, mime: "application/pdf", url: urlPdf, creadaEn: estudioAsignado.creadaEn });
        setMensajeCarga("Documento del estudio cargado."); return;
      }
      const disposicion = respuesta.headers.get("Content-Disposition") || "";
      const nombre = /filename="?([^";]+)"?/i.exec(disposicion)?.[1] || `${estudioAsignado.id}.${blob.type.includes("zip") ? "zip" : blob.type.includes("rar") ? "rar" : blob.type.startsWith("image/") ? blob.type.split("/")[1] : "dcm"}`;
      const resultado = await importarEstudio([new File([blob], nombre, { type: blob.type })], modalidad === "Tomografía");
      if (!controller.signal.aborted) cargarResultado(resultado, nombre, estudioAsignado);
    })().catch(error => { if (!controller.signal.aborted) { setErrorCarga(error instanceof Error ? error.message : "No se pudo abrir el estudio."); setMensajeCarga(""); } })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => { controller.abort(); if (urlPdf) URL.revokeObjectURL(urlPdf); };
  }, [estudioAsignado, modalidad]);

  const abrirPantallaCompleta = async () => {
    try {
      if (!document.fullscreenElement)
        await estacion.current?.requestFullscreen();
    } catch {
      /* El navegador puede bloquear la solicitud fuera de un gesto directo. */
    }
  };
  const alternarPantallaCompleta = async () => {
    try {
      if (document.fullscreenElement === estacion.current)
        await document.exitFullscreen();
      else await abrirPantallaCompleta();
    } catch {
      /* El navegador puede bloquear la solicitud fuera de un gesto directo. */
    }
  };
  const iniciarGesto = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!actual || esDicom || ![0, 1, 2].includes(e.button)) return;
    e.preventDefault();
    if (e.button === 2) {
      const ahora = Date.now();
      if (ahora - ultimoClickDerecho.current < 350) {
        ultimoClickDerecho.current = 0;
        setArrastrando(null);
        void alternarPantallaCompleta();
        return;
      }
      ultimoClickDerecho.current = ahora;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    gesto.current = {
      x: e.clientX,
      y: e.clientY,
      posX: posicion.x,
      posY: posicion.y,
      brillo,
      contraste,
    };
    setArrastrando(e.button === 2 ? "ventana" : "mover");
  };
  const moverGesto = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!arrastrando) return;
    e.preventDefault();
    const dx = e.clientX - gesto.current.x,
      dy = e.clientY - gesto.current.y;
    if (arrastrando === "mover")
      setPosicion({
        x: gesto.current.posX + dx / zoom,
        y: gesto.current.posY + dy / zoom,
      });
    else {
      setContraste(
        Math.max(
          20,
          Math.min(250, Math.round(gesto.current.contraste + dx * 0.65)),
        ),
      );
      setBrillo(
        Math.max(
          20,
          Math.min(200, Math.round(gesto.current.brillo - dy * 0.55)),
        ),
      );
    }
  };
  const terminarGesto = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
    setArrastrando(null);
  };
  const zoomConRueda = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!actual || esDicom) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect(),
      puntoX = e.clientX - (rect.left + rect.width / 2),
      puntoY = e.clientY - (rect.top + rect.height / 2),
      factor = e.deltaY < 0 ? 1.15 : 1 / 1.15,
      nuevoZoom = Math.max(0.25, Math.min(4, zoom * factor)),
      factorReal = nuevoZoom / zoom;
    setPosicion((p) => ({
      x: puntoX - (puntoX - p.x) * factorReal,
      y: puntoY - (puntoY - p.y) * factorReal,
    }));
    setZoom(nuevoZoom);
  };

  const generarJpeg = () =>
    new Promise<string>((resolve, reject) => {
      if (!actual) return reject(new Error("No hay imagen"));
      if (esDicom) {
        const canvas = dicomControl.current?.canvas();
        return canvas
          ? resolve(canvas.toDataURL("image/jpeg", 0.94))
          : reject(new Error("El corte DICOM todavía se está preparando."));
      }
      const imagen = new Image();
      imagen.crossOrigin = "anonymous";
      imagen.onload = () => {
        const giro = ((rotacion % 360) + 360) % 360,
          vertical = giro === 90 || giro === 270,
          canvas = document.createElement("canvas");
        canvas.width = vertical ? imagen.naturalHeight : imagen.naturalWidth;
        canvas.height = vertical ? imagen.naturalWidth : imagen.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("No se pudo preparar la imagen"));
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((rotacion * Math.PI) / 180);
        ctx.scale(reflejado ? -1 : 1, 1);
        ctx.filter = `grayscale(1) brightness(${brillo}%) contrast(${contraste}%) invert(${invertido ? 1 : 0})`;
        ctx.drawImage(
          imagen,
          -imagen.naturalWidth / 2,
          -imagen.naturalHeight / 2,
        );
        try {
          resolve(canvas.toDataURL("image/jpeg", 0.94));
        } catch {
          reject(new Error("La imagen externa no permite exportación"));
        }
      };
      imagen.onerror = () => reject(new Error("No se pudo cargar la imagen"));
      imagen.src = actual.url;
    });
  const exportar = async (formato: "jpeg" | "pdf") => {
    if (!actual) return;
    const ventana = formato === "pdf" ? window.open("", "_blank") : null;
    try {
      const original = await generarJpeg(),
        data = await recortarBordesNegros(original),
        nombre =
          actual.titulo
            .toLowerCase()
            .replace(/[^a-z0-9]+/gi, "-")
            .replace(/^-|-$/g, "") || "radiografia";
      if (formato === "jpeg") {
        const enlace = document.createElement("a");
        enlace.href = data;
        enlace.download = `${nombre}-${esDicom ? `corte-${corte.actual}` : "imagen"}.jpg`;
        enlace.click();
      } else if (ventana) {
        const dicom = estudiosOrthanc.find((item) => item.id === actual.id),
          guardado = obtenerEstudios().find((item) => item.id === actual.id),
          pacienteLocal = guardado
            ? (await listarPacientes()).find(
                (item) => item.id === guardado.pacienteId,
              )
            : undefined;
        const fechaDicom =
          dicom?.fechaEstudio && /^\d{8}$/.test(dicom.fechaEstudio)
            ? `${dicom.fechaEstudio.slice(6, 8)}/${dicom.fechaEstudio.slice(4, 6)}/${dicom.fechaEstudio.slice(0, 4)}`
            : new Date(actual.creadaEn).toLocaleDateString("es-BO");
        ventana.document.write(
          crearPlantillaRadiografiaPdf({
            imagen: data,
            logo: new URL("/logo-hospital-reportes.png", window.location.origin)
              .href,
            paciente: actual.paciente,
            pacienteId:
              dicom?.patientIdDicom ||
              pacienteLocal?.numeroDocumento ||
              "No registrado",
            estudio: actual.titulo,
            modalidad: dicom?.modalidades.join(", ") || actual.categoria,
            fechaEstudio: fechaDicom,
            acceso:
              dicom?.accessionNumber ||
              guardado?.descripcion ||
              "No registrado",
            uid: dicom?.studyInstanceUid || "No registrado",
            corte: esDicom
              ? `Corte ${corte.actual} de ${corte.total}`
              : "Imagen radiográfica",
          }),
        );
        ventana.document.close();
      }
    } catch (error) {
      ventana?.close();
      notificar(
        "error",
        "No se pudo exportar la radiografía",
        error instanceof Error ? error.message : "Intente nuevamente.",
      );
    }
  };
  const cambiarZoom = (factor: number) =>
    esDicom
      ? dicomControl.current?.zoom(factor)
      : setZoom((valor) => Math.max(0.25, Math.min(4, valor * factor)));
  const rotar = (grados: number) =>
    esDicom
      ? dicomControl.current?.rotar(grados)
      : setRotacion((valor) => valor + grados);
  const negativo = () =>
    esDicom
      ? dicomControl.current?.negativo()
      : setInvertido((valor) => !valor);
  const invertirHorizontal = () => {
    if (esDicom) dicomControl.current?.invertirHorizontal();
    setReflejado((valor) => !valor);
  };
  const centrar = () =>
    esDicom ? dicomControl.current?.centrar() : setPosicion({ x: 0, y: 0 });

  return (
    <div
      className={`rx-vista rx-${modalidad === "Tomografía" ? "tomografia" : modalidad === "Ecografía" ? "ecografia" : "radiografia"}`}
    >
      {estudioAsignado ? <div className="rx-asignado-resumen">
        <div className="rx-asignado-etiqueta"><span><Icon name="image" size={18} /></span><div><strong>Visualizador del estudio</strong><small>{modalidad}</small></div></div>
        <div className="rx-asignado-acciones">
          {mensajeCarga && <span className="rx-asignado-listo" role="status" title={mensajeCarga}><Icon name="check" size={13} />Estudio cargado</span>}
          <button type="button" aria-expanded={panel} onClick={() => setPanel(v => !v)}><Icon name="menu" size={15} />{panel ? "Ocultar panel" : "Mostrar estudios"}</button>
        </div>
      </div> : <header className="rx-cabecera">
        <div>
          <p>IMAGENOLOGÍA / VISOR</p>
          <h2>Visor de {modalidad.toLowerCase()}s</h2>
        </div>
        <div>
          <button onClick={() => setPanel((v) => !v)}>
            <Icon name="menu" size={17} />
            {panel ? "Ocultar estudios" : "Mostrar estudios"}
          </button>
          {!estudioAsignado && <><button onClick={() => carpeta.current?.click()}>
            <Icon name="package" size={17} />
            Abrir carpeta
            <input
              ref={carpeta}
              hidden
              type="file"
              multiple
              onChange={(e) => {
                void procesarSeleccion(e.target.files);
                e.target.value = "";
              }}
            />
          </button>
          <button
            className="rx-abrir"
            disabled={cargando}
            onClick={() => archivo.current?.click()}
          >
            <Icon name="plus" size={17} />
            {cargando ? "Procesando…" : "Abrir estudio"}
            <input
              ref={archivo}
              hidden
              type="file"
              multiple
              accept=".dcm,.dicom,.zip,.rar,image/*,application/dicom,application/zip,application/vnd.rar"
              onChange={(e) => {
                void procesarSeleccion(e.target.files);
                e.target.value = "";
              }}
            />
          </button></>}
        </div>
      </header>}
      {mensajeCarga && !estudioAsignado && (
        <div className="rx-resultado-carga">
          <Icon name="check" size={15} />
          {mensajeCarga}
        </div>
      )}
      <section ref={estacion} className="rx-estacion">
        {panel && (
          <aside className="rx-panel">
            <div className="rx-panel-titulo">
              <div>
                <strong>Estudios del paciente</strong>
                {actual && <small>{actual.paciente}</small>}
              </div>
              <span>
                {estudiosOrthanc.length ||
                  (actual
                    ? Math.max(
                        1,
                        estudios.filter((e) => e.paciente === actual.paciente)
                          .length,
                      )
                    : 0)}
              </span>
            </div>
            <div className="rx-lista">
              {estudiosOrthanc.length ? (
                estudiosOrthanc.map((estudio) => (
                  <button
                    key={estudio.id}
                    className={actual?.id === estudio.id ? "activo" : ""}
                    disabled={cargando && actual?.id === estudio.id}
                    onClick={() => void abrirEstudioOrthanc(estudio)}
                  >
                    <span>
                      <Icon name="image" size={17} />
                    </span>
                    <div>
                      <strong>
                        {estudio.descripcion ||
                          estudio.modalidades.join(", ") ||
                          "Estudio radiográfico"}
                      </strong>
                      <small>
                        {/^\d{8}$/.test(estudio.fechaEstudio)
                          ? `${estudio.fechaEstudio.slice(6, 8)}/${estudio.fechaEstudio.slice(4, 6)}/${estudio.fechaEstudio.slice(0, 4)}`
                          : "Fecha no registrada"}
                      </small>
                      <small>
                        {actual?.id === estudio.id
                          ? `Corte ${corte.actual} de ${corte.total}`
                          : estudio.modalidades.join(", ") || "DICOM"}
                      </small>
                    </div>
                  </button>
                ))
              ) : actual ? (
                [
                  actual,
                  ...estudios.filter(
                    (e) => e.paciente === actual.paciente && e.id !== actual.id,
                  ),
                ].map((estudio) => (
                  <button
                    key={estudio.id}
                    className={actual.id === estudio.id ? "activo" : ""}
                    onClick={() => {
                      if (actual.id === estudio.id) return;
                      const guardado = obtenerEstudios().find(
                        (e) => e.id === estudio.id,
                      );
                      if (guardado) void abrirEstudioGuardado(guardado);
                    }}
                  >
                    <span>
                      <Icon name="image" size={17} />
                    </span>
                    <div>
                      <strong>{estudio.titulo}</strong>
                      <small>
                        {new Date(estudio.creadaEn).toLocaleDateString("es-ES")}
                      </small>
                      <small>
                        {actual.id === estudio.id && esDicom
                          ? `Corte ${corte.actual} de ${corte.total}`
                          : estudio.categoria}
                      </small>
                    </div>
                  </button>
                ))
              ) : (
                <div className="rx-sin-estudios">
                  <Icon name="image" size={24} />
                  <span>Selecciona un paciente y un estudio</span>
                </div>
              )}
            </div>
          </aside>
        )}
        <main className="rx-area">
          <div className="rx-toolbar">
            <div>
              <button onClick={() => cambiarZoom(0.8)}>−</button>
              <span>
                {esDicom
                  ? `${Math.round(zoomDicom * 100)}%`
                  : `${Math.round(zoom * 100)}%`}
              </span>
              <button onClick={() => cambiarZoom(1.25)} title="Aumentar zoom">
                +
              </button>
            </div>
            {modalidad !== "Radiografía" && esDicom && corte.total > 1 && (
              <button
                className={reproduciendo ? "activo" : ""}
                onClick={() => setReproduciendo((valor) => !valor)}
                title={
                  modalidad === "Ecografía"
                    ? "Reproducir o congelar la secuencia ecográfica"
                    : "Reproducir o pausar los cortes tomográficos"
                }
              >
                {reproduciendo
                  ? modalidad === "Ecografía"
                    ? "Congelar"
                    : "Pausar"
                  : modalidad === "Ecografía"
                    ? "Cine"
                    : "Reproducir"}
              </button>
            )}
            <button onClick={() => rotar(-90)}>↶</button>
            <button onClick={() => rotar(90)}>↷</button>
            <button className={invertido ? "activo" : ""} onClick={negativo}>
              Negativo
            </button>
            <button
              className={reflejado ? "activo" : ""}
              onClick={invertirHorizontal}
              title="Reflejar la imagen de izquierda a derecha"
            >
              Invertir L/R
            </button>
            <button onClick={centrar} title="Devolver la imagen al centro">
              Centrar
            </button>
            <button onClick={restablecer}>Restablecer</button>
            <button
              disabled={!actual}
              onClick={() => void alternarPantallaCompleta()}
            >
              {pantallaCompleta
                ? "Salir de pantalla completa"
                : "Pantalla completa"}
            </button>
            <span className="rx-toolbar-separador" />
            <button
              className="rx-exportar"
              disabled={!actual || actual.mime === "application/pdf"}
              onClick={() => void exportar("jpeg")}
            >
              <Icon name="image" size={15} />
              JPEG
            </button>
            <button
              className="rx-exportar"
              disabled={!actual || actual.mime === "application/pdf"}
              onClick={() => void exportar("pdf")}
            >
              <Icon name="fileText" size={15} />
              PDF
            </button>
          </div>
          {!cargando && !errorCarga && modalidad === "Tomografía" && esDicom && (
            <div className="rx-series-dicom">
              {seriesDicom.length > 0 && (
                <label>
                  Serie
                  <select value={serieActiva} onChange={evento => {
                    const serie = seriesDicom.find(item => item.id === evento.target.value);
                    if (!serie) return;
                    setReproduciendo(false);
                    setSerieActiva(serie.id);
                    setCorte({ actual: Math.floor(serie.archivos.length / 2) + 1, total: serie.archivos.length });
                    setDicomFiles(serie.archivos);
                    lienzo.current?.focus({ preventScroll: true });
                  }}>
                    {seriesDicom.map((serie, indice) => (
                      <option key={serie.id} value={serie.id}>
                        {indice + 1}. {serie.descripcion} · {serie.archivos.length} cortes
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button type="button" disabled={corte.actual <= 1} onClick={() => enfocarCorte(corte.actual - 2)}>Anterior</button>
              <label className="rx-series-corte">
                Corte {corte.actual} / {corte.total}
                <input type="range" min="1" max={corte.total} value={corte.actual} disabled={corte.total < 2}
                  aria-label="Seleccionar corte de la serie" onChange={evento => navegarCorte(Number(evento.target.value) - 1)} />
              </label>
              <button type="button" disabled={corte.actual >= corte.total} onClick={() => enfocarCorte(corte.actual)}>Siguiente</button>
            </div>
          )}
          <div
            className={`rx-lienzo ${arrastrando ? `arrastrando-${arrastrando}` : ""} ${arrastrandoArchivo ? "recibiendo-archivo" : ""}`}
            ref={lienzo}
            tabIndex={0}
            aria-label="Área de visualización radiográfica. Atajos: más y menos para zoom, flechas para cortes DICOM, R para girar, I para negativo, F para pantalla completa y cero para restablecer."
            onKeyDown={manejarAtajos}
            onWheel={zoomConRueda}
            onDragEnter={manejarArrastre}
            onDragOver={manejarArrastre}
            onDragLeave={manejarArrastre}
            onDrop={manejarArrastre}
            onContextMenu={(e) => e.preventDefault()}
            onAuxClick={(e) => e.preventDefault()}
            onPointerDown={iniciarGesto}
            onPointerMove={moverGesto}
            onPointerUp={terminarGesto}
            onPointerCancel={terminarGesto}
          >
            {cargando ? (
              <div
                className="rx-cargando-estudio"
                role="status"
                aria-live="polite"
              >
                <span className="rx-spinner" />
                <strong>Cargando estudio de la paciente</strong>
                <p>
                  {mensajeCarga || "Preparando las imágenes para el visor…"}
                </p>
                <small>
                  No cierre esta pantalla. El visor se abrirá automáticamente al
                  terminar.
                </small>
              </div>
            ) : errorCarga ? (
              <div className="rx-error-estudio" role="alert">
                <Icon name="image" size={32} />
                <strong>No se pudo cargar el estudio</strong>
                <p>{errorCarga}</p>
                <small>
                  Puede volver al listado e intentar abrirlo nuevamente.
                </small>
              </div>
            ) : actual?.mime === "application/pdf" ? (
              <iframe title={`Estudio: ${actual.titulo}`} src={actual.url} style={{ width: "100%", height: "100%", minHeight: 560, border: 0 }} />
            ) : esDicom ? (
              <VisorDicom
                key={serieActiva}
                files={dicomFiles}
                alCambiarCorte={alCambiarCorte}
                alCambiarZoom={alCambiarZoomDicom}
                controlRef={dicomControl}
                onSolicitarPantallaCompleta={() =>
                  void alternarPantallaCompleta()
                }
              />
            ) : actual ? (
              <>
                <img
                  src={actual.url}
                  alt={actual.titulo}
                  style={{
                    transform: `translate(${posicion.x}px,${posicion.y}px) scale(${zoom}) rotate(${rotacion}deg) scaleX(${reflejado ? -1 : 1})`,
                    filter: `grayscale(1) brightness(${brillo}%) contrast(${contraste}%) invert(${invertido ? 1 : 0})`,
                  }}
                />
                <span className="rx-marca rx-izquierda">R</span>
                <span className="rx-marca rx-derecha">L</span>
                <div className="rx-datos">
                  <strong>{actual.paciente}</strong>
                  <span>{actual.titulo}</span>
                  <span>{actual.categoria}</span>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="rx-vacio"
                onClick={() => archivo.current?.click()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <Icon name="image" size={37} />
                <h3>
                  Abre un estudio{" "}
                  {modalidad === "Tomografía"
                    ? "tomográfico"
                    : modalidad === "Ecografía"
                      ? "ecográfico"
                      : "radiológico"}
                </h3>
                <p>
                  Haz clic para elegir archivos o arrastra un DICOM, ZIP, RAR o
                  imágenes aquí.
                </p>
                <span className="rx-vacio-accion">
                  <Icon name="plus" size={15} /> Seleccionar estudio
                </span>
              </button>
            )}
            {arrastrandoArchivo && (
              <div className="rx-drop-overlay" aria-live="polite">
                <Icon name="package" size={32} />
                <strong>Suelta el estudio para abrirlo</strong>
                <span>DICOM, ZIP, RAR o imágenes</span>
              </div>
            )}
            {actual && (
              <div className="rx-ayuda-gestos">
                <span>Rueda: zoom</span>
                <span>Doble clic derecho: pantalla completa</span>
                <span>Rueda presionada: mover</span>
                <span>Derecho ↔ contraste</span>
                <span>Derecho ↕ brillo</span>
                {esDicom && corte.total > 1 && (
                  <span>Mayús + rueda: cambiar corte</span>
                )}
              </div>
            )}
            {arrastrando && (
              <div className="rx-gesto-activo">
                {arrastrando === "mover"
                  ? "Moviendo imagen"
                  : `Brillo ${brillo}% · Contraste ${contraste}%`}
              </div>
            )}
          </div>
          <div className="rx-ajustes">
            <label>
              <span>{modalidad === "Ecografía" ? "Ganancia" : "Brillo"}</span>
              <input
                type="range"
                min="20"
                max="200"
                value={brillo}
                onChange={(e) => {
                  const valor = Number(e.target.value);
                  setBrillo(valor);
                  if (esDicom)
                    dicomControl.current?.ajustarVentana(valor, contraste);
                }}
              />
              <b>{brillo}%</b>
            </label>
            <label>
              <span>Contraste</span>
              <input
                type="range"
                min="20"
                max="250"
                value={contraste}
                onChange={(e) => {
                  const valor = Number(e.target.value);
                  setContraste(valor);
                  if (esDicom)
                    dicomControl.current?.ajustarVentana(brillo, valor);
                }}
              />
              <b>{contraste}%</b>
            </label>
            {modalidad === "Radiografía" && esDicom && corte.total > 1 && (
              <label className="rx-navegacion-corte">
                <span>Corte</span>
                <input
                  type="range"
                  min="1"
                  max={corte.total}
                  value={Math.min(corte.actual, corte.total)}
                  onChange={(e) =>
                    dicomControl.current?.irACorte(Number(e.target.value) - 1)
                  }
                  aria-label="Seleccionar corte DICOM"
                />
                <b>
                  {corte.actual} / {corte.total}
                </b>
              </label>
            )}
          </div>
        </main>
      </section>
    </div>
  );
}
