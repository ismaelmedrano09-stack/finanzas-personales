// Registro, inicio de sesión y perfil (RF-01, RF-02, RNF-04, RNF-11).
import bcrypt from 'bcrypt'
import pool from '../config/db.js'
import { firmarToken } from '../middlewares/auth.js'
import { ErrorHttp, esFecha, leerMonto, leerTexto } from '../utils/http.js'

const RONDAS_BCRYPT = 12
const CAMPOS_PUBLICOS = 'id, nombre, email, fecha_nacimiento, telefono, ciudad, meta_ahorro'

// Categorías iniciales de cada cuenta nueva; el usuario puede cambiarlas.
const CATEGORIAS_INICIALES = [
  ['Salario', 'ingreso', '#15803d'],
  ['Beca o apoyo', 'ingreso', '#0f766e'],
  ['Negocio o ventas', 'ingreso', '#1769aa'],
  ['Otros ingresos', 'ingreso', '#475569'],
  ['Renta', 'gasto', '#0f766e'],
  ['Comida', 'gasto', '#d97706'],
  ['Transporte', 'gasto', '#1769aa'],
  ['Servicios', 'gasto', '#7c3aed'],
  ['Salud', 'gasto', '#be123c'],
  ['Súper', 'gasto', '#15803d'],
  ['Entretenimiento', 'gasto', '#db2777'],
  ['Otros gastos', 'gasto', '#475569']
]

const leerEmail = (v) => {
  const email = typeof v === 'string' ? v.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new ErrorHttp(400, 'Ingresa un correo electrónico válido.')
  }
  return email
}

export async function registrar(req, res) {
  const nombre = leerTexto(req.body.nombre, 'el nombre', 120)
  const email = leerEmail(req.body.email)
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  if (password.length < 8 || password.length > 72) {
    throw new ErrorHttp(400, 'La contraseña debe tener entre 8 y 72 caracteres.')
  }

  const [existe] = await pool.execute('SELECT id FROM usuarios WHERE email = ?', [email])
  if (existe.length) throw new ErrorHttp(409, 'Este correo ya está registrado.')

  // La contraseña nunca se guarda en texto plano: solo su hash bcrypt.
  const hash = await bcrypt.hash(password, RONDAS_BCRYPT)

  const conexion = await pool.getConnection()
  try {
    await conexion.beginTransaction()
    const [alta] = await conexion.execute(
      'INSERT INTO usuarios (nombre, email, password_hash) VALUES (?, ?, ?)',
      [nombre, email, hash]
    )
    await conexion.query(
      'INSERT INTO categorias (usuario_id, nombre, tipo, color) VALUES ?',
      [CATEGORIAS_INICIALES.map((c) => [alta.insertId, ...c])]
    )
    await conexion.commit()
    const usuario = { id: alta.insertId, nombre, email }
    res.status(201).json({ usuario, token: firmarToken(usuario) })
  } catch (e) {
    await conexion.rollback()
    if (e.code === 'ER_DUP_ENTRY') throw new ErrorHttp(409, 'Este correo ya está registrado.')
    throw e
  } finally {
    conexion.release()
  }
}

export async function iniciarSesion(req, res) {
  const email = leerEmail(req.body.email)
  const password = typeof req.body.password === 'string' ? req.body.password : ''
  const [filas] = await pool.execute(
    'SELECT id, nombre, email, password_hash FROM usuarios WHERE email = ?',
    [email]
  )
  const fila = filas[0]
  const coincide = fila ? await bcrypt.compare(password, fila.password_hash) : false
  // Mismo mensaje para correo inexistente y contraseña errónea.
  if (!coincide) throw new ErrorHttp(401, 'Correo o contraseña incorrectos.')
  const usuario = { id: fila.id, nombre: fila.nombre, email: fila.email }
  res.json({ usuario, token: firmarToken(usuario) })
}

export async function verPerfil(req, res) {
  const [filas] = await pool.execute(`SELECT ${CAMPOS_PUBLICOS} FROM usuarios WHERE id = ?`, [req.user.id])
  if (!filas.length) throw new ErrorHttp(401, 'La cuenta ya no existe.')
  res.json(filas[0])
}

export async function actualizarPerfil(req, res) {
  const nombre = leerTexto(req.body.nombre, 'el nombre', 120)
  const telefono = String(req.body.telefono || '').trim()
  const ciudad = String(req.body.ciudad || '').trim()
  const nacimiento = req.body.fecha_nacimiento || null
  if (telefono && !/^\d{10}$/.test(telefono)) throw new ErrorHttp(400, 'El teléfono debe tener 10 dígitos.')
  if (ciudad.length > 120) throw new ErrorHttp(400, 'La ciudad admite hasta 120 caracteres.')
  if (nacimiento && !esFecha(nacimiento)) throw new ErrorHttp(400, 'La fecha de nacimiento no es válida.')
  const meta = leerMonto(req.body.meta_ahorro ?? 0, { permitirCero: true })

  await pool.execute(
    'UPDATE usuarios SET nombre = ?, telefono = ?, ciudad = ?, fecha_nacimiento = ?, meta_ahorro = ? WHERE id = ?',
    [nombre, telefono || null, ciudad || null, nacimiento, meta, req.user.id]
  )
  return verPerfil(req, res)
}

export async function cambiarMetaAhorro(req, res) {
  const meta = leerMonto(req.body.meta_ahorro ?? 0, { permitirCero: true })
  await pool.execute('UPDATE usuarios SET meta_ahorro = ? WHERE id = ?', [meta, req.user.id])
  res.json({ meta_ahorro: meta })
}
