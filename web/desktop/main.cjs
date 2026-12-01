const { app, BrowserWindow, ipcMain, screen } = require('electron')
const path = require('node:path')
const os = require('node:os')

const source = process.env.ERP_DESKTOP_URL
if (!source) throw new Error('Ejecuta npm run desktop desde web/.')
const origin = new URL(source)
if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1') throw new Error('Solo se permite el servidor local de la aplicación.')
const requested = process.env.ERP_DESKTOP_MATERIAL || 'transparent'
const nativeWindows = process.platform === 'win32' && Number(os.release().split('.')[2]) >= 22621
const material = nativeWindows && ['acrylic', 'mica'].includes(requested) ? requested
  : process.platform === 'darwin' && requested === 'vibrancy' ? 'vibrancy' : 'transparent'
let mainWindow
const smokeTest = process.argv.includes('--smoke-test')

function createWindow() {
  const area = screen.getPrimaryDisplay().workAreaSize
  const win = new BrowserWindow({
    width: Math.min(1320, area.width - 40), height: Math.min(880, area.height - 40),
    title: 'MR. MARKET',
    frame: false,
    transparent: material === 'transparent' || material === 'vibrancy',
    backgroundColor: '#00000000',
    // Electron advierte que redimensionar puede romper la transparencia.
    resizable: material !== 'transparent',
    maximizable: material !== 'transparent',
    show: false,
    ...(material === 'acrylic' || material === 'mica' ? { backgroundMaterial: material } : {}),
    ...(material === 'vibrancy' ? { vibrancy: 'under-window', visualEffectState: 'active' } : {}),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, additionalArguments: [`--erp-material=${material}`] },
  })
  mainWindow = win
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => { if (new URL(url).origin !== origin.origin) event.preventDefault() })
  win.webContents.on('will-redirect', (event, url) => { if (new URL(url).origin !== origin.origin) event.preventDefault() })
  win.webContents.session.setPermissionRequestHandler((contents, permission, callback) => {
    const esOrigenLocal = Boolean(contents?.getURL() && new URL(contents.getURL()).origin === origin.origin)
    callback(esOrigenLocal && permission === 'media')
  })
  win.once('ready-to-show', () => { if (!smokeTest) win.show() })
  win.on('closed', () => { mainWindow = null })
  win.loadURL(new URL('/index.html', origin).href)
  return win
}

ipcMain.on('desktop:control', (event, command) => {
  if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame?.url && new URL(event.senderFrame.url).origin !== origin.origin) return
  if (command === 'minimize') mainWindow.minimize()
  if (command === 'close') mainWindow.close()
})

app.whenReady().then(async () => {
  const win = createWindow()
  if (requested !== material) console.log(`Material ${requested} no disponible en este sistema. Se usa transparencia completa.`)
  console.log(`MR. MARKET: ventana nativa con material ${material}.`)
  if (smokeTest) {
    const deadline = setTimeout(() => { console.error('Se agotó el tiempo de verificación de la ventana.'); app.exit(1) }, 20000)
    try {
      await new Promise(resolve => win.webContents.once('did-finish-load', resolve))
      await new Promise(resolve => setTimeout(resolve, 1200))
      const state = await win.webContents.executeJavaScript(`({ background: getComputedStyle(document.body).backgroundColor, root: getComputedStyle(document.documentElement).backgroundColor, desktop: !!window.desktop, controls: !!document.querySelector('.desktop-titlebar'), node: typeof window.require, material: window.desktop?.material })`)
      console.log(JSON.stringify(state))
      if (state.background !== 'rgba(0, 0, 0, 0)' || state.root !== 'rgba(0, 0, 0, 0)' || !state.controls || state.node !== 'undefined') throw new Error('La verificación de escritorio falló')
      console.log('OK: ventana nativa, fondo transparente, controles y puente aislado.')
      clearTimeout(deadline)
      app.exit(0)
    } catch (error) { clearTimeout(deadline); console.error(error); app.exit(1) }
  }
})
app.on('window-all-closed', () => app.quit())
