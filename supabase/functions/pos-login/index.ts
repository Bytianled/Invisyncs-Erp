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
    // Bound the body before parsing it. Never log request bodies, PINs or sessions.
    const reader = request.body?.getReader()
    if (!reader) return reply(400, { code: 'invalid_request' })
    const parts: Uint8Array[] = []
    let size = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 1024) { await reader.cancel(); return reply(413, { code: 'invalid_request' }) }
      parts.push(value)
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const part of parts) { bytes.set(part, offset); offset += part.byteLength }
    let body
    try { body = JSON.parse(new TextDecoder().decode(bytes)) } catch { return reply(400, { code: 'invalid_request' }) }
    if (!body || !['admin', 'inventario', 'ventas'].includes(body.role) || typeof body.pin !== 'string' || !/^[0-9]{4}$/.test(body.pin)) {
      return reply(400, { code: 'invalid_request' })
    }
    const url = Deno.env.get('SUPABASE_URL')
    const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !secret) return reply(503, { code: 'unavailable' })
    // Per-request client: session state can never leak between concurrent users.
    const server = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
    const { data: result, error } = await server.rpc('pos_verify_pin', { p_role: body.role, p_pin: body.pin })
    if (error || !result) return reply(503, { code: 'unavailable' })
    if (!result.ok) {
      if (result.code === 'rate_limited') return reply(429, { code: 'rate_limited', retry_after: result.retry_after }, { 'Retry-After': String(result.retry_after) })
      return reply(result.code === 'unavailable' ? 503 : 401, { code: result.code })
    }
    // The verified database identity decides the user; the client cannot supply an email or UUID.
    const { data: link, error: linkError } = await server.auth.admin.generateLink({ type: 'magiclink', email: result.email })
    if (linkError || link.user?.id !== result.user_id || !link.properties?.hashed_token) return reply(503, { code: 'unavailable' })
    const { data, error: sessionError } = await server.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: 'email' })
    if (sessionError || !data.session || data.user?.id !== result.user_id) return reply(503, { code: 'unavailable' })
    return reply(200, { access_token: data.session.access_token, refresh_token: data.session.refresh_token })
  } catch {
    return reply(503, { code: 'unavailable' })
  }
})
