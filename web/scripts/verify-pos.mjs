// Prueba de integración real: no altera ventas, productos ni inventario.
import { createClient } from '@supabase/supabase-js'
const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const roles = [
  ['admin', process.env.POS_ADMIN_PIN],
  ['inventario', process.env.POS_ALMACEN_PIN],
  ['ventas', process.env.POS_CAJERO_PIN],
]
if (!url || !key || roles.some(([, pin]) => !/^[0-9]{4}$/.test(pin || ''))) throw new Error('Falta configuración local para verificar POS.')
async function login(role, pin) {
  return fetch(`${url}/functions/v1/pos-login`, {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json', Origin: 'http://localhost:5173' },
    body: JSON.stringify({ role, pin }), signal: AbortSignal.timeout(30000),
  })
}
for (const [role, pin] of roles) {
  const invalid = await login(role, pin === '0000' ? '0001' : '0000')
  if (invalid.status !== 401) throw new Error(`${role}: un PIN incorrecto devolvió HTTP ${invalid.status}.`)
  const response = await login(role, pin)
  if (!response.ok) throw new Error(`${role}: el acceso devolvió HTTP ${response.status}.`)
  if (response.headers.get('Access-Control-Allow-Origin') !== '*') throw new Error('Falta autorización CORS para el frontend.')
  const session = await response.json()
  if (!session.access_token || !session.refresh_token) throw new Error(`${role}: no se emitió una sesión.`)
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  const { data, error } = await client.auth.setSession(session)
  if (error || !data.user) throw new Error(`${role}: sesión no válida.`)
  try {
    const { data: profile, error: profileError } = await client.from('profiles').select('rol,activo').eq('id', data.user.id).single()
    if (profileError || profile?.rol !== role || !profile?.activo) throw new Error(`${role}: perfil incorrecto.`)
    for (const table of ['productos', 'facturas', 'factura_detalle', 'estantes', 'movimientos_inventario', 'clientes', 'ordenes_compra', 'cuentas_por_pagar']) {
      const { error } = await client.from(table).select('id').limit(1)
      if (error) throw new Error(`${role}: no pudo consultar ${table}.`)
    }
    const { error: refreshError } = await client.auth.refreshSession()
    if (refreshError) throw new Error(`${role}: no pudo renovar su sesión.`)
    console.log(`${role}: PIN incorrecto rechazado; sesión, perfil, datos del dashboard y renovación correctos.`)
  } finally {
    const { error } = await client.auth.signOut({ scope: 'local' })
    if (error) throw new Error(`${role}: no pudo cerrar su sesión de prueba.`)
  }
}
