// Utilidades compartidas por los controladores.

// Error con código HTTP; el manejador global lo convierte en respuesta JSON.
export class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje)
    this.status = status
  }
}

// Envuelve un controlador async para que sus errores lleguen al manejador global.
export const asincrono = (fn) => (req, res, next) => fn(req, res, next).catch(next)

export const esFecha = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}

export const esPeriodo = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)

export const esTipo = (v) => v === 'ingreso' || v === 'gasto'

// Devuelve el monto redondeado a centavos o lanza 400.
export const leerMonto = (v, { permitirCero = false } = {}) => {
  const n = Number(v)
  const valido = Number.isFinite(n) && n < 1e10 && (permitirCero ? n >= 0 : n > 0)
  if (v === '' || v === null || v === undefined || !valido) {
    throw new ErrorHttp(400, permitirCero ? 'El monto no puede ser negativo.' : 'El monto debe ser mayor que cero.')
  }
  return Math.round(n * 100) / 100
}

export const leerTexto = (v, campo, max) => {
  const t = typeof v === 'string' ? v.trim() : ''
  if (!t) throw new ErrorHttp(400, `Falta ${campo}.`)
  if (t.length > max) throw new ErrorHttp(400, `El campo ${campo} admite hasta ${max} caracteres.`)
  return t
}

export const leerId = (v) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw new ErrorHttp(400, 'Identificador no válido.')
  return n
}

// Primer y último día de un periodo 'AAAA-MM'.
export const rangoPeriodo = (periodo) => {
  const [a, m] = periodo.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return [`${periodo}-01`, `${periodo}-${String(ultimo).padStart(2, '0')}`]
}

export const hoy = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
