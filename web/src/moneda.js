// Formato de moneda único para toda la capa de presentación (Soles, "S/.").
// El valor numérico en la base de datos y en los cálculos nunca se toca —
// esto solo envuelve lo que se muestra en pantalla (tablas, KPIs, detalles).
export function formatearMoneda(valor) {
  return `S/. ${(Number(valor) || 0).toFixed(2)}`
}
