// La factura ya nace 'pagada' (nunca 'pendiente') — solo una anulación por
// devolución post-venta la cambia a 'anulada'. Usado tanto en la lista de
// facturas como en el detalle, para que el badge se vea igual en ambas.
export function badgeEstadoFactura(estado) {
  const clase = estado === 'anulada' ? 'badge-anulada' : 'badge-pagada'
  const texto = estado === 'anulada' ? 'ANULADA' : 'PAGADA'
  return `<span class="badge ${clase}">${texto}</span>`
}
