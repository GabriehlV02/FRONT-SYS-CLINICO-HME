import { useEffect, useMemo, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import type { CirugiaProgramada } from "./cronogramaQuirofano";
import { leerPasoPorQuirofano } from "./RegistroIntraoperatorio";
import { fechaISOEnBolivia } from "../../utils/fechaBolivia";
import "./HistorialQuirofanoView.css";

export function HistorialQuirofanoView({
  cirugias,
  historias = false,
}: {
  cirugias: CirugiaProgramada[];
  historias?: boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [quirofano, setQuirofano] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState(fechaISOEnBolivia);
  const [versionRegistro, setVersionRegistro] = useState(0);
  useEffect(() => {
    if (!historias) return;
    const actualizar = () => setVersionRegistro(version => version + 1);
    window.addEventListener("storage", actualizar);
    window.addEventListener("hme:quirofano:registro-actualizado", actualizar);
    return () => {
      window.removeEventListener("storage", actualizar);
      window.removeEventListener("hme:quirofano:registro-actualizado", actualizar);
    };
  }, [historias]);
  const registradas = useMemo(() => {
    void versionRegistro;
    return cirugias.flatMap(item => {
      if (!historias) return [{ ...item, estado: "Realizada" }];
      const paso = leerPasoPorQuirofano(item.id);
      return paso ? [{ ...item, hora: paso.hora || item.hora, estado: paso.estado }] : [];
    });
  }, [cirugias, historias, versionRegistro]);
  const salas = useMemo(
    () => [...new Set(registradas.map((item) => item.quirofano))].sort(),
    [registradas],
  );
  const historial = useMemo(() => {
    const ahora = new Date();
    return registradas
      .filter((item) => {
        const fechaCirugia = new Date(
          `${item.fecha}T${item.hora || "00:00"}:00`,
        );
        const texto =
          `${item.paciente} ${item.ci} ${item.cuenta} ${item.tipo} ${item.medico}`.toLowerCase();
        return (
          (historias || fechaCirugia <= ahora) &&
          texto.includes(busqueda.toLowerCase()) &&
          (!quirofano || item.quirofano === quirofano) &&
          (!desde || item.fecha >= desde) &&
          (!hasta || item.fecha <= hasta)
        );
      })
      .sort((a, b) =>
        `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`),
      );
  }, [registradas, historias, busqueda, quirofano, desde, hasta]);

  return (
    <section className="historial-q" aria-labelledby="historial-q-titulo">
      <header className="historial-q-cabecera">
        <div>
          <h2 id="historial-q-titulo">{historias ? "Historias de cirugías" : "Historial de quirófano"}</h2>
          {!historias && <small>
            Consulta las cirugías realizadas, sus pacientes, responsables y
            salas.
          </small>}
        </div>
        <span>
          <Icon name="fileText" size={17} />
          {historial.length} registros
        </span>
      </header>
      <div className="historial-q-filtros">
        <label className="historial-q-buscar">
          <Icon name="search" size={16} />
          <input
            aria-label="Buscar en historial"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar paciente, CI, cuenta, cirugía o médico"
          />
        </label>
        <label>
          Desde
          <input
            type="date"
            value={desde}
            onChange={(evento) => setDesde(evento.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={hasta}
            onChange={(evento) => setHasta(evento.target.value)}
          />
        </label>
        <label>
          Quirófano
          <select
            value={quirofano}
            onChange={(evento) => setQuirofano(evento.target.value)}
          >
            <option value="">Todos</option>
            {salas.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      {historial.length ? (
        <div className="historial-q-tabla">
          <table>
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Paciente</th>
                <th>Cirugía</th>
                <th>Médico</th>
                <th>Quirófano</th>
                <th>Cuenta</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {historial.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.fecha.split("-").reverse().join("/")}</strong>
                    <small>{item.hora}</small>
                  </td>
                  <td>
                    <strong>{item.paciente}</strong>
                    <small>CI {item.ci}</small>
                  </td>
                  <td>{item.tipo}</td>
                  <td>{item.medico}</td>
                  <td>{item.quirofano}</td>
                  <td>{item.cuenta}</td>
                  <td>
                    <span className="historial-q-estado">
                      <Icon name={item.estado === "Finalizada" || !historias ? "check" : "clipboardMedical"} size={14} /> {item.estado}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="historial-q-vacio">
          <Icon name="fileText" size={28} />
          <strong>No hay registros en el historial</strong>
          <small>
            {registradas.length
              ? "Ajusta los filtros o el rango de fechas para consultar otros registros."
              : historias ? "Las cirugías aparecen al guardar la hora de ingreso, inicio o fin en el registro intraoperatorio."
              : "Las cirugías aparecerán aquí después de su fecha y hora programadas."}
          </small>
        </div>
      )}
    </section>
  );
}
