import { defineConfig } from 'vite'
import { resolve } from 'path'
import { VitePWA } from 'vite-plugin-pwa'

// Sin plugins de ningún framework: Vite aquí solo sirve los archivos
// y permite usar `import` de librerías instaladas con npm (como Supabase)
// directo en el navegador. VitePWA es distinto a Vue/React: no cambia
// cómo escribimos HTML/JS, solo genera el manifest + service worker
// que hacen posible "instalar" la app.
//
// rollupOptions.input le dice a Vite, para cuando empaquetemos la app
// para producción, cuáles son TODAS las páginas HTML reales que existen
// (si no las listamos aquí, solo empaquetaría index.html).
const paginas = [
  'index', 'dashboard', 'pos', 'recepcion-mercancia', 'escaner-movil', 'categorias', 'movimientos', 'kardex',
  'estantes', 'alertas-estante',
  'clientes', 'proveedores',
  'facturas', 'nueva-factura', 'factura-ver',
  'ordenes', 'nueva-orden', 'orden-ver',
  'cuentas-pagar', 'registrar-pago',
]

export default defineConfig({
  build: {
    rollupOptions: {
      input: Object.fromEntries(
        paginas.map((nombre) => [nombre, resolve(import.meta.dirname, `${nombre}.html`)])
      ),
    },
  },
  plugins: [
    {
      name: 'desktop-ui',
      transformIndexHtml: {
        order: 'pre',
        handler() {
          return [{ tag: 'script', attrs: { type: 'module', src: '/src/desktop-ui.js' }, injectTo: 'head' }]
        },
      },
    },
    VitePWA({
      // Inyecta automáticamente el <script> que registra el service
      // worker en cada página HTML — no hay que tocar index.html a mano.
      injectRegister: process.env.ERP_DESKTOP === '1' ? false : 'auto',
      registerType: 'autoUpdate',

      // PRUEBA TEMPORAL: activa el ícono de "instalar" también durante
      // `npm run dev` (normalmente solo aparece en la versión final).
      devOptions: { enabled: process.env.ERP_DESKTOP !== '1' },

      manifest: {
        name: 'ERP / DSS',
        short_name: 'ERP',
        description: 'Sistema ERP con soporte de decisiones',
        display: 'standalone', // esto es lo que oculta la barra del navegador al instalar
        start_url: '/index.html',
        scope: '/',
        background_color: '#f6f4ee',
        theme_color: '#2b4c7e',
        icons: [
          { src: '/pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/pwa-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
