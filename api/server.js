// API de la plataforma de finanzas personales: Node.js + Express + MySQL.
import 'dotenv/config'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import pool, { prepararEsquema } from './src/config/db.js'
import { secretoJwt } from './src/middlewares/auth.js'
import rutas from './src/routes/index.js'

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '200kb' }))
app.use(cors({ origin: (process.env.FRONT_ORIGIN || 'http://localhost:3000').split(',') }))

// Railway comprueba esta ruta antes de dirigir tráfico al nuevo despliegue.
app.get('/api/health', async (req, res) => {
  res.set('Cache-Control', 'no-store')
  try {
    await pool.query('SELECT 1')
    res.json({ ok: true })
  } catch {
    res.status(503).json({ ok: false })
  }
})

app.use('/api', rutas)
app.use('/api', (req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada.' }))

// Si existe el build del frontend (npm run build), la API también lo sirve,
// de modo que toda la plataforma queda disponible en un solo puerto.
const dist = fileURLToPath(new URL('../dist', import.meta.url))
if (existsSync(dist)) app.use(express.static(dist))

// Manejador global de errores: nunca expone detalles internos al cliente.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ mensaje: err.message })
  if (err.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'El cuerpo de la petición no es JSON válido.' })
  console.error(err)
  res.status(500).json({ mensaje: 'Ocurrió un error en el servidor. Intenta de nuevo.' })
})

const PORT = Number(process.env.PORT || 4000)

try {
  secretoJwt()
  await prepararEsquema()
  const servidor = app.listen(PORT, '0.0.0.0', () => console.log(`API de finanzas lista en puerto ${PORT}`))
  const cerrar = () => {
    const limite = setTimeout(() => process.exit(1), 10000)
    limite.unref()
    servidor.close(async () => {
      try {
        await pool.end()
        process.exit(0)
      } catch {
        process.exit(1)
      }
    })
  }
  process.once('SIGTERM', cerrar)
  process.once('SIGINT', cerrar)
} catch (e) {
  console.error('No se pudo iniciar la API:', e.message)
  if (e.code === 'ECONNREFUSED') {
    console.error('MySQL no responde. Abre Docker Desktop y ejecuta "docker compose up -d" en la carpeta del proyecto.')
  }
  process.exit(1)
}
