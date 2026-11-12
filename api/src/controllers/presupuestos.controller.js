// Presupuesto por categoría y periodo, y reportes (RF-07, RF-08, RF-09, RF-13, RF-14, RF-15).
import pool from '../config/db.js'
import { ErrorHttp, esPeriodo, leerId, leerMonto, rangoPeriodo } from '../utils/http.js'
import { categoriaPropia } from './categorias.controller.js'

const redondear = (n) => Math.round(n * 100) / 100

const leerPeriodo = (v) => {
  if (!esPeriodo(v)) throw new ErrorHttp(400, 'El periodo debe tener el formato AAAA-MM.')
  return v
}

// Asigna (o reemplaza) el presupuesto de una categoría de gasto en un periodo.
// Un monto de 0 retira el presupuesto.
export async function asignar(req, res) {
  const periodo = leerPeriodo(req.body.periodo)
  const monto = leerMonto(req.body.monto, { permitirCero: true })
  const categoria = await categoriaPropia(req.user.id, leerId(req.body.categoria_id))
  if (categoria.tipo !== 'gasto') throw new ErrorHttp(400, 'Solo se presupuestan categorías de gasto.')

  if (monto === 0) {
    await pool.execute('DELETE FROM presupuestos WHERE usuario_id = ? AND categoria_id = ? AND periodo = ?', [
      req.user.id,
      categoria.id,
      periodo
    ])
  } else {
    await pool.execute(
      `INSERT INTO presupuestos (usuario_id, categoria_id, periodo, monto) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE monto = VALUES(monto)`,
      [req.user.id, categoria.id, periodo, monto]
    )
  }
  res.json({ categoria_id: categoria.id, periodo, monto })
}

// Copia al periodo indicado los presupuestos del periodo anterior que aún no existan.
export async function copiarAnterior(req, res) {
  const periodo = leerPeriodo(req.body.periodo)
  const [a, m] = periodo.split('-').map(Number)
  const previo = m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`
  const [copia] = await pool.execute(
    `INSERT IGNORE INTO presupuestos (usuario_id, categoria_id, periodo, monto)
     SELECT usuario_id, categoria_id, ?, monto FROM presupuestos WHERE usuario_id = ? AND periodo = ?`,
    [periodo, req.user.id, previo]
  )
  res.json({ copiados: copia.affectedRows, desde: previo })
}

// Resumen de un periodo: totales, saldo y, por categoría, lo presupuestado
// frente a lo efectivamente gastado.
export async function resumen(req, res) {
  const periodo = leerPeriodo(req.query.periodo)
  const [desde, hasta] = rangoPeriodo(periodo)

  const [filas] = await pool.execute(
    `SELECT c.id AS categoria_id, c.nombre AS categoria, c.tipo, c.color,
            COALESCE(mv.total, 0) AS total,
            COALESCE(mv.movimientos, 0) AS movimientos,
            COALESCE(p.monto, 0) AS presupuesto
       FROM categorias c
       LEFT JOIN (SELECT categoria_id, SUM(monto) AS total, COUNT(*) AS movimientos
                    FROM movimientos
                   WHERE usuario_id = ? AND fecha BETWEEN ? AND ?
                   GROUP BY categoria_id) mv ON mv.categoria_id = c.id
       LEFT JOIN presupuestos p ON p.categoria_id = c.id AND p.periodo = ? AND p.usuario_id = c.usuario_id
      WHERE c.usuario_id = ?
      ORDER BY c.tipo, total DESC, c.nombre`,
    [req.user.id, desde, hasta, periodo, req.user.id]
  )
  const [[usuario]] = await pool.execute('SELECT meta_ahorro FROM usuarios WHERE id = ?', [req.user.id])

  const categorias = filas.map((f) => ({
    ...f,
    total: Number(f.total),
    movimientos: Number(f.movimientos),
    presupuesto: Number(f.presupuesto),
    // Positiva: queda margen. Negativa: se excedió el presupuesto.
    diferencia: f.tipo === 'gasto' ? redondear(Number(f.presupuesto) - Number(f.total)) : null
  }))
  const suma = (tipo, campo) => redondear(categorias.filter((c) => c.tipo === tipo).reduce((t, c) => t + c[campo], 0))
  const ingresos = suma('ingreso', 'total')
  const gastos = suma('gasto', 'total')
  const presupuestado = suma('gasto', 'presupuesto')

  res.json({
    periodo,
    ingresos,
    gastos,
    saldo: redondear(ingresos - gastos),
    presupuestado,
    diferenciaPresupuesto: redondear(presupuestado - gastos),
    restantePresupuesto: redondear(presupuestado - gastos),
    metaAhorro: Number(usuario?.meta_ahorro || 0),
    categorias
  })
}

// Totales mensuales de ingresos y gastos de los últimos N meses hasta `hasta`.
export async function historico(req, res) {
  const hasta = leerPeriodo(req.query.hasta)
  const meses = Math.min(24, Math.max(1, Number.parseInt(req.query.meses, 10) || 6))
  const [a, m] = hasta.split('-').map(Number)
  const periodos = []
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(a, m - 1 - i, 1))
    periodos.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  const [filas] = await pool.execute(
    `SELECT DATE_FORMAT(fecha, '%Y-%m') AS periodo, tipo, SUM(monto) AS total
       FROM movimientos
      WHERE usuario_id = ? AND fecha BETWEEN ? AND ?
      GROUP BY periodo, tipo`,
    [req.user.id, `${periodos[0]}-01`, rangoPeriodo(hasta)[1]]
  )
  const total = (periodo, tipo) => Number(filas.find((f) => f.periodo === periodo && f.tipo === tipo)?.total || 0)
  res.json(
    periodos.map((periodo) => {
      const ingresos = total(periodo, 'ingreso')
      const gastos = total(periodo, 'gasto')
      return { periodo, ingresos, gastos, saldo: redondear(ingresos - gastos) }
    })
  )
}

// Periodos (meses) en los que el usuario tiene movimientos, del más reciente al más antiguo.
export async function periodos(req, res) {
  const [filas] = await pool.execute(
    `SELECT DISTINCT DATE_FORMAT(fecha, '%Y-%m') AS periodo FROM movimientos WHERE usuario_id = ? ORDER BY periodo DESC`,
    [req.user.id]
  )
  res.json(filas.map((f) => f.periodo))
}
