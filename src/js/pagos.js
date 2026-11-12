// Cálculo de los próximos compromisos del calendario de pagos (RF-10).
import { aISO } from './formato'

const aFecha = (iso) => {
  const [a, m, d] = String(iso || '').slice(0, 10).split('-').map(Number)
  return a && m && d ? new Date(a, m - 1, d) : null
}

// Siguiente fecha de un evento a partir de hoy (los mensuales se repiten cada mes).
const siguienteFecha = (evento, hoy) => {
  const base = aFecha(evento.fecha)
  if (!base) return null
  if (evento.frecuencia !== 'mensual') return base
  const dia = (anio, mes) => Math.min(base.getDate(), new Date(anio, mes + 1, 0).getDate())
  let fecha = new Date(hoy.getFullYear(), hoy.getMonth(), dia(hoy.getFullYear(), hoy.getMonth()))
  // Un pago mensual no ocurre antes de su fecha de inicio.
  if (fecha < base) return base
  if (fecha < hoy) fecha = new Date(hoy.getFullYear(), hoy.getMonth() + 1, dia(hoy.getFullYear(), hoy.getMonth() + 1))
  return fecha
}

// Pagos pendientes dentro de los próximos `dias` días, del más cercano al más lejano.
export const proximosPagos = (eventos, dias = 7) => {
  const ahora = new Date()
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())
  const limite = new Date(hoy)
  limite.setDate(limite.getDate() + dias)
  return eventos
    .map((evento) => {
      const fecha = siguienteFecha(evento, hoy)
      return fecha ? { ...evento, fechaProxima: fecha, dateKey: aISO(fecha) } : null
    })
    .filter((p) => p && p.fechaProxima >= hoy && p.fechaProxima <= limite)
    .filter((p) => !(p.paidDates || []).includes(p.dateKey))
    .map((p) => ({ ...p, diasRestantes: Math.round((p.fechaProxima - hoy) / 86400000) }))
    .sort((a, b) => a.fechaProxima - b.fechaProxima)
}
