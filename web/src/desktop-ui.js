import './desktop.css'

if (window.desktop) {
  document.documentElement.classList.add('native-desktop')
  document.documentElement.dataset.material = window.desktop.material
  const bar = document.createElement('header')
  bar.className = 'desktop-titlebar'
  bar.innerHTML = '<span class="desktop-brand"><b>MR.</b> MARKET</span><div class="desktop-controls"><button type="button" aria-label="Minimizar ventana" title="Minimizar">−</button><button type="button" aria-label="Cerrar ventana" title="Cerrar">×</button></div>'
  bar.querySelector('[title="Minimizar"]').addEventListener('click', () => window.desktop.minimize())
  bar.querySelector('[title="Cerrar"]').addEventListener('click', () => window.desktop.close())
  document.body.prepend(bar)
}
