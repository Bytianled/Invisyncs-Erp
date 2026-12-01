// Matriz centralizada de permisos por rol.
// Los tres roles del sistema son:
// - admin      (Administrador): acceso total
// - ventas     (Cajero): Punto de venta, Clientes y Facturas
// - inventario (Almacén): Inventario, Estanterías y recepción de Órdenes

export const HOME_POR_ROL = {
  admin: '/dashboard.html',
  ventas: '/pos.html',
  inventario: '/recepcion-mercancia.html',
}

export const NOMBRE_ROL = {
  admin: 'Administrador',
  ventas: 'Cajero',
  inventario: 'Almacén',
}

const RUTAS_POR_ROL = {
  admin: null, // null = acceso a todas las rutas
  ventas: new Set([
    '/pos.html',
    '/clientes.html',
    '/facturas.html',
    '/nueva-factura.html',
    '/factura-ver.html',
    '/escaner-movil.html',
  ]),
  inventario: new Set([
    '/categorias.html',
    '/recepcion-mercancia.html',
    '/movimientos.html',
    '/kardex.html',
    '/estantes.html',
    '/alertas-estante.html',
    '/ordenes.html',
    '/orden-ver.html',
    '/escaner-movil.html',
  ]),
}

export function homeParaRol(rol) {
  return HOME_POR_ROL[rol] ?? '/index.html'
}

export function rutaPermitidaParaRol(rol, pathname = window.location.pathname) {
  if (!rol || !Object.hasOwn(RUTAS_POR_ROL, rol)) return false
  const permitidas = RUTAS_POR_ROL[rol]
  if (permitidas === null) return true
  const normalizada = pathname === '/' ? '/index.html' : pathname
  return permitidas.has(normalizada)
}
