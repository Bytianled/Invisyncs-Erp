import { supabase } from '../lib/supabase'
import { registrarMovimiento } from './movimientos'
import { obtenerEstantePorProducto, registrarVentaDesdeEstante, registrarDevolucionEstante } from './estantes'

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
    .select('*, cliente:clientes(nombre, documento, tipo_documento, es_generico)')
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
//
// Negocio: minimarket de caja única, pago inmediato (efectivo o Yape
// validado en el modal de cobro antes de emitir el comprobante). No se
// otorga crédito a clientes, así que la factura nace directamente PAGADA
// — nunca "pendiente". Solo una anulación posterior (devolución) la cambia.
export async function crearFactura(clienteId, items, usuarioId, impuestoPorcentaje = 0) {
  const subtotal = items.reduce((suma, i) => suma + i.cantidad * i.precio_unitario, 0)
  const impuesto = Math.round(subtotal * (impuestoPorcentaje / 100) * 100) / 100
  const total = subtotal + impuesto
  const numero = await siguienteNumeroFactura()

  const { data: factura, error: errorFactura } = await supabase
    .from('facturas')
    .insert({
      numero_factura: numero, cliente_id: clienteId, usuario_id: usuarioId,
      subtotal, impuesto, total, estado: 'pagada',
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

    // Para el Kardex: el costo de esta salida es el promedio ponderado
    // VIGENTE del producto (con Promedio Ponderado, el costo no cambia al
    // vender — solo cambia cuando entra mercancía nueva).
    const { data: producto, error: errorProducto } = await supabase
      .from('productos').select('precio_compra').eq('id', item.producto_id).single()
    if (errorProducto) throw errorProducto
    const costoUnitario = Number(producto.precio_compra) || 0

    // El cliente se lleva el producto del estante del mueble donde está
    // exhibido, no directamente del almacén — así que si el producto tiene
    // un estante principal asignado, descontamos ahí. Solo si NO tiene
    // estante (ej. ventas al por mayor que salen directo de bodega) tocamos el almacén.
    const estante = await obtenerEstantePorProducto(item.producto_id)
    if (estante) {
      await registrarVentaDesdeEstante(estante, item.cantidad, usuarioId, costoUnitario)
    } else {
      await registrarMovimiento({
        producto_id: item.producto_id, tipo: 'salida', cantidad: item.cantidad,
        motivo: 'Venta ' + numero, usuario_id: usuarioId, costo_unitario: costoUnitario,
      })
    }
  }

  return { id: factura.id }
}

// Anular una venta no es solo cambiarle el estado: hay que devolver el
// stock que la venta descontó, al mismo lugar de donde salió (estante o
// almacén — igual que crearFactura decide dónde descontar, esto decide
// dónde devolver).
export async function anularFactura(id, usuarioId) {
  const factura = await obtenerFactura(id)
  if (factura.estado === 'anulada') {
    throw new Error('Esta factura ya está anulada.')
  }

  const items = await listarDetalleFactura(id)
  for (const item of items) {
    // El costo de la devolución es el promedio ponderado vigente AHORA —
    // si hubo compras entre la venta y la anulación, puede diferir del
    // costo con el que se descontó originalmente (simplificación
    // razonable: una anulación no es una compra nueva, así que tampoco
    // recalcula el promedio, solo se valoriza con el que ya existe).
    const { data: producto, error: errorProducto } = await supabase
      .from('productos').select('precio_compra').eq('id', item.producto_id).single()
    if (errorProducto) throw errorProducto
    const costoUnitario = Number(producto.precio_compra) || 0

    const estante = await obtenerEstantePorProducto(item.producto_id)
    if (estante) {
      await registrarDevolucionEstante(estante, item.cantidad, usuarioId, costoUnitario)
    } else {
      await registrarMovimiento({
        producto_id: item.producto_id, tipo: 'entrada', cantidad: item.cantidad,
        motivo: 'Anulación de factura ' + factura.numero_factura, usuario_id: usuarioId, costo_unitario: costoUnitario,
      })
    }
  }

  const { error } = await supabase.from('facturas').update({ estado: 'anulada' }).eq('id', id)
  if (error) throw error
}
