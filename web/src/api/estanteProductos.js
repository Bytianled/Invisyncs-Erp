import { supabase } from '../lib/supabase'

export async function listarAsignaciones() {
  const { data, error } = await supabase
    .from('estante_productos')
    .select('*, estante:estantes(nombre), producto:productos(codigo, nombre)')
    .order('id')
  if (error) throw error
  return data
}

export async function listarAsignacionesPorEstante(estanteId) {
  const { data, error } = await supabase
    .from('estante_productos')
    .select('*, producto:productos(codigo, nombre)')
    .eq('estante_id', estanteId)
    .order('id')
  if (error) throw error
  return data
}

// Asignaciones cuyo stock lógico ya llegó a su mínimo de alerta (o menos) —
// la lista que necesita el reponedor para saber qué buscar y dónde ponerlo.
export async function listarEstantesStockBajo() {
  const { data, error } = await supabase
    .from('estante_productos')
    .select('*, estante:estantes(nombre, ubicacion), producto:productos(codigo, nombre)')
  if (error) throw error
  return data.filter((a) => a.stock_logico_actual <= a.stock_minimo_alerta)
}

// Devuelve la asignación de estante de un producto, o null si ese
// producto no está puesto en ninguna estantería (vive solo en almacén).
export async function obtenerAsignacionPorProducto(productoId) {
  const { data, error } = await supabase
    .from('estante_productos')
    .select('*')
    .eq('producto_id', productoId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function crearAsignacion(asignacion) {
  const { error } = await supabase.from('estante_productos').insert(asignacion)
  if (error) {
    if (error.code === '23505') { // código de Postgres para "unique_violation"
      throw new Error('Este producto ya tiene un estante principal asignado. Edítalo en vez de crear uno nuevo.')
    }
    throw error
  }
}

export async function actualizarAsignacion(id, cambios) {
  const { error } = await supabase.from('estante_productos').update(cambios).eq('id', id)
  if (error) throw error
}

export async function eliminarAsignacion(id) {
  const { error } = await supabase.from('estante_productos').delete().eq('id', id)
  if (error) throw error
}
