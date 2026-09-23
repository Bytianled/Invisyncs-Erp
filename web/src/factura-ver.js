import { requireSession, signOut } from './auth'
import { renderSidebar, wireLogout } from './layout'
import { obtenerFactura, listarDetalleFactura } from './api/facturas'
import { listarPagosPorFactura } from './api/pagos'
import { formatearMoneda } from './moneda'

const usuario = await requireSession()

document.getElementById('usuario-email').textContent = usuario.email
renderSidebar()
wireLogout(signOut)

const NOMBRES_METODO = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', yape_plin: 'Yape/Plin' }

// URLSearchParams lee los parámetros que vienen después del "?" en la
// URL — aquí buscamos el "id" que pusimos en el link (factura-ver.html?id=5)
const id = new URLSearchParams(window.location.search).get('id')
const contenidoEl = document.getElementById('contenido')

if (!id) {
  contenidoEl.innerHTML = '<p>Factura no especificada.</p>'
} else {
  const [factura, detalle, pagos] = await Promise.all([
    obtenerFactura(id), listarDetalleFactura(id), listarPagosPorFactura(id),
  ])

  // SUNAT solo permite factura con RUC — cualquier otro caso (DNI o
  // cliente genérico) siempre es boleta, sin importar si se marcó
  // "¿Con factura?" en el POS (esa casilla solo exige tener RUC a mano).
  const esFactura = factura.cliente?.tipo_documento === 6
  const tipoComprobante = esFactura ? 'FACTURA DE VENTA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA'

  const lineaCliente = factura.cliente?.es_generico
    ? 'CLIENTE: PÚBLICO EN GENERAL'
    : `CLIENTE: ${factura.cliente?.nombre ?? '-'}\n${esFactura ? 'RUC' : 'DNI'}: ${factura.cliente?.documento ?? '-'}`

  contenidoEl.innerHTML = `
    <div class="recibo-termico" id="recibo">
      <div class="recibo-centrado">
        <strong>ERP / DSS — MINIMARKET</strong><br>
        RUC 20000000001 (simulado)<br>
        Av. Ejemplo 123, Lima, Perú
      </div>
      <div class="recibo-linea-punteada"></div>
      <div class="recibo-centrado"><strong>${tipoComprobante}</strong><br>N° ${factura.numero_factura}</div>
      <div class="recibo-linea-punteada"></div>

      <div>${new Date(factura.fecha).toLocaleString()}</div>
      <div style="white-space:pre-line">${lineaCliente}</div>
      <div>Estado: ${factura.estado === 'anulada' ? 'ANULADA' : 'PAGADA'}</div>
      <div class="recibo-linea-punteada"></div>

      ${detalle.map((d) => `
        <div class="recibo-item-nombre">${d.producto.codigo} ${d.producto.nombre}</div>
        <div class="recibo-item-detalle">
          <span>${d.cantidad} x ${formatearMoneda(d.precio_unitario)}</span>
          <span>${formatearMoneda(d.subtotal)}</span>
        </div>
      `).join('')}
      <div class="recibo-linea-punteada"></div>

      <div class="recibo-fila"><span>Subtotal</span><span>${formatearMoneda(factura.subtotal)}</span></div>
      <div class="recibo-fila"><span>IGV</span><span>${formatearMoneda(factura.impuesto)}</span></div>
      <div class="recibo-fila" style="font-weight:bold; font-size:0.95rem"><span>TOTAL</span><span>${formatearMoneda(factura.total)}</span></div>
      <div class="recibo-linea-punteada"></div>

      ${pagos.map((p) => `
        <div class="recibo-fila"><span>${NOMBRES_METODO[p.metodo_pago] ?? p.metodo_pago}</span><span>${formatearMoneda(p.monto)}</span></div>
      `).join('') || '<div class="recibo-fila"><span>Sin pagos registrados</span><span></span></div>'}
      <div class="recibo-linea-punteada"></div>

      <div class="recibo-qr-simulado"></div>
      <div class="recibo-centrado" style="font-size:0.65rem; color:#555">
        ${factura.numero_factura}|20000000001|${new Date(factura.fecha).toISOString().slice(0, 10)}|${factura.total.toFixed(2)}
      </div>

      <div class="recibo-aviso-simulado">DOCUMENTO SIMULADO — PROYECTO ACADÉMICO<br>SIN VALIDEZ TRIBUTARIA</div>
      <div class="recibo-footer">Representación impresa del comprobante electrónico<br>¡Gracias por su compra!</div>
    </div>

    <div class="recibo-acciones no-print">
      <button type="button" onclick="window.print()">Imprimir</button>
      <a href="/facturas.html"><button type="button" class="secundario">Volver</button></a>
    </div>
  `
}
