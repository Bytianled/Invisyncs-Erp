import { supabase } from '../lib/supabase'
import { aplicarPago as aplicarPagoPagar } from './cuentasPorPagar'

// La factura ya nace 'pagada' (ver crearFactura) porque el cobro se validó
// en el modal antes de emitirla — este registro es solo el detalle de qué
// método(s) de pago se usaron, no hay ningún saldo pendiente que actualizar.
export async function registrarCobro(facturaId, monto, metodoPago, usuarioId) {
  const { error } = await supabase.from('pagos').insert({
    tipo: 'cobro', factura_id: facturaId, monto, metodo_pago: metodoPago, usuario_id: usuarioId,
  })
  if (error) throw error
}

export async function registrarPago(cuentaId, monto, metodoPago, usuarioId) {
  const { error } = await supabase.from('pagos').insert({
    tipo: 'pago', cuenta_id: cuentaId, monto, metodo_pago: metodoPago, usuario_id: usuarioId,
  })
  if (error) throw error
  await aplicarPagoPagar(cuentaId, monto)
}
