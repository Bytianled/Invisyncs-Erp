import { supabase } from '../lib/supabase'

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
