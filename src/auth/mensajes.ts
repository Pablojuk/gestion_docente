export const mensajeRecuperacion = 'Si el correo está registrado, recibirás instrucciones para recuperar tu acceso. Si no llegan, revisa el correo no deseado e inténtalo más tarde.'

function codigoDe(error: unknown) {
  return error && typeof error === 'object' && 'code' in error ? error.code : undefined
}

export function mensajeInicioSesion(error: unknown) {
  if (codigoDe(error) === 'over_request_rate_limit') return 'Se han realizado demasiados intentos. Espera unos minutos y vuelve a intentarlo.'
  return 'No se pudo iniciar sesión. Revisa tus credenciales y tu conexión, e inténtalo nuevamente.'
}

export function mensajeCambioContrasena(error: unknown) {
  switch (codigoDe(error)) {
    case 'weak_password': return 'Elige una contraseña más segura y vuelve a intentarlo.'
    case 'same_password': return 'Elige una contraseña diferente de la anterior.'
    case 'otp_expired':
    case 'session_not_found':
    case 'session_expired': return 'La sesión de recuperación ya no está activa. Solicita un enlace nuevo desde el inicio de sesión.'
    default: return 'No se pudo guardar la contraseña. Verifica tu conexión y vuelve a intentarlo.'
  }
}
