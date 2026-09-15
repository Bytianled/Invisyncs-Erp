import { supabase } from '../lib/supabase'
import { registrarMovimiento } from './movimientos'
import { crearCuentaPorCobrar } from './cuentasPorCobrar'
import { obtenerAsignacionPorProducto } from './estanteProductos'
import { registrarVentaDesdeEstante } from './movimientosEstante'

export async function listarFacturas() {
  const { data, error } = await supabase
    .from('facturas')
    .select('*, cliente:clientes(nombre)')
    .order('fecha', { ascending: false })
  if (error) throw error
  return data
}

export async function obtenerFactura(id) {
  const { data, error } = await supabase
    .from('facturas')
    .select('*, cliente:clientes(nombre, documento)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

export async function listarDetalleFactura(facturaId) {
  const { data, error } = await supabase
    .from('factura_detalle')
    .select('*, producto:productos(codigo, nombre)')
    .eq('factura_id', facturaId)
  if (error) throw error
  return data
}

async function siguienteNumeroFactura() {
  const { count, error } = await supabase.from('facturas').select('*', { count: 'exact', head: true })
  if (error) throw error
  return 'FAC-' + String(count + 1).padStart(6, '0')
}

// items: [{ producto_id, cantidad, precio_unitario }, ...]
export async function crearFactura(clienteId, items, usuarioId, impuestoPorcentaje = 0) {
  const subtotal = items.reduce((suma, i) => suma + i.cantidad * i.precio_unitario, 0)
  const impuesto = Math.round(subtotal * (impuestoPorcentaje / 100) * 100) / 100
  const total = subtotal + impuesto
  const numero = await siguienteNumeroFactura()

  const { data: factura, error: errorFactura } = await supabase
    .from('facturas')
    .insert({
      numero_factura: numero, cliente_id: clienteId, usuario_id: usuarioId,
      subtotal, impuesto, total, estado: 'pendiente',
    })
    .select()
    .single()
  if (errorFactura) throw errorFactura

  for (const item of items) {
    const lineaSubtotal = item.cantidad * item.precio_unitario
    const { error: errorDetalle } = await supabase.from('factura_detalle').insert({
      factura_id: factura.id, producto_id: item.producto_id,
      cantidad: item.cantidad, precio_unitario: item.precio_unitario, subtotal: lineaSubtotal,
    })
    if (errorDetalle) throw errorDetalle

    // El cliente se lleva el producto del estante donde está exhibido, no
    // directamente del almacén — así que si el producto tiene un estante
    // principal asignado, descontamos ahí. Solo si NO tiene estante (ej.
    // ventas al por mayor que salen directo de bodega) tocamos el almacén.
    const asignacion = await obtenerAsignacionPorProducto(item.producto_id)
    if (asignacion) {
      await registrarVentaDesdeEstante(asignacion, item.cantidad, usuarioId)
    } else {
      await registrarMovimiento({
        producto_id: item.producto_id, tipo: 'salida', cantidad: item.cantidad,
        motivo: 'Venta ' + numero, usuario_id: usuarioId,
      })
    }
  }

  const cuentaPorCobrarId = await crearCuentaPorCobrar(factura.id, total)

  return { id: factura.id, cuentaPorCobrarId }
}

export async function anularFactura(id) {
  const { error } = await supabase.from('facturas').update({ estado: 'anulada' }).eq('id', id)
  if (error) throw error
}
