import { supabase } from './lib/supabase'
import { signIn, signUp } from './auth'

// Si ya había una sesión guardada (por ejemplo, recargaste la página
// estando logueado), mándalo directo al dashboard.
const { data: { session } } = await supabase.auth.getSession()
if (session) window.location.href = '/dashboard.html'

const formEntrar = document.getElementById('form-entrar')
const formRegistrar = document.getElementById('form-registrar')
const btnCambiarModo = document.getElementById('btn-cambiar-modo')

btnCambiarModo.addEventListener('click', () => {
  const entrando = !formEntrar.hidden
  formEntrar.hidden = entrando
  formRegistrar.hidden = !entrando
  btnCambiarModo.textContent = entrando
    ? '¿Ya tienes cuenta? Inicia sesión'
    : '¿No tienes cuenta? Regístrate'
})

formEntrar.addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const email = document.getElementById('email').value
  const password = document.getElementById('password').value
  const errorEl = document.getElementById('error')

  const { error } = await signIn(email, password)
  if (error) {
    errorEl.textContent = error.message
    errorEl.hidden = false
    return
  }
  window.location.href = '/dashboard.html'
})

formRegistrar.addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const nombre = document.getElementById('nombre').value
  const email = document.getElementById('email-registro').value
  const password = document.getElementById('password-registro').value
  const errorEl = document.getElementById('error-registro')

  const { error } = await signUp(email, password, nombre)
  if (error) {
    errorEl.textContent = error.message
    errorEl.hidden = false
    return
  }
  window.location.href = '/dashboard.html'
})
