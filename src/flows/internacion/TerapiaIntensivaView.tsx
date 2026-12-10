import { useEffect, useState } from "react";
import Icon from "../../radius/componentes/Icono";
import { useInternacionesVinculadas } from "./useInternacionesVinculadas";
import { edadPaciente } from "../../radius/vistas/pacientes/pacientesApi";
import { esPacienteUci, leerSignosInternacion } from "./registroInternaciones";
import "./TerapiaIntensivaView.css";

const registroEnRecuperacion = (registro: { sala?: string; tipoSala?: string; servicio?: string }) =>
  /recuperaci/i.test(`${registro.sala ?? ""} ${registro.tipoSala ?? ""} ${registro.servicio ?? ""}`);

export function TerapiaIntensivaView() {
  const [, actualizarMediciones] = useState(0);
  useEffect(() => { const actualizar = () => actualizarMediciones(n => n + 1); window.addEventListener("storage", actualizar); window.addEventListener("focus", actualizar); return () => { window.removeEventListener("storage", actualizar); window.removeEventListener("focus", actualizar); }; }, []);
  const internaciones = useInternacionesVinculadas();
  const pacientes = internaciones.filter(
    (registro) => registro.estado === "confirmada" && esPacienteUci(registro),
  );
  const [seleccionado, setSeleccionado] = useState(pacientes[0]?.id ?? "");

  return (
    <section className="uci-monitorizacion" aria-label="Monitorización de terapia intensiva">
      <header className="uci-monitorizacion-cabecera">
        <div>
          <span>UNIDAD DE CUIDADOS INTENSIVOS</span>
          <h2>Monitorización de pacientes</h2>
          <p>Seguimiento de pacientes y disponibilidad por cubículo.</p>
        </div>
        <b>{pacientes.length} {pacientes.length === 1 ? "paciente" : "pacientes"}</b>
      </header>

      {pacientes.length ? (
        <div className="uci-monitorizacion-lista">
          {pacientes.map((paciente) => {
            const activo = seleccionado === paciente.id || (!pacientes.some(p => p.id === seleccionado) && paciente.id === pacientes[0]?.id);
            const ultima = leerSignosInternacion(paciente.id).at(-1);
            const medicion = (id: string) => ultima ? ultima.valores ? ultima.valores[id] || "—" : String((ultima as unknown as Record<string, unknown>)[id] ?? "—") : "—";
            const fechaToma = ultima ? `${ultima.fecha.split("-").reverse().join("/")} · ${ultima.hora}` : "Sin toma registrada";
            return (
              <article className={`uci-monitorizacion-paciente${activo ? " activo" : ""}`} key={paciente.id}>
                <div className="uci-monitorizacion-cama">
                  <Icon name="bed" size={18} />
                  <span>{paciente.cama || paciente.sala || "Cama UCI"}</span>
                </div>
                <div className="uci-monitorizacion-identidad">
                  <small>Paciente</small>
                  <strong>{paciente.paciente}</strong>
                  <span>HC-{paciente.ci} · {paciente.datosPaciente?.nacimiento ? edadPaciente(paciente.datosPaciente.nacimiento) : "Edad sin registrar"} · {paciente.datosPaciente?.sexo || "Sexo sin registrar"}</span>
                </div>
                <div className="uci-monitorizacion-diagnostico">
                  <small>Diagnóstico / motivo</small>
                  <strong>{paciente.motivo || "Sin diagnóstico registrado"}</strong>
                  <span>Médico: {paciente.medico || "Sin asignar"}</span>
                </div>
                <div className="uci-monitorizacion-ingreso">
                  <small>Ingreso</small>
                  <strong>{paciente.horaIngreso || "Hora pendiente"}</strong>
                  <span>{paciente.fechaIngreso || paciente.fecha}</span>
                </div>
                <span className="uci-monitorizacion-estado"><i /> {registroEnRecuperacion(paciente) ? "En recuperación" : "En UCI"}</span>
                <button type="button" aria-pressed={activo} onClick={() => setSeleccionado(paciente.id)}>
                  <Icon name="monitorVitals" size={15} /> {activo ? "Mediciones" : "Ver mediciones"}
                </button>
                {activo && (
                  <section className="uci-monitorizacion-panel" aria-label={`Monitor de ${paciente.paciente}`}>
                    <div className="uci-monitorizacion-panel-titulo">
                      <div><small>MONITOR DEL PACIENTE</small><strong>{paciente.paciente} · {paciente.cama || paciente.sala}</strong></div>
                      <span><i /> {ultima ? "Última toma registrada" : "Sin mediciones"}</span>
                    </div>
                    <div className="uci-monitorizacion-vitales">
                      <article><small>Frecuencia cardíaca</small><strong>{medicion("frecuenciaCardiaca")} <em>lpm</em></strong><span>{fechaToma}</span></article>
                      <article><small>SpO₂</small><strong>{medicion("saturacion")} <em>%</em></strong><span>{fechaToma}</span></article>
                      <article><small>Frecuencia respiratoria</small><strong>{medicion("frecuenciaRespiratoria")} <em>rpm</em></strong><span>{fechaToma}</span></article>
                      <article><small>Presión arterial</small><strong>{medicion("presionSistolica")}/{medicion("presionDiastolica")} <em>mmHg</em></strong><span>{fechaToma}</span></article>
                    </div>
                    <div className="uci-monitorizacion-senal" aria-label="Área de visualización de señales">
                      <div><span>ECG</span><small>Sin señal de monitor conectada.</small></div>
                      <svg viewBox="0 0 900 100" role="img" aria-label="Sin señal de monitorización registrada"><path d="M0 25H900M0 50H900M0 75H900M150 0V100M300 0V100M450 0V100M600 0V100M750 0V100" /></svg>
                    </div>
                    <p className="uci-monitorizacion-aviso"><Icon name="clipboardMedical" size={15} /> Última medición guardada en la atención de enfermería de este paciente.</p>
                  </section>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="uci-monitorizacion-vacio">
          <Icon name="monitorVitals" size={24} />
          <strong>No hay pacientes asignados a terapia intensiva</strong>
          <span>Las internaciones activas de UCI aparecerán aquí.</span>
        </div>
      )}
    </section>
  );
}
