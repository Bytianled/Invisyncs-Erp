import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { obtenerFactura, listarDetalleFactura } from './api/facturas'
import { badgeEstadoFactura } from './badges'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

// URLSearchParams lee los parámetros que vienen después del "?" en la
// URL — aquí buscamos el "id" que pusimos en el link (factura-ver.html?id=5)
const id = new URLSearchParams(window.location.search).get('id')
const contenidoEl = document.getElementById('contenido')

if (!id) {
  contenidoEl.innerHTML = '<p>Factura no especificada.</p>'
} else {
  const [factura, detalle] = await Promise.all([obtenerFactura(id), listarDetalleFactura(id)])

  contenidoEl.innerHTML = `
    <h2>Factura ${factura.numero_factura}</h2>
    <p><strong>Cliente:</strong> ${factura.cliente?.nombre ?? '-'} ${factura.cliente?.documento ? `(${factura.cliente.documento})` : ''}</p>
    <p><strong>Fecha:</strong> ${new Date(factura.fecha).toLocaleString()} &nbsp; <strong>Estado:</strong> ${badgeEstadoFactura(factura.estado)}</p>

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

    <p style="text-align:right; margin-top:1rem">
      Subtotal: ${formatearMoneda(factura.subtotal)}<br>
      Impuesto: ${formatearMoneda(factura.impuesto)}<br>
      <strong>Total: ${formatearMoneda(factura.total)}</strong>
    </p>

    <button type="button" class="no-print" onclick="window.print()">Imprimir</button>
    <a class="no-print" href="/facturas.html"><button type="button" class="secundario">Volver</button></a>
  `
}
