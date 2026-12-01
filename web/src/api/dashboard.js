import { supabase } from '../lib/supabase'

export async function ventasDelMes() {
  const ahora = new Date()
  const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1).toISOString()

  const { data, error } = await supabase
    .from('facturas')
    .select('total')
    .neq('estado', 'anulada')
    .gte('fecha', inicioMes)
  if (error) throw error
  return data.reduce((suma, f) => suma + Number(f.total), 0)
}

// Lunes 00:00 de la semana que contiene `fecha` — así agrupamos "por
// semana" de forma consistente sin importar en qué día caiga hoy.
function inicioDeSemana(fecha) {
  const d = new Date(fecha)
  const dia = d.getDay() // 0 = domingo, 1 = lunes, ...
  const diferencia = (dia === 0 ? -6 : 1) - dia
  d.setDate(d.getDate() + diferencia)
  d.setHours(0, 0, 0, 0)
  return d
}

// periodo: 'dia' | 'semana' | 'mes' — decide tanto cuánto historial
// traemos como cómo agrupamos los puntos del gráfico de tendencia.
export async function tendenciaVentas(periodo = 'mes') {
  const desde = new Date()
  if (periodo === 'dia') desde.setDate(desde.getDate() - 14)
  else if (periodo === 'semana') desde.setDate(desde.getDate() - 7 * 8)
  else desde.setMonth(desde.getMonth() - 6)

  const { data, error } = await supabase
    .from('facturas')
    .select('fecha, total')
    .neq('estado', 'anulada')
    .gte('fecha', desde.toISOString())
  if (error) throw error

  const porEtiqueta = {}
  for (const f of data) {
    let etiqueta
    if (periodo === 'dia') etiqueta = f.fecha.slice(0, 10) // "YYYY-MM-DD"
    else if (periodo === 'semana') etiqueta = inicioDeSemana(f.fecha).toISOString().slice(0, 10)
    else etiqueta = f.fecha.slice(0, 7) // "YYYY-MM"

    porEtiqueta[etiqueta] = (porEtiqueta[etiqueta] || 0) + Number(f.total)
  }
  return Object.entries(porEtiqueta)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([etiqueta, total]) => ({ etiqueta, total }))
}

function inicioDePeriodo(periodo) {
  const inicio = new Date()
  inicio.setHours(0, 0, 0, 0)
  if (periodo === 'semana') {
    inicio.setDate(inicio.getDate() - 6) // últimos 7 días
    return inicio
  }
  if (periodo === 'mes') {
    inicio.setDate(inicio.getDate() - 29) // últimos 30 días
    return inicio
  }
  return inicio // 'dia': hoy desde las 00:00
}

// periodo: 'dia' | 'semana' | 'mes' — "hoy", "esta semana" o "este mes".
export async function topProductos(periodo = 'mes', limite = 5) {
  const { data, error } = await supabase
    .from('factura_detalle')
    .select('cantidad, producto:productos(nombre), factura:facturas(estado, fecha)')
  if (error) throw error

  const desde = inicioDePeriodo(periodo)

  const porProducto = {}
  for (const d of data) {
    if (d.factura?.estado === 'anulada') continue
    if (new Date(d.factura?.fecha) < desde) continue
    const nombre = d.producto?.nombre ?? 'Desconocido'
    porProducto[nombre] = (porProducto[nombre] || 0) + d.cantidad
  }
  return Object.entries(porProducto)
    .sort(([, a], [, b]) => b - a)
    .slice(0, limite)
    .map(([nombre, cantidad]) => ({ nombre, cantidad }))
}
