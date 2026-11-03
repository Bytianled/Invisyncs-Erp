import { createClient } from 'jsr:@supabase/supabase-js@2'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
}

const reply = (status: number, body: unknown, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } })

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, { code: 'method_not_allowed' })

  try {
    const reader = request.body?.getReader()
    if (!reader) return reply(400, { code: 'invalid_request' })
    
    const parts: Uint8Array[] = []
    let size = 0

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 1024) { 
        await reader.cancel()
        return reply(413, { code: 'invalid_request' }) 
      }
      parts.push(value)
    }

    const bytes = new Uint8Array(size)
    let offset = 0
    for (const part of parts) { 
      bytes.set(part, offset)
      offset += part.byteLength 
    }

    let body
    try { 
      body = JSON.parse(new TextDecoder().decode(bytes)) 
    } catch { 
      return reply(400, { code: 'invalid_request' }) 
    }

    const roleMapping: Record<string, string> = {
      'administrador': 'admin',
      'admin': 'admin',
      'almacén': 'inventario',
      'almacen': 'inventario',
      'inventario': 'inventario',
      'cajero': 'ventas',
      'ventas': 'ventas'
    }

    const inputRole = typeof body?.role === 'string' ? body.role.trim().toLowerCase() : ''
    const mappedRole = Object.hasOwn(roleMapping, inputRole) ? roleMapping[inputRole] : undefined

    if (!body || !mappedRole || typeof body.pin !== 'string' || !/^[0-9]{4}$/.test(body.pin)) {
      return reply(400, { code: 'invalid_request' })
    }

    const url = Deno.env.get('SUPABASE_URL')
    const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !secret) return reply(503, { code: 'unavailable' })

    const server = createClient(url, secret, { 
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } 
    })

    const { data: result, error } = await server.rpc('pos_verify_pin', { 
      p_role: mappedRole, 
      p_pin: body.pin 
    })

    if (error || !result) return reply(503, { code: 'unavailable' })

    if (!result.ok) {
      if (result.code === 'rate_limited') {
        return reply(429, { code: 'rate_limited', retry_after: result.retry_after }, { 'Retry-After': String(result.retry_after) })
      }
      return reply(result.code === 'unavailable' ? 503 : 401, { code: result.code })
    }

    // Generate a one-time token for the database-verified identity; no email is sent.
    const { data: link, error: linkError } = await server.auth.admin.generateLink({
      type: 'magiclink', email: result.email
    })
    if (linkError || link.user?.id !== result.user_id || !link.properties?.hashed_token) {
      return reply(503, { code: 'unavailable' })
    }
    const { data: sessionData, error: sessionError } = await server.auth.verifyOtp({
      token_hash: link.properties.hashed_token, type: 'email'
    })
    if (sessionError || !sessionData.session || sessionData.user?.id !== result.user_id) {
      return reply(503, { code: 'unavailable' })
    }
    return reply(200, {
      access_token: sessionData.session.access_token,
      refresh_token: sessionData.session.refresh_token
    })

  } catch {
    return reply(503, { code: 'unavailable' })
  }
})
