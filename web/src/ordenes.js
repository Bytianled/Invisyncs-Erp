import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarOrdenes, anularOrden } from './api/ordenesCompra'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tablaEl = document.getElementById('tabla-ordenes')
if (usuario.rol !== 'admin') {
  document.querySelector('a[href="/nueva-orden.html"]')?.setAttribute('hidden', '')
}

async function cargar() {
  const ordenes = await listarOrdenes()
  tablaEl.innerHTML = ordenes.map((o) => `
    <tr>
      <td>${o.numero_orden}</td>
      <td>${o.proveedor?.nombre ?? '-'}</td>
      <td>${new Date(o.fecha).toLocaleDateString()}</td>
      <td>${formatearMoneda(o.total)}</td>
      <td>${o.estado}</td>
      <td>
        <a href="/orden-ver.html?id=${o.id}">Ver</a>
        ${usuario.rol === 'admin' && o.estado === 'pendiente' ? `<button type="button" data-accion="anular" data-id="${o.id}">Anular</button>` : ''}
      </td>
    </tr>
  `).join('')
}

tablaEl.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('button[data-accion="anular"]')
  if (!boton) return
  if (!confirm('¿Anular esta orden?')) return
  await anularOrden(Number(boton.dataset.id))
  await cargar()
})

await cargar()
