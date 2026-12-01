// Selector de cuenta compartida por rol. La identidad se valida en el servidor.
const role = document.getElementById('role-select')
const status = document.getElementById('selected-employee')
role.addEventListener('change', () => {
  const pin = document.getElementById('password')
  pin.value = ''
  pin.dispatchEvent(new Event('input', { bubbles: true }))
  const names = { admin: 'Administrador', inventario: 'Almacén', ventas: 'Cajero' }
  status.textContent = names[role.value] ? 'Acceso de ' + names[role.value] : 'Selecciona un rol para continuar'
})
for (const button of document.querySelectorAll('[data-key]')) button.addEventListener('click', () => {
  if (document.getElementById('form-entrar').getAttribute('aria-busy') === 'true') return
  const form = document.getElementById('form-entrar')
  const input = document.getElementById('password')
  const value = button.dataset.key
  if (value === 'ENTER') { form.requestSubmit(); return }
  const start = input.selectionStart ?? input.value.length
  const end = input.selectionEnd ?? start
  if (value !== 'BORRAR' && input.value.length - (end - start) >= 4) return
  input.setRangeText(value === 'BORRAR' ? '' : value, value === 'BORRAR' && start === end ? Math.max(0, start - 1) : start, end, 'end')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.focus()
})

const dropdown = document.getElementById('role-dropdown')
const trigger = dropdown.querySelector('summary')
const options = [...dropdown.querySelectorAll('[data-role]')]
for (const option of options) option.addEventListener('click', () => {
  if (document.getElementById('form-entrar').getAttribute('aria-busy') === 'true') return
  role.value = option.dataset.role
  document.getElementById('role-label').textContent = option.textContent
  for (const item of options) item.setAttribute('aria-pressed', String(item === option))
  role.dispatchEvent(new Event('change', { bubbles: true }))
  dropdown.open = false
  trigger.focus()
})
document.addEventListener('pointerdown', event => {
  if (!dropdown.contains(event.target)) dropdown.open = false
})
dropdown.addEventListener('focusout', event => {
  if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) dropdown.open = false
})
dropdown.addEventListener('keydown', event => {
  if (event.key === 'Escape') { dropdown.open = false; trigger.focus(); event.preventDefault(); return }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  dropdown.open = true
  const current = options.indexOf(document.activeElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : current < 0 ? (event.key === 'ArrowUp' ? options.length - 1 : 0) : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
  options[next].focus()
})
