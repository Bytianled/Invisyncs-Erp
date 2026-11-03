import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import electron from 'electron'

const material = process.argv.find(a => a.startsWith('--material='))?.split('=')[1] ?? 'transparent'
if (!['transparent', 'acrylic', 'mica', 'vibrancy'].includes(material)) throw new Error('Material de ventana inválido')
process.env.ERP_DESKTOP = '1'
const server = await createServer({ root: fileURLToPath(new URL('../', import.meta.url)), server: { host: '127.0.0.1', port: 0 }, clearScreen: false })
await server.listen()
const origin = server.resolvedUrls.local[0]
console.log(`Servidor de escritorio: ${origin}`)
const env = { ...process.env, ERP_DESKTOP_URL: origin, ERP_DESKTOP_MATERIAL: material }
delete env.ELECTRON_RUN_AS_NODE
let child
try {
  child = spawn(electron, [fileURLToPath(new URL('./main.cjs', import.meta.url)), ...process.argv.filter(a => a === '--smoke-test')], { stdio: 'inherit', env, windowsHide: true })
} catch (error) {
  console.error('No se pudo abrir Electron. Revisa si Windows bloqueó el ejecutable mediante Control de aplicaciones.', error.message)
  await server.close()
  process.exit(1)
}
let closing = false
async function cleanup(code = 0) {
  if (closing) return
  closing = true
  if (child.exitCode === null) child.kill()
  await server.close()
  process.exit(code)
}
child.on('exit', code => cleanup(code ?? 0))
child.on('error', error => { console.error('No se pudo abrir Electron. Revisa las políticas de ejecución de Windows.', error.message); cleanup(1) })
process.on('SIGINT', () => cleanup())
process.on('SIGTERM', () => cleanup())
