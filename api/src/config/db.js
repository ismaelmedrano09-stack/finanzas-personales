// Conexión a MySQL y creación del esquema.
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import mysql from 'mysql2/promise'

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3307),
  user: process.env.DB_USER || 'finanzas_app',
  password: process.env.DB_PASSWORD || 'finanzas_local_dev',
  database: process.env.DB_NAME || 'finanzas',
  charset: 'utf8mb4'
}

const pool = mysql.createPool({
  ...config,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true, // DECIMAL como número y no como texto
  dateStrings: true // DATE como 'AAAA-MM-DD', sin desfases de zona horaria
})

// Ejecuta db/schema.sql (idempotente) para que la base quede lista al arrancar.
export async function prepararEsquema() {
  const ruta = fileURLToPath(new URL('../../../db/schema.sql', import.meta.url))
  const sql = await readFile(ruta, 'utf8')
  const conexion = await mysql.createConnection({ ...config, multipleStatements: true })
  try {
    await conexion.query(sql)
  } finally {
    await conexion.end()
  }
}

export default pool
