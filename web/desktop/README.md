# MR. MARKET como aplicación de escritorio

El frontend actual usa HTML, CSS y JavaScript con Vite. Electron abre ese mismo
frontend en una ventana nativa; no hace falta migrarlo a React o Tailwind.

## Ejecutar

Desde `web/`:

```powershell
npm install
npm run desktop
```

Este comando inicia Vite en una dirección local y abre la ventana. En el login,
inicia sesión con tu cuenta del sistema y la conexión de Supabase configurada.
La barra superior permite arrastrar, minimizar y cerrar la aplicación. Cerrar
la ventana también detiene el servidor que inició este comando.

## Transparencia y materiales del sistema

- `npm run desktop`: transparencia completa, con `frame: false`,
  `transparent: true` y `backgroundColor: '#00000000'`. Se ven las ventanas o el
  escritorio que estén detrás. El tamaño es fijo para respetar las limitaciones
  de las ventanas transparentes de Electron.
- `npm run desktop:acrylic`: cristal con desenfoque nativo en Windows 11 22H2 o
  posterior, mediante `backgroundMaterial: 'acrylic'`.
- `npm run desktop:mica`: Mica en Windows 11 22H2 o posterior. Mica toma el aspecto
  del wallpaper; no muestra las otras ventanas en tiempo real.
- `npm run desktop:vibrancy`: usa `vibrancy: 'under-window'` en macOS.

Si el material solicitado no está disponible en el sistema, se usa transparencia
completa. Acrylic y Mica se crean sin `transparent: true` porque el compositor
nativo dibuja el material; el contenido HTML conserva un fondo transparente.
La configuración vive en `desktop/main.cjs`.

`src/desktop.css` elimina los fondos sólidos de `html`, `body`, `.app`, `.main`
y `.content` solamente dentro de la ventana nativa. Las tarjetas conservan tintes
translúcidos, bordes y `backdrop-filter: blur(18px)`. El CSS no puede desenfocar
otras aplicaciones a través de la ventana: Acrylic o Vibrancy proporcionan ese
efecto desde el sistema operativo, para la ventana completa. En transparencia
completa, lo que está detrás se ve sin desenfoque nativo.

Los estilos se activan al detectar el puente `window.desktop` del preload. Abrir
la aplicación en un navegador sigue mostrando su diseño web habitual.

## Archivos

- `desktop/run.mjs`: inicia Vite y Electron juntos.
- `desktop/main.cjs`: ventana, materiales y controles nativos.
- `desktop/preload.cjs`: puente limitado a minimizar y cerrar; sin acceso a Node
  desde el frontend (`contextIsolation`, `sandbox` y `nodeIntegration: false`).
- `src/desktop-ui.js`: barra de ventana y activación de estilos.
- `src/desktop.css`: capas transparentes y tarjetas de cristal.

Estos comandos son para desarrollo. Todavía no generan un instalador `.exe`.

### Bloqueo observado en este equipo

Durante la verificación, Windows rechazó `node_modules/electron/dist/electron.exe`
con el mensaje «Una directiva de Control de aplicaciones bloqueó este archivo».
Los comandos anteriores necesitan que las políticas del equipo permitan ejecutar
Electron. No se modificaron ni desactivaron esas políticas. La compilación y los
estilos se verificaron en Edge; el compositor nativo quedó pendiente de comprobar.

## Verificación

`npm run desktop -- --smoke-test` abre una ventana oculta y comprueba el fondo
transparente, los controles y el puente aislado, sin saltarse la autenticación.
No reemplaza una revisión visual del compositor de Windows/macOS.

## Referencias

- [Ventanas transparentes y sus limitaciones](https://www.electronjs.org/docs/latest/tutorial/custom-window-styles)
- [Acrylic, Mica y Vibrancy](https://www.electronjs.org/docs/latest/api/browser-window)
