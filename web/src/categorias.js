import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarCategorias, crearCategoria, actualizarCategoria } from './api/categorias'
import { listarProductos, crearProducto, actualizarProducto, cambiarEstadoProducto } from './api/productos'
import { listarEstantesConProducto } from './api/estantes'
import { formatearMoneda } from './moneda'
import { abrirEscanerCamara } from './lib/barcode-scanner'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const listaEl = document.getElementById('categorias-lista')
const sinCategoriasEl = document.getElementById('mensaje-sin-categorias')
const panelVacioEl = document.getElementById('productos-panel-vacio')
const panelContenidoEl = document.getElementById('productos-panel-contenido')
const tablaProductosEl = document.getElementById('tabla-productos-categoria')

let categorias = []
let productos = []
let stockPorEstante = new Map() // producto_id -> stock_logico_actual
let categoriaSeleccionadaId = null

async function cargar() {
  const [categoriasData, productosData, estantesData] = await Promise.all([
    listarCategorias(), listarProductos(), listarEstantesConProducto(),
  ])
  categorias = categoriasData
  productos = productosData
  stockPorEstante = new Map(estantesData.map((e) => [e.producto_id, e.stock_logico_actual]))

  renderListaCategorias(document.getElementById('buscador-categorias').value.trim())
  if (categoriaSeleccionadaId) renderPanelProductos()
}

function resumenCategoria(categoriaId) {
  const productosActivos = productos.filter((p) => p.categoria_id === categoriaId && p.activo)
  return {
    total: productosActivos.length,
    tieneStockBajo: productosActivos.some((p) => p.stock_actual <= p.stock_minimo),
  }
}

// --- Panel izquierdo: lista de categorías ---
function renderListaCategorias(filtro = '') {
  const texto = filtro.toLowerCase()
  const visibles = texto ? categorias.filter((c) => c.nombre.toLowerCase().includes(texto)) : categorias

  sinCategoriasEl.hidden = visibles.length > 0

  listaEl.innerHTML = visibles.map((c) => {
    const resumen = resumenCategoria(c.id)
    return `
      <div class="categoria-fila ${c.id === categoriaSeleccionadaId ? 'seleccionada' : ''}" data-id="${c.id}" style="--color:${c.color}">
        ${resumen.tieneStockBajo ? '<span class="punto-alerta-inline" title="Hay productos con stock bajo"></span>' : ''}
        <span class="nombre">${c.nombre}</span>
        <span class="badge-total">${resumen.total}</span>
      </div>
    `
  }).join('')
}

listaEl.addEventListener('click', (evento) => {
  const fila = evento.target.closest('.categoria-fila')
  if (!fila) return
  categoriaSeleccionadaId = Number(fila.dataset.id)
  renderListaCategorias(document.getElementById('buscador-categorias').value.trim())
  renderPanelProductos()
})

document.getElementById('buscador-categorias').addEventListener('input', (evento) => {
  renderListaCategorias(evento.target.value.trim())
})

// --- Panel derecho: productos de la categoría seleccionada ---
function renderPanelProductos() {
  const categoria = categorias.find((c) => c.id === categoriaSeleccionadaId)
  if (!categoria) return

  panelVacioEl.hidden = true
  panelContenidoEl.hidden = false

  document.getElementById('productos-panel-titulo').textContent = categoria.nombre
  const resumen = resumenCategoria(categoria.id)
  document.getElementById('productos-panel-subtitulo').textContent =
    `${resumen.total} producto${resumen.total === 1 ? '' : 's'} activo${resumen.total === 1 ? '' : 's'}`

  renderTablaProductos(document.getElementById('buscador-productos').value.trim())
}

function renderTablaProductos(filtro = '') {
  const texto = filtro.toLowerCase()
  const deLaCategoria = productos.filter((p) => p.categoria_id === categoriaSeleccionadaId)
  const visibles = texto
    ? deLaCategoria.filter((p) => p.nombre.toLowerCase().includes(texto) || p.codigo.toLowerCase().includes(texto))
    : deLaCategoria

  document.getElementById('mensaje-sin-productos').hidden = visibles.length > 0

  tablaProductosEl.innerHTML = visibles.map((p) => {
    const enEstante = stockPorEstante.get(p.id)
    const almacen = p.stock_actual
    const estante = enEstante ?? 0
    const total = almacen + estante
    const bajo = p.stock_actual <= p.stock_minimo
    return `
      <tr class="${bajo ? 'bajo' : ''}">
        <td>${p.codigo}</td>
        <td>${p.nombre}</td>
        <td>${formatearMoneda(p.precio_compra)}</td>
        <td>${formatearMoneda(p.precio_venta)}</td>
        <td>${almacen}</td>
        <td>${enEstante === undefined ? '—' : enEstante}</td>
        <td>${total} ${bajo ? '⚠️' : ''}</td>
        <td>${p.activo ? 'Activo' : 'Inactivo'}</td>
        <td>
          <button type="button" class="secundario" data-accion="editar" data-id="${p.id}">Editar</button>
          <button type="button" class="secundario" data-accion="toggle" data-id="${p.id}">${p.activo ? 'Desactivar' : 'Activar'}</button>
        </td>
      </tr>
    `
  }).join('')
}

document.getElementById('buscador-productos').addEventListener('input', (evento) => {
  renderTablaProductos(evento.target.value.trim())
})

tablaProductosEl.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('button')
  if (!boton) return
  const id = Number(boton.dataset.id)

  if (boton.dataset.accion === 'toggle') {
    const producto = productos.find((p) => p.id === id)
    await cambiarEstadoProducto(id, !producto.activo)
    await cargar()
  }

  if (boton.dataset.accion === 'editar') abrirModalEditarProducto(id)
})

// --- Modal: crear / editar categoría ---
const modalCategoriaEl = document.getElementById('modal-categoria')

document.getElementById('btn-nueva-categoria').addEventListener('click', () => {
  document.getElementById('modal-categoria-titulo').textContent = 'Nueva categoría'
  document.getElementById('form-categoria').reset()
  document.getElementById('categoria-id').value = ''
  document.getElementById('categoria-color').value = '#8a8570'
  document.getElementById('error-categoria').hidden = true
  modalCategoriaEl.hidden = false
})

document.getElementById('btn-editar-categoria').addEventListener('click', () => {
  const categoria = categorias.find((c) => c.id === categoriaSeleccionadaId)
  if (!categoria) return
  document.getElementById('modal-categoria-titulo').textContent = 'Editar categoría'
  document.getElementById('categoria-id').value = categoria.id
  document.getElementById('categoria-nombre').value = categoria.nombre
  document.getElementById('categoria-color').value = categoria.color
  document.getElementById('error-categoria').hidden = true
  modalCategoriaEl.hidden = false
})

function cerrarModalCategoria() { modalCategoriaEl.hidden = true }
document.getElementById('btn-cerrar-modal-categoria').addEventListener('click', cerrarModalCategoria)
modalCategoriaEl.addEventListener('click', (evento) => { if (evento.target === modalCategoriaEl) cerrarModalCategoria() })

document.getElementById('form-categoria').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-categoria')
  errorEl.hidden = true

  const id = document.getElementById('categoria-id').value
  const datos = {
    nombre: document.getElementById('categoria-nombre').value,
    color: document.getElementById('categoria-color').value,
  }

  try {
    if (id) await actualizarCategoria(Number(id), datos)
    else await crearCategoria(datos)
    cerrarModalCategoria()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Modal: crear producto (queda asignado a la categoría abierta) ---
const modalCrearProductoEl = document.getElementById('modal-crear-producto')

document.getElementById('btn-nuevo-producto').addEventListener('click', () => {
  document.getElementById('form-crear-producto').reset()
  document.getElementById('crear-stock-actual').value = 0
  document.getElementById('error-crear-producto').hidden = true
  modalCrearProductoEl.hidden = false
})

function cerrarModalCrearProducto() { modalCrearProductoEl.hidden = true }
document.getElementById('btn-cerrar-modal-crear-producto').addEventListener('click', cerrarModalCrearProducto)
modalCrearProductoEl.addEventListener('click', (evento) => { if (evento.target === modalCrearProductoEl) cerrarModalCrearProducto() })
document.getElementById('btn-escanear-crear').addEventListener('click', () => {
  abrirEscanerCamara({
    continuo: false,
    titulo: 'Escanear código del nuevo producto',
    onDetect: (codigo) => {
      document.getElementById('crear-codigo').value = codigo
      document.getElementById('crear-nombre').focus()
    },
  })
})

document.getElementById('form-crear-producto').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-crear-producto')
  errorEl.hidden = true

  try {
    await crearProducto({
      codigo: document.getElementById('crear-codigo').value,
      nombre: document.getElementById('crear-nombre').value,
      categoria_id: categoriaSeleccionadaId,
      precio_compra: Number(document.getElementById('crear-precio-compra').value),
      precio_venta: Number(document.getElementById('crear-precio-venta').value),
      stock_minimo: Number(document.getElementById('crear-stock-minimo').value),
      stock_actual: Number(document.getElementById('crear-stock-actual').value),
    })
    cerrarModalCrearProducto()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Modal: editar producto ---
const modalEditarProductoEl = document.getElementById('modal-editar-producto')

function abrirModalEditarProducto(id) {
  const producto = productos.find((p) => p.id === id)
  if (!producto) return

  const selectCategoria = document.getElementById('editar-categoria')
  selectCategoria.innerHTML = categorias.map((c) => `<option value="${c.id}">${c.nombre}</option>`).join('')

  document.getElementById('editar-id').value = producto.id
  document.getElementById('editar-codigo').value = producto.codigo
  document.getElementById('editar-nombre').value = producto.nombre
  selectCategoria.value = producto.categoria_id ?? ''
  document.getElementById('editar-precio-compra').value = producto.precio_compra
  document.getElementById('editar-precio-venta').value = producto.precio_venta
  document.getElementById('editar-stock-minimo').value = producto.stock_minimo
  document.getElementById('error-editar-producto').hidden = true
  modalEditarProductoEl.hidden = false
}

function cerrarModalEditarProducto() { modalEditarProductoEl.hidden = true }
document.getElementById('btn-cerrar-modal-editar-producto').addEventListener('click', cerrarModalEditarProducto)
document.getElementById('btn-cancelar-editar-producto').addEventListener('click', cerrarModalEditarProducto)
modalEditarProductoEl.addEventListener('click', (evento) => { if (evento.target === modalEditarProductoEl) cerrarModalEditarProducto() })
document.getElementById('btn-escanear-editar').addEventListener('click', () => {
  abrirEscanerCamara({
    continuo: false,
    titulo: 'Escanear nuevo código de barras',
    onDetect: (codigo) => {
      document.getElementById('editar-codigo').value = codigo
    },
  })
})

document.getElementById('form-editar-producto').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-editar-producto')
  errorEl.hidden = true

  try {
    // precio_compra NO se manda: con Promedio Ponderado ese costo lo
    // recalcula Recepción de Mercancía en cada compra, editarlo a mano
    // aquí rompería el Kardex.
    await actualizarProducto(Number(document.getElementById('editar-id').value), {
      codigo: document.getElementById('editar-codigo').value,
      nombre: document.getElementById('editar-nombre').value,
      categoria_id: Number(document.getElementById('editar-categoria').value) || null,
      precio_venta: Number(document.getElementById('editar-precio-venta').value),
      stock_minimo: Number(document.getElementById('editar-stock-minimo').value),
    })
    cerrarModalEditarProducto()
    await cargar()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargar()
