import { lazy, Suspense, useState, type ReactNode } from 'react';
import Icon, { type IconName } from '../../radius/componentes/Icono';
import { HorizontalSubvistaNav } from '../../ui/components/HorizontalSubvistaNav';
import InventariosServicios from './InventariosServicios';
import InsumosServicios from './InsumosServicios';
import HistorialServicios from './HistorialServicios';
import './EnfermeriaAdministradoraView.css';

const InventarioMateriales = lazy(() => import('../quirofano/EsterilizacionView').then(modulo => ({ default: modulo.EsterilizacionView })));

const vistas: { id: string; nombre: string; icono: IconName }[] = [
  { id: 'configuracion', nombre: 'Configuración de enfermería', icono: 'settings' },
  { id: 'materiales', nombre: 'Inventario de materiales', icono: 'package' },
  { id: 'activos', nombre: 'Activos fijos', icono: 'asset' },
  { id: 'almacenes', nombre: 'Almacenes por servicio', icono: 'package' },
  { id: 'historial', nombre: 'Historial de atención', icono: 'clipboardMedical' },
];
export default function EnfermeriaAdministradoraView({ children }: { children: ReactNode }) {
  const [vista, setVista] = useState('configuracion');
  return <section className="triaje-ambulatorio-vista enfermeria-administracion" aria-label="Administración de enfermería">
    <HorizontalSubvistaNav className="recepcion-subvistas" ariaLabel="Subvistas administrativas de enfermería">
      {vistas.map(item => <button key={item.id} type="button" className={vista === item.id ? 'activo' : ''} aria-current={vista === item.id ? 'page' : undefined} onClick={() => setVista(item.id)}><span><Icon name={item.icono} size={17} /></span><strong>{item.nombre}</strong></button>)}
    </HorizontalSubvistaNav>
    {vista === 'configuracion' && children}
    {vista === 'materiales' && <Suspense fallback={<p role="status">Cargando inventario de materiales…</p>}><InventarioMateriales permitirEliminar titulo="Inventario de materiales" subvistasVisibles={['inventario']} /></Suspense>}
    {vista === 'activos' && <InventariosServicios />}
    {vista === 'almacenes' && <InsumosServicios />}
    {vista === 'historial' && <HistorialServicios />}
  </section>;
}
