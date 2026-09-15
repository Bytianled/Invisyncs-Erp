import { supabase } from '../lib/supabase'
import { registrarMovimiento } from './movimientos'

export async function agregarEstante(muebleId, numeroEstante) {
  const { data, error } = await supabase
    .from('estantes')
    .insert({ mueble_id: muebleId, numero_estante: numeroEstante })
    .select('*, producto:productos(id, codigo, nombre)')
    .single()
  if (error) throw error
  return data
}

export async function eliminarEstante(id) {
  const { error } = await supabase.from('estantes').delete().eq('id', id)
  if (error) throw error
}

// Asigna (o reemplaza) el producto de un estante.
export async function asignarProductoAEstante(id, { productoId, capacidadMaxima, stockMinimoAlerta }) {
  const { error } = await supabase
    .from('estantes')
    .update({
      producto_id: productoId,
      capacidad_maxima: capacidadMaxima,
      stock_minimo_alerta: stockMinimoAlerta,
      stock_logico_actual: 0,
    })
    .eq('id', id)
  if (error) {
    if (error.code === '23505') { // unique_violation
      throw new Error('Ese producto ya tiene un estante principal asignado en otro mueble. Quítalo de ahí primero.')
    }
    throw error
  }
}

export async function quitarProductoDeEstante(id) {
  const { error } = await supabase
    .from('estantes')
    .update({ producto_id: null, stock_logico_actual: 0 })
    .eq('id', id)
  if (error) throw error
}

// Mapa liviano producto_id -> stock en su estante principal. Lo usa
// Categorías para mostrar, por producto, cuánto stock hay en almacén vs.
// en estante sin tener que pedir un estante a la vez.
export async function listarEstantesConProducto() {
  const { data, error } = await supabase
    .from('estantes')
    .select('producto_id, stock_logico_actual')
    .not('producto_id', 'is', null)
  if (error) throw error
  return data
}

// La usa Facturas: dice si un producto vive en algún estante (su "estante
// principal"), o null si vive solo en el almacén.
export async function obtenerEstantePorProducto(productoId) {
  const { data, error } = await supabase
    .from('estantes')
    .select('*')
    .eq('producto_id', productoId)
    .maybeSingle()
  if (error) throw error
  return data
}

// Estantes con producto asignado cuyo stock lógico ya llegó a su mínimo de
// alerta (o menos) — usado en el Dashboard y en la lista de reposición.
export async function listarEstantesStockBajo() {
  const { data, error } = await supabase
    .from('estantes')
    .select('*, mueble:muebles(identificador), producto:productos(codigo, nombre)')
    .not('producto_id', 'is', null)
  if (error) throw error
  return data.filter((e) => e.stock_logico_actual <= e.stock_minimo_alerta)
}

export async function listarHistorialPorMueble(muebleId) {
  const { data, error } = await supabase
    .from('movimientos_estante')
    .select('*, estante:estantes!inner(mueble_id, numero_estante, producto:productos(codigo, nombre)), usuario:profiles(nombre)')
    .eq('estante.mueble_id', muebleId)
    .order('fecha', { ascending: false })
    .limit(30)
  if (error) throw error
  return data
}

// Registra un movimiento sobre el stock lógico de un estante.
// 'reposicion' y 'devolucion' SUMAN (llega del almacén / vuelve por una
// anulación) — 'venta' RESTA (se lo lleva un cliente).
// `costoUnitario` solo importa para 'venta'/'devolucion' — el Kardex las
// usa para valorizar el movimiento; una 'reposicion' es un traspaso
// interno (no cambia cuánto posee el negocio) y no lleva costo.
async function registrarMovimientoEstante(estante, tipo, cantidad, usuarioId, costoUnitario) {
  const delta = tipo === 'venta' ? -cantidad : cantidad
  const nuevoStock = estante.stock_logico_actual + delta

  if (nuevoStock < 0) {
    throw new Error(
      `No hay suficiente stock en el estante (disponible: ${estante.stock_logico_actual}). Hay que reponer primero.`
    )
  }

  const { error: errorEstante } = await supabase
    .from('estantes')
    .update({ stock_logico_actual: nuevoStock })
    .eq('id', estante.id)
  if (errorEstante) throw errorEstante

  const { error: errorBitacora } = await supabase
    .from('movimientos_estante')
    .insert({ estante_id: estante.id, tipo, cantidad, usuario_id: usuarioId, costo_unitario: costoUnitario ?? null })
  if (errorBitacora) throw errorBitacora
}

// Traspasa `cantidad` unidades del almacén general hacia el estante:
// 1) valida que el almacén tenga suficiente stock
// 2) descuenta el almacén general (reutilizando el mecanismo de Movimientos)
// 3) aumenta el stock lógico del estante + deja registro en la bitácora
export async function registrarReposicionEstante(estante, cantidad, usuarioId) {
  const { data: producto, error: errorProducto } = await supabase
    .from('productos')
    .select('id, stock_actual')
    .eq('id', estante.producto_id)
    .single()
  if (errorProducto) throw errorProducto

  if (cantidad > producto.stock_actual) {
    throw new Error(`No hay suficiente stock en el almacén general (disponible: ${producto.stock_actual}).`)
  }

  await registrarMovimiento({
    producto_id: producto.id, tipo: 'salida', cantidad,
    motivo: 'Reposición a estantería', usuario_id: usuarioId,
  })
  await registrarMovimientoEstante(estante, 'reposicion', cantidad, usuarioId)
}

// La usa Facturas: descuenta `cantidad` del estante donde vive el producto
// (no del almacén — el cliente se lo lleva del mueble, no de la bodega).
export async function registrarVentaDesdeEstante(estante, cantidad, usuarioId, costoUnitario) {
  await registrarMovimientoEstante(estante, 'venta', cantidad, usuarioId, costoUnitario)
}

// La usa Facturas al anular una venta: repone `cantidad` de vuelta al
// estante SIN tocar el almacén (a diferencia de una reposición real, esto
// no es mercancía nueva saliendo de bodega — es la misma que ya había
// salido y el cliente devolvió).
export async function registrarDevolucionEstante(estante, cantidad, usuarioId, costoUnitario) {
  await registrarMovimientoEstante(estante, 'devolucion', cantidad, usuarioId, costoUnitario)
}
