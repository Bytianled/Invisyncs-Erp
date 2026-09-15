import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarClientes } from './api/clientes'
import { listarProductos } from './api/productos'
import { crearFactura } from './api/facturas'
import { configurarLineasDinamicas } from './lineasDinamicas'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const clientes = await listarClientes()
document.getElementById('cliente').insertAdjacentHTML(
  'beforeend',
  clientes.map((c) => `<option value="${c.id}">${c.nombre}</option>`).join('')
)

const productos = await listarProductos(true)
const { agregarLinea, obtenerItems } = configurarLineasDinamicas({ productos, precioCampo: 'precio_venta' })
document.getElementById('btn-agregar-linea').addEventListener('click', agregarLinea)
agregarLinea() // arrancamos con una línea vacía, como en la versión PHP

document.getElementById('form-factura').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error')
  errorEl.hidden = true

  const clienteId = Number(document.getElementById('cliente').value)
  const items = obtenerItems()

  if (!clienteId || items.length === 0) {
    errorEl.textContent = 'Debes seleccionar un cliente y al menos un producto.'
    errorEl.hidden = false
    return
  }

  try {
    const impuesto = Number(document.getElementById('impuesto').value) || 0
    const { id: facturaId } = await crearFactura(clienteId, items, usuario.id, impuesto)
    window.location.href = `/factura-ver.html?id=${facturaId}`
  } catch (e) {
    errorEl.textContent = 'Error al crear la factura: ' + e.message
    errorEl.hidden = false
  }
})
