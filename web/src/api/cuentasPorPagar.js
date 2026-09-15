import { supabase } from '../lib/supabase'

export async function crearCuentaPorPagar(ordenId, monto, diasVencimiento = 30) {
  const vencimiento = new Date()
  vencimiento.setDate(vencimiento.getDate() + diasVencimiento)

  const { error } = await supabase.from('cuentas_por_pagar').insert({
    orden_id: ordenId,
    monto,
    saldo_pendiente: monto,
    fecha_vencimiento: vencimiento.toISOString().slice(0, 10),
    estado: 'pendiente',
  })
  if (error) throw error
}

export async function listarCuentasPorPagar() {
  const { data, error } = await supabase
    .from('cuentas_por_pagar')
    .select('*, orden:ordenes_compra(numero_orden, proveedor:proveedores(nombre))')
    .order('fecha_vencimiento')
  if (error) throw error
  return data
}

export async function obtenerCuentaPorPagar(id) {
  const { data, error } = await supabase.from('cuentas_por_pagar').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

export async function totalPendientePagar() {
  const { data, error } = await supabase.from('cuentas_por_pagar').select('saldo_pendiente').neq('estado', 'pagada')
  if (error) throw error
  return data.reduce((suma, c) => suma + Number(c.saldo_pendiente), 0)
}

export async function aplicarPago(id, monto) {
  const cuenta = await obtenerCuentaPorPagar(id)
  const nuevoSaldo = Math.max(cuenta.saldo_pendiente - monto, 0)
  const estado = nuevoSaldo <= 0 ? 'pagada' : 'parcial'

  const { error } = await supabase
    .from('cuentas_por_pagar')
    .update({ saldo_pendiente: nuevoSaldo, estado })
    .eq('id', id)
  if (error) throw error
}
