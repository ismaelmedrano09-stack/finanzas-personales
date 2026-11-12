// Formato de moneda, fechas y periodos mensuales ('AAAA-MM').
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const dos = (n) => String(n).padStart(2, '0')

export const moneda = (valor) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(valor) || 0)

// Fecha local de hoy como 'AAAA-MM-DD' (sin el desfase de toISOString).
export const hoyISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

export const aISO = (fecha) => `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`

export const periodoActual = () => hoyISO().slice(0, 7)

export const moverPeriodo = (periodo, delta) => {
  const [a, m] = periodo.split('-').map(Number)
  const d = new Date(a, m - 1 + delta, 1)
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}`
}

export const etiquetaPeriodo = (periodo) => {
  const [a, m] = periodo.split('-').map(Number)
  return `${MESES[m - 1]} de ${a}`
}

export const etiquetaPeriodoCorta = (periodo) => {
  const [a, m] = periodo.split('-').map(Number)
  return `${MESES[m - 1].slice(0, 3)} ${String(a).slice(2)}`
}

export const fechaCorta = (iso) => {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-').map(Number)
  if (!a || !m || !d) return '-'
  return `${dos(d)} ${MESES[m - 1].slice(0, 3)} ${a}`
}

// Fecha por defecto al capturar dentro de un periodo: hoy si es el mes en
// curso; si no, el primer día de ese periodo.
export const fechaSugerida = (periodo) => (periodo === periodoActual() ? hoyISO() : `${periodo}-01`)
