import { supabase } from '../lib/supabase'

export async function listarClientes() {
  const { data, error } = await supabase.from('clientes').select('*').order('nombre')
  if (error) throw error
  return data
}

export async function obtenerClienteGenerico() {
  const { data, error } = await supabase.from('clientes').select('*').eq('es_generico', true).single()
  if (error) throw error
  return data
}

// Búsqueda simple para el modal de "cambiar cliente" del POS — coincide
// por nombre o por documento, sin importar mayúsculas.
export async function buscarClientes(texto) {
  const { data, error } = await supabase
    .from('clientes')
    .select('*')
    .eq('es_generico', false)
    .or(`nombre.ilike.%${texto}%,documento.ilike.%${texto}%`)
    .order('nombre')
    .limit(10)
  if (error) throw error
  return data
}

export async function crearCliente(cliente) {
  const { error } = await supabase.from('clientes').insert(cliente)
  if (error) throw error
}

export async function actualizarCliente(id, cambios) {
  const { error } = await supabase.from('clientes').update(cambios).eq('id', id)
  if (error) throw error
}

export async function eliminarCliente(id) {
  const { error } = await supabase.from('clientes').delete().eq('id', id)
  if (error) throw error
}
