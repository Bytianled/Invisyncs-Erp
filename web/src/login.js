const formEntrar = document.getElementById('form-entrar')
const formRegistrar = document.getElementById('form-registrar')
const btnCambiarModo = document.getElementById('btn-cambiar-modo')
const estadoRegistro = document.getElementById('estado-registro')
let authPromise

// Carga diferida: la interfaz funciona incluso sin configurar Supabase.
function cargarAuth() {
  authPromise ??= import('./auth').catch(() => {
    authPromise = undefined
    throw new Error('No se pudo conectar al servicio de acceso. Intenta nuevamente cuando esté disponible.')
  })
  return authPromise
}

const loginBox = document.querySelector('.login-box')
const banda = document.querySelector('.auth-band')
const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)')
let cambiandoModo = false
formRegistrar.inert = true

function cambiarFormulario(registrando) {
  formEntrar.inert = registrando
  formRegistrar.inert = !registrando
  loginBox.dataset.mode = registrando ? 'registrar' : 'entrar'
  formEntrar.hidden = registrando
  formRegistrar.hidden = !registrando
  document.getElementById('titulo-formulario').textContent = registrando ? 'Crea tu cuenta' : 'Bienvenido de vuelta'
  document.getElementById('descripcion-formulario').textContent = registrando ? 'Completa tus datos para comenzar.' : 'Ingresa tus datos para acceder a tu negocio.'
  btnCambiarModo.innerHTML = registrando ? '¿Ya tienes cuenta? <strong>Inicia sesión</strong>' : '¿No tienes cuenta? <strong>Regístrate</strong>'
  document.querySelectorAll('.message').forEach(el => { el.hidden = true })
}

btnCambiarModo.addEventListener('click', async () => {
  if (cambiandoModo) return
  cambiandoModo = true
  const registrando = !formEntrar.hidden
  const inicio = registrando ? 0 : -120
  const final = registrando ? -120 : 0
  const posicion = valor => `translateX(${valor}%) skewX(12deg)`
  loginBox.inert = true
  loginBox.setAttribute('aria-busy', 'true')
  try {
    if (!reducirMovimiento.matches) {
      banda.classList.add('is-moving')
      await banda.animate([
        { transform: posicion(inicio) },
        { transform: posicion(-60) },
      ], { duration: 240, easing: 'ease-in', fill: 'forwards' }).finished
    }
    cambiarFormulario(registrando)
    document.getElementById('band-saludo').innerHTML = registrando ? 'Tu negocio,<br><em>un nuevo inicio.</em>' : 'Bienvenido<br><em>de vuelta.</em>'
    if (!reducirMovimiento.matches) {
      await banda.animate([
        { transform: posicion(-60) },
        { transform: posicion(-60), offset: 0.2 },
        { transform: posicion(final) },
      ], { duration: 300, easing: 'ease-out', fill: 'forwards' }).finished
    }
  } finally {
    banda.classList.remove('is-moving')
    banda.getAnimations().forEach(animacion => animacion.cancel())
    loginBox.inert = false
    loginBox.removeAttribute('aria-busy')
    cambiandoModo = false
    document.getElementById(registrando ? 'nombre' : 'email').focus()
  }
})

for (const button of document.querySelectorAll('.password-toggle')) {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.getAttribute('aria-controls'))
    const visible = input.type === 'password'
    input.type = visible ? 'text' : 'password'
    button.textContent = visible ? 'Ocultar' : 'Mostrar'
    button.setAttribute('aria-pressed', String(visible))
  })
}

function mensajeError(error) {
  if (error.message === 'Invalid login credentials') return 'El correo o la contraseña no son correctos.'
  if (error.message === 'Email not confirmed') return 'Confirma tu correo electrónico antes de iniciar sesión.'
  if (error.message === 'User already registered') return 'Este correo ya tiene una cuenta. Inicia sesión.'
  if (/fetch|network|timeout/i.test(error.message)) return 'No se pudo conectar al servicio de acceso. Inténtalo más tarde.'
  return 'No se pudo completar la solicitud. Revisa tus datos o intenta nuevamente cuando el servicio esté disponible.'
}

async function enviar(form, errorId, accion) {
  const button = form.querySelector('[type="submit"]')
  const errorEl = document.getElementById(errorId)
  const original = button.innerHTML
  errorEl.hidden = true
  estadoRegistro.hidden = true
  button.disabled = true
  btnCambiarModo.disabled = true
  button.textContent = 'Un momento…'
  try {
    await accion(await cargarAuth())
  } catch (error) {
    errorEl.textContent = mensajeError(error)
    errorEl.hidden = false
  } finally {
    button.disabled = false
    btnCambiarModo.disabled = false
    button.innerHTML = original
  }
}

formEntrar.addEventListener('submit', evento => {
  evento.preventDefault()
  enviar(formEntrar, 'error', async ({ signIn }) => {
    const { error } = await signIn(document.getElementById('email').value.trim(), document.getElementById('password').value)
    if (error) throw error
    window.location.href = '/dashboard.html'
  })
})

formRegistrar.addEventListener('submit', evento => {
  evento.preventDefault()
  enviar(formRegistrar, 'error-registro', async ({ signUp }) => {
    const nombre = document.getElementById('nombre').value.trim()
    if (!nombre) throw new Error('Nombre vacío')
    const { data, error } = await signUp(document.getElementById('email-registro').value.trim(), document.getElementById('password-registro').value, nombre)
    if (error) throw error
    if (data.session) { window.location.href = '/dashboard.html'; return }
    estadoRegistro.textContent = 'Revisa tu correo para confirmar tu cuenta. Luego podrás iniciar sesión.'
    estadoRegistro.hidden = false
    formRegistrar.reset()
  })
})

// Una sesión existente puede comprobarse sin bloquear los controles.
import('./lib/supabase').then(async ({ supabase }) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session) window.location.href = '/dashboard.html'
}).catch(() => { /* La pantalla sigue disponible sin el servicio. */ })
