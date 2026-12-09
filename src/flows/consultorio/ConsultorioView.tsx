import { LibroHistoriaPaciente } from './LibroHistoriaPaciente';
import { visitasEjemploPaciente } from './visitasEjemploPaciente';
import { HistoriaDocumentosPaciente } from "./HistoriaDocumentosPaciente";
import { letraServicioHistoria, numerarHistoriasPorServicio } from '../../utils/numeroHistoriaClinica';
import './HistorialPacienteTimeline.css';
import { usePacientes } from "../../radius/vistas/pacientes/usePacientes";
import {
  nombrePacienteClinico,
  edadPaciente,
} from "../../radius/vistas/pacientes/pacientesApi";
import {
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import Icon, { type IconName } from "../../radius/componentes/Icono";
import {
  AgendaAmbulatoriaView,
  type CitaConfirmada,
} from "./AgendaAmbulatoriaView";
import { registrarAtencionAmbulatoria } from "./registroHistoria";
import { ConsultaMedicaView } from "./ConsultaMedicaView";
import type { SignoVitalConfig } from "../triaje/ConfiguracionSignosVitalesView";
import { FavoritosPaquetes } from "./FavoritosPaquetes";
import { RegistroUsoTriajeView } from "../triaje/RegistroUsoTriajeView";
import "./ConsultorioView.css";
import "./HistoriasClinicasView.css";
import "./HistoriaHojeable.css";
import "./AccionesHistoria.css";
import "./HistoriasClinicasRefinamiento.css";
import "./EfectoHojeo.css";
import "./TapaHistoria.css";
import "./HistoriaLectura.css";
import {
  obtenerEpisodios,
  suscribirEpisodios,
  type DocumentoEpisodio,
} from "./registroHistoria";

type Subvista = "consulta" | "historial-atencion" | "historias" | "favoritos";
export type EpisodioHistoria = {
  origenId?: string;
  referenciaId?: string;
  ejemplo?: boolean;
  id: string;
  tipo: string;
  medico: string;
  motivo: string;
  fecha?: string;
  hora?: string;
  especialidad?: string;
  enfermedadActual: string;
  examenFisico: string;
  antecedentes: string;
  notas: string;
  signosVitales: Record<string, string>;
  recetas: DocumentoEpisodio[];
  ordenes: DocumentoEpisodio[];
  resultados: DocumentoEpisodio[];
  reconsultas: DocumentoEpisodio[];
};
export type PacienteHistoria = {
  pacienteId?: string;
  nombre: string;
  ci: string;
  edad: number;
  fechaNacimiento: string;
  numeroHistoria: string;
  datoRelevante: string;
  estado: "Al día" | "Pendiente";
  episodios?: EpisodioHistoria[];
};

const subvistas: { id: Subvista; nombre: string; icono: IconName }[] = [
  { id: "consulta", nombre: "Consulta", icono: "userCheck" },
  { id: "historial-atencion", nombre: "Historial de atención", icono: "calendar" },
  { id: "historias", nombre: "Historias clínicas", icono: "fileText" },
  { id: "favoritos", nombre: "Favoritos", icono: "sparkles" },
];

export function ConsultorioView({
  medico,
  initialSubview = "consulta",
  initialPatient = null,
  signos,
  estadoSignos,
}: {
  medico: string;
  initialSubview?: Subvista;
  initialPatient?: CitaConfirmada | null;
  signos: SignoVitalConfig[];
  estadoSignos: "cargando" | "listo" | "error";
}) {
  const [subvista, setSubvista] = useState<Subvista>(initialSubview);
  const [pacienteEnConsulta, setPacienteEnConsulta] =
    useState<CitaConfirmada | null>(initialPatient);
  useEffect(() => {
    if (pacienteEnConsulta)
      registrarAtencionAmbulatoria(pacienteEnConsulta, medico);
  }, [pacienteEnConsulta, medico]);
  useEffect(() => {
    const volverAlListado = () => setPacienteEnConsulta(null);
    window.addEventListener("consulta:volver-al-listado", volverAlListado);
    return () =>
      window.removeEventListener("consulta:volver-al-listado", volverAlListado);
  }, []);
  return (
    <section className="consultorio-vista">
      <nav
        className="consultorio-subvistas"
        aria-label="Subvistas de Consultorio médico"
      >
        {subvistas.map((item) => (
          <button
            key={item.id}
            className={subvista === item.id ? "activo" : ""}
            onClick={() => {
              setSubvista(item.id);
              if (item.id === "consulta") setPacienteEnConsulta(null);
            }}
          >
            <span className="consultorio-subvista-icono">
              <Icon name={item.icono} size={18} />
            </span>
            <span>{item.nombre}</span>
          </button>
        ))}
      </nav>
      {subvista === "consulta" ? (
        pacienteEnConsulta ? (
          <ConsultaMedicaView
            key={`${pacienteEnConsulta.id}-${pacienteEnConsulta.fecha}-${pacienteEnConsulta.hora}`}
            paciente={pacienteEnConsulta}
            medico={medico}
            signos={signos}
            estadoSignos={estadoSignos}
          />
        ) : (
          <AgendaAmbulatoriaView
            medico={medico}
            onAtender={setPacienteEnConsulta}
          />
        )
      ) : subvista === "historias" ? (
        <HistoriasClinicasView />
      ) : subvista === "historial-atencion" ? (
        <RegistroUsoTriajeView medicoForzado={medico} />
      ) : (
        <FavoritosPaquetes medico={medico} />
      )}
    </section>
  );
}

export function HistoriasClinicasView() {
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("Todos");
  const [edad, setEdad] = useState("Todas");
  const [modoFile, setModoFile] = useState<'libro' | 'historia'>('libro');
  const [fileAbierto, setFileAbierto] = useState<PacienteHistoria | null>(null);
  const [historiaAbierta, setHistoriaAbierta] =
    useState<PacienteHistoria | null>(null);
  const [pagina, setPagina] = useState(1);
  const [tamano, setTamano] = useState(10);
  const episodios = useSyncExternalStore(
    suscribirEpisodios,
    obtenerEpisodios,
    obtenerEpisodios,
  );
  const { pacientes: fichasPacientes, errorPacientes } = usePacientes();
  const pacientes: PacienteHistoria[] = fichasPacientes.map((p) => ({
    pacienteId: p.id,
    nombre: nombrePacienteClinico(p),
    ci: p.ci,
    edad: edadPaciente(p.fecha_nacimiento),
    fechaNacimiento: p.fecha_nacimiento.slice(0, 10),
    numeroHistoria: "HC-" + p.ci,
    datoRelevante: "Sin alertas registradas",
    estado: "Al día",
  }));

  const conVisitas = (paciente: PacienteHistoria): PacienteHistoria => ({
    ...paciente,
    episodios: [...visitasEjemploPaciente(paciente.ci), ...episodios
      .filter((episodio) => episodio.paciente.ci === paciente.ci)
      .sort((a, b) => a.correlativo - b.correlativo)
      .map((episodio) => ({
        id: episodio.episodioId,
        origenId: episodio.origenId,
        referenciaId: episodio.paciente.id,
        tipo: episodio.tipo,
        medico: episodio.medico,
        motivo: episodio.motivo,
        fecha: episodio.fecha,
        hora: episodio.paciente.hora,
        especialidad: episodio.paciente.especialidad,
        enfermedadActual: episodio.enfermedadActual,
        examenFisico: episodio.examenFisico,
        antecedentes: episodio.antecedentes,
        notas: episodio.notas,
        signosVitales: episodio.signosVitales,
        recetas: episodio.recetas,
        ordenes: episodio.ordenes,
        resultados: episodio.resultados,
        reconsultas: episodio.reconsultas,
      }))].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || "")),
  });
  const filtrados = pacientes
    .map(conVisitas)
    .filter(
      (paciente) =>
        `${paciente.nombre} ${paciente.ci}`
          .toLowerCase()
          .includes(busqueda.toLowerCase()) &&
        (estado === "Todos" || paciente.estado === estado) &&
        (edad === "Todas" ||
          (edad === "Menor de 40" ? paciente.edad < 40 : paciente.edad >= 40)),
    );
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / tamano));
  const paginaActual = Math.min(pagina, totalPaginas);
  const visibles = filtrados.slice(
    (paginaActual - 1) * tamano,
    paginaActual * tamano,
  );
  useEffect(() => {
    setPagina(1);
  }, [busqueda, estado, edad, tamano]);
  const Paginacion = () => (
    <div className="historias-paginacion">
      <small>
        {filtrados.length
          ? `${(paginaActual - 1) * tamano + 1}–${Math.min(paginaActual * tamano, filtrados.length)} de ${filtrados.length}`
          : "0 resultados"}
      </small>
      <div>
        <label className="historias-selector-tamano">
          <span>Tamaño</span>
          <select
            value={tamano}
            onChange={(event) => setTamano(Number(event.target.value))}
          >
            {[5, 10, 15, 20, 30, 50].map((cantidad) => (
              <option key={cantidad}>{cantidad}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={paginaActual === 1}
          onClick={() => setPagina((actual) => actual - 1)}
          aria-label="Pagina anterior"
        >
          <Icon name="chevronLeft" size={16} />
        </button>
        <span>
          Pagina <strong>{paginaActual}</strong> de {totalPaginas}
        </span>
        <button
          type="button"
          disabled={paginaActual === totalPaginas}
          onClick={() => setPagina((actual) => actual + 1)}
          aria-label="Pagina siguiente"
        >
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </div>
  );
  if (historiaAbierta)
    return (
      <>
        <VistaPaciente
          paciente={historiaAbierta}
          onVolver={() => setHistoriaAbierta(null)}
          onAbrirHistoria={() => { setModoFile('historia'); setFileAbierto(historiaAbierta); }}
          onAbrirFile={() => { setModoFile('libro'); setFileAbierto(historiaAbierta); }}
        />
        {fileAbierto && (
          <VisorFilePaciente modo={modoFile}
            paciente={fileAbierto}
            onCerrar={() => setFileAbierto(null)}
          />
        )}
      </>
    );
  return (
    <section
      className="historias-listado"
      aria-label="Listado de historias clínicas"
    >
      {errorPacientes && <p role="alert">{errorPacientes}</p>}
      <div className="historias-herramientas">
        <label className="historias-buscador">
          <Icon name="search" size={17} />
          <input
            type="search"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar por nombre o CI"
          />
        </label>
        <label>
          Estado
          <select
            value={estado}
            onChange={(event) => setEstado(event.target.value)}
          >
            <option>Todos</option>
            <option>Al día</option>
            <option>Pendiente</option>
          </select>
        </label>
        <label>
          Edad
          <select
            value={edad}
            onChange={(event) => setEdad(event.target.value)}
          >
            <option>Todas</option>
            <option>Menor de 40</option>
            <option>40 o más</option>
          </select>
        </label>
      </div>
      <div className="historias-tabla-contenedor">
        <Paginacion />
        <table className="historias-tabla">
          <thead>
            <tr>
              <th>Paciente</th>
              <th>CI</th>
              <th>Edad</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((paciente) => (
              <tr key={paciente.ci}>
                <td>
                  <span className="historia-avatar">
                    {paciente.nombre
                      .split(" ")
                      .slice(0, 2)
                      .map((nombre) => nombre[0])
                      .join("")}
                  </span>
                  <strong>{paciente.nombre}</strong>
                </td>
                <td>{paciente.ci}</td>
                <td>{paciente.edad} años</td>
                <td>
                  <div className="historia-acciones">
                    <button
                      type="button"
                      className="historia-ver"
                      onClick={() => setHistoriaAbierta(paciente)}
                    >
                      <Icon name="eye" size={16} /> Ver paciente
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!visibles.length && (
              <tr>
                <td className="historias-vacias" colSpan={4}>
                  No se encontraron pacientes con estos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <Paginacion />
      </div>
      {fileAbierto && (
        <VisorFilePaciente modo={modoFile}
          paciente={fileAbierto}
          onCerrar={() => setFileAbierto(null)}
        />
      )}
    </section>
  );
}

function VistaPaciente({
  paciente,
  onVolver,
  onAbrirHistoria,
  onAbrirFile,
}: {
  paciente: PacienteHistoria;
  onVolver: () => void;
  onAbrirHistoria: () => void;
  onAbrirFile: () => void;
}) {
  const [visitaAbierta, setVisitaAbierta] = useState<string | null>(null);
  const episodios = paciente.episodios ?? [];
  const numerosHistoria = numerarHistoriasPorServicio(paciente.ci, episodios);
  const tipoAtencion = (tipo: string) =>
    tipo === "Consulta médica" ? "Consulta ambulatoria" : tipo;
  return (
    <section
      className="vista-paciente"
      aria-label={`Ficha de ${paciente.nombre}`}
    >
      <header className="vista-paciente-cabecera historia-cabecera-identidad">
          <button
            type="button"
            className="vista-paciente-volver"
            onClick={onVolver}
          >
            <Icon name="chevronLeft" size={17} /> Volver
          </button>
        <div className="historia-identidad-principal">
          <span className="historia-identidad-avatar" aria-hidden="true">{paciente.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0]).join('')}</span>
          <div className="historia-identidad-texto">
          <span>FICHA DEL PACIENTE</span>
          <h2>{paciente.nombre}</h2>
          <div className="vista-paciente-meta">
            <span>CI {paciente.ci}</span>
            <span>Historia clínica {paciente.numeroHistoria}</span>
            <b>
              {episodios.length}{" "}
              {episodios.length === 1 ? "capítulo" : "capítulos"}
            </b>
          </div>
        </div>
        </div>
        <div className="vista-paciente-cabecera-acciones">
          <button type="button" className="historia-file" onClick={onAbrirFile}>
            <Icon name="fileText" size={16} /> Ver file
          </button>
          <button type="button" onClick={onAbrirHistoria}>
            <Icon name="eye" size={16} /> Ver historia
          </button>
        </div>
      </header>
      <div className="vista-paciente-contenido">
        <section className="vista-paciente-atenciones">
          {episodios.some(e => e.ejemplo) && <p className="historial-ejemplos-aviso"><Icon name="fileText" size={17} /> Esta ficha incluye cuatro visitas de ejemplo, identificadas en cada tarjeta.</p>}
          <header>
            <div>
              <span>HISTORIAL DE ATENCIONES</span>
              <h3>Visitas al hospital</h3>
            </div>
            <small>{episodios.length} registradas</small>
          </header>
          {episodios.length ? (
            <div className="vista-paciente-lista">
              {episodios.map((episodio, indice) => (
                <article key={episodio.id} data-tipo={episodio.tipo} data-servicio={letraServicioHistoria(episodio.tipo) || undefined}>
                  <div className="vista-paciente-capitulo">
                    <span><Icon name={episodio.tipo === 'Internación' ? 'bed' : episodio.tipo === 'Reconsulta' ? 'refresh' : 'stethoscope'} size={18} /> VISITA {indice + 1}{episodio.ejemplo && <b className="historial-ejemplo-etiqueta">Ejemplo</b>}</span>
                    <strong>{tipoAtencion(episodio.tipo)}</strong>
                    <div className="historia-visita-numero"><span>Historia clínica</span><b>{numerosHistoria.get(episodio.id) || 'Servicio sin identificar'}</b></div>
                    <time>
                      {episodio.fecha?.match(/^\d{4}-\d{2}-\d{2}$/) ? new Date(`${episodio.fecha}T12:00:00`).toLocaleDateString('es-BO', { day: 'numeric', month: 'long', year: 'numeric' }) : episodio.fecha || "Fecha no registrada"}
                      {episodio.hora ? ` · ${episodio.hora}` : ""}
                    </time>
                  </div>
                  <div className="vista-paciente-visita-datos">
                    <div>
                      <span>Médico tratante</span>
                      <strong>{episodio.medico || "No registrado"}</strong>
                    </div>
                    {episodio.tipo === "Consulta médica" && (
                      <div>
                        <span>Especialidad</span>
                        <strong>
                          {episodio.especialidad || "Consulta ambulatoria"}
                        </strong>
                      </div>
                    )}
                    <div>
                      <span>
                        {episodio.tipo === "Internación"
                          ? "Diagnóstico"
                          : "Motivo de consulta"}
                      </span>
                      <strong>
                        {episodio.motivo ||
                          episodio.notas ||
                          "Sin detalle registrado"}
                      </strong>
                    </div>
                  </div>
                  <button type="button" onClick={() => setVisitaAbierta(episodio.id)} aria-label={`Ver historia clínica ${numerosHistoria.get(episodio.id) || episodio.tipo}`}>
                    <Icon name="eye" size={15} /> Ver
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="vista-paciente-vacio">
              <Icon name="fileText" size={25} />
              <strong>Sin atenciones registradas</strong>
              <span>
                Las visitas, consultas, emergencias e internaciones aparecerán
                en este historial.
              </span>
            </div>
          )}
        </section>
      </div>
      {visitaAbierta && (
        <HistoriaHojeable
          key={visitaAbierta}
          paciente={paciente}
          episodioId={visitaAbierta}
          onCerrar={() => setVisitaAbierta(null)}
        />
      )}
    </section>
  );
}

export function HistoriaHojeable({ paciente, episodioId, onCerrar }: { paciente: PacienteHistoria; episodioId?: string; onCerrar: () => void }) {
  return <HistoriaDocumentosPaciente paciente={paciente} episodioId={episodioId} onCerrar={onCerrar} />;
}

function VisorFilePaciente({ modo, paciente, onCerrar }: { modo: 'libro' | 'historia'; paciente: PacienteHistoria; onCerrar: () => void }) { return modo === 'libro' ? <LibroHistoriaPaciente paciente={paciente} onCerrar={onCerrar} /> : <HistoriaHojeable paciente={paciente} onCerrar={onCerrar} />; }
