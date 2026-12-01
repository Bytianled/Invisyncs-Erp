import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import {
  listarMuebles, crearMueble, actualizarPosicionMueble, eliminarMueble,
} from './api/muebles'
import {
  agregarEstante, eliminarEstante, asignarProductoAEstante, quitarProductoDeEstante,
  listarHistorialPorMueble, registrarReposicionEstante,
} from './api/estantes'
import { buscarProductoPorCodigo } from './api/productos'
import { abrirEscanerCamara } from './lib/barcode-scanner'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const mapaEl = document.getElementById('mapa-tienda')
const errorMapaEl = document.getElementById('error-mapa')
const panelEl = document.getElementById('panel-lateral')

let muebles = []
let modoEdicion = false
let muebleSeleccionadoId = null

function mostrarErrorMapa(mensaje) {
  errorMapaEl.textContent = mensaje
  errorMapaEl.hidden = false
  setTimeout(() => { errorMapaEl.hidden = true }, 4000)
}

async function cargarMuebles() {
  muebles = await listarMuebles()
  renderMapa()
  if (muebleSeleccionadoId) renderPanel(muebleSeleccionadoId)
}

// --- Mapa 2D: CSS Grid dinámico según las posiciones que vengan del backend ---
function dimensionesGrid() {
  const maxX = Math.max(0, ...muebles.map((m) => m.posicion_x))
  const maxY = Math.max(0, ...muebles.map((m) => m.posicion_y))
  return { cols: Math.max(8, maxX + 2), filas: Math.max(6, maxY + 2) }
}

function primeraCeldaLibre() {
  const { cols, filas } = dimensionesGrid()
  for (let y = 0; y < filas; y++) {
    for (let x = 0; x < cols; x++) {
      if (!muebles.some((m) => m.posicion_x === x && m.posicion_y === y)) return { x, y }
    }
  }
  return { x: 0, y: 0 }
}

function renderMapa() {
  const { cols, filas } = dimensionesGrid()
  mapaEl.style.gridTemplateColumns = `repeat(${cols}, 76px)`
  mapaEl.style.gridTemplateRows = `repeat(${filas}, 76px)`
  mapaEl.innerHTML = ''

  // Celdas de fondo (también son el destino del drag-and-drop). Con
  // posición explícita en el grid, no importa el orden en que se agreguen
  // respecto a los muebles.
  for (let y = 0; y < filas; y++) {
    for (let x = 0; x < cols; x++) {
      const celda = document.createElement('div')
      celda.className = 'celda'
      celda.dataset.x = String(x)
      celda.dataset.y = String(y)
      celda.style.gridColumn = String(x + 1)
      celda.style.gridRow = String(y + 1)
      mapaEl.appendChild(celda)
    }
  }

  muebles.forEach((m) => {
    const tieneAlerta = m.estantes.some((e) => e.producto_id && e.stock_logico_actual <= e.stock_minimo_alerta)
    const bloque = document.createElement('div')
    bloque.className = [
      'mueble', `mueble-${m.tipo.toLowerCase()}`,
      tieneAlerta ? 'alerta' : '',
      m.id === muebleSeleccionadoId ? 'seleccionado' : '',
    ].join(' ').trim()
    bloque.style.gridColumn = String(m.posicion_x + 1)
    bloque.style.gridRow = String(m.posicion_y + 1)
    bloque.dataset.id = String(m.id)
    bloque.draggable = modoEdicion
    bloque.title = tieneAlerta ? `${m.identificador} — stock bajo` : m.identificador
    bloque.innerHTML = `<span class="icono">${m.tipo === 'R' ? '🧊' : '📦'}</span>${m.identificador}`
    mapaEl.appendChild(bloque)
  })
}

// --- Selección de mueble (clic) ---
mapaEl.addEventListener('click', (evento) => {
  const bloque = evento.target.closest('.mueble')
  if (!bloque) return
  renderPanel(Number(bloque.dataset.id))
})

function cerrarPanel() {
  muebleSeleccionadoId = null
  panelEl.hidden = true
  renderMapa()
}
document.getElementById('btn-cerrar-panel').addEventListener('click', cerrarPanel)

// --- Drag and drop nativo para reubicar muebles en Modo Edición ---
mapaEl.addEventListener('dragstart', (evento) => {
  const bloque = evento.target.closest('.mueble')
  if (!bloque || !modoEdicion) return
  evento.dataTransfer.setData('text/plain', bloque.dataset.id)
  evento.dataTransfer.effectAllowed = 'move'
  bloque.classList.add('arrastrando')
})

mapaEl.addEventListener('dragend', (evento) => {
  evento.target.closest('.mueble')?.classList.remove('arrastrando')
})

mapaEl.addEventListener('dragover', (evento) => {
  const celda = evento.target.closest('.celda')
  if (!celda) return
  evento.preventDefault()
  celda.classList.add('drop-activo')
})

mapaEl.addEventListener('dragleave', (evento) => {
  evento.target.closest('.celda')?.classList.remove('drop-activo')
})

mapaEl.addEventListener('drop', async (evento) => {
  const celda = evento.target.closest('.celda')
  if (!celda) return
  evento.preventDefault()
  celda.classList.remove('drop-activo')

  const muebleId = Number(evento.dataTransfer.getData('text/plain'))
  const x = Number(celda.dataset.x)
  const y = Number(celda.dataset.y)

  if (muebles.some((m) => m.id !== muebleId && m.posicion_x === x && m.posicion_y === y)) {
    mostrarErrorMapa('Ya hay un mueble en esa posición.')
    return
  }

  try {
    await actualizarPosicionMueble(muebleId, x, y)
    await cargarMuebles()
  } catch (e) {
    mostrarErrorMapa(e.message)
  }
})

// --- Toggle Modo Operación / Modo Edición ---
// "Solo lectura de stock" se interpreta como: en Operación no se puede
// cambiar la ESTRUCTURA (mover/crear/borrar muebles y estantes, o cambiar
// qué producto vive en un estante). Reponer stock sí queda disponible en
// ambos modos porque es una operación diaria auditada, no una edición
// estructural — igual que funcionaba antes en el módulo de estantes.
document.getElementById('toggle-modo').addEventListener('click', (evento) => {
  const tile = evento.target.closest('.metodo-tile')
  if (!tile) return
  document.querySelectorAll('#toggle-modo .metodo-tile').forEach((t) => t.classList.remove('seleccionado'))
  tile.classList.add('seleccionado')
  modoEdicion = tile.dataset.modo === 'edicion'
  document.getElementById('barra-edicion').hidden = !modoEdicion
  renderMapa()
  if (muebleSeleccionadoId) renderPanel(muebleSeleccionadoId)
})

// --- Panel lateral: estantes del mueble seleccionado ---
function renderFilaEstante(estante) {
  const bajo = estante.producto_id && estante.stock_logico_actual <= estante.stock_minimo_alerta

  const cuerpo = estante.producto
    ? `
      <strong>${estante.producto.codigo} - ${estante.producto.nombre}</strong>
      <div class="estante-stock ${bajo ? 'bajo' : ''}">
        Stock: ${estante.stock_logico_actual} / ${estante.capacidad_maxima}${bajo ? ' ⚠️' : ''}
      </div>
    `
    : '<span class="estante-vacio">Vacío</span>'

  const acciones = []
  if (estante.producto) {
    acciones.push(`<button type="button" class="secundario btn-reponer" data-id="${estante.id}">Reponer</button>`)
  }
  if (modoEdicion) {
    acciones.push(estante.producto
      ? `<button type="button" class="secundario btn-quitar-producto" data-id="${estante.id}">Quitar producto</button>`
      : `<button type="button" class="secundario btn-asignar-producto" data-id="${estante.id}">+ Asignar producto</button>`)
  }

  return `
    <div class="fila-estante ${bajo ? 'bajo' : ''}" data-id="${estante.id}">
      <span class="numero-estante">E${estante.numero_estante}</span>
      <div class="contenido-estante">${cuerpo}</div>
      <div class="acciones-estante">
        ${acciones.join('')}
        ${modoEdicion ? `<button type="button" class="quitar-estante" data-id="${estante.id}" title="Eliminar estante">🗑 estante</button>` : ''}
      </div>
    </div>
  `
}

function renderPanel(muebleId) {
  const mueble = muebles.find((m) => m.id === muebleId)
  if (!mueble) { cerrarPanel(); return }

  muebleSeleccionadoId = muebleId
  panelEl.hidden = false

  document.getElementById('panel-titulo').textContent = `${mueble.tipo === 'R' ? '🧊' : '📦'} ${mueble.identificador}`
  document.getElementById('panel-subtitulo').textContent = mueble.tipo === 'R' ? 'Refrigeradora' : 'Góndola'
  document.getElementById('panel-acciones-edicion').hidden = !modoEdicion

  const estantesOrdenados = [...mueble.estantes].sort((a, b) => b.numero_estante - a.numero_estante)
  document.getElementById('panel-estantes').innerHTML = estantesOrdenados.map(renderFilaEstante).join('')
    || '<p style="color:#999; font-size:0.85rem">Este mueble no tiene estantes todavía.</p>'

  cargarHistorial(muebleId)
  renderMapa() // para refrescar el resaltado de "seleccionado"
}

async function cargarHistorial(muebleId) {
  const historialEl = document.getElementById('panel-historial')
  historialEl.textContent = 'Cargando...'
  const historial = await listarHistorialPorMueble(muebleId)
  historialEl.innerHTML = historial.length === 0
    ? '<p style="color:#999">Sin movimientos todavía.</p>'
    : historial.map((h) => `
      <div class="fila-historial">
        <span>${h.tipo === 'reposicion' ? '⬆️' : '⬇️'} E${h.estante?.numero_estante ?? '?'} ${h.estante?.producto?.codigo ?? ''} × ${h.cantidad}</span>
        <span>${new Date(h.fecha).toLocaleDateString()}</span>
      </div>
    `).join('')
}

// --- Agregar / eliminar estante ---
document.getElementById('btn-agregar-estante').addEventListener('click', async () => {
  const mueble = muebles.find((m) => m.id === muebleSeleccionadoId)
  if (!mueble) return
  const siguiente = Math.max(0, ...mueble.estantes.map((e) => e.numero_estante)) + 1
  try {
    await agregarEstante(mueble.id, siguiente)
    await cargarMuebles()
  } catch (e) {
    mostrarErrorMapa(e.message)
  }
})

document.getElementById('panel-estantes').addEventListener('click', async (evento) => {
  const btnEliminar = evento.target.closest('.quitar-estante')
  const btnQuitarProducto = evento.target.closest('.btn-quitar-producto')
  const btnAsignar = evento.target.closest('.btn-asignar-producto')
  const btnReponer = evento.target.closest('.btn-reponer')

  if (btnEliminar) {
    if (!confirm('¿Eliminar este estante? Se perderá la asignación de producto que tenga.')) return
    await eliminarEstante(Number(btnEliminar.dataset.id))
    await cargarMuebles()
  }

  if (btnQuitarProducto) {
    if (!confirm('¿Quitar el producto de este estante?')) return
    await quitarProductoDeEstante(Number(btnQuitarProducto.dataset.id))
    await cargarMuebles()
  }

  if (btnAsignar) abrirModalAsignar(Number(btnAsignar.dataset.id))
  if (btnReponer) abrirModalReponer(Number(btnReponer.dataset.id))
})

// --- Eliminar mueble ---
document.getElementById('btn-eliminar-mueble').addEventListener('click', async () => {
  if (!muebleSeleccionadoId) return
  if (!confirm('¿Eliminar este mueble? Se perderán todos sus estantes y asignaciones.')) return
  await eliminarMueble(muebleSeleccionadoId)
  cerrarPanel()
  await cargarMuebles()
})

// --- Modal: crear mueble ---
const modalCrearMuebleEl = document.getElementById('modal-crear-mueble')
document.getElementById('btn-agregar-mueble').addEventListener('click', () => {
  document.getElementById('form-crear-mueble').reset()
  document.getElementById('error-crear-mueble').hidden = true
  modalCrearMuebleEl.hidden = false
})
function cerrarModalCrearMueble() { modalCrearMuebleEl.hidden = true }
document.getElementById('btn-cerrar-modal-mueble').addEventListener('click', cerrarModalCrearMueble)
modalCrearMuebleEl.addEventListener('click', (evento) => { if (evento.target === modalCrearMuebleEl) cerrarModalCrearMueble() })

document.getElementById('form-crear-mueble').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-crear-mueble')
  errorEl.hidden = true
  try {
    const { x, y } = primeraCeldaLibre()
    const mueble = await crearMueble({
      tipo: document.getElementById('crear-tipo').value,
      identificador: document.getElementById('crear-identificador').value,
      posicion_x: x,
      posicion_y: y,
      estantesIniciales: Number(document.getElementById('crear-estantes').value) || 6,
    })
    cerrarModalCrearMueble()
    await cargarMuebles()
    renderPanel(mueble.id)
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Modal: asignar producto a un estante ---
const modalAsignarEl = document.getElementById('modal-asignar')
const asignarResultadoEl = document.getElementById('asignar-resultado')
let estanteActualId = null
let productoEncontrado = null

function abrirModalAsignar(estanteId) {
  estanteActualId = estanteId
  productoEncontrado = null
  document.getElementById('form-asignar').reset()
  asignarResultadoEl.textContent = ''
  document.getElementById('error-asignar').hidden = true
  modalAsignarEl.hidden = false
}
function cerrarModalAsignar() { modalAsignarEl.hidden = true }
document.getElementById('btn-cerrar-modal-asignar').addEventListener('click', cerrarModalAsignar)
modalAsignarEl.addEventListener('click', (evento) => { if (evento.target === modalAsignarEl) cerrarModalAsignar() })

async function buscarProductoAsignar(codigoCrudo) {
  const codigo = String(codigoCrudo || '').trim()
  if (!codigo) { asignarResultadoEl.textContent = ''; productoEncontrado = null; return }
  productoEncontrado = await buscarProductoPorCodigo(codigo)
  asignarResultadoEl.textContent = productoEncontrado
    ? `✅ ${productoEncontrado.codigo} - ${productoEncontrado.nombre}`
    : '⚠️ No se encontró ningún producto con ese código.'
}

document.getElementById('asignar-codigo').addEventListener('blur', (evento) => {
  buscarProductoAsignar(evento.target.value)
})

document.getElementById('btn-escanear-asignar').addEventListener('click', () => {
  abrirEscanerCamara({
    continuo: false,
    titulo: 'Escanear producto para el estante',
    onDetect: async (codigo) => {
      document.getElementById('asignar-codigo').value = codigo
      await buscarProductoAsignar(codigo)
      document.getElementById('asignar-capacidad').focus()
    },
  })
})

document.getElementById('form-asignar').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-asignar')
  errorEl.hidden = true

  if (!productoEncontrado) {
    errorEl.textContent = 'Busca un producto válido por su código antes de asignar.'
    errorEl.hidden = false
    return
  }

  try {
    await asignarProductoAEstante(estanteActualId, {
      productoId: productoEncontrado.id,
      capacidadMaxima: Number(document.getElementById('asignar-capacidad').value),
      stockMinimoAlerta: Number(document.getElementById('asignar-minimo').value),
    })
    cerrarModalAsignar()
    await cargarMuebles()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Modal: reponer ---
const modalReponerEl = document.getElementById('modal-reponer')
let estanteAReponer = null

function abrirModalReponer(estanteId) {
  const mueble = muebles.find((m) => m.id === muebleSeleccionadoId)
  estanteAReponer = mueble?.estantes.find((e) => e.id === estanteId)
  if (!estanteAReponer) return

  const sugerencia = Math.max(estanteAReponer.capacidad_maxima - estanteAReponer.stock_logico_actual, 0)
  document.getElementById('reponer-cantidad').value = sugerencia
  document.getElementById('reponer-info').textContent =
    `${estanteAReponer.producto.codigo} - ${estanteAReponer.producto.nombre} — stock actual: ${estanteAReponer.stock_logico_actual} / ${estanteAReponer.capacidad_maxima}`
  document.getElementById('error-reponer').hidden = true
  modalReponerEl.hidden = false
}
function cerrarModalReponer() { modalReponerEl.hidden = true }
document.getElementById('btn-cerrar-modal-reponer').addEventListener('click', cerrarModalReponer)
document.getElementById('btn-cancelar-reponer').addEventListener('click', cerrarModalReponer)
modalReponerEl.addEventListener('click', (evento) => { if (evento.target === modalReponerEl) cerrarModalReponer() })

document.getElementById('form-reponer').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-reponer')
  errorEl.hidden = true
  const cantidad = Number(document.getElementById('reponer-cantidad').value)

  try {
    await registrarReposicionEstante(estanteAReponer, cantidad, usuario.id)
    cerrarModalReponer()
    await cargarMuebles()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargarMuebles()
