import { formatearMoneda } from './moneda'

// Maneja las filas de "producto / cantidad / precio" que se agregan y
// quitan dinámicamente en los formularios de nueva factura y nueva orden.
export function configurarLineasDinamicas({ productos, precioCampo, tbodyId = 'items' }) {
  const tbody = document.getElementById(tbodyId)
  const opciones = productos
    .map((p) => `<option value="${p.id}" data-precio="${p[precioCampo]}">${p.codigo} - ${p.nombre}</option>`)
    .join('')

  function recalcularTotales() {
    let subtotal = 0
    tbody.querySelectorAll('tr').forEach((fila) => {
      const cantidad = Number(fila.querySelector('.cantidad').value) || 0
      const precio = Number(fila.querySelector('.precio').value) || 0
      const lineaSubtotal = cantidad * precio
      fila.querySelector('.subtotal').textContent = formatearMoneda(lineaSubtotal)
      subtotal += lineaSubtotal
    })

    const subtotalEl = document.getElementById('total-subtotal')
    const totalEl = document.getElementById('total-general')
    if (!subtotalEl) return // esta página no muestra totales (ej. orden de compra sin impuesto)

    const impuestoInput = document.getElementById('impuesto')
    const impuestoPct = impuestoInput ? Number(impuestoInput.value) || 0 : 0
    const total = subtotal + subtotal * (impuestoPct / 100)

    subtotalEl.textContent = formatearMoneda(subtotal)
    totalEl.textContent = formatearMoneda(total)
  }

  function agregarLinea() {
    const fila = document.createElement('tr')
    fila.innerHTML = `
      <td><select class="producto" required><option value="">-- Selecciona --</option>${opciones}</select></td>
      <td><input type="number" class="cantidad" min="1" value="1" /></td>
      <td><input type="number" class="precio" step="0.01" min="0" /></td>
      <td class="subtotal">${formatearMoneda(0)}</td>
      <td><button type="button" class="secundario btn-quitar">✕</button></td>
    `
    tbody.appendChild(fila)

    fila.querySelector('.producto').addEventListener('change', (evento) => {
      const opcion = evento.target.selectedOptions[0]
      fila.querySelector('.precio').value = opcion?.dataset.precio || 0
      recalcularTotales()
    })
    fila.querySelector('.cantidad').addEventListener('input', recalcularTotales)
    fila.querySelector('.precio').addEventListener('input', recalcularTotales)
    fila.querySelector('.btn-quitar').addEventListener('click', () => {
      fila.remove()
      recalcularTotales()
    })
  }

  function obtenerItems() {
    const items = []
    tbody.querySelectorAll('tr').forEach((fila) => {
      const productoId = fila.querySelector('.producto').value
      const cantidad = Number(fila.querySelector('.cantidad').value)
      const precio = Number(fila.querySelector('.precio').value)
      if (productoId && cantidad > 0) {
        items.push({ producto_id: Number(productoId), cantidad, precio_unitario: precio })
      }
    })
    return items
  }

  document.getElementById('impuesto')?.addEventListener('input', recalcularTotales)

  return { agregarLinea, obtenerItems }
}
