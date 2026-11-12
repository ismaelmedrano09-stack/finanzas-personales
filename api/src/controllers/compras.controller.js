// Compras de supermercado: productos, cantidades, precios y total (RF-16).
// Cada compra guardada genera además un gasto en la categoría "Súper" (RF-05).
import pool from '../config/db.js'
import { ErrorHttp, esFecha, leerId, leerMonto, leerTexto } from '../utils/http.js'

const CATEGORIA_SUPER = 'Súper'

export async function listar(req, res) {
  const [compras] = await pool.execute(
    'SELECT id, fecha, total, movimiento_id FROM compras_super WHERE usuario_id = ? ORDER BY fecha DESC, id DESC LIMIT 200',
    [req.user.id]
  )
  const [items] = await pool.execute(
    `SELECT i.compra_id, i.producto, i.cantidad, i.precio
       FROM compras_super_items i
       JOIN compras_super c ON c.id = i.compra_id
      WHERE c.usuario_id = ?
      ORDER BY i.id`,
    [req.user.id]
  )
  res.json(compras.map((c) => ({ ...c, items: items.filter((i) => i.compra_id === c.id) })))
}

export async function crear(req, res) {
  if (!esFecha(req.body.fecha)) throw new ErrorHttp(400, 'La fecha no es válida.')
  const entrada = Array.isArray(req.body.items) ? req.body.items : []
  if (!entrada.length) throw new ErrorHttp(400, 'Agrega al menos un producto.')
  if (entrada.length > 300) throw new ErrorHttp(400, 'La compra admite hasta 300 productos.')

  const items = entrada.map((i) => {
    const cantidad = Number(i.cantidad)
    if (!Number.isFinite(cantidad) || cantidad <= 0 || cantidad > 99999) {
      throw new ErrorHttp(400, 'La cantidad debe ser mayor que cero.')
    }
    return [leerTexto(i.producto, 'el producto', 120), cantidad, leerMonto(i.precio, { permitirCero: true })]
  })
  // El total se calcula en el servidor: cantidad × precio de cada producto.
  const total = Math.round(items.reduce((t, [, cantidad, precio]) => t + cantidad * precio, 0) * 100) / 100
  if (total <= 0) throw new ErrorHttp(400, 'El total de la compra debe ser mayor que cero.')

  const conexion = await pool.getConnection()
  try {
    await conexion.beginTransaction()
    await conexion.execute(
      'INSERT IGNORE INTO categorias (usuario_id, nombre, tipo, color) VALUES (?, ?, ?, ?)',
      [req.user.id, CATEGORIA_SUPER, 'gasto', '#15803d']
    )
    const [[categoria]] = await conexion.execute(
      "SELECT id FROM categorias WHERE usuario_id = ? AND nombre = ? AND tipo = 'gasto'",
      [req.user.id, CATEGORIA_SUPER]
    )
    const [movimiento] = await conexion.execute(
      "INSERT INTO movimientos (usuario_id, categoria_id, tipo, monto, fecha, concepto) VALUES (?, ?, 'gasto', ?, ?, ?)",
      [req.user.id, categoria.id, total, req.body.fecha, `Compra de súper (${items.length} producto${items.length === 1 ? '' : 's'})`]
    )
    const [compra] = await conexion.execute(
      'INSERT INTO compras_super (usuario_id, fecha, total, movimiento_id) VALUES (?, ?, ?, ?)',
      [req.user.id, req.body.fecha, total, movimiento.insertId]
    )
    await conexion.query('INSERT INTO compras_super_items (compra_id, producto, cantidad, precio) VALUES ?', [
      items.map((i) => [compra.insertId, ...i])
    ])
    await conexion.commit()
    res.status(201).json({ id: compra.insertId, fecha: req.body.fecha, total, movimiento_id: movimiento.insertId })
  } catch (e) {
    await conexion.rollback()
    throw e
  } finally {
    conexion.release()
  }
}

// Elimina la compra y el gasto que generó.
export async function eliminar(req, res) {
  const id = leerId(req.params.id)
  const [filas] = await pool.execute('SELECT movimiento_id FROM compras_super WHERE id = ? AND usuario_id = ?', [
    id,
    req.user.id
  ])
  if (!filas.length) throw new ErrorHttp(404, 'La compra no existe.')
  const conexion = await pool.getConnection()
  try {
    await conexion.beginTransaction()
    await conexion.execute('DELETE FROM compras_super WHERE id = ? AND usuario_id = ?', [id, req.user.id])
    if (filas[0].movimiento_id) {
      await conexion.execute('DELETE FROM movimientos WHERE id = ? AND usuario_id = ?', [
        filas[0].movimiento_id,
        req.user.id
      ])
    }
    await conexion.commit()
  } catch (e) {
    await conexion.rollback()
    throw e
  } finally {
    conexion.release()
  }
  res.status(204).end()
}
