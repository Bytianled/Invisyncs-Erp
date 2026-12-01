import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { ventasDelMes, tendenciaVentas, topProductos } from './api/dashboard'
import { totalPendientePagar } from './api/cuentasPorPagar'
import { listarStockBajo } from './api/productos'
import { listarEstantesStockBajo } from './api/estantes'
import { formatearMoneda } from './moneda'
import { supabase } from './lib/supabase'
// Chart.js viene del proyecto (npm), no de un CDN: si la descarga externa
// fallaba, `new Chart` rompía el script entero y con él los botones
// Día/Semana/Mes que se conectan más abajo.
import Chart from 'chart.js/auto'
import { listarFacturas } from './api/facturas'

Chart.defaults.color = '#808895'
Chart.defaults.borderColor = 'rgba(40, 49, 64, 0.07)'
Chart.defaults.font.family = "Inter, 'Segoe UI', sans-serif"
Chart.defaults.font.size = 10
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) Chart.defaults.animation = false

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const fechaActual = new Date()
document.getElementById('fecha-dashboard').dateTime = fechaActual.toISOString()
document.getElementById('fecha-dashboard').textContent = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', timeZone: 'America/Lima' }).format(fechaActual)

async function cargarActividad() {
  const contenedor = document.getElementById('actividad-reciente')
  try {
    const facturas = (await listarFacturas()).filter(f => f.estado !== 'anulada').slice(0, 3)
    contenedor.replaceChildren()
    if (!facturas.length) { contenedor.textContent = 'Todavía no hay ventas registradas.'; return }
    for (const factura of facturas) {
      const fila = document.createElement('a')
      fila.className = 'activity-row'
      fila.href = `/factura-ver.html?id=${encodeURIComponent(factura.id)}`
      const detalle = document.createElement('div')
      const numero = document.createElement('strong')
      numero.textContent = factura.numero_factura
      const fecha = document.createElement('small')
      fecha.textContent = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' }).format(new Date(factura.fecha))
      const monto = document.createElement('span')
      monto.className = 'activity-amount'
      monto.textContent = formatearMoneda(factura.total)
      detalle.append(numero, fecha)
      fila.append(detalle, monto)
      contenedor.append(fila)
    }
  } catch {
    contenedor.textContent = 'No se pudo cargar la actividad reciente.'
  }
}
cargarActividad()

// --- Asistente del Dashboard: consulta datos reales vía una Edge Function
// (Gemini con "function calling" contra Supabase) — nunca inventa cifras.
document.getElementById('form-asistente').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const pregunta = document.getElementById('pregunta-asistente').value.trim()
  if (!pregunta) return

  const errorEl = document.getElementById('error-asistente')
  const respuestaEl = document.getElementById('respuesta-asistente')
  const botonEl = document.getElementById('btn-preguntar')
  errorEl.hidden = true
  respuestaEl.hidden = true
  botonEl.disabled = true
  botonEl.textContent = 'Pensando...'

  try {
    const { data, error } = await supabase.functions.invoke('asistente-dashboard', { body: { pregunta } })
    if (error) {
      // El SDK de Supabase solo da un mensaje genérico ("non-2xx status
      // code") — el detalle real que mandó nuestra función va en el
      // cuerpo de la respuesta, hay que leerlo aparte.
      let detalle = error.message
      if (error.context) {
        try { detalle = (await error.context.json())?.error ?? detalle } catch { /* el cuerpo no era JSON */ }
      }
      throw new Error(detalle)
    }
    if (data.error) throw new Error(data.error)
    respuestaEl.textContent = data.respuesta
    respuestaEl.hidden = false
  } catch (e) {
    errorEl.textContent = 'No se pudo consultar al asistente: ' + e.message
    errorEl.hidden = false
  } finally {
    botonEl.disabled = false
    botonEl.textContent = 'Preguntar'
  }
})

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
document.getElementById('resumen-stock').textContent = `${stockBajo.length} productos con stock bajo`
document.getElementById('resumen-estantes').textContent = `${estantesBajo.length} estantes por reponer`
document.getElementById('resumen-pagar').textContent = `${formatearMoneda(pagar)} por pagar`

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

// --- Gráficos de barras con selector de período (Día / Semana / Mes) ---
// Cada gráfico se crea UNA sola vez; después solo se le cambian los datos
// y se llama a chart.update(), así Chart.js anima la barra subiendo o
// bajando en vez de redibujar todo de golpe.
let periodoVentas = 'mes'
let periodoTop = 'mes'

const chartVentas = new Chart(document.getElementById('grafico-ventas'), {
  type: 'line',
  data: { labels: [], datasets: [{ label: 'Ventas', data: [], borderColor: '#c3a025', backgroundColor: 'rgba(255, 220, 35, 0.15)', fill: true, tension: 0.35, pointRadius: 3, pointBackgroundColor: '#fff', pointBorderWidth: 2, borderWidth: 2 }] },
  options: {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (ctx) => formatearMoneda(ctx.parsed.y) } },
    },
    scales: { y: { beginAtZero: true, ticks: { callback: (valor) => formatearMoneda(valor) } } },
  },
})

let nombresTopCompletos = []

function abreviarProductoRanking(nombre, posicion) {
  const limpio = String(nombre || '').trim()
  const max = 23
  const corto = limpio.length > max ? limpio.slice(0, max - 1).trimEnd() + '…' : limpio
  return `${posicion}. ${corto}`
}

const pluginValoresBarraDerecha = {
  id: 'valoresBarraDerecha',
  afterDatasetsDraw(chart) {
    const meta = chart.getDatasetMeta(0)
    const datos = chart.data.datasets[0]?.data ?? []
    if (!meta?.data?.length) return
    const { ctx } = chart
    ctx.save()
    ctx.font = "600 10.5px Inter, 'Segoe UI', sans-serif"
    ctx.fillStyle = '#30394b'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    meta.data.forEach((barra, i) => {
      const valor = datos[i]
      if (valor == null) return
      ctx.fillText(`${valor} u.`, barra.x + 7, barra.y)
    })
    ctx.restore()
  },
}

const COLORES_RANKING = ['#e5be22', '#edd059', '#5c6f89', '#7b8da6', '#9aa8bc']

const chartTop = new Chart(document.getElementById('grafico-top'), {
  type: 'bar',
  data: {
    labels: [],
    datasets: [{
      label: 'Unidades vendidas',
      data: [],
      backgroundColor: COLORES_RANKING,
      borderRadius: 7,
      borderSkipped: false,
      barThickness: 18,
    }],
  },
  plugins: [pluginValoresBarraDerecha],
  options: {
    indexAxis: 'y',
    maintainAspectRatio: false,
    layout: { padding: { right: 44, left: 2, top: 4, bottom: 2 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          title: (items) => {
            const idx = items[0]?.dataIndex ?? 0
            return nombresTopCompletos[idx] || items[0]?.label || ''
          },
          label: (ctx) => `${ctx.parsed.x} unidades vendidas`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: 'rgba(40, 49, 64, 0.06)' },
        border: { display: false },
        ticks: { precision: 0, color: '#8a92a0', maxTicksLimit: 5 },
      },
      y: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#2c3545',
          font: { size: 11, weight: '600' },
          crossAlign: 'far',
          padding: 6,
        },
      },
    },
  },
})

// Sin ventas en el período (o si la consulta falla) se muestra un aviso
// debajo del gráfico en vez de dejar el recuadro en blanco sin explicación.
function mostrarAvisoGrafico(id, mensaje) {
  const aviso = document.getElementById(id)
  aviso.textContent = mensaje ?? ''
  aviso.hidden = !mensaje
}

async function actualizarGraficoVentas() {
  try {
    const tendencia = await tendenciaVentas(periodoVentas)
    chartVentas.data.labels = tendencia.map((t) => t.etiqueta)
    chartVentas.data.datasets[0].data = tendencia.map((t) => t.total)
    chartVentas.update()
    mostrarAvisoGrafico('vacio-ventas', tendencia.length === 0 ? 'Aún no hay ventas en este período.' : null)
  } catch (e) {
    mostrarAvisoGrafico('vacio-ventas', 'No se pudieron cargar las ventas: ' + e.message)
  }
}

async function actualizarGraficoTop() {
  try {
    const top = await topProductos(periodoTop, 5)
    nombresTopCompletos = top.map((t) => t.nombre)
    chartTop.data.labels = top.map((t, idx) => abreviarProductoRanking(t.nombre, idx + 1))
    chartTop.data.datasets[0].data = top.map((t) => t.cantidad)
    chartTop.update()
    mostrarAvisoGrafico('vacio-top', top.length === 0 ? 'Aún no hay productos vendidos en este período.' : null)
  } catch (e) {
    mostrarAvisoGrafico('vacio-top', 'No se pudo cargar el ranking: ' + e.message)
  }
}

document.querySelectorAll('.metodo-tiles[data-grafico]').forEach((grupo) => {
  grupo.addEventListener('click', (evento) => {
    const tile = evento.target.closest('.metodo-tile')
    if (!tile) return

    grupo.querySelectorAll('.metodo-tile').forEach((t) => { t.classList.remove('seleccionado'); t.setAttribute('aria-pressed', 'false') })
    tile.classList.add('seleccionado')
    tile.setAttribute('aria-pressed', 'true')

    if (grupo.dataset.grafico === 'ventas') {
      periodoVentas = tile.dataset.periodo
      actualizarGraficoVentas()
    } else {
      periodoTop = tile.dataset.periodo
      actualizarGraficoTop()
    }
  })
})

await Promise.all([actualizarGraficoVentas(), actualizarGraficoTop()])

// --- Tiempo real: una venta sube la barra, una anulación la baja ---
// Ante cualquier cambio en facturas (venta nueva o factura anulada) o en
// sus líneas de detalle, se vuelven a pedir los totales a la base de datos
// en vez de sumar/restar a mano en el navegador: si se perdiera algún
// evento (ej. un corte de wifi), el gráfico no queda descuadrado.
//
// Se espera un momento antes de refrescar porque una sola venta genera
// varios eventos seguidos (la factura + una línea por producto) — así se
// actualiza una vez, con la venta completa, y no a medias.
let temporizadorRefresco = null

function programarRefresco() {
  clearTimeout(temporizadorRefresco)
  temporizadorRefresco = setTimeout(async () => {
    const [ventasMes] = await Promise.all([ventasDelMes(), actualizarGraficoVentas(), actualizarGraficoTop()])
    document.getElementById('kpi-ventas').textContent = formatearMoneda(ventasMes)
    cargarActividad()
  }, 600)
}

supabase
  .channel('dashboard-ventas')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'facturas' }, programarRefresco)
  .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'factura_detalle' }, programarRefresco)
  .subscribe()
