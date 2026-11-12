// Módulos de apoyo: noticias económicas (RF-18) y recomendaciones.
import { ErrorHttp } from '../utils/http.js'

const FEEDS = {
  mx: [
    { name: 'El Financiero', url: 'https://www.elfinanciero.com.mx/arc/outboundfeeds/rss/?outputType=xml' },
    { name: 'Expansión', url: 'https://expansion.mx/rss' },
    { name: 'El Economista', url: 'https://www.eleconomista.com.mx/rss/economia' }
  ],
  us: [
    { name: 'CNBC Economy', url: 'https://www.cnbc.com/id/10000664/device/rss/rss.html' },
    { name: 'WSJ Markets', url: 'https://feeds.a.dj.com/rss/RSSMarketsMain.xml' },
    { name: 'NYT Business', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Business.xml' }
  ]
}

const cache = new Map() // país -> { hasta, datos }
const MINUTOS_CACHE = 15

async function descargar(feed) {
  try {
    const respuesta = await fetch(feed.url, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (lector RSS)', Accept: 'application/rss+xml, application/xml, text/xml' }
    })
    if (!respuesta.ok) return null
    const xml = await respuesta.text()
    return { source: feed.name, xml: xml.slice(0, 600_000) }
  } catch {
    return null
  }
}

// El servidor descarga los RSS (solo de la lista fija de arriba) y el navegador
// los interpreta. Así no se depende de un proxy público de terceros.
export async function noticias(req, res) {
  const pais = req.query.pais === 'us' ? 'us' : 'mx'
  const guardado = cache.get(pais)
  if (guardado && guardado.hasta > Date.now()) return res.json(guardado.datos)
  const datos = (await Promise.all(FEEDS[pais].map(descargar))).filter(Boolean)
  if (datos.length) cache.set(pais, { hasta: Date.now() + MINUTOS_CACHE * 60_000, datos })
  res.json(datos)
}

const pesos = (n) => `$${Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// Recomendaciones generadas con reglas a partir del resumen del periodo.
function recomendacionesLocales({ ingresos, gastos, metaAhorro, categorias }) {
  const tips = []
  const saldo = ingresos - gastos
  const gastosCat = categorias.filter((c) => c.tipo === 'gasto' && c.total > 0)
  if (!ingresos && !gastos) {
    return ['Registra tus ingresos y gastos del periodo para recibir recomendaciones basadas en tus datos.']
  }
  if (saldo < 0) {
    tips.push(`Tus gastos superan tus ingresos por ${pesos(-saldo)}. Revisa primero las categorías de mayor monto.`)
  } else if (ingresos > 0) {
    tips.push(`Te quedan ${pesos(saldo)} del periodo (${Math.round((saldo / ingresos) * 100)} % de tus ingresos).`)
  }
  for (const c of gastosCat.filter((c) => c.presupuesto > 0 && c.total > c.presupuesto).slice(0, 3)) {
    tips.push(`"${c.categoria}" excedió su presupuesto por ${pesos(c.total - c.presupuesto)}. Ajusta el gasto o el monto planeado.`)
  }
  const sinPresupuesto = gastosCat.filter((c) => !c.presupuesto)
  if (sinPresupuesto.length) {
    tips.push(`Asigna presupuesto a: ${sinPresupuesto.slice(0, 4).map((c) => c.categoria).join(', ')}. Así podrás comparar lo planeado con lo gastado.`)
  }
  const mayor = gastosCat[0]
  if (mayor && gastos > 0 && mayor.total / gastos >= 0.4) {
    tips.push(`"${mayor.categoria}" concentra ${Math.round((mayor.total / gastos) * 100)} % de tus gastos. Es la primera opción para buscar ahorros.`)
  }
  if (metaAhorro > 0) {
    tips.push(
      saldo >= metaAhorro
        ? `Cumples tu meta de ahorro de ${pesos(metaAhorro)}. Considera apartar ese monto al inicio del mes.`
        : `Te faltan ${pesos(metaAhorro - Math.max(0, saldo))} para tu meta de ahorro de ${pesos(metaAhorro)}.`
    )
  } else if (saldo > 0) {
    tips.push('Define una meta de ahorro mensual; una referencia común es apartar entre 10 % y 20 % del ingreso.')
  }
  return tips
}

async function recomendacionesIA(resumen) {
  const lista = resumen.categorias
    .filter((c) => c.tipo === 'gasto' && (c.total > 0 || c.presupuesto > 0))
    .map((c) => `  - ${c.categoria}: gastado ${pesos(c.total)}, presupuesto ${pesos(c.presupuesto)}`)
    .join('\n')
  const respuesta = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(25000),
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.1-70b-instruct',
      temperature: 0.35,
      max_tokens: 500,
      messages: [
        {
          role: 'system',
          content:
            'Eres un orientador de finanzas personales (contexto: México). Responde en español con 4 a 6 viñetas breves y prácticas, una por línea, sin encabezados ni formato Markdown. No des asesoría de inversión.'
        },
        {
          role: 'user',
          content: `Periodo ${resumen.periodo}\nIngresos: ${pesos(resumen.ingresos)}\nGastos: ${pesos(resumen.gastos)}\nMeta de ahorro: ${pesos(resumen.metaAhorro)}\nGastos por categoría:\n${lista || '  (sin gastos)'}`
        }
      ]
    })
  })
  if (!respuesta.ok) throw new Error(`OpenRouter respondió ${respuesta.status}`)
  const datos = await respuesta.json()
  const texto = datos.choices?.[0]?.message?.content || ''
  const tips = texto.split('\n').map((l) => l.replace(/^[\s\-•*\d.)]+/, '').trim()).filter(Boolean)
  if (!tips.length) throw new Error('Respuesta vacía')
  return tips
}

// Recibe solo cifras agregadas del periodo (sin nombre ni correo del usuario).
export async function recomendaciones(req, res) {
  const r = req.body || {}
  if (!Array.isArray(r.categorias)) throw new ErrorHttp(400, 'Falta el resumen del periodo.')
  const resumen = {
    periodo: String(r.periodo || '').slice(0, 7),
    ingresos: Number(r.ingresos) || 0,
    gastos: Number(r.gastos) || 0,
    metaAhorro: Number(r.metaAhorro) || 0,
    categorias: r.categorias.slice(0, 100).map((c) => ({
      categoria: String(c.categoria || '').slice(0, 80),
      tipo: c.tipo === 'ingreso' ? 'ingreso' : 'gasto',
      total: Number(c.total) || 0,
      presupuesto: Number(c.presupuesto) || 0
    }))
  }
  if (process.env.OPENROUTER_API_KEY && req.body.usarIA === true) {
    try {
      return res.json({ origen: 'ia', tips: await recomendacionesIA(resumen) })
    } catch (e) {
      console.warn('Recomendaciones con IA no disponibles:', e.message)
    }
  }
  res.json({ origen: 'reglas', tips: recomendacionesLocales(resumen) })
}

export const estadoIA = (req, res) => res.json({ disponible: Boolean(process.env.OPENROUTER_API_KEY) })
