import './login-accounts'
import { signInWithPin } from './lib/pin-auth'
import { homeParaRol, rutaPermitidaParaRol } from './lib/roles'
import { obtenerPerfilUsuario } from './auth'

const form = document.getElementById('form-entrar')
const pin = document.getElementById('password')
const role = document.getElementById('role-select')
const enter = document.querySelector('[data-key="ENTER"]')
const error = document.getElementById('error')
const rawNext = new URLSearchParams(window.location.search).get('next') || ''
const destinoPostLogin = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard.html'
let busy = false
function update() {
  pin.value = pin.value.replace(/[^0-9]/g, '').slice(0, 4)
  document.querySelectorAll('.pin-dots span').forEach((dot, index) => dot.classList.toggle('filled', index < pin.value.length))
  enter.disabled = busy || !['admin', 'inventario', 'ventas'].includes(role.value) || pin.value.length !== 4
}
pin.addEventListener('input', update)
role.addEventListener('change', () => { error.hidden = true; update() })
form.addEventListener('submit', async event => {
  event.preventDefault()
  if (busy || enter.disabled) return
  const selectedRole = role.value
  const value = pin.value
  busy = true
  form.setAttribute('aria-busy', 'true')
  pin.disabled = true
  error.hidden = true
  enter.textContent = 'Entrando…'
  update()
  try {
    await signInWithPin(selectedRole, value)
    const destino = rawNext && rutaPermitidaParaRol(selectedRole, rawNext.split('?')[0])
      ? rawNext
      : homeParaRol(selectedRole)
    window.location.assign(destino)
  } catch (failure) {
    error.textContent = failure.message
    error.hidden = false
  } finally {
    busy = false
    form.removeAttribute('aria-busy')
    pin.disabled = false
    pin.value = ''
    enter.textContent = 'Ingresar'
    update()
    pin.focus()
  }
})
update()
import('./lib/supabase').then(async ({ supabase }) => {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (user && !error) {
    const perfil = await obtenerPerfilUsuario(user.id)
    if (perfil) {
      const destino = rawNext && rutaPermitidaParaRol(perfil.rol, rawNext.split('?')[0])
        ? rawNext
        : homeParaRol(perfil.rol)
      window.location.replace(destino)
    }
  }
}).catch(() => {})
