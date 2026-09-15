import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarProveedores } from './api/proveedores'
import { listarProductos } from './api/productos'
import { crearOrden } from './api/ordenesCompra'
import { configurarLineasDinamicas } from './lineasDinamicas'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const proveedores = await listarProveedores()
document.getElementById('proveedor').insertAdjacentHTML(
  'beforeend',
  proveedores.map((p) => `<option value="${p.id}">${p.nombre}</option>`).join('')
)

const productos = await listarProductos(true)
const { agregarLinea, obtenerItems } = configurarLineasDinamicas({ productos, precioCampo: 'precio_compra' })
document.getElementById('btn-agregar-linea').addEventListener('click', agregarLinea)
agregarLinea()

document.getElementById('form-orden').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error')
  errorEl.hidden = true

  const proveedorId = Number(document.getElementById('proveedor').value)
  const items = obtenerItems()

  if (!proveedorId || items.length === 0) {
    errorEl.textContent = 'Debes seleccionar un proveedor y al menos un producto.'
    errorEl.hidden = false
    return
  }

  try {
    const ordenId = await crearOrden(proveedorId, items, usuario.id)
    window.location.href = `/orden-ver.html?id=${ordenId}`
  } catch (e) {
    errorEl.textContent = 'Error al crear la orden: ' + e.message
    errorEl.hidden = false
  }
})
