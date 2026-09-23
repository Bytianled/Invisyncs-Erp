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

// La usa el comprobante simulado: desglose de métodos de pago usados en
// una venta (puede ser más de uno — pago mixto efectivo/Yape/tarjeta).
export async function listarPagosPorFactura(facturaId) {
  const { data, error } = await supabase
    .from('pagos')
    .select('metodo_pago, monto')
    .eq('tipo', 'cobro')
    .eq('factura_id', facturaId)
  if (error) throw error
  return data
}

export async function registrarPago(cuentaId, monto, metodoPago, usuarioId) {
  const { error } = await supabase.from('pagos').insert({
    tipo: 'pago', cuenta_id: cuentaId, monto, metodo_pago: metodoPago, usuario_id: usuarioId,
  })
  if (error) throw error
  await aplicarPagoPagar(cuentaId, monto)
}
