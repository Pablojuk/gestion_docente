const form = document.querySelector('form')
const status = document.querySelector('#status')
const link = document.querySelector('#return')
const button = form.querySelector('button')
form.addEventListener('submit', async event => {
  event.preventDefault()
  const body = Object.fromEntries(new FormData(form))
  form.elements.password.value = ''
  button.disabled = true
  status.textContent = 'Verificando acceso…'
  try {
    const response = await fetch('/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const result = await response.json()
    if (!response.ok) {
      status.textContent = result.message
      return
    }
    form.hidden = true
    status.textContent = 'Acceso autorizado. Vuelve a la aplicación.'
    link.href = result.redirect
    link.hidden = false
  } catch {
    status.textContent = 'No se pudo conectar. Inténtalo de nuevo.'
  } finally {
    button.disabled = false
  }
})
