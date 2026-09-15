import { supabase } from '../lib/supabase'

// Eager loading: una sola petición trae cada mueble con TODOS sus estantes
// y el producto de cada estante — el mapa y el panel lateral se pintan sin
// pedir nada más al abrir un mueble.
const SELECT_CON_ESTANTES = '*, estantes(*, producto:productos(id, codigo, nombre))'

export async function listarMuebles() {
  const { data, error } = await supabase.from('muebles').select(SELECT_CON_ESTANTES).order('id')
  if (error) throw error
  data.forEach((m) => m.estantes.sort((a, b) => a.numero_estante - b.numero_estante))
  return data
}

export async function crearMueble({ tipo, identificador, posicion_x, posicion_y, estantesIniciales = 6 }) {
  const { data: mueble, error } = await supabase
    .from('muebles')
    .insert({ tipo, identificador, posicion_x, posicion_y })
    .select()
    .single()
  if (error) throw error

  const estantes = Array.from({ length: estantesIniciales }, (_, i) => ({
    mueble_id: mueble.id,
    numero_estante: i + 1,
  }))
  const { error: errorEstantes } = await supabase.from('estantes').insert(estantes)
  if (errorEstantes) throw errorEstantes

  return mueble
}

export async function actualizarPosicionMueble(id, posicionX, posicionY) {
  const { error } = await supabase
    .from('muebles')
    .update({ posicion_x: posicionX, posicion_y: posicionY })
    .eq('id', id)
  if (error) throw error
}

export async function actualizarMueble(id, cambios) {
  const { error } = await supabase.from('muebles').update(cambios).eq('id', id)
  if (error) throw error
}

export async function eliminarMueble(id) {
  const { error } = await supabase.from('muebles').delete().eq('id', id)
  if (error) throw error
}
