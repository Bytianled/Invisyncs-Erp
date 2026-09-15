import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarEstantesStockBajo } from './api/estanteProductos'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const alertas = await listarEstantesStockBajo()

if (alertas.length === 0) {
  document.getElementById('tabla-alertas').hidden = true
  document.getElementById('mensaje-sin-alertas').hidden = false
} else {
  document.getElementById('cuerpo-alertas').innerHTML = alertas.map((a) => `
    <tr>
      <td>${a.estante?.nombre ?? '-'}</td>
      <td>${a.estante?.ubicacion ?? ''}</td>
      <td>${a.producto?.codigo} - ${a.producto?.nombre}</td>
      <td>${a.stock_logico_actual}</td>
      <td>${a.stock_minimo_alerta}</td>
      <td>${Math.max(a.capacidad_maxima - a.stock_logico_actual, 0)}</td>
    </tr>
  `).join('')
}
