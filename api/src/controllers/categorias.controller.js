// Alta, consulta, modificación y eliminación de categorías (RF-06).
import pool from '../config/db.js'
import { ErrorHttp, esTipo, leerId, leerTexto } from '../utils/http.js'

const leerColor = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : '#0f766e')

// Confirma que la categoría pertenece al usuario autenticado y la devuelve.
export async function categoriaPropia(usuarioId, categoriaId, conexion = pool) {
  const [filas] = await conexion.execute(
    'SELECT id, nombre, tipo, color FROM categorias WHERE id = ? AND usuario_id = ?',
    [categoriaId, usuarioId]
  )
  if (!filas.length) throw new ErrorHttp(404, 'La categoría no existe.')
  return filas[0]
}

export async function listar(req, res) {
  const [filas] = await pool.execute(
    `SELECT c.id, c.nombre, c.tipo, c.color, COUNT(m.id) AS movimientos
       FROM categorias c
       LEFT JOIN movimientos m ON m.categoria_id = c.id
      WHERE c.usuario_id = ?
      GROUP BY c.id
      ORDER BY c.tipo, c.nombre`,
    [req.user.id]
  )
  res.json(filas)
}

export async function crear(req, res) {
  const nombre = leerTexto(req.body.nombre, 'el nombre de la categoría', 80)
  if (!esTipo(req.body.tipo)) throw new ErrorHttp(400, 'El tipo debe ser ingreso o gasto.')
  try {
    const [alta] = await pool.execute(
      'INSERT INTO categorias (usuario_id, nombre, tipo, color) VALUES (?, ?, ?, ?)',
      [req.user.id, nombre, req.body.tipo, leerColor(req.body.color)]
    )
    res.status(201).json(await categoriaPropia(req.user.id, alta.insertId))
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ErrorHttp(409, 'Ya tienes una categoría con ese nombre.')
    throw e
  }
}

export async function actualizar(req, res) {
  const id = leerId(req.params.id)
  const actual = await categoriaPropia(req.user.id, id)
  const nombre = leerTexto(req.body.nombre, 'el nombre de la categoría', 80)
  try {
    // El tipo no cambia: sus movimientos ya están clasificados como ingreso o gasto.
    await pool.execute('UPDATE categorias SET nombre = ?, color = ? WHERE id = ? AND usuario_id = ?', [
      nombre,
      req.body.color ? leerColor(req.body.color) : actual.color,
      id,
      req.user.id
    ])
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new ErrorHttp(409, 'Ya tienes una categoría con ese nombre.')
    throw e
  }
  res.json(await categoriaPropia(req.user.id, id))
}

export async function eliminar(req, res) {
  const id = leerId(req.params.id)
  await categoriaPropia(req.user.id, id)
  const [[uso]] = await pool.execute(
    'SELECT COUNT(*) AS total FROM movimientos WHERE categoria_id = ? AND usuario_id = ?',
    [id, req.user.id]
  )
  if (uso.total > 0) {
    throw new ErrorHttp(
      409,
      `La categoría tiene ${uso.total} movimiento(s). Cámbialos de categoría o elimínalos antes de borrarla.`
    )
  }
  await pool.execute('DELETE FROM categorias WHERE id = ? AND usuario_id = ?', [id, req.user.id])
  res.status(204).end()
}
