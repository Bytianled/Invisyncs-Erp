import { supabase } from './lib/supabase'
import { homeParaRol, rutaPermitidaParaRol } from './lib/roles'

let perfilActual = null

export function obtenerPerfilActual() {
  return perfilActual
}

export async function obtenerPerfilUsuario(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nombre, rol, activo')
    .eq('id', userId)
    .single()
  if (error || !data || !data.activo) return null
  return data
}

// Llamar esto al principio de CUALQUIER página que requiera estar
// logueado (dashboard, productos, categorias...). Si no hay sesión,
// manda de vuelta al login. Si sí hay, valida que su rol tenga acceso
// a esta ruta y devuelve el usuario enriquecido con `rol` y `nombre`.
export async function requireSession() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) {
    const destino = window.location.pathname + window.location.search
    window.location.href = destino && destino !== '/index.html'
      ? `/index.html?next=${encodeURIComponent(destino)}`
      : '/index.html'
    return new Promise(() => {})
  }

  const perfil = await obtenerPerfilUsuario(session.user.id)
  if (!perfil) {
    await supabase.auth.signOut()
    window.location.href = '/index.html'
    return new Promise(() => {})
  }

  perfilActual = perfil

  if (!rutaPermitidaParaRol(perfil.rol, window.location.pathname)) {
    window.location.replace(homeParaRol(perfil.rol))
    return new Promise(() => {})
  }

  return { ...session.user, rol: perfil.rol, nombre: perfil.nombre }
}

export async function signIn(email, password) {
  return supabase.auth.signInWithPassword({ email, password })
}

export async function signOut() {
  await supabase.auth.signOut()
  window.location.href = '/index.html'
}
