import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import vm from 'node:vm'

const source = stripTypeScriptTypes(readFileSync(new URL('../../supabase/functions/pos-login/index.ts', import.meta.url), 'utf8').replace(/^import .*\n/, ''))
function fixture(result = { ok: true, user_id: 'user-1', email: 'verified@example.invalid', role: 'admin' }, linkId = 'user-1') {
  let handler
  const calls = []
  const server = {
    rpc: async (name, args) => { calls.push({ name, args }); return { data: result, error: null } },
    auth: {
      admin: { generateLink: async args => {
        calls.push({ name: 'generateLink', args })
        return { data: { user: { id: linkId }, properties: { hashed_token: 'one-time-test-token' } }, error: null }
      } },
      verifyOtp: async () => {
        calls.push({ name: 'verifyOtp' })
        return { data: { user: { id: 'user-1' }, session: { access_token: 'test-access', refresh_token: 'test-refresh' } }, error: null }
      },
    },
  }
  vm.runInNewContext(source, {
    Deno: { serve: h => { handler = h }, env: { get: () => 'server-only-test-value' } },
    createClient: () => server, Response, TextDecoder, Uint8Array,
  })
  return { calls, request: (body, method = 'POST') => handler(new Request('https://example.invalid/login', { method, ...(method === 'POST' ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}) })) }
}
test('Malformed input and oversized bodies never reach authentication', async () => {
  for (const body of ['{', null, { role: 'owner', pin: '1234' }, { role: 'admin', pin: '12345' }, { role: 'admin', pin: 1234 }, 'x'.repeat(1025)]) {
    const f = fixture()
    const response = await f.request(body)
    assert.ok([400, 413].includes(response.status))
    assert.equal(f.calls.length, 0)
  }
})
test('Invalid PIN and locked role cannot generate sessions', async () => {
  for (const [code, status] of [['invalid_credentials', 401], ['rate_limited', 429], ['unavailable', 503]]) {
    const f = fixture({ ok: false, code, retry_after: 900 })
    const response = await f.request({ role: 'admin', pin: '1234' })
    assert.equal(response.status, status)
    assert.equal(f.calls.length, 1)
    assert.equal((await response.json()).access_token, undefined)
    if (status === 429) assert.equal(response.headers.get('Retry-After'), '900')
  }
})
test('Spanish labels and internal role identifiers use the database role names', async () => {
  for (const [input, expected] of [['Administrador', 'admin'], ['admin', 'admin'], ['Almacén', 'inventario'], ['almacen', 'inventario'], ['inventario', 'inventario'], ['Cajero', 'ventas'], ['ventas', 'ventas']]) {
    const f = fixture({ ok: false, code: 'invalid_credentials' })
    const response = await f.request({ role: input, pin: '1234' })
    assert.equal(response.status, 401)
    assert.equal(f.calls[0].args.p_role, expected)
  }
  const f = fixture()
  assert.equal((await f.request({ role: 'constructor', pin: '1234' })).status, 400)
  assert.equal(f.calls.length, 0)
})
test('Identity supplied by client is ignored; verified identity creates real session payload', async () => {
  const f = fixture()
  const response = await f.request({ role: 'admin', pin: '1234', email: 'attacker@example.invalid', user_id: 'other' })
  assert.equal(response.status, 200)
  assert.equal(f.calls[1].args.email, 'verified@example.invalid')
  assert.deepEqual(await response.json(), { access_token: 'test-access', refresh_token: 'test-refresh' })
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
})
test('Auth identity mismatch fails closed without returning tokens', async () => {
  const f = fixture(undefined, 'unexpected-user')
  const response = await f.request({ role: 'admin', pin: '1234' })
  assert.equal(response.status, 503)
  assert.ok(!f.calls.some(call => call.name === 'verifyOtp'))
})
test('CORS preflight is accepted; other methods are rejected', async () => {
  const f = fixture()
  assert.equal((await f.request(null, 'OPTIONS')).status, 204)
  assert.equal((await f.request(null, 'GET')).status, 405)
  assert.equal(f.calls.length, 0)
})
