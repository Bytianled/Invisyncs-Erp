import { Html5Qrcode } from 'html5-qrcode'
import { requireSession } from './auth'
import { supabase } from './lib/supabase'
import {
  crearInstanciaHtml5Qrcode,
  emitirFeedbackEscaneo,
  escanearArchivoConZBar,
  iniciarZBarEnVideo,
  traducirErrorCamara,
} from './lib/barcode-scanner'

await requireSession()

const params = new URLSearchParams(window.location.search)
const estadoEl = document.getElementById('estado-conexion')
const inputSalaEl = document.getElementById('input-sala')
const laserEl = document.getElementById('movil-laser')
const selectCamaraEl = document.getElementById('movil-select-camara')
const btnLinternaEl = document.getElementById('movil-btn-linterna')
const inputFotoEl = document.getElementById('movil-input-foto')
const feedbackEl = document.getElementById('movil-feedback')
const errorEl = document.getElementById('movil-error')
const listaEnviosEl = document.getElementById('lista-envios')

let canal = null
let pcConectada = false
let scannerActivo = null
let detenerZBar = null
let ultimoCodigo = ''
let ultimoTiempo = 0
let historialVacio = true
const itemsLog = new Map()

function mostrarFeedback(texto, aviso = false) {
  feedbackEl.textContent = texto
  feedbackEl.classList.toggle('aviso', Boolean(aviso))
  feedbackEl.hidden = false
}

function registrarEnLista(id, codigo, estadoTexto) {
  if (historialVacio) {
    listaEnviosEl.innerHTML = ''
    historialVacio = false
  }
  const li = document.createElement('li')
  const spanCodigo = document.createElement('strong')
  spanCodigo.textContent = codigo
  const spanEstado = document.createElement('span')
  spanEstado.style.color = '#94a3b8'
  spanEstado.textContent = estadoTexto
  li.append(spanCodigo, spanEstado)
  listaEnviosEl.prepend(li)
  itemsLog.set(id, spanEstado)
}

async function conectarSala(codigoCrudo) {
  const codigoSala = String(codigoCrudo || '').trim().toUpperCase()
  if (!codigoSala) return
  inputSalaEl.value = codigoSala

  if (canal) {
    await supabase.removeChannel(canal)
    canal = null
    pcConectada = false
  }

  estadoEl.textContent = `🟡 Conectando a sala ${codigoSala}…`
  canal = supabase.channel(`mrmarket-lector-${codigoSala}`, {
    config: {
      broadcast: { self: false },
      presence: { key: 'movil-' + Math.random().toString(36).slice(2, 8) },
    },
  })

  canal
    .on('presence', { event: 'sync' }, () => {
      const keys = Object.keys(canal.presenceState())
      pcConectada = keys.some((k) => k.startsWith('pc-'))
      estadoEl.textContent = pcConectada
        ? `🟢 Conectado a PC (sala ${codigoSala})`
        : `🟡 Sala ${codigoSala} lista — abre la sala en la PC`
    })
    .on('broadcast', { event: 'scan-ack' }, ({ payload }) => {
      if (!payload) return
      mostrarFeedback(payload.mensaje || `Recibido: ${payload.codigo}`, !payload.ok || payload.aviso)
      const nodo = itemsLog.get(payload.id)
      if (nodo) {
        nodo.textContent = payload.mensaje || 'Recibido en PC'
        nodo.style.color = payload.ok ? (payload.aviso ? '#fde047' : '#86efac') : '#fca5a5'
      }
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await canal.track({ rol: 'movil' })
      }
    })
}

async function enviarCodigo(textoCrudo) {
  const codigo = String(textoCrudo || '').trim()
  if (!codigo) return

  const ahora = Date.now()
  if (codigo === ultimoCodigo && ahora - ultimoTiempo < 1800) return
  ultimoCodigo = codigo
  ultimoTiempo = ahora

  emitirFeedbackEscaneo()
  errorEl.hidden = true

  if (!canal) {
    errorEl.textContent = 'Primero ingresa el código de sala mostrado en tu PC y pulsa Conectar.'
    errorEl.hidden = false
    return
  }

  const id = crypto.randomUUID()
  registrarEnLista(id, codigo, pcConectada ? 'Enviando…' : 'Sin PC en sala')
  mostrarFeedback(`📡 Enviado: ${codigo}`, !pcConectada)

  await canal.send({
    type: 'broadcast',
    event: 'scan',
    payload: { id, codigo },
  })
}

async function iniciarCamara(cameraIdOrConfig) {
  errorEl.hidden = true
  btnLinternaEl.hidden = true

  if (detenerZBar) {
    detenerZBar()
    detenerZBar = null
  }
  if (scannerActivo) {
    try {
      if (scannerActivo.isScanning) await scannerActivo.stop()
      scannerActivo.clear()
    } catch { /* ignorar */ }
    scannerActivo = null
  }

  const scanner = crearInstanciaHtml5Qrcode('movil-reader-viewport')
  scannerActivo = scanner

  const videoConstraints = typeof cameraIdOrConfig === 'string'
    ? { deviceId: { exact: cameraIdOrConfig }, width: { ideal: 1280 }, height: { ideal: 720 } }
    : { ...cameraIdOrConfig, width: { ideal: 1280 }, height: { ideal: 720 } }

  try {
    await scanner.start(
      cameraIdOrConfig,
      {
        fps: 15,
        videoConstraints,
        qrbox: (ancho, alto) => ({
          width: Math.max(220, Math.floor(ancho * 0.9)),
          height: Math.max(100, Math.floor(Math.min(alto * 0.42, 150))),
        }),
      },
      (decodedText) => { enviarCodigo(decodedText) },
      () => {}
    )
    laserEl.hidden = false
    detenerZBar = iniciarZBarEnVideo('movil-reader-viewport', enviarCodigo)

    try {
      const torch = scanner.getRunningTrackCameraCapabilities()?.torchFeature?.()
      if (torch?.isSupported?.()) {
        let encendida = false
        btnLinternaEl.hidden = false
        btnLinternaEl.textContent = '🔦 Linterna'
        btnLinternaEl.onclick = async () => {
          try {
            encendida = !encendida
            await torch.apply(encendida)
            btnLinternaEl.textContent = encendida ? '🔦 Apagar' : '🔦 Linterna'
          } catch { /* ignorar */ }
        }
      }
    } catch { /* ignorar */ }
  } catch (err) {
    laserEl.hidden = true
    errorEl.textContent = traducirErrorCamara(err)
    errorEl.hidden = false
  }
}

document.getElementById('form-sala').addEventListener('submit', (ev) => {
  ev.preventDefault()
  conectarSala(inputSalaEl.value)
})

document.getElementById('form-manual').addEventListener('submit', (ev) => {
  ev.preventDefault()
  const input = document.getElementById('input-codigo-manual')
  const val = input.value.trim()
  if (!val) return
  enviarCodigo(val)
  input.value = ''
})

inputFotoEl.addEventListener('change', async () => {
  const archivo = inputFotoEl.files?.[0]
  if (!archivo) return
  errorEl.hidden = true
  try {
    let codigo = await escanearArchivoConZBar(archivo).catch(() => null)
    if (!codigo) {
      const lectorFoto = crearInstanciaHtml5Qrcode('movil-reader-file-temp')
      codigo = await lectorFoto.scanFile(archivo, false)
      lectorFoto.clear()
    }
    await enviarCodigo(codigo)
  } catch {
    errorEl.textContent = 'No se detectó un código de barras claro en la foto.'
    errorEl.hidden = false
  } finally {
    inputFotoEl.value = ''
  }
})

const salaInicial = params.get('sala')
if (salaInicial) {
  await conectarSala(salaInicial)
} else {
  estadoEl.textContent = 'Ingresa el código de sala de tu PC'
}

await iniciarCamara({ facingMode: 'environment' })

try {
  const camaras = await Html5Qrcode.getCameras()
  if (camaras && camaras.length > 1) {
    selectCamaraEl.innerHTML = ''
    const optAuto = document.createElement('option')
    optAuto.value = '__env__'
    optAuto.textContent = 'Cámara trasera automática'
    selectCamaraEl.appendChild(optAuto)
    for (const [idx, cam] of camaras.entries()) {
      const opt = document.createElement('option')
      opt.value = cam.id
      opt.textContent = cam.label || `Cámara ${idx + 1}`
      selectCamaraEl.appendChild(opt)
    }
    selectCamaraEl.hidden = false
    selectCamaraEl.onchange = () => {
      const val = selectCamaraEl.value
      iniciarCamara(val === '__env__' ? { facingMode: 'environment' } : val)
    }
  }
} catch { /* ignorar */ }

window.addEventListener('pagehide', () => {
  if (canal) supabase.removeChannel(canal)
})
