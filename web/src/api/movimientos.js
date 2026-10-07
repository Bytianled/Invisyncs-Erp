import { supabase } from '../lib/supabase'

export async function listarMovimientos() {
  const { data, error } = await supabase
    .from('movimientos_inventario')
    .select('*, producto:productos(codigo, nombre), usuario:profiles(nombre)')
    .order('fecha', { ascending: false })
    .limit(200)
  if (error) throw error
  return data
}

// Historial de entradas por Recepción de Mercancía (las más recientes primero).
export async function listarRecepciones(limite = 30) {
  const { data, error } = await supabase
    .from('movimientos_inventario')
    .select('fecha, cantidad, costo_unitario, fecha_vencimiento, producto:productos(codigo, nombre), usuario:profiles(nombre)')
    .eq('tipo', 'entrada')
    .eq('motivo', 'Recepción de mercancía')
    .order('fecha', { ascending: false })
    .limit(limite)
  if (error) throw error
  return data
}

export async function registrarMovimiento({ producto_id, tipo, cantidad, motivo, usuario_id, fecha_vencimiento, costo_unitario }) {
  const { error: errorInsert } = await supabase
    .from('movimientos_inventario')
    .insert({
      producto_id, tipo, cantidad, motivo, usuario_id,
      fecha_vencimiento: fecha_vencimiento || null,
      costo_unitario: costo_unitario ?? null,
    })
  if (errorInsert) throw errorInsert

  // entrada suma, salida resta, ajuste ya viene con el signo correcto
  // (positivo = aumentar, negativo = disminuir) desde quien llama esto.
  const delta = tipo === 'entrada' ? Math.abs(cantidad) : tipo === 'salida' ? -Math.abs(cantidad) : cantidad

  const { data: producto, error: errorGet } = await supabase
    .from('productos')
    .select('stock_actual')
    .eq('id', producto_id)
    .single()
  if (errorGet) throw errorGet

  const { error: errorUpdate } = await supabase
    .from('productos')
    .update({ stock_actual: producto.stock_actual + delta })
    .eq('id', producto_id)
  if (errorUpdate) throw errorUpdate
}
