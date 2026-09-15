import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarProveedores, crearProveedor, actualizarProveedor, eliminarProveedor } from './api/proveedores'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tablaEl = document.getElementById('tabla-proveedores')
const modalEl = document.getElementById('modal-editar')
let proveedoresCache = []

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
  proveedoresCache = await listarProveedores()
  tablaEl.innerHTML = proveedoresCache.map((p) => `
    <tr>
      <td>${p.nombre}</td>
      <td>${p.documento ?? ''}</td>
      <td>${p.email ?? ''}</td>
      <td>${p.telefono ?? ''}</td>
      <td>
        <button type="button" data-accion="editar" data-id="${p.id}">Editar</button>
        <button type="button" data-accion="eliminar" data-id="${p.id}">Eliminar</button>
      </td>
    </tr>
  `).join('')
}

document.getElementById('form-crear').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-crear')
  errorEl.hidden = true
  try {
    await crearProveedor(datosDesde('crear'))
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
    if (!confirm('¿Eliminar este proveedor?')) return
    try {
      await eliminarProveedor(id)
      await cargar()
    } catch {
      alert('No se puede eliminar: el proveedor tiene órdenes de compra asociadas.')
    }
  }

  if (boton.dataset.accion === 'editar') {
    const proveedor = proveedoresCache.find((p) => p.id === id)
    document.getElementById('editar-id').value = proveedor.id
    document.getElementById('editar-nombre').value = proveedor.nombre
    document.getElementById('editar-documento').value = proveedor.documento ?? ''
    document.getElementById('editar-email').value = proveedor.email ?? ''
    document.getElementById('editar-telefono').value = proveedor.telefono ?? ''
    document.getElementById('editar-direccion').value = proveedor.direccion ?? ''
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
    await actualizarProveedor(Number(document.getElementById('editar-id').value), datosDesde('editar'))
    cerrarModal()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargar()
