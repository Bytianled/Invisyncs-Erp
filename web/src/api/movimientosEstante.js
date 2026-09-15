import { supabase } from '../lib/supabase'
import { registrarMovimiento } from './movimientos'

export async function listarHistorialPorEstante(estanteId) {
  const { data, error } = await supabase
    .from('movimientos_estante')
    .select('*, estante_producto:estante_productos(producto:productos(codigo, nombre)), usuario:profiles(nombre)')
    .eq('estante_producto.estante_id', estanteId)
    .order('fecha', { ascending: false })
  if (error) throw error
  // El filtro sobre una tabla relacionada a veces devuelve filas con la
  // relación en null cuando no calza — las descartamos aquí, en JS.
  return data.filter((m) => m.estante_producto !== null)
}

// Registra un movimiento sobre el stock lógico de un estante.
// 'reposicion' SUMA (llega del almacén) — 'venta' RESTA (se lo lleva un cliente).
async function registrarMovimientoEstante(estanteProducto, tipo, cantidad, usuarioId) {
  const delta = tipo === 'reposicion' ? cantidad : -cantidad
  const nuevoStock = estanteProducto.stock_logico_actual + delta

  if (nuevoStock < 0) {
    throw new Error(
      `No hay suficiente stock en el estante (disponible: ${estanteProducto.stock_logico_actual}). Hay que reponer primero.`
    )
  }

  const { error: errorEstante } = await supabase
    .from('estante_productos')
    .update({ stock_logico_actual: nuevoStock })
    .eq('id', estanteProducto.id)
  if (errorEstante) throw errorEstante

  const { error: errorBitacora } = await supabase
    .from('movimientos_estante')
    .insert({ estante_producto_id: estanteProducto.id, tipo, cantidad, usuario_id: usuarioId })
  if (errorBitacora) throw errorBitacora
}

// Traspasa `cantidad` unidades del almacén general hacia el estante:
// 1) valida que el almacén tenga suficiente stock
// 2) descuenta el almacén general (reutilizando el mismo mecanismo de Movimientos)
// 3) aumenta el stock lógico del estante + deja registro en la bitácora
export async function registrarReposicion(estanteProducto, cantidad, usuarioId) {
  const { data: producto, error: errorProducto } = await supabase
    .from('productos')
    .select('id, stock_actual')
    .eq('id', estanteProducto.producto_id)
    .single()
  if (errorProducto) throw errorProducto

  if (cantidad > producto.stock_actual) {
    throw new Error(`No hay suficiente stock en el almacén general (disponible: ${producto.stock_actual}).`)
  }

  await registrarMovimiento({
    producto_id: producto.id,
    tipo: 'salida',
    cantidad,
    motivo: 'Reposición a estantería',
    usuario_id: usuarioId,
  })

  await registrarMovimientoEstante(estanteProducto, 'reposicion', cantidad, usuarioId)
}

// La usa Facturas: descuenta `cantidad` del estante donde vive el producto
// (no del almacén — el cliente se lo lleva del estante, no de la bodega).
export async function registrarVentaDesdeEstante(estanteProducto, cantidad, usuarioId) {
  await registrarMovimientoEstante(estanteProducto, 'venta', cantidad, usuarioId)
}
