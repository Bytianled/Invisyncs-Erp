// Ejecutar únicamente en la terminal del administrador, nunca desde el frontend.
import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'

const url = process.env.POS_SUPABASE_URL
const secret = process.env.POS_SERVICE_ROLE_KEY
const roles = [
  ['admin', 'Administrador', process.env.POS_ADMIN_PIN],
  ['inventario', 'Almacén', process.env.POS_ALMACEN_PIN],
  ['ventas', 'Cajero', process.env.POS_CAJERO_PIN],
]
if (!url || !secret || roles.some(([, , pin]) => !/^[0-9]{4}$/.test(pin || ''))) {
  console.error('Completa POS_SUPABASE_URL, POS_SERVICE_ROLE_KEY y los tres POS_*_PIN en .env.pos.local.')
  process.exit(1)
}
const client = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } })
const users = []
for (let page = 1; ; page++) {
  const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 })
  if (error) throw new Error('No se pudo consultar Auth. Comprueba la clave administrativa.')
  users.push(...data.users)
  if (data.users.length < 100) break
}
for (const [role, name, pin] of roles) {
  const email = `${role}.pos@mrmarket.invalid`
  let user = users.find(u => u.email === email)
  if (user && user.app_metadata?.pos_shared !== true) throw new Error(`Ya existe una cuenta no administrada por este script para ${name}. No se modificó.`)
  if (!user) {
    const { data, error } = await client.auth.admin.createUser({
      email,
      password: randomBytes(48).toString('base64url'),
      email_confirm: true,
      user_metadata: { nombre: name },
      app_metadata: { pos_shared: true },
    })
    if (error || !data.user) throw new Error(`No se pudo crear la cuenta de ${name}.`)
    user = data.user
  }
  const { error: profileError } = await client.from('profiles').upsert({ id: user.id, nombre: name, rol: role, activo: true })
  if (profileError) throw new Error(`No se pudo asignar el perfil de ${name}.`)
  const { error } = await client.rpc('pos_configure_pin', { p_role: role, p_user_id: user.id, p_pin: pin })
  if (error) throw new Error(`No se pudo configurar ${name}. Comprueba la migración 014.`)
  console.log(`${name}: cuenta y PIN configurados.`)
}
