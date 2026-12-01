import { supabase } from './lib/supabase'

// Llamar esto al principio de CUALQUIER página que requiera estar
// logueado (dashboard, productos, categorias...). Si no hay sesión,
// manda de vuelta al login. Si sí hay, devuelve el usuario.
//
// Es el equivalente directo de requireLogin() en includes/auth.php.
export async function requireSession() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) {
    const destino = window.location.pathname + window.location.search
    window.location.href = destino && destino !== '/index.html'
      ? `/index.html?next=${encodeURIComponent(destino)}`
      : '/index.html'
    // La página ya está navegando hacia el login; devolvemos una
    // promesa que nunca se resuelve para que el resto del script
    // (que asume que sí hay usuario) simplemente no siga corriendo.
    return new Promise(() => {})
  }
  return session.user
}

export async function signIn(email, password) {
  return supabase.auth.signInWithPassword({ email, password })
}

export async function signOut() {
  await supabase.auth.signOut()
  window.location.href = '/index.html'
}
