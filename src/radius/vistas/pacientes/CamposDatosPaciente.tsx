import { fechaISOEnBolivia } from '../../../utils/fechaBolivia';
import TelefonoInternacional from '../../componentes/TelefonoInternacional';
import DomicilioGeografico from '../../componentes/DomicilioGeografico';
import type { DatosPaciente } from './ModalRegistroPaciente';
import './ModalRegistroPaciente.css';
export default function CamposDatosPaciente({ form, onChange }: { form: DatosPaciente; onChange: (datos: DatosPaciente) => void }) {
const setForm = (actualizar: (actual: DatosPaciente) => DatosPaciente) => onChange(actualizar(form));
const cambiar = <K extends keyof DatosPaciente>(campo: K, valor: DatosPaciente[K]) => onChange({ ...form, [campo]: valor });
  const hoy = fechaISOEnBolivia();
  const edad = (() => {
    const fecha = form.fecha_nacimiento;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy) return "";
    const [anio, mes, dia] = fecha.split("-").map(Number);
    if (anio < 1 || mes < 1 || mes > 12 || dia < 1 || dia > new Date(Date.UTC(anio, mes, 0)).getUTCDate()) return "";
    const cumplidos = Number(hoy.slice(0, 4)) - anio - (hoy.slice(5) < fecha.slice(5) ? 1 : 0);
    return `${cumplidos} ${cumplidos === 1 ? "año" : "años"}`;
  })();
  const campoTexto = (
    etiqueta: string,
    campo: keyof DatosPaciente,
    placeholder = etiqueta,
    requerido = false,
    tipo: "text" | "tel" = "text",
  ) => (
    <label key={campo}>
      {etiqueta}
      {requerido && " *"}
      <input
        type={tipo}
        required={requerido}
        value={form[campo] as string}
        placeholder={placeholder}
        onChange={(evento) => cambiar(campo, evento.target.value as never)}
      />
    </label>
  );

return <>          <fieldset>
            <legend>Datos del paciente</legend>
            <div className="registro-paciente-grid">
              {campoTexto("Nombres", "nombres", "Nombres", true)}
              {campoTexto(
                "Apellido paterno",
                "apellido_paterno",
                "Apellido paterno",
                true,
              )}
              {campoTexto(
                "Apellido materno",
                "apellido_materno",
                "Apellido materno",
                true,
              )}
              <label className="registro-paciente-ci">
                CI *
                <input
                  required
                  value={form.ci}
                  placeholder="CI"
                  onChange={(e) => cambiar("ci", e.target.value)}
                />
                <span>
                  <input
                    type="checkbox"
                    checked={form.ci_con_qr}
                    onChange={(e) => {
                      const conQr = e.target.checked;
                      setForm((actual) => ({
                        ...actual,
                        ci_con_qr: conQr,
                        expedido_en: conQr ? "" : actual.expedido_en,
                      }));
                    }}
                  />{" "}
                  CI con QR
                </span>
              </label>
              {campoTexto("Complemento", "complemento_ci")}
              <label>
                Expedido en
                <select
                  value={form.expedido_en}
                  disabled={form.ci_con_qr}
                  onChange={(e) => cambiar("expedido_en", e.target.value)}
                >
                  <option value="">Ninguno</option>
                  {[
                    "CBBA - COCHABAMBA",
                    "LPZ - LA PAZ",
                    "OR - ORURO",
                    "POT - POTOSÍ",
                    "TJA - TARIJA",
                    "CHU - CHUQUISACA",
                    "SCZ - SANTA CRUZ",
                    "BEN - BENI",
                    "PND - PANDO",
                    "EXTRANJERO",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {campoTexto("NIT", "nit")}
              {campoTexto("Razón social", "razon_social")}
              <label>
                Fecha de nacimiento *
                <input
                  type="date"
                  required
                  max={fechaISOEnBolivia()}
                  value={form.fecha_nacimiento}
                  onChange={(e) => cambiar("fecha_nacimiento", e.target.value)}
                />
              </label>
              <TelefonoInternacional etiqueta="Teléfono" valor={form.telefono} onChange={(telefono) => cambiar("telefono", telefono)} />
              <label>
                Género *
                <select
                  required
                  value={form.genero}
                  onChange={(e) => cambiar("genero", e.target.value)}
                >
                  <option value="" disabled>
                    Seleccionar
                  </option>
                  <option>Femenino</option>
                  <option>Masculino</option>
                  <option>Otro</option>
                </select>
              </label>
              <label>
                Edad
                <input
                  type="text"
                  value={edad}
                  readOnly
                  placeholder="Se calcula automáticamente"
                  aria-live="polite"
                  className="registro-paciente-edad"
                />
              </label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Domicilio</legend>
            <div className="registro-paciente-grid">
              <DomicilioGeografico
                pais={form.pais}
                departamento={form.departamento}
                ciudad={form.ciudad}
                onChange={(domicilio) => setForm((actual) => ({ ...actual, ...domicilio }))}
              />
              {campoTexto("Zona / barrio", "zona_barrio", "Zona / barrio")}
              <div className="registro-paciente-ancho">
                {campoTexto(
                  "Dirección domicilio",
                  "direccion_domicilio",
                  "Dirección",
                )}
              </div>
            </div>
          </fieldset>
          <fieldset>
            <legend>Persona responsable</legend>
            <div className="registro-paciente-grid registro-paciente-responsable">
              {campoTexto(
                "Nombre completo",
                "responsable_nombre_completo",
                "Nombre completo",
              )}
              {campoTexto(
                "CI / Carnet de identidad",
                "responsable_ci",
                "CI del familiar",
              )}
              <TelefonoInternacional etiqueta="Teléfono de contacto" valor={form.responsable_telefono} onChange={(telefono) => cambiar("responsable_telefono", telefono)} />
              <label>
                Parentesco
                <input
                  type="text"
                  list="registro-paciente-parentescos"
                  value={form.responsable_parentesco}
                  onChange={(evento) => cambiar("responsable_parentesco", evento.target.value)}
                  placeholder="Selecciona o escribe el parentesco"
                  maxLength={80}
                  autoComplete="off"
                />
                <datalist id="registro-paciente-parentescos">
                  {["Madre", "Padre", "Esposa", "Esposo", "Pareja", "Hija", "Hijo", "Hermana", "Hermano", "Abuela", "Abuelo", "Nieta", "Nieto", "Tía", "Tío", "Sobrina", "Sobrino", "Prima", "Primo", "Suegra", "Suegro", "Nuera", "Yerno", "Cuñada", "Cuñado", "Tutora", "Tutor", "Amiga", "Amigo", "Cuidadora", "Cuidador"].map((parentesco) => <option key={parentesco} value={parentesco} />)}
                </datalist>
              </label>
            </div>
          </fieldset>
</>;
}
