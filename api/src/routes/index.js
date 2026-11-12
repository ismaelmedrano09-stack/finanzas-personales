// Rutas de la API. Todo lo que está después de `autenticar` exige un JWT válido.
import { Router } from 'express'
import { autenticar } from '../middlewares/auth.js'
import { asincrono as a } from '../utils/http.js'
import * as auth from '../controllers/auth.controller.js'
import * as categorias from '../controllers/categorias.controller.js'
import * as movimientos from '../controllers/movimientos.controller.js'
import * as presupuestos from '../controllers/presupuestos.controller.js'
import * as calendario from '../controllers/calendario.controller.js'
import * as compras from '../controllers/compras.controller.js'
import * as apoyo from '../controllers/apoyo.controller.js'

const rutas = Router()

// Públicas
rutas.get('/salud', (req, res) => res.json({ ok: true }))
rutas.post('/auth/registro', a(auth.registrar))
rutas.post('/auth/login', a(auth.iniciarSesion))

// Privadas
rutas.use(autenticar)

rutas.get('/perfil', a(auth.verPerfil))
rutas.put('/perfil', a(auth.actualizarPerfil))
rutas.put('/perfil/meta-ahorro', a(auth.cambiarMetaAhorro))

rutas.get('/categorias', a(categorias.listar))
rutas.post('/categorias', a(categorias.crear))
rutas.put('/categorias/:id', a(categorias.actualizar))
rutas.delete('/categorias/:id', a(categorias.eliminar))

rutas.get('/movimientos', a(movimientos.listar))
rutas.post('/movimientos', a(movimientos.crear))
rutas.put('/movimientos/:id', a(movimientos.actualizar))
rutas.delete('/movimientos/:id', a(movimientos.eliminar))

rutas.put('/presupuestos', a(presupuestos.asignar))
rutas.post('/presupuestos/copiar', a(presupuestos.copiarAnterior))

rutas.get('/reportes/resumen', a(presupuestos.resumen))
rutas.get('/reportes/historico', a(presupuestos.historico))
rutas.get('/reportes/periodos', a(presupuestos.periodos))

rutas.get('/calendario', a(calendario.listar))
rutas.post('/calendario', a(calendario.crear))
rutas.put('/calendario/:id', a(calendario.actualizar))
rutas.delete('/calendario/:id', a(calendario.eliminar))
rutas.post('/calendario/:id/pago', a(calendario.alternarPago))

rutas.get('/compras', a(compras.listar))
rutas.post('/compras', a(compras.crear))
rutas.delete('/compras/:id', a(compras.eliminar))

rutas.get('/noticias', a(apoyo.noticias))
rutas.get('/recomendaciones/estado', apoyo.estadoIA)
rutas.post('/recomendaciones', a(apoyo.recomendaciones))

export default rutas
