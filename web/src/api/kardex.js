import { supabase } from '../lib/supabase'

// Arma el Kardex de un producto combinando SUS DOS bitácoras de movimiento
// (almacén y estante) en una sola línea de tiempo, excluyendo las
// reposiciones internas almacén<->estante — un traspaso no cambia cuánto
// posee el negocio en total, así que no es ni una entrada ni una salida
// real para efectos de Kardex.
export async function obtenerKardexProducto(productoId) {
  const [{ data: movInventario, error: errorInventario }, { data: movEstante, error: errorEstante }] = await Promise.all([
    supabase
      .from('movimientos_inventario')
      .select('fecha, tipo, cantidad, costo_unitario, motivo')
      .eq('producto_id', productoId)
      .neq('motivo', 'Reposición a estantería'),
    supabase
      .from('movimientos_estante')
      .select('fecha, tipo, cantidad, costo_unitario, estante:estantes!inner(producto_id)')
      .eq('estante.producto_id', productoId)
      .neq('tipo', 'reposicion'),
  ])
  if (errorInventario) throw errorInventario
  if (errorEstante) throw errorEstante

  const movimientos = [
    ...movInventario.map((m) => ({
      fecha: m.fecha,
      tipo: m.tipo === 'entrada' ? 'entrada' : 'salida',
      cantidad: m.cantidad,
      costoUnitario: Number(m.costo_unitario) || 0,
      detalle: m.motivo,
    })),
    ...movEstante.map((m) => ({
      fecha: m.fecha,
      tipo: m.tipo === 'devolucion' ? 'entrada' : 'salida',
      cantidad: m.cantidad,
      costoUnitario: Number(m.costo_unitario) || 0,
      detalle: m.tipo === 'venta' ? 'Venta desde estante' : 'Devolución a estante',
    })),
  ].sort((a, b) => new Date(a.fecha) - new Date(b.fecha))

  // Saldo corriente: se recalcula fila por fila para que la tabla se lea
  // como un Kardex de verdad (no solo la lista de movimientos suelta).
  let saldoCantidad = 0
  let saldoValor = 0
  return movimientos.map((m) => {
    const costoTotal = Math.round(m.cantidad * m.costoUnitario * 100) / 100
    if (m.tipo === 'entrada') {
      saldoCantidad += m.cantidad
      saldoValor += costoTotal
    } else {
      saldoCantidad -= m.cantidad
      saldoValor -= costoTotal
    }
    return { ...m, costoTotal, saldoCantidad, saldoValor: Math.round(saldoValor * 100) / 100 }
  })
}
