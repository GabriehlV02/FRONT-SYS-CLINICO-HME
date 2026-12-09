import { VencimientoMedicamento } from "../../ui/components/VencimientoMedicamento";
import { claseVencimiento } from "../../ui/components/semaforoMedicamentos";
import { useEffect, useRef, useState } from 'react';
import { OrdenesEmergencias } from './OrdenesEmergencias';
import type { CuentaEmergencia, ItemEmergencia, OrdenEmergencia } from './emergenciasApi';
import { opcionesInsumos, stockInsumos, solicitudesInsumos, enviarSolicitudInsumos, type OpcionesInsumos, type StockInsumos, type SolicitudInsumos } from './insumosEnfermeriaApi';
import './MedicamentosPaciente.css';

type Props = { cuenta: CuentaEmergencia; catalogo: ItemEmergencia[]; ocupado: boolean; almacenInicial?: number; guardar: (ruta: string, datos: object, mensaje: string) => Promise<boolean> };
const idInventario = (id: string | undefined) => Number((id || '').replace(/^item-/, ''));

export function MedicamentosPaciente({ cuenta, catalogo, ocupado, guardar, almacenInicial }: Props) {
  const [opciones, setOpciones] = useState<OpcionesInsumos>({ almacenes: [], catalogo: [] });
  const [almacen, setAlmacen] = useState('');
  const [stock, setStock] = useState<StockInsumos[]>([]);
  const [pedidos, setPedidos] = useState<SolicitudInsumos[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const [orden, setOrden] = useState<OrdenEmergencia | null>(null);
  const [itemId, setItemId] = useState('');
  const [buscar, setBuscar] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [enviando, setEnviando] = useState(false);
  const [errorSolicitud, setErrorSolicitud] = useState('');
  const [aviso, setAviso] = useState('');
  const dialogo = useRef<HTMLDialogElement>(null);
  const enCurso = useRef(false);
  const solicitudId = useRef(crypto.randomUUID());
  useEffect(() => {
    if (almacenInicial && !almacen && opciones.almacenes.some(a => a.id === almacenInicial)) setAlmacen(String(almacenInicial));
  }, [almacenInicial, almacen, opciones.almacenes]);
  useEffect(() => {
    let vigente = true;
    opcionesInsumos().then(datos => {
      if (!vigente) return;
      setOpciones(datos);
      setAlmacen(actual => datos.almacenes.some(a => String(a.id) === actual) ? actual : datos.almacenes.length === 1 ? String(datos.almacenes[0].id) : '');
      setError(''); setCargando(false);
    }).catch(() => { if (vigente) { setError('No se pudieron consultar los almacenes.'); setCargando(false); } });
    return () => { vigente = false; };
  }, [version]);
  useEffect(() => {
    if (!almacen) { setStock([]); return; }
    let vigente = true;
    const cargar = async () => {
      try {
        const [existencias, solicitudes] = await Promise.all([stockInsumos(Number(almacen)), solicitudesInsumos()]);
        if (vigente) { setStock(existencias.data); setPedidos(solicitudes.data); setError(''); setCargando(false); }
      } catch { if (vigente) { setError('No se pudo verificar la disponibilidad. Reintenta antes de administrar.'); setCargando(false); } }
    };
    setCargando(true); setStock([]); void cargar();
    const timer = window.setInterval(cargar, 5000);
    window.addEventListener('enfermeria:stock-actualizado', cargar);
    return () => { vigente = false; clearInterval(timer); window.removeEventListener('enfermeria:stock-actualizado', cargar); };
  }, [almacen, version]);
  useEffect(() => { if (orden) dialogo.current?.showModal(); }, [orden]);
  const pendiente = (id: number) => pedidos.some(p => p.almacen_destino_id === Number(almacen) && p.estado === 'pendiente' && p.detalles.some(d => d.item_id === id));
  const disponibilidad = (o: OrdenEmergencia) => {
    if (!almacen) return { disponible: !!opciones.almacenes.length, pendiente: !opciones.almacenes.length, mensaje: opciones.almacenes.length ? 'Selecciona el almacén al preparar la administración.' : 'No hay almacenes disponibles para solicitar el medicamento.' };
    if (cargando || error) return { disponible: false, pendiente: true, mensaje: cargando ? 'Verificando existencias…' : error };
    const id = idInventario(o.itemId);
    const existencia = stock.find(i => i.id === id && i.estado === 'ACTIVO' && i.estado_producto === 'ACTIVO');
    const disponible = Number(existencia?.cantidadVendible ?? existencia?.cantidad ?? 0) > 0;
    return { fechaVencimiento: existencia?.fechaVencimiento, disponible, pendiente: !disponible && pendiente(id), mensaje: disponible ? `Disponible: ${existencia!.cantidadVendible ?? existencia!.cantidad} ${existencia!.unidad}` : !id ? 'Medicamento sin vincular al catálogo. Identifica el ítem para solicitarlo.' : pendiente(id) ? 'Sin existencias. Ya tiene una solicitud pendiente de Farmacia.' : 'No cuentas con este medicamento en el almacén. Solicítalo a Farmacia.' };
  };
  return <section className="em-medicamentos-paciente">
    {error && <p role="alert">{error} <button type="button" onClick={() => setVersion(v => v + 1)}>Reintentar</button></p>}
    {aviso && <p role="status">{aviso}</p>}
    <OrdenesEmergencias {...{ cuenta, catalogo, ocupado, guardar }} inventarioAdministracion={{ almacenes: opciones.almacenes, almacenId: almacen, seleccionarAlmacen: setAlmacen }} enfermeria soloMedicamentos filtrarEstados disponibilidad={disponibilidad} solicitar={o => {
      const id = idInventario(o.itemId);
      setItemId(opciones.catalogo.some(i => i.id === id) ? String(id) : ''); setBuscar(''); setCantidad('1'); setErrorSolicitud(''); solicitudId.current = crypto.randomUUID(); setOrden(o);
    }} />
    <dialog ref={dialogo} className="em-medicamento-solicitud" aria-label="Solicitar medicamento a Farmacia" onCancel={e => { if (enCurso.current) e.preventDefault(); }} onClose={() => { if (!enCurso.current) setOrden(null); }}>
      {orden && <form onSubmit={async e => {
        e.preventDefault(); if (enCurso.current || !almacen || !itemId) return;
        enCurso.current = true; setEnviando(true); setErrorSolicitud('');
        try {
          await enviarSolicitudInsumos({ id: solicitudId.current, almacen_destino_id: Number(almacen), servicio: 'EMERGENCIAS', pacientes: [[cuenta.identidad?.nombres, cuenta.identidad?.apellidos].filter(Boolean).join(' ').trim() || 'PACIENTE SIN IDENTIFICAR'], detalles: [{ item_id: Number(itemId), cantidad: Number(cantidad) }], observacion: `MEDICAMENTO INDICADO: ${orden.titulo}. ORDEN: ${orden.id}. EMERGENCIA: ${cuenta.id}. CUBICULO: ${cuenta.cubiculo || 'SIN ASIGNAR'}` });
          setAviso('Solicitud enviada a Farmacia. Las existencias se actualizarán cuando sea dispensada.'); dialogo.current?.close(); setOrden(null); setVersion(v => v + 1);
        } catch (causa) { setErrorSolicitud(causa instanceof Error ? causa.message : 'No se pudo enviar la solicitud.'); }
        finally { enCurso.current = false; setEnviando(false); }
      }}>
        <h3>Solicitar medicamento a Farmacia</h3><p><strong>{orden.titulo}</strong></p>
        <label>Almacén de destino<select required value={almacen} disabled={enviando} onChange={e => { setAlmacen(e.target.value); setStock([]); setCargando(true); }}><option value="">Seleccionar almacén</option>{opciones.almacenes.map(a => <option key={a.id} value={a.id}>{a.sucursal} · {a.nombre}</option>)}</select></label>
        <label>Buscar en el catálogo<input value={buscar} onChange={e => setBuscar(e.target.value)} placeholder="Nombre o código" disabled={enviando} /></label>
        {buscar.trim().length >= 2 && opciones.catalogo.filter(i => `${i.nombre} ${i.codigo}`.toLocaleLowerCase().includes(buscar.trim().toLocaleLowerCase())).slice(0, 5).map(i => <button className={claseVencimiento(i.fechaVencimiento)} type="button" disabled={enviando} key={i.id} onClick={() => { setItemId(String(i.id)); setBuscar(''); }}>{i.nombre} · {i.codigo}<VencimientoMedicamento fecha={i.fechaVencimiento} /></button>)}
        <p>Ítem: {opciones.catalogo.find(i => String(i.id) === itemId)?.nombre || 'Busca y selecciona el medicamento.'}</p>
        <label>Cantidad a solicitar<input required type="number" min="0.001" max="100000" step="0.001" value={cantidad} disabled={enviando} onChange={e => setCantidad(e.target.value)} /></label>
        <small>La solicitud repone el almacén. No registra una administración ni un cargo al paciente.</small>
        {errorSolicitud && <p role="alert">{errorSolicitud}</p>}
        {almacen && pendiente(Number(itemId)) && <p role="status">Este medicamento ya tiene una solicitud pendiente para el almacén seleccionado.</p>}
        <footer><button type="button" disabled={enviando} onClick={() => dialogo.current?.close()}>Cancelar</button><button disabled={enviando || cargando || !!error || !itemId || !almacen || pendiente(Number(itemId))}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</button></footer>
      </form>}
    </dialog>
  </section>;
}
