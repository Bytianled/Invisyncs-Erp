import { supabase } from '../lib/supabase'

export async function crearCuentaPorCobrar(facturaId, monto, diasVencimiento = 30) {
  const vencimiento = new Date()
  vencimiento.setDate(vencimiento.getDate() + diasVencimiento)

  const { data, error } = await supabase
    .from('cuentas_por_cobrar')
    .insert({
      factura_id: facturaId,
      monto,
      saldo_pendiente: monto,
      fecha_vencimiento: vencimiento.toISOString().slice(0, 10), // solo la fecha, sin hora
      estado: 'pendiente',
    })
    .select()
    .single()
  if (error) throw error
  return data.id
}

export async function listarCuentasPorCobrar() {
  const { data, error } = await supabase
    .from('cuentas_por_cobrar')
    .select('*, factura:facturas(numero_factura, cliente:clientes(nombre))')
    .order('fecha_vencimiento')
  if (error) throw error
  return data
}

export async function obtenerCuentaPorCobrar(id) {
  const { data, error } = await supabase.from('cuentas_por_cobrar').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

export async function totalPendienteCobrar() {
  const { data, error } = await supabase.from('cuentas_por_cobrar').select('saldo_pendiente').neq('estado', 'pagada')
  if (error) throw error
  return data.reduce((suma, c) => suma + Number(c.saldo_pendiente), 0)
}

export async function aplicarPagoCobro(id, monto) {
  const cuenta = await obtenerCuentaPorCobrar(id)
  const nuevoSaldo = Math.max(cuenta.saldo_pendiente - monto, 0)
  const estado = nuevoSaldo <= 0 ? 'pagada' : 'parcial'

  const { error } = await supabase
    .from('cuentas_por_cobrar')
    .update({ saldo_pendiente: nuevoSaldo, estado })
    .eq('id', id)
  if (error) throw error
}
