import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { obtenerOrden, listarDetalleOrden, recibirOrden } from './api/ordenesCompra'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const id = new URLSearchParams(window.location.search).get('id')
const contenidoEl = document.getElementById('contenido')

async function render() {
  const [orden, detalle] = await Promise.all([obtenerOrden(id), listarDetalleOrden(id)])

  contenidoEl.innerHTML = `
    <h2>Orden ${orden.numero_orden}</h2>
    <p><strong>Proveedor:</strong> ${orden.proveedor?.nombre ?? '-'}</p>
    <p><strong>Fecha:</strong> ${new Date(orden.fecha).toLocaleString()} &nbsp; <strong>Estado:</strong> ${orden.estado}</p>

    <table>
      <thead><tr><th>Producto</th><th>Cantidad</th><th>Precio unitario</th><th>Subtotal</th></tr></thead>
      <tbody>
        ${detalle.map((d) => `
          <tr>
            <td>${d.producto.codigo} - ${d.producto.nombre}</td>
            <td>${d.cantidad}</td>
            <td>${formatearMoneda(d.precio_unitario)}</td>
            <td>${formatearMoneda(d.subtotal)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <p style="text-align:right; margin-top:1rem"><strong>Total: ${formatearMoneda(orden.total)}</strong></p>

    <p class="error no-print" id="error" hidden></p>

    ${orden.estado === 'pendiente' ? '<button type="button" class="no-print" id="btn-recibir">Marcar como recibida</button>' : ''}
    <a class="no-print" href="/ordenes.html"><button type="button" class="secundario">Volver</button></a>
  `

  document.getElementById('btn-recibir')?.addEventListener('click', async () => {
    if (!confirm('¿Confirmar la recepción de esta orden? Esto actualizará el stock y generará la cuenta por pagar.')) return
    try {
      await recibirOrden(id, usuario.id)
      await render() // volvemos a dibujar todo con el estado ya actualizado
    } catch (e) {
      const errorEl = document.getElementById('error')
      errorEl.textContent = e.message
      errorEl.hidden = false
    }
  })
}

if (!id) {
  contenidoEl.innerHTML = '<p>Orden no especificada.</p>'
} else {
  await render()
}
