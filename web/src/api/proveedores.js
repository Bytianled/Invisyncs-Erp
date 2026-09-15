import { supabase } from '../lib/supabase'

export async function listarProveedores() {
  const { data, error } = await supabase.from('proveedores').select('*').order('nombre')
  if (error) throw error
  return data
}

export async function crearProveedor(proveedor) {
  const { error } = await supabase.from('proveedores').insert(proveedor)
  if (error) throw error
}

export async function actualizarProveedor(id, cambios) {
  const { error } = await supabase.from('proveedores').update(cambios).eq('id', id)
  if (error) throw error
}

export async function eliminarProveedor(id) {
  const { error } = await supabase.from('proveedores').delete().eq('id', id)
  if (error) throw error
}
