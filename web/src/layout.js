// Lista única de páginas del menú. Agregar una página nueva al
// sistema ahora significa agregar una línea aquí, no editar 11 archivos HTML.
const PAGINAS = [
  { href: '/dashboard.html', texto: 'Dashboard', grupo: null },
  { href: '/pos.html', texto: 'Punto de venta', grupo: null },
  { href: '/productos.html', texto: 'Productos', grupo: 'Inventario' },
  { href: '/categorias.html', texto: 'Categorías', grupo: 'Inventario' },
  { href: '/movimientos.html', texto: 'Movimientos', grupo: 'Inventario' },
  { href: '/estantes.html', texto: 'Estanterías', grupo: 'Estanterías' },
  { href: '/alertas-estante.html', texto: 'Alertas de reposición', grupo: 'Estanterías' },
  { href: '/clientes.html', texto: 'Clientes', grupo: 'Ventas' },
  { href: '/facturas.html', texto: 'Facturas', grupo: 'Ventas' },
  { href: '/proveedores.html', texto: 'Proveedores', grupo: 'Compras' },
  { href: '/ordenes.html', texto: 'Órdenes de compra', grupo: 'Compras' },
  { href: '/cuentas-cobrar.html', texto: 'Cuentas por cobrar', grupo: 'Contabilidad' },
  { href: '/cuentas-pagar.html', texto: 'Cuentas por pagar', grupo: 'Contabilidad' },
]

// Construye el <nav> completo del sidebar y marca cuál página es la
// actual, comparando cada link con la URL en la que estamos.
export function renderSidebar() {
  const nav = document.querySelector('.sidebar nav')
  if (!nav) return

  let html = ''
  let grupoActual = null
  for (const p of PAGINAS) {
    if (p.grupo && p.grupo !== grupoActual) {
      html += `<div class="grupo">${p.grupo}</div>`
      grupoActual = p.grupo
    }
    const clase = p.href === window.location.pathname ? ' class="activo"' : ''
    html += `<a href="${p.href}"${clase}>${p.texto}</a>`
  }
  nav.innerHTML = html
}

export function wireLogout(signOut) {
  document.getElementById('btn-cerrar-sesion')?.addEventListener('click', signOut)
}
