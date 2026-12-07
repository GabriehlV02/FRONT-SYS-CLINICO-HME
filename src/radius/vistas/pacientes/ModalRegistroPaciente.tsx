import CamposDatosPaciente from './CamposDatosPaciente';
import { useState, useEffect, useRef, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { apiFetch } from "../../api";
import Icon from "../../componentes/Icono";
import "./ModalRegistroPaciente.css";

export type PacienteRegistrado = {
  id: string;
  created_at?: string;
  updated_at?: string;
  laboratorios_count?: number;
  imagenes_count?: number;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  ci: string;
  fecha_nacimiento: string;
  genero: string;
  telefono?: string | null;
  complemento_ci?: string | null;
  expedido_en?: string | null;
  nit?: string | null;
  razon_social?: string | null;
  ci_con_qr?: boolean;
  pais?: string | null;
  departamento?: string | null;
  ciudad?: string | null;
  zona_barrio?: string | null;
  direccion_domicilio?: string | null;
  responsables?: Array<{
    nombre_completo?: string | null;
    ci?: string | null;
    telefono?: string | null;
    parentesco?: string | null;
  }>;
  registros_admision?: Array<{
    como_se_entero?: string | null;
    observaciones?: string | null;
    habilitado?: boolean;
  }>;
};

export type DatosPaciente = {
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  ci: string;
  complemento_ci: string;
  expedido_en: string;
  nit: string;
  razon_social: string;
  fecha_nacimiento: string;
  telefono: string;
  genero: string;
  ci_con_qr: boolean;
  pais: string;
  departamento: string;
  ciudad: string;
  zona_barrio: string;
  direccion_domicilio: string;
  responsable_nombre_completo: string;
  responsable_ci: string;
  responsable_telefono: string;
  responsable_parentesco: string;
  como_se_entero: string;
  observaciones: string;
  habilitado: boolean;
};

const inicial: DatosPaciente = {
  nombres: "",
  apellido_paterno: "",
  apellido_materno: "",
  ci: "",
  complemento_ci: "",
  expedido_en: "",
  nit: "",
  razon_social: "",
  fecha_nacimiento: "",
  telefono: "",
  genero: "",
  ci_con_qr: false,
  pais: "Bolivia",
  departamento: "Cochabamba",
  ciudad: "",
  zona_barrio: "",
  direccion_domicilio: "",
  responsable_nombre_completo: "",
  responsable_ci: "",
  responsable_telefono: "",
  responsable_parentesco: "",
  como_se_entero: "",
  observaciones: "",
  habilitado: true,
};

export default function ModalRegistroPaciente({
  onCerrar,
  onRegistrado,
  ciInicial = "",
}: {
  onCerrar: () => void;
  onRegistrado: (paciente: PacienteRegistrado) => void;
  ciInicial?: string;
}) {
  const [form, setForm] = useState(() => ({ ...inicial, ci: ciInicial }));
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [otroOrigen, setOtroOrigen] = useState("");
  const ventana = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const foco = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ventana.current?.showModal();
    return () => {
      document.body.style.overflow = overflow;
      if (foco?.isConnected) foco.focus();
    };
  }, []);
  const cambiar = <K extends keyof DatosPaciente>(
    campo: K,
    valor: DatosPaciente[K],
  ) => setForm((actual) => ({ ...actual, [campo]: valor }));

  const guardar = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    evento.stopPropagation();
    if (guardando) return;
    setGuardando(true);
    setError("");
    try {
      const respuesta = await apiFetch("/api/v1/pacientes", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: JSON.stringify({
          ...form,
          como_se_entero: form.como_se_entero === "Otro" ? `Otro: ${otroOrigen.trim()}` : form.como_se_entero,
        }),
      });
      const resultado = (await respuesta.json()) as {
        data?: PacienteRegistrado;
        message?: string;
        errors?: Record<string, string[]>;
      };
      if (!respuesta.ok || !resultado.data) {
        const detalle = Object.values(resultado.errors || {}).flat()[0];
        throw new Error(
          detalle || resultado.message || "No se pudo registrar al paciente.",
        );
      }
      onRegistrado(resultado.data);
      window.dispatchEvent(new Event("pacientes:actualizados"));
      onCerrar();
    } catch (causa) {
      setError(
        causa instanceof Error
          ? causa.message
          : "No se pudo registrar al paciente.",
      );
    } finally {
      setGuardando(false);
    }
  };

  return createPortal(
    <dialog
      ref={ventana}
      className="registro-paciente-fondo"
      aria-labelledby="registro-paciente-titulo"
      onKeyDown={(evento) => evento.stopPropagation()}
      onCancel={(evento) => {
        evento.preventDefault();
        if (!guardando) onCerrar();
      }}
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !guardando) onCerrar();
      }}
    >
      <form className="registro-paciente-modal" onSubmit={guardar}>
        <header>
          <div className="registro-paciente-titulo-icono">
            <Icon name="users" size={19} />
          </div>
          <div>
            <p>NUEVO PACIENTE</p>
            <h2 id="registro-paciente-titulo">Registrar paciente</h2>
          </div>
          <button
            type="button"
            className="registro-paciente-cerrar"
            aria-label="Cerrar"
            disabled={guardando}
            onClick={onCerrar}
          >
            <Icon name="close" size={17} />
          </button>
        </header>
        <div className="registro-paciente-contenido">
          {error && (
            <div className="registro-paciente-error" role="alert">
              {error}
            </div>
          )}
          <CamposDatosPaciente form={form} onChange={setForm} />
          <fieldset>
            <legend>Preguntas</legend>
            <div className="registro-paciente-grid">
              <div className="registro-paciente-ancho registro-paciente-origen" role="group" aria-labelledby="registro-origen-titulo" aria-describedby="registro-origen-ayuda">
                <span id="registro-origen-titulo" className="registro-origen-titulo">¿Cómo se enteró de nosotros? <span aria-hidden="true">*</span></span>
                <p id="registro-origen-ayuda">Selecciona una opción. Tu respuesta nos ayuda a conocer cómo llegaste al hospital.</p>
                <div className="registro-origen-opciones">
                  {[
                    { valor: "Recomendación", detalle: "Familiares, amigos o un profesional", icono: "users" },
                    { valor: "Redes sociales", detalle: "Facebook, Instagram, TikTok u otras", icono: "image" },
                    { valor: "Publicidad", detalle: "Radio, televisión, letreros o anuncios", icono: "volume" },
                    { valor: "Otro", detalle: "Cuéntanos cómo nos conociste", icono: "plus" },
                  ].map((opcion) => <label key={opcion.valor} className={`registro-origen-opcion${form.como_se_entero === opcion.valor ? " seleccionada" : ""}`}>
                    <input type="radio" name="registro-origen" value={opcion.valor} checked={form.como_se_entero === opcion.valor} required onChange={() => cambiar("como_se_entero", opcion.valor)} />
                    <span className="registro-origen-icono" aria-hidden="true"><Icon name={opcion.icono as "users" | "image" | "volume" | "plus"} /></span>
                    <span className="registro-origen-texto"><strong>{opcion.valor}</strong><span>{opcion.detalle}</span></span>
                  </label>)}
                </div>
                {form.como_se_entero === "Otro" && <label className="registro-origen-otro">
                  ¿Dónde nos conociste? *
                  <input type="text" value={otroOrigen} required pattern=".*\S.*" maxLength={94} placeholder="Por ejemplo: buscando en Google o pasando por el hospital" onChange={(evento) => setOtroOrigen(evento.target.value)} />
                </label>}
              </div>
              <label className="registro-paciente-ancho">
                Observaciones
                <textarea
                  value={form.observaciones}
                  placeholder="Observaciones"
                  onChange={(e) => cambiar("observaciones", e.target.value)}
                />
              </label>
            </div>
            <label className="registro-paciente-habilitado">
              <input
                type="checkbox"
                checked={form.habilitado}
                onChange={(e) => cambiar("habilitado", e.target.checked)}
              />{" "}
              Habilitado
            </label>
          </fieldset>
        </div>
        <footer>
          <button type="button" disabled={guardando} onClick={onCerrar}>
            Cancelar
          </button>
          <button type="submit" disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar paciente"}
          </button>
        </footer>
      </form>
    </dialog>,
    document.body,
  );
}
