import { useState, type ReactNode } from 'react';
import Icon, { type IconName } from '../../radius/componentes/Icono';
import { HorizontalSubvistaNav } from '../../ui/components/HorizontalSubvistaNav';
import InventariosServicios from './InventariosServicios';
import InsumosServicios from './InsumosServicios';
import HistorialServicios from './HistorialServicios';
import { InsumosEnfermeriaPanel } from '../emergencias/InsumosEnfermeriaPanel';
import { serviciosInventario } from './serviciosInventario';
import './EnfermeriaAdministradoraView.css';

const vistas: { id: string; nombre: string; icono: IconName }[] = [
  { id: 'configuracion', nombre: 'Configuración de enfermería', icono: 'settings' },
  { id: 'insumos', nombre: 'Almacén de insumos', icono: 'package' },
  { id: 'activos', nombre: 'Inventario de activos', icono: 'asset' },
  { id: 'almacenes', nombre: 'Almacenes por servicio', icono: 'package' },
  { id: 'historial', nombre: 'Historial de atención', icono: 'clipboardMedical' },
];

function AlmacenInsumosServicios() {
  const [servicio, setServicio] = useState<(typeof serviciosInventario)[number]['id']>('emergencias');

  return (
    <section aria-label="Almacén de insumos por servicio">
      <nav className="inventarios-servicios-accesos" aria-label="Seleccionar servicio de insumos">
        {serviciosInventario.map(item => (
          <button key={item.id} type="button" aria-pressed={servicio === item.id} onClick={() => setServicio(item.id)}>
            {item.nombre}
          </button>
        ))}
      </nav>
      <InsumosEnfermeriaPanel key={servicio} contexto={servicio} titulo="Almacén de insumos" administrarInventario ocultarTitulo />
    </section>
  );
}

export default function EnfermeriaAdministradoraView({ children }: { children: ReactNode }) {
  const [vista, setVista] = useState('configuracion');
  return <section className="triaje-ambulatorio-vista enfermeria-administracion" aria-label="Administración de enfermería">
    <HorizontalSubvistaNav className="recepcion-subvistas" ariaLabel="Subvistas administrativas de enfermería">
      {vistas.map(item => <button key={item.id} type="button" className={vista === item.id ? 'activo' : ''} aria-current={vista === item.id ? 'page' : undefined} onClick={() => setVista(item.id)}><span><Icon name={item.icono} size={17} /></span><strong>{item.nombre}</strong></button>)}
    </HorizontalSubvistaNav>
    {vista === 'configuracion' && children}
    {vista === 'activos' && <InventariosServicios />}
    {vista === 'insumos' && <AlmacenInsumosServicios />}
    {vista === 'almacenes' && <InsumosServicios />}
    {vista === 'historial' && <HistorialServicios />}
  </section>;
}
