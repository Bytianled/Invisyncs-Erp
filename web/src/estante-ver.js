import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { obtenerEstante } from './api/estantes'
import { listarAsignacionesPorEstante, crearAsignacion, actualizarAsignacion, eliminarAsignacion } from './api/estanteProductos'
import { buscarProductoPorCodigo } from './api/productos'
import { registrarReposicion, listarHistorialPorEstante } from './api/movimientosEstante'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const id = Number(new URLSearchParams(window.location.search).get('id'))
const contenidoEl = document.getElementById('contenido')
const modalEl = document.getElementById('modal-editar')
const modalReponerEl = document.getElementById('modal-reponer')

function cerrarModal() {
  modalEl.hidden = true
  document.getElementById('error-editar').hidden = true
}
document.getElementById('btn-cerrar-modal').addEventListener('click', cerrarModal)
document.getElementById('btn-cancelar-editar').addEventListener('click', cerrarModal)
modalEl.addEventListener('click', (evento) => { if (evento.target === modalEl) cerrarModal() })

if (!id) {
  contenidoEl.innerHTML = '<p>Estantería no especificada.</p>'
} else {
  const estante = await obtenerEstante(id)
  let asignacionesCache = []
  let productoEncontrado = null

  contenidoEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center">
      <h2>${estante.nombre}</h2>
      <a href="/estantes.html"><button type="button" class="secundario">← Volver</button></a>
    </div>
    <p style="color:#777">${estante.ubicacion ?? 'Sin ubicación asignada'}</p>

    <h3>Asignar producto a esta estantería</h3>
    <form id="form-crear" class="form-grid">
      <label>Código de producto
        <input type="text" id="codigo" placeholder="Escanea o escribe el código" required />
      </label>
      <div class="full" id="resultado-busqueda" style="font-size: 0.9rem; color: #555"></div>
      <label>Capacidad máxima<input type="number" id="capacidad" min="1" required /></label>
      <label>Stock mínimo de alerta<input type="number" id="minimo" min="0" value="0" required /></label>
      <p class="error full" id="error-crear" hidden></p>
      <div class="full"><button type="submit">Asignar</button></div>
    </form>

    <h3>Productos en esta estantería</h3>
    <table>
      <thead><tr><th>Producto</th><th>Capacidad máx.</th><th>Mínimo alerta</th><th>Stock lógico</th><th></th></tr></thead>
      <tbody id="tabla-asignaciones"></tbody>
    </table>

    <h3>Historial de reposiciones</h3>
    <table>
      <thead><tr><th>Fecha</th><th>Producto</th><th>Cantidad</th><th>Usuario</th></tr></thead>
      <tbody id="tabla-historial"></tbody>
    </table>
  `

  const resultadoEl = document.getElementById('resultado-busqueda')
  const tablaEl = document.getElementById('tabla-asignaciones')

  async function cargarAsignaciones() {
    asignacionesCache = await listarAsignacionesPorEstante(id)
    tablaEl.innerHTML = asignacionesCache.map((a) => `
      <tr class="${a.stock_logico_actual <= a.stock_minimo_alerta ? 'bajo' : ''}">
        <td>${a.producto?.codigo} - ${a.producto?.nombre}</td>
        <td>${a.capacidad_maxima}</td>
        <td>${a.stock_minimo_alerta}</td>
        <td>${a.stock_logico_actual}</td>
        <td>
          <button type="button" data-accion="reponer" data-id="${a.id}">Reponer</button>
          <button type="button" data-accion="editar" data-id="${a.id}">Editar</button>
          <button type="button" data-accion="eliminar" data-id="${a.id}">Eliminar</button>
        </td>
      </tr>
    `).join('')
  }

  async function cargarHistorial() {
    const historial = await listarHistorialPorEstante(id)
    document.getElementById('tabla-historial').innerHTML = historial.map((m) => `
      <tr>
        <td>${new Date(m.fecha).toLocaleString()}</td>
        <td>${m.estante_producto?.producto?.codigo ?? ''} - ${m.estante_producto?.producto?.nombre ?? ''}</td>
        <td>${m.cantidad}</td>
        <td>${m.usuario?.nombre ?? '-'}</td>
      </tr>
    `).join('')
  }

  document.getElementById('codigo').addEventListener('blur', async (evento) => {
    const codigo = evento.target.value.trim()
    if (!codigo) {
      resultadoEl.textContent = ''
      productoEncontrado = null
      return
    }
    productoEncontrado = await buscarProductoPorCodigo(codigo)
    resultadoEl.textContent = productoEncontrado
      ? `✅ ${productoEncontrado.codigo} - ${productoEncontrado.nombre}`
      : '⚠️ No se encontró ningún producto con ese código.'
  })

  document.getElementById('form-crear').addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const errorEl = document.getElementById('error-crear')
    errorEl.hidden = true

    if (!productoEncontrado) {
      errorEl.textContent = 'Busca un producto válido por su código antes de asignar.'
      errorEl.hidden = false
      return
    }

    try {
      await crearAsignacion({
        producto_id: productoEncontrado.id,
        estante_id: id,
        capacidad_maxima: Number(document.getElementById('capacidad').value),
        stock_minimo_alerta: Number(document.getElementById('minimo').value),
      })
      evento.target.reset()
      resultadoEl.textContent = ''
      productoEncontrado = null
      await cargarAsignaciones()
    } catch (e) {
      errorEl.textContent = e.message
      errorEl.hidden = false
    }
  })

  tablaEl.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button')
    if (!boton) return
    const asignacionId = Number(boton.dataset.id)

    if (boton.dataset.accion === 'eliminar') {
      if (!confirm('¿Quitar este producto de la estantería?')) return
      await eliminarAsignacion(asignacionId)
      await cargarAsignaciones()
    }

    if (boton.dataset.accion === 'editar') {
      const asignacion = asignacionesCache.find((a) => a.id === asignacionId)
      document.getElementById('editar-id').value = asignacion.id
      document.getElementById('editar-capacidad').value = asignacion.capacidad_maxima
      document.getElementById('editar-minimo').value = asignacion.stock_minimo_alerta
      modalEl.hidden = false
    }

    if (boton.dataset.accion === 'reponer') {
      const asignacion = asignacionesCache.find((a) => a.id === asignacionId)
      // Sugerencia automática: lo que falta para llegar a la capacidad máxima.
      const sugerencia = Math.max(asignacion.capacidad_maxima - asignacion.stock_logico_actual, 0)
      document.getElementById('reponer-id').value = asignacion.id
      document.getElementById('reponer-cantidad').value = sugerencia
      document.getElementById('reponer-info').textContent =
        `${asignacion.producto.codigo} - ${asignacion.producto.nombre} — stock actual del estante: ${asignacion.stock_logico_actual} / ${asignacion.capacidad_maxima}`
      modalReponerEl.hidden = false
    }
  })

  function cerrarModalReponer() {
    modalReponerEl.hidden = true
    document.getElementById('error-reponer').hidden = true
  }
  document.getElementById('btn-cerrar-modal-reponer').addEventListener('click', cerrarModalReponer)
  document.getElementById('btn-cancelar-reponer').addEventListener('click', cerrarModalReponer)
  modalReponerEl.addEventListener('click', (evento) => { if (evento.target === modalReponerEl) cerrarModalReponer() })

  document.getElementById('form-reponer').addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const errorEl = document.getElementById('error-reponer')
    errorEl.hidden = true

    const asignacionId = Number(document.getElementById('reponer-id').value)
    const asignacion = asignacionesCache.find((a) => a.id === asignacionId)
    const cantidad = Number(document.getElementById('reponer-cantidad').value)

    try {
      await registrarReposicion(asignacion, cantidad, usuario.id)
      cerrarModalReponer()
      await Promise.all([cargarAsignaciones(), cargarHistorial()])
    } catch (e) {
      errorEl.textContent = e.message
      errorEl.hidden = false
    }
  })

  document.getElementById('form-editar').addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const errorEl = document.getElementById('error-editar')
    errorEl.hidden = true
    try {
      await actualizarAsignacion(Number(document.getElementById('editar-id').value), {
        capacidad_maxima: Number(document.getElementById('editar-capacidad').value),
        stock_minimo_alerta: Number(document.getElementById('editar-minimo').value),
      })
      cerrarModal()
      await cargarAsignaciones()
    } catch (e) {
      errorEl.textContent = e.message
      errorEl.hidden = false
    }
  })

  await Promise.all([cargarAsignaciones(), cargarHistorial()])
}
