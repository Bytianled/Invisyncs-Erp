import { supabase } from '../lib/supabase'
import { aplicarPagoCobro } from './cuentasPorCobrar'
import { aplicarPago as aplicarPagoPagar } from './cuentasPorPagar'

export async function registrarCobro(cuentaId, monto, metodoPago, usuarioId) {
  const { error } = await supabase.from('pagos').insert({
    tipo: 'cobro', cuenta_id: cuentaId, monto, metodo_pago: metodoPago, usuario_id: usuarioId,
  })
  if (error) throw error
  await aplicarPagoCobro(cuentaId, monto)
}

export async function registrarPago(cuentaId, monto, metodoPago, usuarioId) {
  const { error } = await supabase.from('pagos').insert({
    tipo: 'pago', cuenta_id: cuentaId, monto, metodo_pago: metodoPago, usuario_id: usuarioId,
  })
  if (error) throw error
  await aplicarPagoPagar(cuentaId, monto)
}
