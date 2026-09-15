import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarClientes, crearCliente, actualizarCliente, eliminarCliente } from './api/clientes'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tablaEl = document.getElementById('tabla-clientes')
const modalEl = document.getElementById('modal-editar')
let clientesCache = []

function datosDesde(prefijo) {
  return {
    nombre: document.getElementById(`${prefijo}-nombre`).value,
    documento: document.getElementById(`${prefijo}-documento`).value,
    email: document.getElementById(`${prefijo}-email`).value,
    telefono: document.getElementById(`${prefijo}-telefono`).value,
    direccion: document.getElementById(`${prefijo}-direccion`).value,
  }
}

async function cargar() {
  clientesCache = await listarClientes()
  tablaEl.innerHTML = clientesCache.map((c) => `
    <tr>
      <td>${c.nombre}</td>
      <td>${c.documento ?? ''}</td>
      <td>${c.email ?? ''}</td>
      <td>${c.telefono ?? ''}</td>
      <td>
        <button type="button" data-accion="editar" data-id="${c.id}">Editar</button>
        <button type="button" data-accion="eliminar" data-id="${c.id}">Eliminar</button>
      </td>
    </tr>
  `).join('')
}

document.getElementById('form-crear').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-crear')
  errorEl.hidden = true
  try {
    await crearCliente(datosDesde('crear'))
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

  if (boton.dataset.accion === 'eliminar') {
    if (!confirm('¿Eliminar este cliente?')) return
    try {
      await eliminarCliente(id)
      await cargar()
    } catch {
      alert('No se puede eliminar: el cliente tiene facturas asociadas.')
    }
  }

  if (boton.dataset.accion === 'editar') {
    const cliente = clientesCache.find((c) => c.id === id)
    document.getElementById('editar-id').value = cliente.id
    document.getElementById('editar-nombre').value = cliente.nombre
    document.getElementById('editar-documento').value = cliente.documento ?? ''
    document.getElementById('editar-email').value = cliente.email ?? ''
    document.getElementById('editar-telefono').value = cliente.telefono ?? ''
    document.getElementById('editar-direccion').value = cliente.direccion ?? ''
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
    await actualizarCliente(Number(document.getElementById('editar-id').value), datosDesde('editar'))
    cerrarModal()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargar()
