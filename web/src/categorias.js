import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarCategorias, crearCategoria } from './api/categorias'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const listaEl = document.getElementById('lista-categorias')
const formEl = document.getElementById('form-categoria')
const errorEl = document.getElementById('error')

async function cargar() {
  const categorias = await listarCategorias()
  // Reconstruimos la lista completa cada vez — para una lista chica
  // como esta, es más simple que andar agregando/quitando <li> a mano.
  listaEl.innerHTML = categorias.map((c) => `<li>${c.nombre}</li>`).join('')
}

formEl.addEventListener('submit', async (evento) => {
  evento.preventDefault()
  errorEl.hidden = true
  const nombre = document.getElementById('nombre').value

  try {
    await crearCategoria(nombre)
    formEl.reset()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

cargar()
