import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarFacturas, anularFactura } from './api/facturas'
import { badgeEstadoFactura } from './badges'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tablaEl = document.getElementById('tabla-facturas')

async function cargar() {
  const facturas = await listarFacturas()
  tablaEl.innerHTML = facturas.map((f) => `
    <tr>
      <td>${f.numero_factura}</td>
      <td>${f.cliente?.nombre ?? '-'}</td>
      <td>${new Date(f.fecha).toLocaleDateString()}</td>
      <td>${formatearMoneda(f.total)}</td>
      <td>${badgeEstadoFactura(f.estado)}</td>
      <td>
        <a href="/factura-ver.html?id=${f.id}">Ver</a>
        ${usuario.rol === 'admin' && f.estado !== 'anulada' ? `<button type="button" data-accion="anular" data-id="${f.id}">Anular</button>` : ''}
      </td>
    </tr>
  `).join('')
}

tablaEl.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('button[data-accion="anular"]')
  if (!boton) return
  if (!confirm('¿Anular esta factura? Esta acción no puede deshacerse y devolverá el stock vendido.')) return

  const errorEl = document.getElementById('error')
  errorEl.hidden = true
  try {
    await anularFactura(Number(boton.dataset.id), usuario.id)
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargar()
