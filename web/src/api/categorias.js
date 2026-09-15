import { supabase } from '../lib/supabase'

export async function listarCategorias() {
  const { data, error } = await supabase.from('categorias').select('*').order('nombre')
  if (error) throw error
  return data
}

export async function crearCategoria({ nombre, color }) {
  const { data, error } = await supabase.from('categorias').insert({ nombre, color }).select().single()
  if (error) throw error
  return data
}

export async function actualizarCategoria(id, cambios) {
  const { error } = await supabase.from('categorias').update(cambios).eq('id', id)
  if (error) throw error
}
