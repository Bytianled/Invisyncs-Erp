import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarProductos } from './api/productos'
import { listarEstantesConProducto } from './api/estantes'
import { obtenerKardexProducto } from './api/kardex'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const [productos, estantesConProducto] = await Promise.all([listarProductos(), listarEstantesConProducto()])
const stockPorEstante = new Map(estantesConProducto.map((e) => [e.producto_id, e.stock_logico_actual]))

const selectEl = document.getElementById('select-producto')
selectEl.insertAdjacentHTML(
  'beforeend',
  productos.map((p) => `<option value="${p.id}">${p.codigo} - ${p.nombre}</option>`).join('')
)

const resumenEl = document.getElementById('resumen-kardex')
const tablaWrapEl = document.getElementById('tabla-kardex-wrap')
const mensajeElijeEl = document.getElementById('mensaje-elige-producto')
const mensajeSinMovEl = document.getElementById('mensaje-sin-movimientos')
const cuerpoEl = document.getElementById('cuerpo-kardex')

selectEl.addEventListener('change', async () => {
  const productoId = Number(selectEl.value)
  if (!productoId) {
    resumenEl.hidden = true
    tablaWrapEl.hidden = true
    mensajeSinMovEl.hidden = true
    mensajeElijeEl.hidden = false
    return
  }

  mensajeElijeEl.hidden = true
  const producto = productos.find((p) => p.id === productoId)
  const stockTotal = producto.stock_actual + (stockPorEstante.get(producto.id) ?? 0)
  const costoPromedio = Number(producto.precio_compra) || 0

  document.getElementById('kardex-stock-total').textContent = stockTotal
  document.getElementById('kardex-costo-promedio').textContent = formatearMoneda(costoPromedio)
  document.getElementById('kardex-valor-total').textContent = formatearMoneda(stockTotal * costoPromedio)
  resumenEl.hidden = false

  const movimientos = await obtenerKardexProducto(productoId)

  if (movimientos.length === 0) {
    tablaWrapEl.hidden = true
    mensajeSinMovEl.hidden = false
    return
  }
  mensajeSinMovEl.hidden = true
  tablaWrapEl.hidden = false

  cuerpoEl.innerHTML = movimientos.map((m) => {
    const esEntrada = m.tipo === 'entrada'
    return `
      <tr>
        <td>${new Date(m.fecha).toLocaleString()}</td>
        <td>${m.detalle}</td>
        <td>${esEntrada ? m.cantidad : ''}</td>
        <td>${esEntrada ? formatearMoneda(m.costoUnitario) : ''}</td>
        <td>${esEntrada ? formatearMoneda(m.costoTotal) : ''}</td>
        <td>${!esEntrada ? m.cantidad : ''}</td>
        <td>${!esEntrada ? formatearMoneda(m.costoUnitario) : ''}</td>
        <td>${!esEntrada ? formatearMoneda(m.costoTotal) : ''}</td>
        <td>${m.saldoCantidad}</td>
        <td>${formatearMoneda(m.saldoValor)}</td>
      </tr>
    `
  }).join('')
})
