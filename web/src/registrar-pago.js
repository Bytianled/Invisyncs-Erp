import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { obtenerCuentaPorCobrar } from './api/cuentasPorCobrar'
import { obtenerCuentaPorPagar } from './api/cuentasPorPagar'
import { registrarCobro, registrarPago } from './api/pagos'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const params = new URLSearchParams(window.location.search)
const tipo = params.get('tipo') === 'pago' ? 'pago' : 'cobro' // 'cobro' es el valor por defecto
const id = Number(params.get('id'))
const contenidoEl = document.getElementById('contenido')

const cuenta = tipo === 'cobro' ? await obtenerCuentaPorCobrar(id) : await obtenerCuentaPorPagar(id)

contenidoEl.innerHTML = `
  <h2>Registrar ${tipo === 'cobro' ? 'cobro' : 'pago'}</h2>
  <p>Saldo pendiente: <strong>${cuenta.saldo_pendiente}</strong></p>

  <form id="form-pago" class="form-grid" style="max-width: 400px">
    <label>Monto
      <input type="number" id="monto" step="0.01" min="0.01" max="${cuenta.saldo_pendiente}" required />
    </label>
    <label>Método de pago
      <select id="metodo">
        <option value="efectivo">Efectivo</option>
        <option value="transferencia">Transferencia</option>
        <option value="tarjeta">Tarjeta</option>
        <option value="cheque">Cheque</option>
      </select>
    </label>
    <p class="error full" id="error" hidden></p>
    <div class="full"><button type="submit">Confirmar</button></div>
  </form>
`

document.getElementById('form-pago').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  const errorEl = document.getElementById('error')
  errorEl.hidden = true

  const monto = Number(document.getElementById('monto').value)
  const metodo = document.getElementById('metodo').value

  if (monto <= 0 || monto > cuenta.saldo_pendiente + 0.001) {
    errorEl.textContent = 'El monto debe ser mayor a cero y no exceder el saldo pendiente.'
    errorEl.hidden = false
    return
  }

  try {
    if (tipo === 'cobro') {
      await registrarCobro(id, monto, metodo, usuario.id)
      window.location.href = '/cuentas-cobrar.html'
    } else {
      await registrarPago(id, monto, metodo, usuario.id)
      window.location.href = '/cuentas-pagar.html'
    }
  } catch (e) {
    errorEl.textContent = e.message
    errorEl.hidden = false
  }
})
