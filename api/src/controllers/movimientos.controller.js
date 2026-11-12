// Ingresos y gastos: registro, consulta por periodo, edición y eliminación
// (RF-04, RF-05, RF-11, RF-14).
import pool from '../config/db.js'
import { ErrorHttp, esFecha, esPeriodo, esTipo, leerId, leerMonto, leerTexto, rangoPeriodo } from '../utils/http.js'
import { categoriaPropia } from './categorias.controller.js'

const SELECCION = `SELECT m.id, m.tipo, m.monto, m.fecha, m.concepto, m.categoria_id,
                          c.nombre AS categoria, c.color
                     FROM movimientos m
                     JOIN categorias c ON c.id = m.categoria_id`

async function leerCuerpo(req) {
  if (!esTipo(req.body.tipo)) throw new ErrorHttp(400, 'El tipo debe ser ingreso o gasto.')
  if (!esFecha(req.body.fecha)) throw new ErrorHttp(400, 'La fecha no es válida.')
  const monto = leerMonto(req.body.monto)
  const concepto = leerTexto(req.body.concepto, 'el concepto', 200)
  const categoria = await categoriaPropia(req.user.id, leerId(req.body.categoria_id))
  if (categoria.tipo !== req.body.tipo) {
    throw new ErrorHttp(400, `La categoría "${categoria.nombre}" no es de tipo ${req.body.tipo}.`)
  }
  return [categoria.id, req.body.tipo, monto, req.body.fecha, concepto]
}

async function obtener(usuarioId, id) {
  const [filas] = await pool.execute(`${SELECCION} WHERE m.id = ? AND m.usuario_id = ?`, [id, usuarioId])
  if (!filas.length) throw new ErrorHttp(404, 'El movimiento no existe.')
  return filas[0]
}

// Filtros opcionales: periodo=AAAA-MM o desde/hasta, tipo, categoria_id y texto.
export async function listar(req, res) {
  const { periodo, tipo, categoria_id: categoriaId, buscar } = req.query
  let { desde, hasta } = req.query
  if (periodo) {
    if (!esPeriodo(periodo)) throw new ErrorHttp(400, 'El periodo debe tener el formato AAAA-MM.')
    ;[desde, hasta] = rangoPeriodo(periodo)
  }
  const condiciones = ['m.usuario_id = ?']
  const valores = [req.user.id]
  if (desde) {
    if (!esFecha(desde)) throw new ErrorHttp(400, 'La fecha inicial no es válida.')
    condiciones.push('m.fecha >= ?')
    valores.push(desde)
  }
  if (hasta) {
    if (!esFecha(hasta)) throw new ErrorHttp(400, 'La fecha final no es válida.')
    condiciones.push('m.fecha <= ?')
    valores.push(hasta)
  }
  if (tipo) {
    if (!esTipo(tipo)) throw new ErrorHttp(400, 'El tipo debe ser ingreso o gasto.')
    condiciones.push('m.tipo = ?')
    valores.push(tipo)
  }
  if (categoriaId) {
    condiciones.push('m.categoria_id = ?')
    valores.push(leerId(categoriaId))
  }
  if (typeof buscar === 'string' && buscar.trim()) {
    condiciones.push('m.concepto LIKE ?')
    valores.push(`%${buscar.trim().replace(/[\\%_]/g, '\\$&')}%`)
  }
  const [filas] = await pool.execute(
    `${SELECCION} WHERE ${condiciones.join(' AND ')} ORDER BY m.fecha DESC, m.id DESC LIMIT 1000`,
    valores
  )
  res.json(filas)
}

export async function crear(req, res) {
  const datos = await leerCuerpo(req)
  const [alta] = await pool.execute(
    'INSERT INTO movimientos (usuario_id, categoria_id, tipo, monto, fecha, concepto) VALUES (?, ?, ?, ?, ?, ?)',
    [req.user.id, ...datos]
  )
  res.status(201).json(await obtener(req.user.id, alta.insertId))
}

export async function actualizar(req, res) {
  const id = leerId(req.params.id)
  await obtener(req.user.id, id)
  const datos = await leerCuerpo(req)
  await pool.execute(
    'UPDATE movimientos SET categoria_id = ?, tipo = ?, monto = ?, fecha = ?, concepto = ? WHERE id = ? AND usuario_id = ?',
    [...datos, id, req.user.id]
  )
  res.json(await obtener(req.user.id, id))
}

export async function eliminar(req, res) {
  const id = leerId(req.params.id)
  const [baja] = await pool.execute('DELETE FROM movimientos WHERE id = ? AND usuario_id = ?', [id, req.user.id])
  if (!baja.affectedRows) throw new ErrorHttp(404, 'El movimiento no existe.')
  res.status(204).end()
}
