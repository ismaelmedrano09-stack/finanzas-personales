// Cliente de la API y manejo de la sesión (JWT).
const TOKEN_KEY = 'finanzas_token'
const USER_KEY = 'finanzas_usuario'

// Claves de la versión anterior (sin servidor) que guardaban credenciales
// en el navegador. Se eliminan para no dejar contraseñas en texto plano.
for (const clave of ['usuarios', 'usuario_pendiente_confirmacion', 'usuarioActivo', 'logueado']) {
  localStorage.removeItem(clave)
}

const leerExpiracion = (token) => {
  try {
    const cuerpo = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(cuerpo)).exp * 1000
  } catch {
    return 0
  }
}

export const sesion = {
  token: () => localStorage.getItem(TOKEN_KEY),
  usuario() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null')
    } catch {
      return null
    }
  },
  guardar({ token, usuario }) {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(usuario))
  },
  actualizarUsuario(usuario) {
    localStorage.setItem(USER_KEY, JSON.stringify({ ...this.usuario(), ...usuario }))
  },
  cerrar() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  },
  // Hay sesión si existe un token que todavía no expira.
  activa() {
    const token = this.token()
    if (!token) return false
    if (leerExpiracion(token) <= Date.now()) {
      this.cerrar()
      return false
    }
    return true
  }
}

// Llama a la API. Devuelve el JSON de la respuesta o lanza un Error con un
// mensaje listo para mostrarse al usuario.
export async function api(ruta, { method = 'GET', body, query } = {}) {
  let url = `/api${ruta}`
  if (query) {
    const limpio = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== '' && v != null))
    const qs = new URLSearchParams(limpio).toString()
    if (qs) url += `?${qs}`
  }

  const token = sesion.token()
  let respuesta
  try {
    respuesta = await fetch(url, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    })
  } catch {
    throw new Error('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.')
  }

  if (respuesta.status === 204) return null
  const datos = await respuesta.json().catch(() => null)

  if (respuesta.status === 401 && token) {
    // Sesión vencida o inválida: se cierra y se regresa al inicio de sesión.
    sesion.cerrar()
    window.location.hash = '#/login'
  }
  if (!respuesta.ok) {
    const sinApi = respuesta.status >= 500 && !datos
    throw new Error(
      datos?.mensaje || (sinApi ? 'El servidor no está disponible. Verifica que la API esté en ejecución.' : 'No se pudo completar la operación.')
    )
  }
  return datos
}
