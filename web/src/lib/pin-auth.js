export async function signInWithPin(role, pin) {
  if (!['admin', 'inventario', 'ventas'].includes(role) || !/^[0-9]{4}$/.test(pin)) {
    throw new Error('Selecciona un rol e introduce un PIN de cuatro dígitos.')
  }
  const { supabase } = await import('./supabase')
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  let response
  try {
    response = await fetch(`${url}/functions/v1/pos-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key },
      body: JSON.stringify({ role, pin }),
      signal: AbortSignal.timeout(20000),
      cache: 'no-store',
    })
  } catch {
    throw new Error('No se pudo contactar al servicio de PIN. Puede estar pendiente de activación o haber un problema de conexión. Contacta al administrador.')
  }
  const result = await response.json().catch(() => ({}))
  if (response.status === 429) {
    const minutes = Math.max(1, Math.ceil((Number(result.retry_after) || 900) / 60))
    throw new Error(`Demasiados intentos. Espera ${minutes} min antes de volver a ingresar con este rol.`)
  }
  if (response.status === 401) throw new Error('El PIN no es correcto para el rol seleccionado.')
  if (!response.ok || !result.access_token || !result.refresh_token) {
    throw new Error('El acceso por PIN no está disponible. Contacta al administrador para comprobar su activación.')
  }
  const { error } = await supabase.auth.setSession({ access_token: result.access_token, refresh_token: result.refresh_token })
  if (error) throw new Error('No se pudo iniciar la sesión. Inténtalo de nuevo.')
}
