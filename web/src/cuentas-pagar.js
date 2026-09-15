import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarCuentasPorPagar } from './api/cuentasPorPagar'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const cuentas = await listarCuentasPorPagar()
document.getElementById('tabla-cuentas').innerHTML = cuentas.map((c) => `
  <tr>
    <td>${c.orden?.numero_orden ?? '-'}</td>
    <td>${c.orden?.proveedor?.nombre ?? '-'}</td>
    <td>${formatearMoneda(c.monto)}</td>
    <td>${formatearMoneda(c.saldo_pendiente)}</td>
    <td>${c.fecha_vencimiento}</td>
    <td>${c.estado}</td>
    <td>${c.estado !== 'pagada' ? `<a href="/registrar-pago.html?id=${c.id}">Registrar pago</a>` : ''}</td>
  </tr>
`).join('')
