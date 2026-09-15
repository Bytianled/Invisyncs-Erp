import { supabase } from '../lib/supabase'
import { registrarMovimiento } from './movimientos'
import { obtenerEstantePorProducto } from './estantes'

// El "select" de abajo pide los campos del producto Y, de paso, el
// nombre de su categoría relacionada (es un JOIN, como en SQL, pero
// escrito con la sintaxis de Supabase).
export async function listarProductos(soloActivos = false) {
  let consulta = supabase.from('productos').select('*, categoria:categorias(nombre)').order('nombre')
  if (soloActivos) consulta = consulta.eq('activo', true)

  const { data, error } = await consulta
  if (error) throw error
  return data
}

export async function crearProducto(producto) {
  const { data, error } = await supabase.from('productos').insert(producto).select().single()
  if (error) throw error
  return data
}

export async function actualizarProducto(id, cambios) {
  const { error } = await supabase.from('productos').update(cambios).eq('id', id)
  if (error) throw error
}

// Busca un producto por su código exacto (el mismo campo que funcionará
// como código de barras cuando la app móvil escanee). Devuelve null si
// no existe — lo usamos para la pantalla de asignación a estantes.
export async function buscarProductoPorCodigo(codigo) {
  const { data, error } = await supabase
    .from('productos')
    .select('*, categoria:categorias(nombre)')
    .eq('codigo', codigo)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function listarStockBajo() {
  const productos = await listarProductos(true)
  return productos.filter((p) => p.stock_actual <= p.stock_minimo)
}

export async function cambiarEstadoProducto(id, activo) {
  const { error } = await supabase.from('productos').update({ activo }).eq('id', id)
  if (error) throw error
}

// La usa Recepción de Mercancía: registra la entrada de stock Y recalcula
// el costo promedio ponderado del producto con el costo real de ESTA
// compra (que puede ser distinto al de compras anteriores).
//
// Fórmula: nuevoPromedio = (stockTotal * costoActual + cantidad * costoRecibido) / (stockTotal + cantidad)
// `stockTotal` es almacén + estante — el promedio es del producto en su
// conjunto, sin importar en qué mueble termine viviendo el estante.
export async function recibirStock(productoId, cantidad, costoUnitario, usuarioId, fechaVencimiento) {
  const { data: producto, error: errorProducto } = await supabase
    .from('productos')
    .select('precio_compra, stock_actual')
    .eq('id', productoId)
    .single()
  if (errorProducto) throw errorProducto

  const estante = await obtenerEstantePorProducto(productoId)
  const stockTotalActual = producto.stock_actual + (estante?.stock_logico_actual ?? 0)

  const costoActual = Number(producto.precio_compra) || 0
  const nuevoPromedio = Math.round(
    ((stockTotalActual * costoActual + cantidad * costoUnitario) / (stockTotalActual + cantidad)) * 100
  ) / 100

  const { error: errorCosto } = await supabase
    .from('productos')
    .update({ precio_compra: nuevoPromedio })
    .eq('id', productoId)
  if (errorCosto) throw errorCosto

  await registrarMovimiento({
    producto_id: productoId, tipo: 'entrada', cantidad,
    motivo: 'Recepción de mercancía', usuario_id: usuarioId,
    fecha_vencimiento: fechaVencimiento, costo_unitario: costoUnitario,
  })
}
