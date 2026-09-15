import { supabase } from '../lib/supabase'

export async function listarCategorias() {
  const { data, error } = await supabase.from('categorias').select('*').order('nombre')
  if (error) throw error
  return data
}

export async function crearCategoria(nombre) {
  const { error } = await supabase.from('categorias').insert({ nombre })
  if (error) throw error
}
