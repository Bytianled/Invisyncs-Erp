import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import { scanImageData } from '@undecaf/zbar-wasm'
import { supabase } from './supabase'
import '../scanner.css'

const FORMATOS_BARRAS = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.QR_CODE,
]

const COOLDOWN_MISMO_CODIGO_MS = 1800

let audioCtx = null

export function emitirFeedbackEscaneo() {
  try {
    navigator.vibrate?.(60)
  } catch { /* ignorar en navegadores sin soporte */ }

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    if (!audioCtx) audioCtx = new AudioContextClass()
    if (audioCtx.state === 'suspended') audioCtx.resume()

    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, audioCtx.currentTime)
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08)
    osc.connect(gain)
    gain.connect(audioCtx.destination)
    osc.start()
    osc.stop(audioCtx.currentTime + 0.08)
  } catch { /* ignorar si el dispositivo bloquea audio */ }
}

export function crearInstanciaHtml5Qrcode(elementId) {
  return new Html5Qrcode(elementId, {
    formatsToSupport: FORMATOS_BARRAS,
    useBarCodeDetectorIfSupported: true,
    verbose: false,
  })
}

export function iniciarZBarEnVideo(viewportId, onCode) {
  let activo = true
  let ocupado = false
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })

  const timer = setInterval(async () => {
    if (!activo || ocupado || !ctx) return
    const video = document.querySelector(`#${viewportId} video`)
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return

    ocupado = true
    try {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const simbolos = await scanImageData(imageData)
      if (activo && simbolos.length > 0) {
        const texto = simbolos[0].decode()?.trim()
        if (texto) onCode(texto)
      }
    } catch { /* ignorar frame si falla */ } finally {
      ocupado = false
    }
  }, 140)

  return () => {
    activo = false
    clearInterval(timer)
  }
}

export async function escanearArchivoConZBar(archivo) {
  const bitmap = await createImageBitmap(archivo)
  try {
    const canvas = document.createElement('canvas')
    const maxDim = 1600
    const escala = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * escala)
    canvas.height = Math.round(bitmap.height * escala)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const simbolos = await scanImageData(imageData)
    return simbolos[0]?.decode()?.trim() || null
  } finally {
    bitmap.close?.()
  }
}

export function traducirErrorCamara(error) {
  if (!window.isSecureContext) {
    return 'El navegador bloqueó la cámara porque la conexión no es HTTPS. En Vercel (https://) o localhost funcionará directo; mientras tanto puedes usar «Leer desde foto».'
  }
  const texto = String(error?.message || error || '')
  if (/NotAllowedError|Permission|denied/i.test(texto)) {
    return 'Permiso de cámara denegado. Autoriza el uso de la cámara en el icono del candado de tu navegador.'
  }
  if (/NotFoundError|Requested device not found|no camera/i.test(texto)) {
    return 'No se detectó ninguna cámara en este dispositivo. Puedes vincular tu celular como lector o subir una foto.'
  }
  if (/NotReadableError|TrackStartError/i.test(texto)) {
    return 'La cámara está siendo usada por otra aplicación. Ciérrala y vuelve a intentar.'
  }
  return 'No se pudo iniciar la cámara: ' + texto
}

// --- Modal reutilizable de escaneo por cámara ---
let modalDom = null
let instanciaActiva = null
let detenerZBarActivo = null
let cerrandoInstancia = false

function asegurarModalScanner() {
  if (modalDom) return modalDom

  const overlay = document.createElement('div')
  overlay.className = 'overlay'
  overlay.id = 'modal-barcode-scanner'
  overlay.hidden = true

  overlay.innerHTML = `
    <div class="modal-box scanner-modal-box" role="dialog" aria-modal="true" aria-labelledby="scanner-modal-titulo">
      <button type="button" class="cerrar" id="scanner-btn-cerrar" aria-label="Cerrar escáner">✕</button>
      <h3 id="scanner-modal-titulo">Escanear código de barras</h3>
      <p class="scanner-subtitulo" id="scanner-modal-subtitulo">Apunta la cámara al código de barras del producto.</p>

      <div class="scanner-feedback" id="scanner-feedback" role="status" hidden style="margin-top:0; margin-bottom:0.75rem"></div>
      <p class="error" id="scanner-error" role="alert" hidden style="margin-top:0; margin-bottom:0.75rem"></p>

      <div class="scanner-viewport-wrap">
        <div id="scanner-reader-viewport" class="scanner-viewport"></div>
        <div class="scanner-laser" id="scanner-laser" hidden></div>
      </div>

      <div id="scanner-reader-file-temp" hidden></div>

      <div class="scanner-controles">
        <select id="scanner-select-camara" aria-label="Seleccionar cámara" hidden></select>
        <button type="button" class="secundario" id="scanner-btn-linterna" hidden>🔦 Linterna</button>
        <label class="scanner-foto-label">
          🖼️ Leer desde foto
          <input type="file" id="scanner-input-foto" accept="image/*" capture="environment" hidden />
        </label>
      </div>

      <div style="margin-top: 1rem; display: flex; justify-content: flex-end">
        <button type="button" class="secundario" id="scanner-btn-listo">Cerrar</button>
      </div>
    </div>
  `

  document.body.appendChild(overlay)

  modalDom = {
    overlay,
    titulo: overlay.querySelector('#scanner-modal-titulo'),
    subtitulo: overlay.querySelector('#scanner-modal-subtitulo'),
    laser: overlay.querySelector('#scanner-laser'),
    selectCamara: overlay.querySelector('#scanner-select-camara'),
    btnLinterna: overlay.querySelector('#scanner-btn-linterna'),
    inputFoto: overlay.querySelector('#scanner-input-foto'),
    feedback: overlay.querySelector('#scanner-feedback'),
    error: overlay.querySelector('#scanner-error'),
    btnCerrar: overlay.querySelector('#scanner-btn-cerrar'),
    btnListo: overlay.querySelector('#scanner-btn-listo'),
  }
  return modalDom
}

async function detenerInstanciaActiva() {
  if (detenerZBarActivo) {
    detenerZBarActivo()
    detenerZBarActivo = null
  }
  if (!instanciaActiva || cerrandoInstancia) return
  cerrandoInstancia = true
  try {
    if (instanciaActiva.isScanning) {
      await instanciaActiva.stop()
    }
    instanciaActiva.clear()
  } catch { /* ignorar errores al cerrar stream */ }
  instanciaActiva = null
  cerrandoInstancia = false
}

export async function cerrarEscanerCamara() {
  await detenerInstanciaActiva()
  if (modalDom) {
    modalDom.laser.hidden = true
    modalDom.overlay.hidden = true
  }
}

/**
 * Abre el modal de cámara para leer códigos de barras 1D/QR.
 * @param {object} opciones
 * @param {boolean} [opciones.continuo=false] Si es true, mantiene la cámara abierta tras cada lectura (salvo que onDetect devuelva `{ cerrar: true }`).
 * @param {string} [opciones.titulo]
 * @param {string} [opciones.subtitulo]
 * @param {(codigo: string) => Promise<{ cerrar?: boolean, mensaje?: string, aviso?: boolean } | void>} opciones.onDetect
 */
export async function abrirEscanerCamara({
  continuo = false,
  titulo = 'Escanear código de barras',
  subtitulo = continuo
    ? 'Enfoca cada producto; se agregará automáticamente sin cerrar la cámara.'
    : 'Apunta la cámara al código de barras del producto.',
  onDetect,
}) {
  const ui = asegurarModalScanner()
  await detenerInstanciaActiva()

  ui.titulo.textContent = titulo
  ui.subtitulo.textContent = subtitulo
  ui.feedback.hidden = true
  ui.error.hidden = true
  ui.btnLinterna.hidden = true
  ui.selectCamara.hidden = true
  ui.laser.hidden = true
  ui.btnListo.textContent = continuo ? 'Listo' : 'Cancelar'
  ui.overlay.hidden = false

  let procesando = false
  let ultimoCodigo = ''
  let ultimoTiempo = 0
  let linternaEncendida = false

  const mostrarFeedback = (texto, esAviso = false) => {
    ui.feedback.textContent = texto
    ui.feedback.classList.toggle('aviso', Boolean(esAviso))
    ui.feedback.hidden = false
  }

  const procesarLectura = async (textoCrudo) => {
    const codigo = String(textoCrudo || '').trim()
    if (!codigo || procesando) return

    const ahora = Date.now()
    if (continuo && codigo === ultimoCodigo && ahora - ultimoTiempo < COOLDOWN_MISMO_CODIGO_MS) {
      return
    }

    procesando = true
    ultimoCodigo = codigo
    ultimoTiempo = ahora
    ui.error.hidden = true
    emitirFeedbackEscaneo()

    if (!continuo) {
      await cerrarEscanerCamara()
      try {
        await onDetect(codigo)
      } finally {
        procesando = false
      }
      return
    }

    try {
      const respuesta = await onDetect(codigo)
      if (respuesta?.cerrar) {
        await cerrarEscanerCamara()
        return
      }
      mostrarFeedback(respuesta?.mensaje || `✅ Escaneado: ${codigo}`, respuesta?.aviso)
    } catch (err) {
      ui.error.textContent = err?.message || String(err)
      ui.error.hidden = false
    } finally {
      procesando = false
    }
  }

  const iniciarConDispositivo = async (cameraIdOrConfig) => {
    await detenerInstanciaActiva()
    ui.error.hidden = true
    ui.btnLinterna.hidden = true
    linternaEncendida = false

    const scanner = crearInstanciaHtml5Qrcode('scanner-reader-viewport')
    instanciaActiva = scanner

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
        (decodedText) => { procesarLectura(decodedText) },
        () => { /* frame sin código: normal mientras enfoca */ }
      )
      ui.laser.hidden = false
      detenerZBarActivo = iniciarZBarEnVideo('scanner-reader-viewport', procesarLectura)

      try {
        const torch = scanner.getRunningTrackCameraCapabilities()?.torchFeature?.()
        if (torch?.isSupported?.()) {
          ui.btnLinterna.hidden = false
          ui.btnLinterna.textContent = '🔦 Linterna'
          ui.btnLinterna.onclick = async () => {
            try {
              linternaEncendida = !linternaEncendida
              await torch.apply(linternaEncendida)
              ui.btnLinterna.textContent = linternaEncendida ? '🔦 Apagar luz' : '🔦 Linterna'
            } catch { /* algunos equipos reportan soporte sin permitir cambio */ }
          }
        }
      } catch { /* capacidades avanzadas opcionales */ }
    } catch (err) {
      ui.laser.hidden = true
      ui.error.textContent = traducirErrorCamara(err)
      ui.error.hidden = false
    }
  }

  ui.btnCerrar.onclick = cerrarEscanerCamara
  ui.btnListo.onclick = cerrarEscanerCamara
  ui.overlay.onclick = (ev) => {
    if (ev.target === ui.overlay) cerrarEscanerCamara()
  }

  ui.inputFoto.value = ''
  ui.inputFoto.onchange = async () => {
    const archivo = ui.inputFoto.files?.[0]
    if (!archivo) return
    ui.error.hidden = true
    try {
      let codigo = await escanearArchivoConZBar(archivo).catch(() => null)
      if (!codigo) {
        const lectorFoto = crearInstanciaHtml5Qrcode('scanner-reader-file-temp')
        codigo = await lectorFoto.scanFile(archivo, false)
        lectorFoto.clear()
      }
      await procesarLectura(codigo)
    } catch {
      ui.error.textContent = 'No se encontró un código de barras nítido en la foto. Acércate un poco más e intenta con buena luz.'
      ui.error.hidden = false
    } finally {
      ui.inputFoto.value = ''
    }
  }

  await iniciarConDispositivo({ facingMode: 'environment' })

  // Cargar lista de cámaras por si el teléfono tiene gran angular + lente principal
  try {
    const camaras = await Html5Qrcode.getCameras()
    if (camaras && camaras.length > 1 && !ui.overlay.hidden) {
      ui.selectCamara.innerHTML = ''
      const opcionAuto = document.createElement('option')
      opcionAuto.value = '__env__'
      opcionAuto.textContent = 'Cámara trasera automática'
      ui.selectCamara.appendChild(opcionAuto)

      for (const [idx, cam] of camaras.entries()) {
        const opt = document.createElement('option')
        opt.value = cam.id
        opt.textContent = cam.label || `Cámara ${idx + 1}`
        ui.selectCamara.appendChild(opt)
      }
      ui.selectCamara.hidden = false
      ui.selectCamara.onchange = () => {
        const val = ui.selectCamara.value
        iniciarConDispositivo(val === '__env__' ? { facingMode: 'environment' } : val)
      }
    }
  } catch { /* sin listado extra de cámaras */ }
}

// --- Modo pistola inalámbrica: Celular -> PC mediante Supabase Realtime Broadcast ---
function generarCodigoSala() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // sin 0/O/1/I para no confundir al leer
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return Array.from(bytes, (b) => alfabeto[b % alfabeto.length]).join('')
}

/**
 * Habilita en una pantalla de PC (Recepción o POS) la recepción en vivo de
 * códigos escaneados desde `/escaner-movil.html?sala=XXXX`.
 */
export function configurarReceptorCelular({
  modulo,
  botonAbrirEl,
  bannerEl,
  onRemoteScan,
}) {
  const storageKey = `mrmarket_scan_room_${modulo}`
  let codigoSala = sessionStorage.getItem(storageKey)
  if (!codigoSala) {
    codigoSala = generarCodigoSala()
    sessionStorage.setItem(storageKey, codigoSala)
  }

  let canal = null
  let celularesConectados = 0
  let modalRemoto = null

  const urlMovil = () => `${window.location.origin}/escaner-movil.html?sala=${encodeURIComponent(codigoSala)}&destino=${encodeURIComponent(modulo)}`

  const actualizarEstadoVisual = () => {
    if (bannerEl) {
      bannerEl.hidden = !canal
      if (canal) {
        bannerEl.innerHTML = ''
        const textoWrap = document.createElement('span')
        const dot = document.createElement('span')
        dot.className = 'scan-remote-dot' + (celularesConectados > 0 ? ' conectado' : '')
        textoWrap.appendChild(dot)
        textoWrap.append(
          celularesConectados > 0
            ? `Celular conectado como lector (sala ${codigoSala})`
            : `Esperando celular en sala ${codigoSala}…`
        )

        const acciones = document.createElement('div')
        acciones.style.display = 'flex'
        acciones.style.gap = '0.4rem'

        const btnVer = document.createElement('button')
        btnVer.type = 'button'
        btnVer.className = 'secundario'
        btnVer.style.padding = '5px 10px'
        btnVer.style.fontSize = '11px'
        btnVer.textContent = 'Ver enlace'
        btnVer.onclick = abrirModalVinculo

        const btnDesconectar = document.createElement('button')
        btnDesconectar.type = 'button'
        btnDesconectar.className = 'secundario'
        btnDesconectar.style.padding = '5px 10px'
        btnDesconectar.style.fontSize = '11px'
        btnDesconectar.textContent = 'Desactivar'
        btnDesconectar.onclick = desconectarSala

        acciones.append(btnVer, btnDesconectar)
        bannerEl.append(textoWrap, acciones)
      }
    }

    if (modalRemoto && !modalRemoto.overlay.hidden) {
      modalRemoto.estado.textContent = celularesConectados > 0
        ? `🟢 ${celularesConectados} celular${celularesConectados === 1 ? '' : 'es'} conectado${celularesConectados === 1 ? '' : 's'} y listo${celularesConectados === 1 ? '' : 's'} para escanear.`
        : '🟡 Abre el enlace en tu celular e inicia sesión con tu PIN para empezar a disparar códigos.'
    }
  }

  const conectarSala = () => {
    if (canal) return
    canal = supabase.channel(`mrmarket-lector-${codigoSala}`, {
      config: {
        broadcast: { self: false },
        presence: { key: 'pc-' + Math.random().toString(36).slice(2, 8) },
      },
    })

    canal
      .on('presence', { event: 'sync' }, () => {
        const state = canal.presenceState()
        celularesConectados = Object.keys(state).filter((k) => k.startsWith('movil-')).length
        actualizarEstadoVisual()
      })
      .on('broadcast', { event: 'scan' }, async ({ payload }) => {
        const codigo = String(payload?.codigo || '').trim()
        if (!codigo) return
        emitirFeedbackEscaneo()
        try {
          const info = await onRemoteScan(codigo)
          await canal.send({
            type: 'broadcast',
            event: 'scan-ack',
            payload: {
              id: payload?.id,
              codigo,
              ok: true,
              mensaje: info?.mensaje || `Código ${codigo} recibido en PC`,
              aviso: Boolean(info?.aviso),
            },
          })
        } catch (err) {
          await canal.send({
            type: 'broadcast',
            event: 'scan-ack',
            payload: {
              id: payload?.id,
              codigo,
              ok: false,
              mensaje: err?.message || 'Error al procesar en PC',
            },
          })
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await canal.track({ rol: 'pc', modulo })
          actualizarEstadoVisual()
        }
      })

    actualizarEstadoVisual()
  }

  const desconectarSala = async () => {
    if (canal) {
      await supabase.removeChannel(canal)
      canal = null
      celularesConectados = 0
    }
    if (modalRemoto) modalRemoto.overlay.hidden = true
    actualizarEstadoVisual()
  }

  const asegurarModalRemoto = () => {
    if (modalRemoto) return modalRemoto
    const overlay = document.createElement('div')
    overlay.className = 'overlay'
    overlay.hidden = true
    overlay.innerHTML = `
      <div class="modal-box scanner-modal-box" role="dialog" aria-modal="true">
        <button type="button" class="cerrar" data-cerrar-remoto aria-label="Cerrar">✕</button>
        <h3>Usar celular como lector inalámbrico</h3>
        <p class="scanner-subtitulo">
          Abre este enlace en el navegador de tu celular. Cada código de barras que enfoques con el teléfono aparecerá al instante en esta pantalla.
        </p>

        <div class="remoto-codigo-caja">
          <span style="font-size:11px; color:#64748b; text-transform:uppercase; font-weight:600">Código de sala</span>
          <span class="remoto-codigo-valor" data-codigo-sala></span>
        </div>

        <div class="remoto-link-row">
          <input type="text" readonly data-input-url aria-label="Enlace para abrir en el celular" />
          <button type="button" data-btn-copiar>Copiar enlace</button>
        </div>

        <p style="font-size:12px; color:#334155; margin:0.9rem 0 0" data-estado-remoto></p>

        <div style="margin-top:1rem; display:flex; justify-content:space-between; gap:0.5rem; flex-wrap:wrap">
          <button type="button" class="secundario" data-btn-nueva-sala>Generar otro código</button>
          <button type="button" class="secundario" data-cerrar-remoto>Seguir trabajando</button>
        </div>
      </div>
    `
    document.body.appendChild(overlay)

    const dom = {
      overlay,
      codigoTexto: overlay.querySelector('[data-codigo-sala]'),
      inputUrl: overlay.querySelector('[data-input-url]'),
      btnCopiar: overlay.querySelector('[data-btn-copiar]'),
      btnNuevaSala: overlay.querySelector('[data-btn-nueva-sala]'),
      estado: overlay.querySelector('[data-estado-remoto]'),
    }

    for (const btn of overlay.querySelectorAll('[data-cerrar-remoto]')) {
      btn.addEventListener('click', () => { overlay.hidden = true })
    }
    overlay.addEventListener('click', (ev) => {
      if (ev.target === overlay) overlay.hidden = true
    })

    dom.btnCopiar.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(dom.inputUrl.value)
        dom.btnCopiar.textContent = '¡Copiado!'
        setTimeout(() => { dom.btnCopiar.textContent = 'Copiar enlace' }, 1800)
      } catch {
        dom.inputUrl.select()
      }
    })

    dom.btnNuevaSala.addEventListener('click', async () => {
      await desconectarSala()
      codigoSala = generarCodigoSala()
      sessionStorage.setItem(storageKey, codigoSala)
      abrirModalVinculo()
    })

    modalRemoto = dom
    return dom
  }

  function abrirModalVinculo() {
    conectarSala()
    const dom = asegurarModalRemoto()
    dom.codigoTexto.textContent = codigoSala
    dom.inputUrl.value = urlMovil()
    dom.overlay.hidden = false
    actualizarEstadoVisual()
  }

  botonAbrirEl?.addEventListener('click', abrirModalVinculo)
  window.addEventListener('pagehide', () => {
    if (canal) supabase.removeChannel(canal)
  })
}
