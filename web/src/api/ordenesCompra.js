import { supabase } from '../lib/supabase'
import { registrarMovimiento } from './movimientos'
import { crearCuentaPorPagar } from './cuentasPorPagar'

export async function listarOrdenes() {
  const { data, error } = await supabase
    .from('ordenes_compra')
    .select('*, proveedor:proveedores(nombre)')
    .order('fecha', { ascending: false })
  if (error) throw error
  return data
}

export async function obtenerOrden(id) {
  const { data, error } = await supabase
    .from('ordenes_compra')
    .select('*, proveedor:proveedores(nombre)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function listarDetalleOrden(ordenId) {
  const { data, error } = await supabase
    .from('orden_compra_detalle')
    .select('*, producto:productos(codigo, nombre)')
    .eq('orden_id', ordenId)
  if (error) throw error
  return data
}

async function siguienteNumeroOrden() {
  const { count, error } = await supabase.from('ordenes_compra').select('*', { count: 'exact', head: true })
  if (error) throw error
  return 'OC-' + String(count + 1).padStart(6, '0')
}

// items: [{ producto_id, cantidad, precio_unitario }, ...]
export async function crearOrden(proveedorId, items, usuarioId) {
  const subtotal = items.reduce((suma, i) => suma + i.cantidad * i.precio_unitario, 0)
  const numero = await siguienteNumeroOrden()

  const { data: orden, error: errorOrden } = await supabase
    .from('ordenes_compra')
    .insert({
      numero_orden: numero, proveedor_id: proveedorId, usuario_id: usuarioId,
      subtotal, impuesto: 0, total: subtotal, estado: 'pendiente',
    })
    .select()
    .single()
  if (errorOrden) throw errorOrden

  for (const item of items) {
    const lineaSubtotal = item.cantidad * item.precio_unitario
    const { error: errorDetalle } = await supabase.from('orden_compra_detalle').insert({
      orden_id: orden.id, producto_id: item.producto_id,
      cantidad: item.cantidad, precio_unitario: item.precio_unitario, subtotal: lineaSubtotal,
    })
    if (errorDetalle) throw errorDetalle
  }

  return orden.id
}

export async function recibirOrden(id, usuarioId) {
  const orden = await obtenerOrden(id)
  if (orden.estado !== 'pendiente') throw new Error('La orden no está pendiente de recepción.')

  const items = await listarDetalleOrden(id)
  for (const item of items) {
    await registrarMovimiento({
      producto_id: item.producto_id, tipo: 'entrada', cantidad: item.cantidad,
      motivo: 'Compra ' + orden.numero_orden, usuario_id: usuarioId,
    })
  }

  const { error } = await supabase.from('ordenes_compra').update({ estado: 'recibida' }).eq('id', id)
  if (error) throw error

  await crearCuentaPorPagar(id, orden.total)
}

export async function anularOrden(id) {
  const { error } = await supabase
    .from('ordenes_compra')
    .update({ estado: 'anulada' })
    .eq('id', id)
    .eq('estado', 'pendiente')
  if (error) throw error
}
