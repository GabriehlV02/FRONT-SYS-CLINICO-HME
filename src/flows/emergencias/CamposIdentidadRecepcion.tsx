import CamposDatosPaciente from '../../radius/vistas/pacientes/CamposDatosPaciente';
import type { DatosPaciente } from '../../radius/vistas/pacientes/ModalRegistroPaciente';
import './IdentidadRecepcion.css';
import geografia from '../../utils/geografiaDomicilio.json';

const campos = {
  nombres: 'nombres', apellido_paterno: 'apellidoPaterno', apellido_materno: 'apellidoMaterno', ci: 'documento',
  complemento_ci: 'complemento', expedido_en: 'expedidoEn', nit: 'nit', razon_social: 'razonSocial', fecha_nacimiento: 'nacimiento',
  telefono: 'telefono', genero: 'sexo', pais: 'pais', departamento: 'departamento', ciudad: 'ciudad', zona_barrio: 'zonaBarrio', direccion_domicilio: 'direccion',
  responsable_nombre_completo: 'familiar', responsable_ci: 'documentoFamiliar', responsable_telefono: 'telefonoFamiliar', responsable_parentesco: 'parentesco',
  como_se_entero: 'comoSeEntero', observaciones: 'observaciones',
} as const;

export default function CamposIdentidadRecepcion({ datos, onChange }: { datos: Record<string, string>; onChange: (datos: Record<string, string>) => void }) {
  const form = { ...Object.fromEntries(Object.entries(campos).map(([destino, origen]) => [destino, datos[origen] || ''])), ci_con_qr: datos.ciConQr === 'true', habilitado: true } as DatosPaciente;
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  const pais = geografia.find(item => normalizar(item.nombre) === normalizar(form.pais || 'Bolivia'));
  form.pais = pais?.nombre || form.pais;
  form.departamento = pais?.regiones.find(item => normalizar(item.nombre) === normalizar(form.departamento || 'Cochabamba'))?.nombre || form.departamento;
  form.genero = form.genero ? form.genero[0].toUpperCase() + form.genero.slice(1).toLowerCase() : '';
  return <div className="registro-paciente-contenido em-campos-recepcion"><CamposDatosPaciente form={form} onChange={nuevo => onChange({ ...datos, ...Object.fromEntries(Object.entries(campos).map(([destino, origen]) => [origen, nuevo[destino as keyof DatosPaciente] as string])), ciConQr: String(nuevo.ci_con_qr) })} />
    <fieldset><legend>Información adicional</legend><div className="registro-paciente-grid"><label>Número de referencia<input value={datos.referenciaFamiliar || ''} onChange={e => onChange({ ...datos, referenciaFamiliar: e.target.value })} /></label><label>¿Cómo se enteró del servicio?<input value={datos.comoSeEntero || ''} onChange={e => onChange({ ...datos, comoSeEntero: e.target.value })} /></label><label>Observaciones<input maxLength={500} value={datos.observaciones || ''} onChange={e => onChange({ ...datos, observaciones: e.target.value })} /></label></div></fieldset>
  </div>;
}
