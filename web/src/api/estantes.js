import { supabase } from '../lib/supabase'

export async function listarEstantes() {
  const { data, error } = await supabase.from('estantes').select('*').order('nombre')
  if (error) throw error
  return data
}

export async function obtenerEstante(id) {
  const { data, error } = await supabase.from('estantes').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

export async function crearEstante(estante) {
  const { error } = await supabase.from('estantes').insert(estante)
  if (error) throw error
}

export async function actualizarEstante(id, cambios) {
  const { error } = await supabase.from('estantes').update(cambios).eq('id', id)
  if (error) throw error
}

export async function cambiarEstadoEstante(id, activo) {
  const { error } = await supabase.from('estantes').update({ activo }).eq('id', id)
  if (error) throw error
}

export async function eliminarEstante(id) {
  const { error } = await supabase.from('estantes').delete().eq('id', id)
  if (error) throw error
}
