import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { listarProductos, crearProducto, actualizarProducto, cambiarEstadoProducto, buscarProductoPorCodigo } from './api/productos'
import { listarCategorias } from './api/categorias'
import { registrarMovimiento } from './api/movimientos'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const tablaEl = document.getElementById('tabla-productos')
const modalEl = document.getElementById('modal-editar')

let productosCache = [] // guardamos la última lista cargada para no repetir la consulta al abrir el modal de editar

async function cargarCategoriasEnSelects() {
  const categorias = await listarCategorias()
  const opciones = categorias.map((c) => `<option value="${c.id}">${c.nombre}</option>`).join('')
  document.getElementById('crear-categoria').insertAdjacentHTML('beforeend', opciones)
  document.getElementById('editar-categoria').insertAdjacentHTML('beforeend', opciones)
}

async function cargarProductos() {
  productosCache = await listarProductos()
  tablaEl.innerHTML = productosCache.map((p) => `
    <tr class="${p.stock_actual <= p.stock_minimo ? 'bajo' : ''}">
      <td>${p.codigo}</td>
      <td>${p.nombre}</td>
      <td>${p.categoria?.nombre ?? '-'}</td>
      <td>${formatearMoneda(p.precio_venta)}</td>
      <td>${p.stock_actual} ${p.stock_actual <= p.stock_minimo ? '⚠️' : ''}</td>
      <td>${p.activo ? 'Activo' : 'Inactivo'}</td>
      <td>
        <button type="button" data-accion="editar" data-id="${p.id}">Editar</button>
        <button type="button" data-accion="toggle" data-id="${p.id}">${p.activo ? 'Desactivar' : 'Activar'}</button>
      </td>
    </tr>
  `).join('')
}

// --- Recepción de mercancía: buscar por código primero ---
const codigoBuscarEl = document.getElementById('codigo-buscar')
const panelExistenteEl = document.getElementById('panel-existente')
const panelNuevoEl = document.getElementById('panel-nuevo')
let productoEncontrado = null

function ocultarPaneles() {
  panelExistenteEl.hidden = true
  panelNuevoEl.hidden = true
  productoEncontrado = null
}

codigoBuscarEl.addEventListener('blur', async () => {
  const codigo = codigoBuscarEl.value.trim()
  if (!codigo) {
    ocultarPaneles()
    return
  }

  productoEncontrado = await buscarProductoPorCodigo(codigo)

  if (productoEncontrado) {
    panelNuevoEl.hidden = true
    panelExistenteEl.hidden = false
    document.getElementById('info-existente').textContent =
      `${productoEncontrado.codigo} - ${productoEncontrado.nombre} — Categoría: ${productoEncontrado.categoria?.nombre ?? 'sin categoría'} — Precio venta: ${formatearMoneda(productoEncontrado.precio_venta)} — Stock actual: ${productoEncontrado.stock_actual}`
  } else {
    panelExistenteEl.hidden = true
    panelNuevoEl.hidden = false
    document.getElementById('crear-codigo').value = codigo
  }
})

// --- Registrar entrada (producto ya existente) ---
document.getElementById('form-entrada').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-entrada')
  errorEl.hidden = true

  try {
    await registrarMovimiento({
      producto_id: productoEncontrado.id,
      tipo: 'entrada',
      cantidad: Number(document.getElementById('entrada-cantidad').value),
      motivo: 'Recepción de mercancía',
      usuario_id: usuario.id,
    })
    evento.target.reset()
    codigoBuscarEl.value = ''
    ocultarPaneles()
    await cargarProductos()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Crear (producto nuevo, código ya viene del buscador de arriba) ---
document.getElementById('form-crear').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-crear')
  errorEl.hidden = true

  try {
    await crearProducto({
      codigo: document.getElementById('crear-codigo').value,
      nombre: document.getElementById('crear-nombre').value,
      categoria_id: document.getElementById('crear-categoria').value || null,
      precio_compra: Number(document.getElementById('crear-precio-compra').value),
      precio_venta: Number(document.getElementById('crear-precio-venta').value),
      stock_minimo: Number(document.getElementById('crear-stock-minimo').value),
      stock_actual: Number(document.getElementById('crear-stock-actual').value),
    })
    evento.target.reset()
    codigoBuscarEl.value = ''
    ocultarPaneles()
    await cargarProductos()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Editar / Activar-Desactivar (un solo listener para toda la tabla) ---
tablaEl.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('button')
  if (!boton) return
  const id = Number(boton.dataset.id)

  if (boton.dataset.accion === 'toggle') {
    const producto = productosCache.find((p) => p.id === id)
    await cambiarEstadoProducto(id, !producto.activo)
    await cargarProductos()
  }

  if (boton.dataset.accion === 'editar') {
    const producto = productosCache.find((p) => p.id === id)
    document.getElementById('editar-id').value = producto.id
    document.getElementById('editar-codigo').value = producto.codigo
    document.getElementById('editar-nombre').value = producto.nombre
    document.getElementById('editar-categoria').value = producto.categoria_id ?? ''
    document.getElementById('editar-precio-compra').value = producto.precio_compra
    document.getElementById('editar-precio-venta').value = producto.precio_venta
    document.getElementById('editar-stock-minimo').value = producto.stock_minimo
    modalEl.hidden = false
  }
})

function cerrarModal() {
  modalEl.hidden = true
  document.getElementById('error-editar').hidden = true
}
document.getElementById('btn-cerrar-modal').addEventListener('click', cerrarModal)
document.getElementById('btn-cancelar-editar').addEventListener('click', cerrarModal)
modalEl.addEventListener('click', (evento) => {
  if (evento.target === modalEl) cerrarModal() // clic en el fondo oscuro, no en la cajita
})

document.getElementById('form-editar').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-editar')
  errorEl.hidden = true

  try {
    await actualizarProducto(Number(document.getElementById('editar-id').value), {
      codigo: document.getElementById('editar-codigo').value,
      nombre: document.getElementById('editar-nombre').value,
      categoria_id: document.getElementById('editar-categoria').value || null,
      precio_compra: Number(document.getElementById('editar-precio-compra').value),
      precio_venta: Number(document.getElementById('editar-precio-venta').value),
      stock_minimo: Number(document.getElementById('editar-stock-minimo').value),
    })
    cerrarModal()
    await cargarProductos()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

await cargarCategoriasEnSelects()
await cargarProductos()
