import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { buscarProductoPorCodigo } from './api/productos'
import { obtenerClienteGenerico, buscarClientes, crearCliente } from './api/clientes'
import { crearFactura } from './api/facturas'
import { registrarCobro } from './api/pagos'
import { formatearMoneda } from './moneda'
import { abrirEscanerCamara, configurarReceptorCelular } from './lib/barcode-scanner'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const UMBRAL_IDENTIFICACION = 700 // soles — sobre este monto, SUNAT exige identificar al comprador

let carrito = [] // { producto_id, codigo, nombre, cantidad, precio_unitario }
let clienteActual = await obtenerClienteGenerico()
mostrarCliente()

function mostrarCliente() {
  document.getElementById('cliente-nombre').textContent =
    clienteActual.es_generico ? clienteActual.nombre : `${clienteActual.nombre} (${clienteActual.documento})`
}

// --- Carrito ---
function agregarAlCarrito(producto) {
  const existente = carrito.find((linea) => linea.producto_id === producto.id)
  if (existente) {
    existente.cantidad += 1
  } else {
    carrito.push({
      producto_id: producto.id,
      codigo: producto.codigo,
      nombre: producto.nombre,
      cantidad: 1,
      precio_unitario: producto.precio_venta,
    })
  }
  renderCarrito()
}

function renderCarrito() {
  document.getElementById('carrito').innerHTML = carrito.map((linea, indice) => `
    <tr>
      <td>${linea.codigo} - ${linea.nombre}</td>
      <td><input type="number" class="cantidad-linea" data-indice="${indice}" min="1" value="${linea.cantidad}" style="width: 70px"></td>
      <td>${formatearMoneda(linea.precio_unitario)}</td>
      <td>${formatearMoneda(linea.cantidad * linea.precio_unitario)}</td>
      <td><button type="button" class="secundario btn-quitar-linea" data-indice="${indice}">✕</button></td>
    </tr>
  `).join('')
  recalcularTotales()
}

document.getElementById('carrito').addEventListener('input', (evento) => {
  if (!evento.target.classList.contains('cantidad-linea')) return
  const indice = Number(evento.target.dataset.indice)
  carrito[indice].cantidad = Math.max(Number(evento.target.value) || 1, 1)
  recalcularTotales()
  // Actualizamos solo el subtotal de esa fila, sin redibujar toda la
  // tabla (así el usuario no pierde el foco mientras escribe).
  const fila = evento.target.closest('tr')
  fila.children[3].textContent = formatearMoneda(carrito[indice].cantidad * carrito[indice].precio_unitario)
})

document.getElementById('carrito').addEventListener('click', (evento) => {
  const boton = evento.target.closest('.btn-quitar-linea')
  if (!boton) return
  carrito.splice(Number(boton.dataset.indice), 1)
  renderCarrito()
})

function calcularTotales() {
  const subtotal = carrito.reduce((suma, l) => suma + l.cantidad * l.precio_unitario, 0)
  const impuestoPct = Number(document.getElementById('impuesto').value) || 0
  const total = subtotal + subtotal * (impuestoPct / 100)
  return { subtotal, total }
}

function recalcularTotales() {
  const { subtotal, total } = calcularTotales()
  document.getElementById('total-subtotal').textContent = formatearMoneda(subtotal)
  document.getElementById('total-general').textContent = formatearMoneda(total)
  if (!modalCheckoutEl.hidden) recalcularPagos() // el modal puede seguir abierto si cambian cantidades
}
document.getElementById('impuesto').addEventListener('input', recalcularTotales)

// --- Escaneo de productos ---
async function procesarCodigoPos(codigoCrudo) {
  const errorEl = document.getElementById('error-scan')
  errorEl.hidden = true

  const codigo = String(codigoCrudo || '').trim()
  if (!codigo) return null

  const producto = await buscarProductoPorCodigo(codigo)
  if (!producto) {
    const msg = `No se encontró ningún producto con el código "${codigo}".`
    errorEl.textContent = msg
    errorEl.hidden = false
    return { aviso: true, mensaje: `⚠️ ${msg}` }
  }

  agregarAlCarrito(producto)
  const linea = carrito.find((l) => l.producto_id === producto.id)
  return { mensaje: `✅ ${producto.nombre} (×${linea?.cantidad ?? 1})` }
}

document.getElementById('form-scan').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const input = document.getElementById('codigo-scan')
  const codigo = input.value.trim()
  if (!codigo) return

  await procesarCodigoPos(codigo)
  input.value = ''
  input.focus() // listo para el siguiente escaneo, sin que el cajero tenga que hacer clic
})

document.getElementById('btn-escanear-camara').addEventListener('click', () => {
  abrirEscanerCamara({
    continuo: true,
    titulo: 'Escanear productos para la venta',
    onDetect: (codigo) => procesarCodigoPos(codigo),
  })
})

configurarReceptorCelular({
  modulo: 'pos',
  botonAbrirEl: document.getElementById('btn-vincular-celular'),
  bannerEl: document.getElementById('banner-lector-remoto'),
  onRemoteScan: (codigo) => procesarCodigoPos(codigo),
})

// --- Cambiar cliente ---
const modalClienteEl = document.getElementById('modal-cliente')
const buscarClienteEl = document.getElementById('buscar-cliente')
const resultadosEl = document.getElementById('resultados-cliente')

function abrirModalCliente() {
  buscarClienteEl.value = ''
  resultadosEl.innerHTML = ''
  document.getElementById('form-cliente-nuevo').reset()
  document.getElementById('error-cliente-nuevo').hidden = true
  modalClienteEl.hidden = false
}
function cerrarModalCliente() {
  modalClienteEl.hidden = true
}
document.getElementById('btn-cambiar-cliente').addEventListener('click', abrirModalCliente)
document.getElementById('btn-cerrar-modal-cliente').addEventListener('click', cerrarModalCliente)
modalClienteEl.addEventListener('click', (evento) => { if (evento.target === modalClienteEl) cerrarModalCliente() })

buscarClienteEl.addEventListener('input', async () => {
  const texto = buscarClienteEl.value.trim()
  if (texto.length < 2) {
    resultadosEl.innerHTML = ''
    return
  }
  const encontrados = await buscarClientes(texto)
  resultadosEl.innerHTML = encontrados.map((c) => `
    <li style="padding: 0.4rem 0; border-bottom: 1px solid #eee">
      <button type="button" class="secundario btn-elegir-cliente" data-id="${c.id}" style="width:100%; text-align:left">
        ${c.nombre} — ${c.documento ?? 'sin documento'}
      </button>
    </li>
  `).join('') || '<li style="color:#777">Sin resultados.</li>'
})

resultadosEl.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('.btn-elegir-cliente')
  if (!boton) return
  const id = Number(boton.dataset.id)
  const encontrados = await buscarClientes(buscarClienteEl.value.trim())
  clienteActual = encontrados.find((c) => c.id === id)
  mostrarCliente()
  cerrarModalCliente()
})

document.getElementById('form-cliente-nuevo').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error-cliente-nuevo')
  errorEl.hidden = true

  const nombre = document.getElementById('nuevo-nombre').value
  const documento = document.getElementById('nuevo-documento').value
  const tipoDocumento = Number(document.getElementById('nuevo-tipo-doc').value)

  try {
    await crearCliente({ nombre, documento, tipo_documento: tipoDocumento })
    const [nuevo] = await buscarClientes(documento)
    clienteActual = nuevo
    mostrarCliente()
    cerrarModalCliente()
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})

// --- Checkout: "Generar pago" abre un modal que bloquea el carrito ---
const modalCheckoutEl = document.getElementById('modal-checkout')
const listaPagosEl = document.getElementById('lista-pagos')

const METODOS = [
  { valor: 'efectivo', icono: '💵', texto: 'Efectivo' },
  { valor: 'tarjeta', icono: '💳', texto: 'Tarjeta' },
  { valor: 'yape_plin', icono: '📱', texto: 'Yape/Plin' },
]

let pagos = [] // { metodo: 'efectivo' | 'tarjeta' | 'yape_plin', monto: number, confirmado?: boolean }

document.getElementById('btn-generar-pago').addEventListener('click', () => {
  const errorEl = document.getElementById('error-generar-pago')
  errorEl.hidden = true
  if (carrito.length === 0) {
    errorEl.textContent = 'El carrito está vacío.'
    errorEl.hidden = false
    return
  }

  const { total } = calcularTotales()
  pagos = [{ metodo: 'efectivo', monto: Number(total.toFixed(2)) }] // punto de partida cómodo: todo en efectivo
  document.getElementById('checkout-total').textContent = formatearMoneda(total)
  document.getElementById('error-cobro').hidden = true
  renderPagos()
  modalCheckoutEl.hidden = false
})

function cerrarCheckout() {
  modalCheckoutEl.hidden = true
}
document.getElementById('btn-cerrar-checkout').addEventListener('click', cerrarCheckout)
document.getElementById('btn-cancelar-checkout').addEventListener('click', cerrarCheckout)

function renderPagos() {
  listaPagosEl.innerHTML = pagos.map((pago, indice) => `
    <div class="linea-pago" data-indice="${indice}">
      <div class="metodo-tiles">
        ${METODOS.map((m) => `
          <div class="metodo-tile ${pago.metodo === m.valor ? 'seleccionado' : ''}" data-metodo="${m.valor}">
            <span class="icono">${m.icono}</span>${m.texto}
          </div>
        `).join('')}
      </div>
      <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:1rem">
        <div class="monto-pago">
          <label>Monto</label>
          <input type="number" class="pago-monto" data-indice="${indice}" step="0.01" min="0" value="${pago.monto}">
        </div>
        ${pagos.length > 1 ? `<button type="button" class="secundario btn-quitar-pago" data-indice="${indice}">Quitar</button>` : ''}
      </div>
      ${pago.metodo === 'yape_plin' ? `
        <div style="margin-top: 0.75rem; border-top: 1px solid #ddd; padding-top: 0.75rem">
          <button type="button" class="btn-mostrar-qr" data-indice="${indice}">Mostrar QR</button>
          <span style="margin-left: 0.5rem; font-size: 0.85rem; color: ${pago.confirmado ? '#3f6b4a' : '#a00'}">
            ${pago.confirmado ? '✅ Pago confirmado' : 'Pago aún no confirmado'}
          </span>
        </div>
      ` : ''}
    </div>
  `).join('')
  recalcularPagos()
}

function recalcularPagos() {
  const { total } = calcularTotales()
  const totalPagado = pagos.reduce((suma, p) => suma + (Number(p.monto) || 0), 0)
  const diferencia = totalPagado - total

  document.getElementById('checkout-total').textContent = formatearMoneda(total)
  document.getElementById('pago-total-pagado').textContent = formatearMoneda(totalPagado)

  const diferenciaEl = document.getElementById('pago-diferencia')
  if (diferencia >= 0) {
    diferenciaEl.textContent = diferencia > 0 ? `Vuelto: ${formatearMoneda(diferencia)}` : ''
    diferenciaEl.style.color = ''
  } else {
    diferenciaEl.textContent = `Falta: ${formatearMoneda(Math.abs(diferencia))}`
    diferenciaEl.style.color = '#a00'
  }
}

// --- Pantalla completa del QR de Yape/Plin ---
// Primero se pide el monto (en la propia tarjeta de la línea), y solo al
// presionar "Mostrar QR" se tapa TODO lo demás para que el cliente, al
// escanear, no vea nada del carrito ni de los otros métodos de pago.
const pantallaQrEl = document.getElementById('pantalla-qr')
let indiceQrActual = null

function abrirPantallaQr(indice) {
  const pago = pagos[indice]
  if (!pago.monto || Number(pago.monto) <= 0) return

  indiceQrActual = indice
  document.getElementById('qr-completa-monto').textContent = formatearMoneda(pago.monto)
  pantallaQrEl.hidden = false
}

// "Pago hecho" es la confirmación manual real: el cajero vio en su celular
// que el dinero llegó. La "✕" en la esquina, en cambio, solo cierra la
// pantalla sin confirmar nada (ej. el cliente se arrepintió o hubo que
// cancelar el cobro) — cerrar la pantalla ya NO implica que se pagó.
document.getElementById('btn-qr-completa-pago-hecho').addEventListener('click', () => {
  if (indiceQrActual !== null) pagos[indiceQrActual].confirmado = true
  pantallaQrEl.hidden = true
  indiceQrActual = null
  renderPagos()
})

document.getElementById('btn-qr-completa-cerrar').addEventListener('click', () => {
  pantallaQrEl.hidden = true
  indiceQrActual = null
  renderPagos()
})

document.getElementById('btn-agregar-pago').addEventListener('click', () => {
  pagos.push({ metodo: 'efectivo', monto: 0 })
  renderPagos()
})

listaPagosEl.addEventListener('input', (evento) => {
  if (!evento.target.classList.contains('pago-monto')) return
  const indice = Number(evento.target.dataset.indice)
  pagos[indice].monto = Number(evento.target.value) || 0
  pagos[indice].confirmado = false // el monto cambió, hay que volver a mostrar el QR y confirmar
  recalcularPagos()
})

listaPagosEl.addEventListener('click', (evento) => {
  const botonQuitar = evento.target.closest('.btn-quitar-pago')
  if (botonQuitar) {
    pagos.splice(Number(botonQuitar.dataset.indice), 1)
    renderPagos()
    return
  }

  const botonQr = evento.target.closest('.btn-mostrar-qr')
  if (botonQr) {
    abrirPantallaQr(Number(botonQr.dataset.indice))
    return
  }

  const tile = evento.target.closest('.metodo-tile')
  if (tile) {
    const indice = Number(tile.closest('.linea-pago').dataset.indice)
    pagos[indice].metodo = tile.dataset.metodo
    pagos[indice].confirmado = false
    renderPagos()
  }
})

// --- Confirmar venta ---
document.getElementById('btn-confirmar-venta').addEventListener('click', async () => {
  const errorEl = document.getElementById('error-cobro')
  errorEl.hidden = true

  const { total } = calcularTotales()
  const pideFactura = document.getElementById('pide-factura').checked
  const requiereClienteReal = pideFactura || total > UMBRAL_IDENTIFICACION

  if (requiereClienteReal && clienteActual.es_generico) {
    errorEl.textContent = pideFactura
      ? 'Para emitir factura necesitas identificar al cliente (con RUC).'
      : `Ventas mayores a S/ ${UMBRAL_IDENTIFICACION} requieren identificar al cliente.`
    errorEl.hidden = false
    cerrarCheckout()
    abrirModalCliente()
    return
  }

  if (pideFactura && clienteActual.tipo_documento !== 6) {
    errorEl.textContent = 'El cliente seleccionado no tiene RUC — no se puede emitir factura, solo boleta.'
    errorEl.hidden = false
    return
  }

  const totalPagado = pagos.reduce((suma, p) => suma + (Number(p.monto) || 0), 0)
  if (totalPagado < total) {
    errorEl.textContent = 'La suma de los pagos no cubre el total a cobrar.'
    errorEl.hidden = false
    return
  }

  const yapeSinConfirmar = pagos.some((p) => p.metodo === 'yape_plin' && Number(p.monto) > 0 && !p.confirmado)
  if (yapeSinConfirmar) {
    errorEl.textContent = 'Primero muestra el QR y confirma que el pago por Yape/Plin llegó.'
    errorEl.hidden = false
    return
  }

  try {
    const impuestoPct = Number(document.getElementById('impuesto').value) || 0
    const items = carrito.map((l) => ({
      producto_id: l.producto_id, cantidad: l.cantidad, precio_unitario: l.precio_unitario,
    }))
    const { id: facturaId } = await crearFactura(clienteActual.id, items, usuario.id, impuestoPct)

    // Registramos cada método de pago por su monto realmente aplicado a
    // la venta (si pagaron de más en efectivo, ese exceso es el vuelto
    // y no se cuenta como pago — por eso topamos con "restante").
    let restante = total
    for (const pago of pagos) {
      if (restante <= 0) break
      const montoAplicado = Math.min(Number(pago.monto) || 0, restante)
      if (montoAplicado <= 0) continue
      await registrarCobro(facturaId, montoAplicado, pago.metodo, usuario.id)
      restante -= montoAplicado
    }

    window.location.href = `/factura-ver.html?id=${facturaId}`
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})
