import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarCuentasPorPagar } from './api/cuentasPorPagar'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const cuentas = await listarCuentasPorPagar()
document.getElementById('tabla-cuentas').innerHTML = cuentas.map((c) => `
  <tr>
    <td>${c.orden?.numero_orden ?? '-'}</td>
    <td>${c.orden?.proveedor?.nombre ?? '-'}</td>
    <td>${c.monto}</td>
    <td>${c.saldo_pendiente}</td>
    <td>${c.fecha_vencimiento}</td>
    <td>${c.estado}</td>
    <td>${c.estado !== 'pagada' ? `<a href="/registrar-pago.html?tipo=pago&id=${c.id}">Registrar pago</a>` : ''}</td>
  </tr>
`).join('')
