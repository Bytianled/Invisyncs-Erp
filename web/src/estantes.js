import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarEstantes, crearEstante, actualizarEstante, cambiarEstadoEstante, eliminarEstante } from './api/estantes'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tablaEl = document.getElementById('tabla-estantes')
const modalEl = document.getElementById('modal-editar')
let estantesCache = []

async function cargar() {
  estantesCache = await listarEstantes()
  tablaEl.innerHTML = estantesCache.map((e) => `
    <tr>
      <td>${e.nombre}</td>
      <td>${e.ubicacion ?? ''}</td>
      <td>${e.activo ? 'Activo' : 'Inactivo'}</td>
      <td>
        <a href="/estante-ver.html?id=${e.id}">Ver productos</a>
        <button type="button" data-accion="editar" data-id="${e.id}">Editar</button>
        <button type="button" data-accion="toggle" data-id="${e.id}">${e.activo ? 'Desactivar' : 'Activar'}</button>
        <button type="button" data-accion="eliminar" data-id="${e.id}">Eliminar</button>
      </td>
    </tr>
  `).join('')
}

document.getElementById('form-crear').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-crear')
  errorEl.hidden = true
  try {
    await crearEstante({
      nombre: document.getElementById('crear-nombre').value,
      ubicacion: document.getElementById('crear-ubicacion').value,
    })
    evento.target.reset()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

tablaEl.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('button')
  if (!boton) return
  const id = Number(boton.dataset.id)

  if (boton.dataset.accion === 'toggle') {
    const estante = estantesCache.find((e) => e.id === id)
    await cambiarEstadoEstante(id, !estante.activo)
    await cargar()
  }

  if (boton.dataset.accion === 'eliminar') {
    if (!confirm('¿Eliminar esta estantería? También se quitará la asignación de productos que tenga.')) return
    await eliminarEstante(id)
    await cargar()
  }

  if (boton.dataset.accion === 'editar') {
    const estante = estantesCache.find((e) => e.id === id)
    document.getElementById('editar-id').value = estante.id
    document.getElementById('editar-nombre').value = estante.nombre
    document.getElementById('editar-ubicacion').value = estante.ubicacion ?? ''
    modalEl.hidden = false
  }
})

function cerrarModal() {
  modalEl.hidden = true
  document.getElementById('error-editar').hidden = true
}
document.getElementById('btn-cerrar-modal').addEventListener('click', cerrarModal)
document.getElementById('btn-cancelar-editar').addEventListener('click', cerrarModal)
modalEl.addEventListener('click', (evento) => { if (evento.target === modalEl) cerrarModal() })

document.getElementById('form-editar').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-editar')
  errorEl.hidden = true
  try {
    await actualizarEstante(Number(document.getElementById('editar-id').value), {
      nombre: document.getElementById('editar-nombre').value,
      ubicacion: document.getElementById('editar-ubicacion').value,
    })
    cerrarModal()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargar()
