import { obtenerPerfilActual } from './auth'
import { homeParaRol, NOMBRE_ROL, rutaPermitidaParaRol } from './lib/roles'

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

const ICONOS = [
  'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'M3 4h2l3 12h10l3-9H6 M9 20h.01 M18 20h.01',
  'M3 5h7l2 3h9v12H3z', 'M12 3v12 m-5-5 5 5 5-5 M4 17v4h16v-4',
  'M4 7h16 m-4-4 4 4-4 4 M20 17H4 m4-4-4 4 4 4',
  'M5 3h14v18H5z M8 8h8 M8 12h8 M8 16h5',
  'M4 3v18 M20 3v18 M4 9h16 M4 16h16 M8 4v5 M15 11v5',
  'M12 3 2 21h20z M12 9v5 M12 18h.01',
  'M16 7a4 4 0 1 1-8 0a4 4 0 0 1 8 0 M4 21v-3a8 8 0 0 1 16 0v3',
  'M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h8',
  'M3 6h11v12H3z M14 10h4l3 4v4h-7 M6 21h.01 M18 21h.01',
  'M7 5H4v16h16V5h-3 M8 3h8v5H8z M8 12h8 M8 16h5',
  'M3 5h18v14H3z M3 9h18 M15 15h3',
]

// Construye el <nav> completo del sidebar y marca cuál página es la
// actual, comparando cada link con la URL en la que estamos.
export function renderSidebar() {
  const nav = document.querySelector('.sidebar nav')
  if (!nav) return

  const perfil = obtenerPerfilActual()
  const rol = perfil?.rol ?? 'admin'
  const home = homeParaRol(rol)

  const railBrand = document.querySelector('.rail-brand')
  if (railBrand) railBrand.setAttribute('href', home)

  const backLink = document.querySelector('.back-dashboard')
  if (backLink) {
    backLink.setAttribute('href', home)
    if (rol === 'ventas') backLink.textContent = '← Ir a Punto de venta'
    else if (rol === 'inventario') backLink.textContent = '← Ir a Recepción'
  }

  const emailEl = document.getElementById('usuario-email')
  if (emailEl && perfil?.rol) {
    emailEl.title = emailEl.textContent
    emailEl.textContent = NOMBRE_ROL[perfil.rol] ?? perfil.nombre ?? emailEl.textContent
  }

  let html = ''
  let grupoActual = null
  const paginaActual = ({ '/factura-ver.html': '/facturas.html', '/nueva-factura.html': '/facturas.html', '/orden-ver.html': '/ordenes.html', '/nueva-orden.html': '/ordenes.html', '/registrar-pago.html': '/cuentas-pagar.html' })[window.location.pathname] ?? window.location.pathname
  const paginasVisibles = PAGINAS.filter((p) => rutaPermitidaParaRol(rol, p.href))
  for (const p of paginasVisibles) {
    const index = PAGINAS.indexOf(p)
    if (p.grupo && p.grupo !== grupoActual) {
      html += `<div class="grupo">${p.grupo}</div>`
      grupoActual = p.grupo
    }
    const clase = p.href === paginaActual ? ' class="activo"' : ''
    html += document.body.classList.contains('workspace-page')
      ? `<a href="${p.href}"${clase} title="${p.texto}" aria-label="${p.texto}"${p.href === paginaActual ? ' aria-current="page"' : ''}><svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONOS[index]}"/></svg><span class="nav-label">${p.texto}</span></a>`
      : `<a href="${p.href}"${clase}>${p.texto}</a>`
  }
  nav.innerHTML = html
  nav.setAttribute('aria-label', 'Módulos de MR. MARKET')
  if (document.body.classList.contains('module-page')) prepararTablas()


  agregarToggleSidebar()
}

// Las vistas de detalle crean sus tablas después de cargar los datos.
// El contenedor conserva las referencias y eventos de la tabla original.
function prepararTablas() {
  const content = document.querySelector('.content')
  if (!content || content.dataset.tablasPreparadas) return
  content.dataset.tablasPreparadas = 'true'
  const envolver = () => {
    for (const tabla of content.querySelectorAll('table')) {
      if (tabla.closest('.table-surface, .tabla-kardex-wrap, .table-scroll')) continue
      const wrap = document.createElement('div')
      wrap.className = 'table-surface'
      wrap.tabIndex = 0
      wrap.setAttribute('role', 'region')
      wrap.setAttribute('aria-label', 'Tabla de registros; desplaza horizontalmente para ver todas las columnas')
      tabla.before(wrap)
      wrap.append(tabla)
    }
  }
  envolver()
  const observer = new MutationObserver(envolver)
  observer.observe(content, { childList: true, subtree: true })
  window.addEventListener('pagehide', () => observer.disconnect(), { once: true })
}

// El botón ☰ solo se ve en pantallas angostas (ver style.css). Se inyecta
// aquí — una sola vez, en un solo archivo — en vez de agregarlo a mano en
// las ~20 páginas que ya llaman a renderSidebar().
function agregarToggleSidebar() {
  if (document.body.classList.contains('workspace-page')) return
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
