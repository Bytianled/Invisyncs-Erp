import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { ventasDelMes, tendenciaVentas, topProductos } from './api/dashboard'
import { totalPendientePagar } from './api/cuentasPorPagar'
import { listarStockBajo } from './api/productos'
import { listarEstantesStockBajo } from './api/estantes'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

// Todas las consultas son independientes entre sí, así que las pedimos
// en paralelo con Promise.all en vez de esperarlas una por una.
const [ventas, pagar, stockBajo, estantesBajo] = await Promise.all([
  ventasDelMes(),
  totalPendientePagar(),
  listarStockBajo(),
  listarEstantesStockBajo(),
])

document.getElementById('kpi-ventas').textContent = formatearMoneda(ventas)
document.getElementById('kpi-pagar').textContent = formatearMoneda(pagar)
document.getElementById('kpi-stock-bajo').textContent = stockBajo.length

if (stockBajo.length > 0) {
  document.getElementById('kpi-stock-card').classList.add('alerta')
  document.getElementById('cuerpo-stock-bajo').innerHTML = stockBajo.map((p) => `
    <tr><td>${p.codigo}</td><td>${p.nombre}</td><td>${p.stock_actual}</td><td>${p.stock_minimo}</td></tr>
  `).join('')
} else {
  document.getElementById('tabla-stock-bajo').hidden = true
  document.getElementById('mensaje-sin-alertas').hidden = false
}

document.getElementById('kpi-estante-bajo').textContent = estantesBajo.length

if (estantesBajo.length > 0) {
  document.getElementById('kpi-estante-card').classList.add('alerta')
  document.getElementById('cuerpo-alertas-estante').innerHTML = estantesBajo.map((a) => `
    <tr>
      <td>${a.mueble?.identificador ?? '-'}</td>
      <td>${a.producto?.codigo} - ${a.producto?.nombre}</td>
      <td>${a.stock_logico_actual}</td>
      <td>${a.stock_minimo_alerta}</td>
    </tr>
  `).join('')
} else {
  document.getElementById('tabla-alertas-estante').hidden = true
  document.getElementById('mensaje-sin-alertas-estante').hidden = false
}

// --- Gráficos con selector de período (Día / Semana / Mes) ---
// Chart.js no deja redibujar sobre el mismo <canvas> sin antes destruir
// la instancia anterior — por eso guardamos una referencia a cada gráfico.
let chartVentas = null
let chartTop = null

async function dibujarGraficoVentas(periodo) {
  const tendencia = await tendenciaVentas(periodo)
  chartVentas?.destroy()
  chartVentas = new Chart(document.getElementById('grafico-ventas'), {
    type: 'line',
    data: {
      labels: tendencia.map((t) => t.etiqueta),
      datasets: [{ label: 'Ventas', data: tendencia.map((t) => t.total), borderColor: '#2b4c7e', backgroundColor: 'rgba(43,76,126,0.1)', fill: true }],
    },
    options: {
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (ctx) => formatearMoneda(ctx.parsed.y) } },
      },
      scales: { y: { ticks: { callback: (valor) => formatearMoneda(valor) } } },
    },
  })
}

async function dibujarGraficoTop(periodo) {
  const top = await topProductos(periodo, 5)
  chartTop?.destroy()
  chartTop = new Chart(document.getElementById('grafico-top'), {
    type: 'bar',
    data: {
      labels: top.map((t) => t.nombre),
      datasets: [{ label: 'Unidades vendidas', data: top.map((t) => t.cantidad), backgroundColor: '#3f6b4a' }],
    },
    options: { plugins: { legend: { display: false } } },
  })
}

document.querySelectorAll('.metodo-tiles[data-grafico]').forEach((grupo) => {
  grupo.addEventListener('click', (evento) => {
    const tile = evento.target.closest('.metodo-tile')
    if (!tile) return

    grupo.querySelectorAll('.metodo-tile').forEach((t) => t.classList.remove('seleccionado'))
    tile.classList.add('seleccionado')

    const periodo = tile.dataset.periodo
    if (grupo.dataset.grafico === 'ventas') dibujarGraficoVentas(periodo)
    else dibujarGraficoTop(periodo)
  })
})

await Promise.all([dibujarGraficoVentas('mes'), dibujarGraficoTop('mes')])
