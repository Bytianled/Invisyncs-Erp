// Lista única de páginas del menú. Agregar una página nueva al
// sistema ahora significa agregar una línea aquí, no editar 11 archivos HTML.
const PAGINAS = [
  { href: '/dashboard.html', texto: 'Dashboard', grupo: null },
  { href: '/pos.html', texto: 'Punto de venta', grupo: null },
  { href: '/categorias.html', texto: 'Categorías', grupo: 'Inventario' },
  { href: '/recepcion-mercancia.html', texto: 'Recepción de Mercancía', grupo: 'Inventario' },
  { href: '/movimientos.html', texto: 'Movimientos', grupo: 'Inventario' },
  { href: '/kardex.html', texto: 'Kardex', grupo: 'Inventario' },
  { href: '/estantes.html', texto: 'Estanterías', grupo: 'Estanterías' },
  { href: '/alertas-estante.html', texto: 'Alertas de reposición', grupo: 'Estanterías' },
  { href: '/clientes.html', texto: 'Clientes', grupo: 'Ventas' },
  { href: '/facturas.html', texto: 'Facturas', grupo: 'Ventas' },
  { href: '/proveedores.html', texto: 'Proveedores', grupo: 'Compras' },
  { href: '/ordenes.html', texto: 'Órdenes de compra', grupo: 'Compras' },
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

  agregarToggleSidebar()
}

// El botón ☰ solo se ve en pantallas angostas (ver style.css). Se inyecta
// aquí — una sola vez, en un solo archivo — en vez de agregarlo a mano en
// las ~20 páginas que ya llaman a renderSidebar().
function agregarToggleSidebar() {
  const topbar = document.querySelector('.topbar')
  const sidebar = document.querySelector('.sidebar')
  if (!topbar || !sidebar || document.getElementById('btn-toggle-sidebar')) return

  const boton = document.createElement('button')
  boton.id = 'btn-toggle-sidebar'
  boton.type = 'button'
  boton.className = 'btn-toggle-sidebar secundario'
  boton.setAttribute('aria-label', 'Abrir menú')
  boton.textContent = '☰'
  topbar.prepend(boton)

  boton.addEventListener('click', (evento) => {
    evento.stopPropagation()
    sidebar.classList.toggle('abierto')
  })

  // Clic fuera del sidebar (en el contenido) lo cierra de nuevo.
  document.addEventListener('click', (evento) => {
    if (!sidebar.classList.contains('abierto')) return
    if (sidebar.contains(evento.target)) return
    sidebar.classList.remove('abierto')
  })

  // Elegir una página del menú también lo cierra (evita que quede
  // tapando el contenido mientras carga la siguiente pantalla).
  sidebar.querySelector('nav')?.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) sidebar.classList.remove('abierto')
  })
}

export function wireLogout(signOut) {
  document.getElementById('btn-cerrar-sesion')?.addEventListener('click', signOut)
}
