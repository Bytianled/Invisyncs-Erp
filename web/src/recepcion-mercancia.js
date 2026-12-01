import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { buscarProductoPorCodigo, crearProducto, recibirStock } from './api/productos'
import { listarCategorias, crearCategoria } from './api/categorias'
import { listarRecepciones } from './api/movimientos'
import { formatearMoneda } from './moneda'
import { abrirEscanerCamara, configurarReceptorCelular } from './lib/barcode-scanner'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const selectCategoriaEl = document.getElementById('nuevo-categoria')
const camposNuevaCategoriaEl = document.getElementById('nuevo-categoria-campos')

async function cargarCategoriasEnSelect() {
  const categorias = await listarCategorias()
  selectCategoriaEl.innerHTML = '<option value="">-- Sin categoría --</option>'
    + categorias.map((c) => `<option value="${c.id}">${c.nombre}</option>`).join('')
    + '<option value="__nueva__">+ Nueva categoría...</option>'
}
await cargarCategoriasEnSelect()

// Si el producto tampoco encaja en ninguna categoría existente, este mismo
// formulario deja crear una al vuelo en vez de obligar a ir a Categorías.
selectCategoriaEl.addEventListener('change', () => {
  const esNueva = selectCategoriaEl.value === '__nueva__'
  camposNuevaCategoriaEl.hidden = !esNueva

  // Si el usuario había escrito algo y se arrepiente (vuelve a elegir una
  // categoría existente), no dejamos ese texto/color "fantasma" flotando
  // por si vuelve a marcar "+ Nueva categoría..." más adelante.
  if (!esNueva) {
    document.getElementById('nuevo-categoria-nombre').value = ''
    document.getElementById('nuevo-categoria-color').value = '#8a8570'
  }
})

// Pantalla pensada para ir rápido con el lector de código de barras: si el
// producto ya existe, solo pide cantidad + costo + vencimiento. Si el
// código es nuevo, pide los datos mínimos para darlo de alta ahí mismo
// (Categorías sigue siendo el lugar para editar precio/categoría de algo
// ya existente). El costo unitario de cada línea alimenta el Kardex: al
// confirmar, recalcula el costo promedio ponderado del producto.
let recepcion = [] // { producto_id, codigo, nombre, cantidad, costo_unitario, fecha_vencimiento }

const tablaEl = document.getElementById('tabla-recepcion')
const mensajeVacioEl = document.getElementById('mensaje-vacio')
const inputCodigoEl = document.getElementById('codigo-scan')

function renderTabla() {
  mensajeVacioEl.hidden = recepcion.length > 0

  tablaEl.innerHTML = recepcion.map((linea, indice) => `
    <tr>
      <td>${linea.codigo}</td>
      <td>${linea.nombre}</td>
      <td><input type="number" class="cantidad-linea" data-indice="${indice}" min="1" value="${linea.cantidad}" style="width: 80px"></td>
      <td><input type="number" class="costo-linea" data-indice="${indice}" min="0" step="0.01" value="${linea.costo_unitario}" style="width: 90px"></td>
      <td><input type="date" class="vencimiento-linea" data-indice="${indice}" value="${linea.fecha_vencimiento}"></td>
      <td><button type="button" class="secundario btn-quitar-linea" data-indice="${indice}">✕</button></td>
    </tr>
  `).join('')
}

function agregarARecepcion(producto) {
  const existente = recepcion.find((l) => l.producto_id === producto.id)
  if (existente) {
    existente.cantidad += 1
  } else {
    recepcion.push({
      producto_id: producto.id, codigo: producto.codigo, nombre: producto.nombre,
      cantidad: 1, costo_unitario: Number(producto.precio_compra) || 0, fecha_vencimiento: '',
    })
  }
  renderTabla()
}

async function procesarCodigoRecepcion(codigoCrudo) {
  const errorEl = document.getElementById('error-scan')
  errorEl.hidden = true

  const codigo = String(codigoCrudo || '').trim()
  if (!codigo) return null

  const producto = await buscarProductoPorCodigo(codigo)
  if (!producto) {
    abrirModalProductoNuevo(codigo)
    return {
      cerrar: true,
      aviso: true,
      mensaje: `🆕 Código nuevo (${codigo}) — completa sus datos en pantalla`,
    }
  }

  agregarARecepcion(producto)
  const linea = recepcion.find((l) => l.producto_id === producto.id)
  return {
    cerrar: false,
    mensaje: `✅ ${producto.nombre} (cant: ${linea?.cantidad ?? 1})`,
  }
}

document.getElementById('form-scan').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const codigo = inputCodigoEl.value.trim()
  if (!codigo) return

  await procesarCodigoRecepcion(codigo)
  inputCodigoEl.value = ''
  inputCodigoEl.focus() // listo para el siguiente escaneo sin que el usuario tenga que hacer clic
})

document.getElementById('btn-escanear-camara').addEventListener('click', () => {
  abrirEscanerCamara({
    continuo: true,
    titulo: 'Escanear productos a recibir',
    subtitulo: 'Enfoca cada código de barras. Si es un producto nuevo, se abrirá su ficha automáticamente.',
    onDetect: (codigo) => procesarCodigoRecepcion(codigo),
  })
})

configurarReceptorCelular({
  modulo: 'recepcion',
  botonAbrirEl: document.getElementById('btn-vincular-celular'),
  bannerEl: document.getElementById('banner-lector-remoto'),
  onRemoteScan: (codigo) => procesarCodigoRecepcion(codigo),
})

// --- Modal: el código escaneado todavía no existe en el catálogo ---
const modalNuevoEl = document.getElementById('modal-producto-nuevo')
let codigoNuevoPendiente = null

function abrirModalProductoNuevo(codigo) {
  codigoNuevoPendiente = codigo
  document.getElementById('nuevo-codigo-texto').textContent = codigo
  document.getElementById('form-producto-nuevo').reset()
  camposNuevaCategoriaEl.hidden = true
  document.getElementById('error-producto-nuevo').hidden = true
  modalNuevoEl.hidden = false
}

function cerrarModalProductoNuevo() {
  modalNuevoEl.hidden = true
  codigoNuevoPendiente = null
  inputCodigoEl.focus()
}
document.getElementById('btn-cerrar-modal-nuevo').addEventListener('click', cerrarModalProductoNuevo)
modalNuevoEl.addEventListener('click', (evento) => { if (evento.target === modalNuevoEl) cerrarModalProductoNuevo() })

document.getElementById('form-producto-nuevo').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-producto-nuevo')
  errorEl.hidden = true

  try {
    let categoriaId = selectCategoriaEl.value || null

    if (categoriaId === '__nueva__') {
      const nombreCategoria = document.getElementById('nuevo-categoria-nombre').value.trim()
      if (!nombreCategoria) {
        errorEl.textContent = 'Ponle un nombre a la nueva categoría.'
        errorEl.hidden = false
        return
      }
      const categoria = await crearCategoria({
        nombre: nombreCategoria,
        color: document.getElementById('nuevo-categoria-color').value,
      })
      categoriaId = categoria.id
    }

    const producto = await crearProducto({
      codigo: codigoNuevoPendiente,
      nombre: document.getElementById('nuevo-nombre').value,
      categoria_id: categoriaId,
      precio_compra: Number(document.getElementById('nuevo-precio-compra').value),
      precio_venta: Number(document.getElementById('nuevo-precio-venta').value),
      stock_minimo: Number(document.getElementById('nuevo-stock-minimo').value),
      stock_actual: 0, // el stock lo suma la propia recepción al confirmar, no se duplica aquí
    })
    if (categoriaId && selectCategoriaEl.value === '__nueva__') await cargarCategoriasEnSelect()
    agregarARecepcion(producto)
    cerrarModalProductoNuevo()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

tablaEl.addEventListener('input', (evento) => {
  const indice = Number(evento.target.dataset.indice)
  if (evento.target.classList.contains('cantidad-linea')) {
    recepcion[indice].cantidad = Math.max(Number(evento.target.value) || 1, 1)
  }
  if (evento.target.classList.contains('costo-linea')) {
    recepcion[indice].costo_unitario = Math.max(Number(evento.target.value) || 0, 0)
  }
  if (evento.target.classList.contains('vencimiento-linea')) {
    recepcion[indice].fecha_vencimiento = evento.target.value
  }
})

tablaEl.addEventListener('click', (evento) => {
  const boton = evento.target.closest('.btn-quitar-linea')
  if (!boton) return
  recepcion.splice(Number(boton.dataset.indice), 1)
  renderTabla()
})

document.getElementById('btn-confirmar-recepcion').addEventListener('click', async () => {
  const errorEl = document.getElementById('error-confirmar')
  const exitoEl = document.getElementById('mensaje-exito')
  errorEl.hidden = true
  exitoEl.hidden = true

  if (recepcion.length === 0) {
    errorEl.textContent = 'Escanea al menos un producto antes de confirmar.'
    errorEl.hidden = false
    return
  }

  try {
    // Secuencial (no Promise.all): cada línea lee y actualiza el stock Y
    // el costo promedio del producto, así que si dos líneas fueran el
    // mismo producto en paralelo se pisarían el resultado.
    for (const linea of recepcion) {
      await recibirStock(linea.producto_id, linea.cantidad, linea.costo_unitario, usuario.id, linea.fecha_vencimiento || undefined)
    }
    exitoEl.textContent = `Recepción confirmada: ${recepcion.length} producto${recepcion.length === 1 ? '' : 's'} sumado${recepcion.length === 1 ? '' : 's'} al almacén.`
    exitoEl.hidden = false
    recepcion = []
    renderTabla()
    await cargarHistorial()
    inputCodigoEl.focus()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Historial: lo que ya quedó registrado en la base de datos ---
// La tabla de arriba es solo temporal (se vacía al confirmar); esta muestra
// las entradas reales guardadas, para comprobar que cada ingreso se registró.
async function cargarHistorial() {
  const errorEl = document.getElementById('error-historial')
  errorEl.hidden = true
  try {
    const historial = await listarRecepciones()
    document.getElementById('mensaje-sin-historial').hidden = historial.length > 0
    document.getElementById('tabla-historial').innerHTML = historial.map((m) => `
      <tr>
        <td>${new Date(m.fecha).toLocaleString()}</td>
        <td>${m.producto?.codigo ?? '-'}</td>
        <td>${m.producto?.nombre ?? '-'}</td>
        <td>${m.cantidad}</td>
        <td>${m.costo_unitario != null ? formatearMoneda(m.costo_unitario) : '—'}</td>
        <td>${m.fecha_vencimiento ?? '—'}</td>
        <td>${m.usuario?.nombre ?? '-'}</td>
      </tr>
    `).join('')
  } catch (e) {
    errorEl.textContent = 'No se pudo cargar el historial: ' + e.message
    errorEl.hidden = false
  }
}

renderTabla()
await cargarHistorial()
