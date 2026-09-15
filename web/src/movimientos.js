import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarMovimientos, registrarMovimiento } from './api/movimientos'
import { listarProductos } from './api/productos'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tipoEl = document.getElementById('tipo')
const campoSentidoEl = document.getElementById('campo-sentido')
const formEl = document.getElementById('form-movimiento')
const errorEl = document.getElementById('error')

// El campo "sentido" solo tiene sentido (nunca mejor dicho) cuando el
// tipo es "ajuste" — con entrada/salida el signo ya está implícito.
tipoEl.addEventListener('change', () => {
  campoSentidoEl.hidden = tipoEl.value !== 'ajuste'
})

async function cargarProductosEnSelect() {
  const productos = await listarProductos(true)
  document.getElementById('producto').innerHTML = productos
    .map((p) => `<option value="${p.id}">${p.codigo} - ${p.nombre} (stock: ${p.stock_actual})</option>`)
    .join('')
}

async function cargarHistorial() {
  const movimientos = await listarMovimientos()
  document.getElementById('tabla-historial').innerHTML = movimientos.map((m) => `
    <tr>
      <td>${new Date(m.fecha).toLocaleString()}</td>
      <td>${m.producto?.nombre ?? '-'}</td>
      <td>${m.tipo}</td>
      <td>${m.cantidad}</td>
      <td>${m.motivo ?? ''}</td>
      <td>${m.usuario?.nombre ?? '-'}</td>
    </tr>
  `).join('')
}

formEl.addEventListener('submit', async (evento) => {
  evento.preventDefault()
  errorEl.hidden = true

  const tipo = tipoEl.value
  let cantidad = Number(document.getElementById('cantidad').value)
  if (tipo === 'ajuste' && document.getElementById('sentido').value === 'disminuir') {
    cantidad = -cantidad
  }

  try {
    await registrarMovimiento({
      producto_id: Number(document.getElementById('producto').value),
      tipo,
      cantidad,
      motivo: document.getElementById('motivo').value || 'Movimiento manual',
      usuario_id: usuario.id,
    })
    formEl.reset()
    campoSentidoEl.hidden = true
    await Promise.all([cargarProductosEnSelect(), cargarHistorial()])
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargarProductosEnSelect()
await cargarHistorial()
