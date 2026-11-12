// Calendario de pagos y compromisos (RF-10).
import pool from '../config/db.js'
import { ErrorHttp, esFecha, leerId, leerMonto, leerTexto } from '../utils/http.js'

function leerCuerpo(req) {
  const concepto = leerTexto(req.body.concepto, 'el concepto', 160)
  const monto = leerMonto(req.body.monto ?? 0, { permitirCero: true })
  if (!esFecha(req.body.fecha)) throw new ErrorHttp(400, 'La fecha no es válida.')
  const frecuencia = req.body.frecuencia === 'mensual' ? 'mensual' : 'unico'
  return [concepto, monto, req.body.fecha, frecuencia]
}

async function eventoPropio(usuarioId, id) {
  const [filas] = await pool.execute('SELECT id FROM eventos_calendario WHERE id = ? AND usuario_id = ?', [
    id,
    usuarioId
  ])
  if (!filas.length) throw new ErrorHttp(404, 'El pago no existe.')
}

// Cada evento incluye paidDates: las fechas en que se marcó como pagado.
export async function listar(req, res) {
  const [eventos] = await pool.execute(
    'SELECT id, concepto, monto, fecha, frecuencia FROM eventos_calendario WHERE usuario_id = ? ORDER BY fecha, id',
    [req.user.id]
  )
  const [pagos] = await pool.execute(
    `SELECT p.evento_id, p.fecha FROM pagos_realizados p
       JOIN eventos_calendario e ON e.id = p.evento_id
      WHERE e.usuario_id = ?`,
    [req.user.id]
  )
  res.json(
    eventos.map((e) => ({
      ...e,
      paidDates: pagos.filter((p) => p.evento_id === e.id).map((p) => p.fecha)
    }))
  )
}

export async function crear(req, res) {
  const [alta] = await pool.execute(
    'INSERT INTO eventos_calendario (usuario_id, concepto, monto, fecha, frecuencia) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, ...leerCuerpo(req)]
  )
  const [concepto, monto, fecha, frecuencia] = leerCuerpo(req)
  res.status(201).json({ id: alta.insertId, concepto, monto, fecha, frecuencia, paidDates: [] })
}

export async function actualizar(req, res) {
  const id = leerId(req.params.id)
  await eventoPropio(req.user.id, id)
  const datos = leerCuerpo(req)
  await pool.execute(
    'UPDATE eventos_calendario SET concepto = ?, monto = ?, fecha = ?, frecuencia = ? WHERE id = ? AND usuario_id = ?',
    [...datos, id, req.user.id]
  )
  res.json({ id })
}

export async function eliminar(req, res) {
  const id = leerId(req.params.id)
  await eventoPropio(req.user.id, id)
  await pool.execute('DELETE FROM eventos_calendario WHERE id = ? AND usuario_id = ?', [id, req.user.id])
  res.status(204).end()
}

// Marca o desmarca como pagada una fecha concreta del evento.
export async function alternarPago(req, res) {
  const id = leerId(req.params.id)
  await eventoPropio(req.user.id, id)
  if (!esFecha(req.body.fecha)) throw new ErrorHttp(400, 'La fecha no es válida.')
  const [baja] = await pool.execute('DELETE FROM pagos_realizados WHERE evento_id = ? AND fecha = ?', [
    id,
    req.body.fecha
  ])
  if (!baja.affectedRows) {
    await pool.execute('INSERT INTO pagos_realizados (evento_id, fecha) VALUES (?, ?)', [id, req.body.fecha])
  }
  res.json({ id, fecha: req.body.fecha, pagado: !baja.affectedRows })
}
