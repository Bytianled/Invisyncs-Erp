import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarCuentasPorCobrar } from './api/cuentasPorCobrar'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const cuentas = await listarCuentasPorCobrar()
document.getElementById('tabla-cuentas').innerHTML = cuentas.map((c) => `
  <tr>
    <td>${c.factura?.numero_factura ?? '-'}</td>
    <td>${c.factura?.cliente?.nombre ?? '-'}</td>
    <td>${c.monto}</td>
    <td>${c.saldo_pendiente}</td>
    <td>${c.fecha_vencimiento}</td>
    <td>${c.estado}</td>
    <td>${c.estado !== 'pagada' ? `<a href="/registrar-pago.html?tipo=cobro&id=${c.id}">Registrar cobro</a>` : ''}</td>
  </tr>
`).join('')
