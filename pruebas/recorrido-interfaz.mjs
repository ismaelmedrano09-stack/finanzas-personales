// Recorre la plataforma como lo haría un usuario, registra datos de prueba y
// guarda capturas de pantalla y resultados en la carpeta evid/.
// Requisitos: la API en ejecución (npm run api), el build del frontend (npm run build),
// Google Chrome instalado y el paquete puppeteer-core (npm install --no-save puppeteer-core).
// Uso: node pruebas/recorrido-interfaz.mjs
// Crea las cuentas ficticias maria.demo@ejemplo.com y carlos.demo@ejemplo.com;
// si ya existen, hay que borrarlas de la base antes de repetir el recorrido.
import puppeteer from 'puppeteer-core'
import { randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const BASE = 'http://localhost:4000'
const OUT = path.resolve('evid')
mkdirSync(OUT, { recursive: true })

const clave = () => 'Demo-' + randomBytes(9).toString('base64url')
const U1 = { nombre: 'María Fernanda López', email: 'maria.demo@ejemplo.com', password: clave() }
const U2 = { nombre: 'Carlos Ruiz Mendoza', email: 'carlos.demo@ejemplo.com', password: clave() }

const resultados = [] // { codigo, modulo, accion, datos, esperado, obtenido, estado, captura }
const registro = {} // datos sueltos para el documento
const pausa = (ms) => new Promise((r) => setTimeout(r, ms))
const hoy = new Date()
const dos = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
const masDias = (n) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return iso(d) }
const periodo = iso(hoy).slice(0, 7)
const previo = (() => { const d = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}` })()

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--lang=es-MX', '--force-color-profile=srgb']
})
const page = await browser.newPage()
await page.setViewport({ width: 1366, height: 860 })
const erroresConsola = []
page.on('pageerror', (e) => erroresConsola.push(String(e)))
page.on('console', (m) => { if (m.type() === 'error') erroresConsola.push(m.text()) })

let n = 0
const captura = async (nombre, { completa = true } = {}) => {
  n++
  const archivo = `${dos(n)}-${nombre}.png`
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0) })
  await page.mouse.move(2, 2)
  await pausa(350)
  await page.screenshot({ path: path.join(OUT, archivo), fullPage: completa })
  return archivo
}

// --- ayudas de interacción
const texto = () => page.evaluate(() => document.body.innerText)
const clicBoton = async (etiqueta, raiz = 'body') => {
  const ok = await page.evaluate((etiqueta, raiz) => {
    const b = [...document.querySelectorAll(`${raiz} button, ${raiz} a`)].find(
      (x) => x.offsetParent !== null && (x.innerText.trim().replace(/\s+/g, ' ') === etiqueta || x.innerText.trim().replace(/\s+/g, ' ').endsWith(' ' + etiqueta))
    )
    if (!b) return false
    b.click()
    return true
  }, etiqueta, raiz)
  if (!ok) throw new Error(`No se encontró el botón "${etiqueta}"`)
  await pausa(450)
}
const ir = async (seccion) => { await clicBoton(seccion, '.top-nav'); await pausa(900) }
// Devuelve el control (input/select) cuya etiqueta empieza con el texto dado.
const campo = async (etiqueta, raiz = 'body') => {
  const h = await page.evaluateHandle((etiqueta, raiz) => {
    const l = [...document.querySelectorAll(`${raiz} label`)].find(
      (x) => x.offsetParent !== null && x.innerText.trim().startsWith(etiqueta)
    )
    if (!l) return null
    return l.querySelector('input,select') || document.getElementById(l.htmlFor)
  }, etiqueta, raiz)
  const el = h.asElement()
  if (!el) throw new Error(`No se encontró el campo "${etiqueta}"`)
  return el
}
const escribir = async (etiqueta, valor, raiz) => {
  const el = await campo(etiqueta, raiz)
  await el.focus()
  await el.evaluate((e) => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })) })
  await el.type(String(valor), { delay: 5 })
}
const fijar = async (etiqueta, valor, raiz) => { // fechas y selects
  const el = await campo(etiqueta, raiz)
  await el.evaluate((e, valor) => {
    if (e.tagName === 'SELECT') {
      const o = [...e.options].find((x) => x.text.trim() === valor || x.value === valor)
      e.value = o ? o.value : valor
    } else e.value = valor
    e.dispatchEvent(new Event('input', { bubbles: true }))
    e.dispatchEvent(new Event('change', { bubbles: true }))
  }, valor)
}
const api = (ruta, metodo = 'GET', cuerpo, token) =>
  page.evaluate(async (ruta, metodo, cuerpo, token) => {
    const t = token === undefined ? localStorage.getItem('finanzas_token') : token
    const r = await fetch('/api' + ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    })
    return { status: r.status, datos: await r.json().catch(() => null) }
  }, ruta, metodo, cuerpo, token)

const prueba = (codigo, modulo, accion, datos, esperado, obtenido, ok, cap) => {
  resultados.push({ codigo, modulo, accion, datos, esperado, obtenido, estado: ok ? 'Cumplido' : 'No cumplido', captura: cap })
  console.log(`${ok ? 'OK   ' : 'FALLO'} ${codigo} ${accion} -> ${obtenido}`)
}

const movimiento = async ({ tipo, monto, fecha, concepto, categoria }) => {
  await clicBoton(tipo === 'ingreso' ? 'Ingreso' : 'Gasto', '.tipo-toggle')
  await escribir('Monto', monto)
  if (fecha) await fijar('Fecha', fecha)
  await escribir('Concepto', concepto)
  await fijar('Categoría', categoria, '.fin-card:first-of-type')
}

try {
  // ===== PF-09: ruta privada sin sesión
  await page.goto(`${BASE}/#/dashboard`, { waitUntil: 'networkidle0' })
  await pausa(500)
  let cap = await captura('acceso-sin-sesion')
  prueba('PF-09', 'Seguridad', 'Abrir /#/dashboard sin haber iniciado sesión', 'Sin token', 'El sistema bloquea el acceso y muestra el inicio de sesión',
    `Redirige a ${new URL(page.url()).hash}`, page.url().includes('/login'), cap)

  // ===== PF-02b: credenciales inválidas
  await escribir('Correo', 'nadie@ejemplo.com')
  await escribir('Contraseña', 'clave-incorrecta')
  await clicBoton('Entrar')
  await pausa(900)
  cap = await captura('login-credenciales-invalidas')
  prueba('PF-02b', 'Inicio de sesión', 'Acceder con credenciales inválidas', 'nadie@ejemplo.com', 'El sistema rechaza el acceso con un mensaje',
    (await texto()).includes('Correo o contraseña incorrectos') ? 'Muestra «Correo o contraseña incorrectos.»' : 'Sin mensaje', (await texto()).includes('Correo o contraseña incorrectos'), cap)

  // ===== PF-01: registro
  await clicBoton('Regístrate')
  await pausa(600)
  await escribir('Nombre', U1.nombre)
  await escribir('Correo', U1.email)
  await escribir('Contraseña', U1.password)
  await escribir('Confirmar', U1.password)
  cap = await captura('registro-formulario')
  await clicBoton('Crear cuenta')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 15000 })
  await pausa(1200)
  const cap2 = await captura('panel-cuenta-nueva')
  prueba('PF-01', 'Registro de usuario', 'Crear una cuenta nueva', `${U1.nombre}, ${U1.email}`, 'El sistema registra al usuario y abre el panel',
    (await texto()).includes('Hola, María') ? 'Cuenta creada; el panel saluda «Hola, María»' : 'No abrió el panel', (await texto()).includes('Hola, María'), cap)
  registro.panelVacio = cap2
  registro.token1 = await page.evaluate(() => localStorage.getItem('finanzas_token'))
  registro.claves = await page.evaluate(() => Object.keys(localStorage))

  // ===== PF-03 / PF-04: movimientos
  await ir('Movimientos')
  await movimiento({ tipo: 'ingreso', monto: 12000, concepto: 'Pago quincenal', categoria: 'Salario' })
  cap = await captura('ingreso-formulario')
  await clicBoton('Registrar ingreso')
  await pausa(900)
  let t = await texto()
  prueba('PF-03', 'Ingresos', 'Registrar un ingreso', '$12,000.00 · hoy · «Pago quincenal» · Salario', 'El ingreso se guarda y aparece en la consulta',
    t.includes('Pago quincenal') && t.includes('$12,000.00') ? 'Aparece en la lista; Ingresos del periodo = $12,000.00' : 'No aparece', t.includes('Pago quincenal') && t.includes('$12,000.00'), cap)

  await movimiento({ tipo: 'gasto', monto: 250, concepto: 'Pasajes de la semana', categoria: 'Transporte' })
  cap = await captura('gasto-250-transporte-formulario')
  await clicBoton('Registrar gasto')
  await pausa(900)
  const capLista = await captura('gasto-250-transporte-registrado')
  t = await texto()
  const okGasto = t.includes('Pasajes de la semana') && t.includes('$250.00') && t.includes('$11,750.00')
  prueba('PF-04', 'Gastos', 'Registrar un gasto de $250 en Transporte', '$250.00 · hoy · «Pasajes de la semana» · Transporte', 'El gasto se guarda y aparece en la consulta; el saldo se actualiza',
    okGasto ? 'Aparece en la lista; Gastos = $250.00; Saldo = $11,750.00 (12,000 − 250)' : 'Resultado distinto al esperado', okGasto, capLista)
  registro.capGastoForm = cap

  // más datos del mes
  for (const m of [
    { tipo: 'gasto', monto: 3500, concepto: 'Renta del departamento', categoria: 'Renta', fecha: `${periodo}-01` },
    { tipo: 'gasto', monto: 850.5, concepto: 'Despensa de la semana', categoria: 'Comida' },
    { tipo: 'gasto', monto: 620, concepto: 'Recibo de internet', categoria: 'Servicios' },
    { tipo: 'gasto', monto: 99, concepto: 'Gasto capturado por error', categoria: 'Otros gastos' }
  ]) {
    await movimiento(m)
    await clicBoton('Registrar gasto')
    await pausa(700)
  }

  // ===== PF-11a: editar
  const filaDe = (concepto) => page.evaluateHandle((c) => [...document.querySelectorAll('.fin-tabla tbody tr')].find((tr) => tr.innerText.includes(c)), concepto)
  const clicEnFila = async (concepto, etiqueta) => {
    const fila = await filaDe(concepto)
    await fila.evaluate((tr, etiqueta) => [...tr.querySelectorAll('button')].find((b) => b.innerText.trim() === etiqueta).click(), etiqueta)
    await pausa(500)
  }
  await clicEnFila('Recibo de internet', 'Editar')
  await escribir('Monto', 640)
  cap = await captura('editar-movimiento')
  await clicBoton('Guardar cambios')
  await pausa(900)
  t = await texto()
  prueba('PF-11a', 'Movimientos', 'Modificar un gasto registrado', '«Recibo de internet»: $620.00 → $640.00', 'El movimiento se actualiza',
    t.includes('$640.00') && !t.includes('$620.00') ? 'La lista muestra $640.00' : 'No se actualizó', t.includes('$640.00') && !t.includes('$620.00'), cap)

  // ===== PF-11b: eliminar
  await clicEnFila('Gasto capturado por error', 'Eliminar')
  cap = await captura('eliminar-movimiento-confirmacion')
  await clicEnFila('Gasto capturado por error', 'Sí, eliminar')
  await pausa(900)
  t = await texto()
  prueba('PF-11b', 'Movimientos', 'Eliminar un gasto registrado', '«Gasto capturado por error» ($99.00)', 'El movimiento desaparece y los totales se recalculan',
    !t.includes('Gasto capturado por error') && t.includes('$5,240.50') ? 'Eliminado; Gastos = $5,240.50' : 'No se eliminó', !t.includes('Gasto capturado por error') && t.includes('$5,240.50'), cap)

  // movimientos del mes anterior (para histórico y consulta de periodos pasados)
  const cats = (await api('/categorias')).datos
  const idCat = (nombre) => cats.find((c) => c.nombre === nombre).id
  for (const m of [
    { tipo: 'ingreso', monto: 11500, fecha: `${previo}-15`, concepto: 'Pago quincenal', categoria_id: idCat('Salario') },
    { tipo: 'gasto', monto: 3500, fecha: `${previo}-01`, concepto: 'Renta del departamento', categoria_id: idCat('Renta') },
    { tipo: 'gasto', monto: 900, fecha: `${previo}-10`, concepto: 'Despensa', categoria_id: idCat('Comida') },
    { tipo: 'gasto', monto: 300, fecha: `${previo}-12`, concepto: 'Pasajes', categoria_id: idCat('Transporte') }
  ]) await api('/movimientos', 'POST', m)

  // ===== PF-14: periodo anterior
  await clicBoton('‹', '.periodo-selector')
  await pausa(1000)
  cap = await captura('movimientos-periodo-anterior')
  t = await texto()
  prueba('PF-14', 'Movimientos', 'Consultar movimientos de un periodo anterior', `Periodo ${previo}`, 'Se muestran solo los movimientos de ese mes',
    t.includes('$11,500.00') && t.includes('$4,700.00') && !t.includes('Pasajes de la semana') ? 'Ingresos $11,500.00; Gastos $4,700.00; 4 movimientos' : 'Resultado distinto', t.includes('$11,500.00') && t.includes('$4,700.00') && !t.includes('Pasajes de la semana'), cap)
  await clicBoton('Mes actual', '.periodo-selector')
  await pausa(800)

  // ===== PF-05: categorías
  await ir('Categorías')
  await escribir('Nombre', 'Mascotas')
  await clicBoton('Agregar categoría')
  await pausa(800)
  cap = await captura('categoria-creada')
  t = await texto()
  prueba('PF-05a', 'Categorías', 'Crear una categoría', '«Mascotas», tipo gasto', 'La categoría queda disponible',
    t.includes('Mascotas') && t.includes('Categoría creada') ? 'Aparece en «Categorías de gasto»' : 'No aparece', t.includes('Mascotas') && t.includes('Categoría creada'), cap)
  const itemCat = (nombre) => page.evaluateHandle((c) => [...document.querySelectorAll('.fin-lista li')].find((li) => li.innerText.includes(c)), nombre)
  const clicEnCat = async (nombre, etiqueta) => {
    const li = await itemCat(nombre)
    await li.evaluate((li, etiqueta) => [...li.querySelectorAll('button')].find((b) => b.innerText.trim() === etiqueta).click(), etiqueta)
    await pausa(500)
  }
  await clicEnCat('Mascotas', 'Editar')
  const entrada = await page.$('.fin-lista li form input[type=text]')
  await entrada.click({ clickCount: 3 })
  await entrada.type('Mascotas y veterinario')
  await clicBoton('Guardar', '.fin-lista')
  await pausa(800)
  t = await texto()
  prueba('PF-05b', 'Categorías', 'Modificar una categoría', '«Mascotas» → «Mascotas y veterinario»', 'El nombre se actualiza',
    t.includes('Mascotas y veterinario') ? 'Nombre actualizado' : 'No cambió', t.includes('Mascotas y veterinario'), cap)
  await clicEnCat('Transporte', 'Eliminar')
  await clicEnCat('Transporte', 'Sí, eliminar')
  await pausa(800)
  cap = await captura('categoria-en-uso-no-se-elimina')
  t = await texto()
  prueba('PF-05c', 'Categorías', 'Intentar eliminar una categoría con movimientos', '«Transporte» (2 movimientos)', 'El sistema lo impide para no dejar movimientos sin categoría',
    t.includes('Cámbialos de categoría') ? 'Rechazado con mensaje explicativo' : 'Sin mensaje', t.includes('Cámbialos de categoría'), cap)
  await clicEnCat('Mascotas y veterinario', 'Eliminar')
  await clicEnCat('Mascotas y veterinario', 'Sí, eliminar')
  await pausa(800)
  t = await texto()
  prueba('PF-05d', 'Categorías', 'Eliminar una categoría sin movimientos', '«Mascotas y veterinario»', 'La categoría se elimina',
    !t.includes('Mascotas y veterinario') ? 'Eliminada' : 'Sigue en la lista', !t.includes('Mascotas y veterinario'), cap)

  // ===== PF-06 / PF-13: presupuesto
  await ir('Presupuesto')
  for (const [cat, monto] of [['Renta', 3500], ['Comida', 2000], ['Transporte', 1000], ['Servicios', 600]]) {
    const el = await page.$(`input[aria-label="Presupuesto de ${cat}"]`)
    await el.click({ clickCount: 3 })
    await el.type(String(monto))
    await page.keyboard.press('Tab')
    await pausa(900)
  }
  const meta = await campo('Meta')
  await meta.click({ clickCount: 3 })
  await meta.type('2000')
  await clicBoton('Guardar meta')
  await pausa(1200)
  cap = await captura('presupuesto-vs-gasto')
  const r = (await api(`/reportes/resumen?periodo=${periodo}`)).datos
  const tr = r.categorias.find((c) => c.categoria === 'Transporte')
  const sv = r.categorias.find((c) => c.categoria === 'Servicios')
  registro.resumen = r
  prueba('PF-06', 'Presupuesto', 'Asignar presupuesto por categoría', 'Renta 3,500 · Comida 2,000 · Transporte 1,000 · Servicios 600', 'El sistema guarda el presupuesto del periodo',
    `Presupuestado = $${r.presupuestado.toLocaleString('es-MX')}`, r.presupuestado === 7100, cap)
  prueba('PF-13', 'Presupuesto', 'Comparar lo presupuestado con lo gastado', 'Transporte: presupuesto 1,000, gasto 250 · Servicios: presupuesto 600, gasto 640', 'Se muestra la diferencia por categoría',
    `Transporte: diferencia $${tr.diferencia} (disponible) · Servicios: diferencia $${sv.diferencia} (excedido)`, tr.diferencia === 750 && sv.diferencia === -40, cap)
  prueba('PF-15', 'Presupuesto', 'Mostrar el saldo del periodo', 'Ingresos 12,000 − gastos 5,240.50', 'Saldo = $6,759.50',
    `Saldo = $${r.saldo.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`, r.saldo === 6759.5, cap)

  // ===== PF-07 / PF-08: reportes y PDF
  await ir('Reportes')
  await pausa(1500)
  cap = await captura('reportes-graficas')
  t = await texto()
  prueba('PF-07', 'Reportes', 'Consultar el resumen mensual', `Periodo ${periodo}`, 'El sistema muestra ingresos, gastos y totales',
    t.includes('$12,000.00') && t.includes('$5,240.50') && t.includes('$6,759.50') ? 'Ingresos $12,000.00 · Gastos $5,240.50 · Saldo $6,759.50' : 'Totales distintos', t.includes('$12,000.00') && t.includes('$5,240.50') && t.includes('$6,759.50'), cap)
  const lienzos = await page.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    let pintados = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) pintados++
    return pintados
  }))
  prueba('PF-08', 'Gráficas', 'Visualizar los datos registrados', 'Gastos por categoría; ingresos y gastos por mes', 'El sistema genera gráficas con la información',
    `${lienzos.filter((p) => p > 1000).length} gráficas dibujadas con datos`, lienzos.length === 2 && lienzos.every((p) => p > 1000), cap)

  const cdp = await page.createCDPSession()
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT })
  await clicBoton('Descargar PDF')
  let pdf = null
  for (let i = 0; i < 40 && !pdf; i++) {
    await pausa(500)
    pdf = readdirSync(OUT).find((f) => f.endsWith('.pdf'))
  }
  prueba('PF-10', 'Reportes', 'Generar el reporte en PDF', `Periodo ${periodo}`, 'Se descarga un archivo PDF con el reporte',
    pdf ? `Archivo generado: ${pdf}` : 'No se generó el archivo', Boolean(pdf), cap)
  registro.pdf = pdf

  // ===== PF-12: calendario
  await ir('Calendario')
  for (const [concepto, monto, fecha, frecuencia] of [['Recibo de luz', 650, masDias(2), 'Mensual'], ['Tarjeta de crédito', 1200, masDias(5), 'Único'], ['Internet', 640, masDias(-3), 'Mensual']]) {
    await escribir('Concepto', concepto, '.cal-form')
    await escribir('Monto', monto, '.cal-form')
    await fijar('Fecha', fecha, '.cal-form')
    await fijar('Frecuencia', frecuencia, '.cal-form')
    await clicBoton('Agregar pago')
    await pausa(800)
  }
  // marcar Internet como pagado
  await page.evaluate(() => [...document.querySelectorAll('.event-chip')].find((b) => b.innerText.includes('Internet'))?.click())
  await pausa(900)
  cap = await captura('calendario-pagos')
  t = await texto()
  prueba('PF-12', 'Calendario', 'Registrar pagos y marcar uno como pagado', 'Luz $650 (mensual), Tarjeta $1,200 (único), Internet $640 (mensual, pagado)', 'Los compromisos aparecen en el calendario con su estado',
    t.includes('Recibo de luz') && t.includes('Pagado') ? 'Tres pagos en el calendario; «Internet» figura como Pagado' : 'Resultado distinto', t.includes('Recibo de luz') && t.includes('Pagado'), cap)

  // ===== PF-16: súper
  await ir('Súper')
  for (const [prod, cant, precio] of [['Arroz 1 kg', 2, 35.5], ['Leche 1 L', 3, 28], ['Huevo 12 pzas', 1, 62]]) {
    await escribir('Producto', prod)
    await escribir('Cantidad', cant)
    await escribir('Precio', precio)
    await clicBoton('Agregar producto')
  }
  cap = await captura('super-lista')
  t = await texto()
  prueba('PF-16a', 'Súper', 'Capturar productos y calcular el total', 'Arroz 2 × 35.50 + Leche 3 × 28.00 + Huevo 1 × 62.00', 'Total = $217.00',
    t.includes('$217.00') ? 'Total de la compra = $217.00' : 'Total distinto', t.includes('$217.00'), cap)
  await clicBoton('Guardar compra ($217.00)')
  await pausa(1000)
  cap = await captura('super-compra-guardada')
  const r2 = (await api(`/reportes/resumen?periodo=${periodo}`)).datos
  const sup = r2.categorias.find((c) => c.categoria === 'Súper')
  prueba('PF-16b', 'Súper', 'Guardar la compra', 'Compra de $217.00', 'La compra se guarda y se registra como gasto en «Súper»',
    `Gasto en Súper = $${sup.total}; gastos del periodo = $${r2.gastos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}`, sup.total === 217 && r2.gastos === 5457.5, cap)

  // ===== PF-17: créditos
  await ir('Créditos')
  for (const [et, v] of [['Monto del crédito', 100000], ['Tasa anual', 12], ['Plazo', 1]]) {
    const el = await page.evaluateHandle((et) => [...document.querySelectorAll('.loan-grid .field')].find((f) => f.innerText.includes(et)).querySelector('input'), et)
    await el.click({ clickCount: 3 })
    await el.type(String(v))
  }
  await pausa(400)
  cap = await captura('creditos-simulacion')
  t = await texto()
  prueba('PF-17', 'Créditos', 'Simular un crédito', '$100,000 a 12 % anual, 12 meses, sin enganche', 'Pago mensual = $8,884.88 (fórmula de anualidad); intereses = $6,618.55',
    t.includes('8884.88') && t.includes('6618.55') ? 'Pago mensual $8,884.88; intereses $6,618.55' : 'Cálculo distinto', t.includes('8884.88') && t.includes('6618.55'), cap)

  // ===== PF-18: noticias
  await ir('Noticias')
  await page.waitForFunction(() => document.querySelectorAll('.news-card').length > 0 || document.body.innerText.includes('No se pudieron'), { timeout: 30000 }).catch(() => {})
  await pausa(500)
  const notas = await page.evaluate(() => document.querySelectorAll('.news-card').length)
  cap = await captura('noticias', { completa: false })
  prueba('PF-18', 'Noticias', 'Consultar noticias económicas', 'Fuentes de México', 'El sistema muestra titulares recientes',
    `${notas} notas cargadas`, notas > 3 && !(await texto()).includes('No se pudieron cargar'), cap)

  // ===== perfil
  await ir('Perfil')
  await escribir('Ciudad', 'Acapulco, Gro.')
  await clicBoton('Guardar cambios')
  await pausa(900)
  registro.capPerfil = await captura('perfil')

  // ===== panel con datos
  await ir('Inicio')
  await pausa(1000)
  cap = await captura('panel-con-datos')
  t = await texto()
  prueba('PF-19', 'Panel principal', 'Consultar el resumen del mes', 'Datos registrados en las pruebas anteriores', 'Indicadores, presupuesto y pagos próximos',
    t.includes('$5,457.50') && t.includes('Recibo de luz') ? 'Gastos $5,457.50; saldo $6,542.50; 2 pagos próximos' : 'Resultado distinto', t.includes('$5,457.50') && t.includes('Recibo de luz'), cap)

  // ===== diseño responsivo
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await page.reload({ waitUntil: 'networkidle0' })
  await pausa(900)
  const desborde = async () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  const d1 = await desborde()
  const capM1 = await captura('movil-panel')
  await ir('Movimientos')
  const d2 = await desborde()
  const capM2 = await captura('movil-movimientos')
  await ir('Presupuesto')
  const d3 = await desborde()
  const capM3 = await captura('movil-presupuesto')
  registro.movil = [capM1, capM2, capM3]
  prueba('PF-20', 'Diseño responsivo', 'Abrir la plataforma en pantalla de teléfono', '390 × 844 px', 'El contenido se adapta sin desplazamiento horizontal',
    `Desborde horizontal: panel ${d1}px, movimientos ${d2}px, presupuesto ${d3}px`, d1 <= 0 && d2 <= 0 && d3 <= 0, capM1)
  await page.setViewport({ width: 1366, height: 860 })
  await page.reload({ waitUntil: 'networkidle0' })

  // ===== PF-10b: cierre de sesión
  await clicBoton('Cerrar sesión')
  await pausa(700)
  const sinToken = await page.evaluate(() => localStorage.getItem('finanzas_token') === null)
  await page.goto(`${BASE}/#/dashboard`)
  await pausa(600)
  cap = await captura('cierre-de-sesion')
  prueba('PF-21', 'Cierre de sesión', 'Salir del sistema', 'Botón «Cerrar sesión»', 'La sesión termina y las rutas privadas vuelven a bloquearse',
    sinToken && page.url().includes('/login') ? 'Token eliminado; /#/dashboard redirige al acceso' : 'La sesión siguió activa', sinToken && page.url().includes('/login'), cap)

  // ===== PF-02: inicio de sesión válido
  await escribir('Correo', U1.email)
  await escribir('Contraseña', U1.password)
  cap = await captura('login-formulario')
  await clicBoton('Entrar')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 15000 })
  await pausa(900)
  prueba('PF-02', 'Inicio de sesión', 'Acceder con credenciales válidas', U1.email, 'El sistema permite el acceso al panel principal',
    (await texto()).includes('Hola, María') ? 'Acceso concedido; se muestra el panel' : 'No accedió', (await texto()).includes('Hola, María'), cap)
  const movs1 = (await api(`/movimientos?periodo=${periodo}`)).datos
  // evidencia de la API con la sesión de la primera cuenta
  const acceso = await api('/auth/login', 'POST', { email: U1.email, password: U1.password }, '')
  registro.apiLogin = { status: acceso.status, usuario: acceso.datos.usuario, token: acceso.datos.token }
  registro.apiGastos = await api(`/movimientos?periodo=${periodo}&tipo=gasto&categoria_id=${movs1.find((m) => m.categoria === 'Transporte').categoria_id}`)
  registro.apiResumen = await api(`/reportes/resumen?periodo=${periodo}`)
  registro.apiPerfil = await api('/perfil')
  const idAjeno = movs1.find((m) => m.concepto === 'Pasajes de la semana').id
  await clicBoton('Cerrar sesión')
  await pausa(600)

  // ===== PF-22: separación por usuario
  await clicBoton('Regístrate')
  await pausa(500)
  await escribir('Nombre', U2.nombre)
  await escribir('Correo', U2.email)
  await escribir('Contraseña', U2.password)
  await escribir('Confirmar', U2.password)
  await clicBoton('Crear cuenta')
  await page.waitForFunction(() => location.hash.includes('dashboard'), { timeout: 15000 })
  await pausa(900)
  await ir('Movimientos')
  cap = await captura('separacion-segundo-usuario')
  t = await texto()
  const lista2 = (await api('/movimientos')).datos
  prueba('PF-22a', 'Separación por usuario', 'Consultar movimientos con una segunda cuenta', `${U2.email}`, 'No ve los movimientos de la primera cuenta',
    `La segunda cuenta ve ${lista2.length} movimientos`, lista2.length === 0 && !t.includes('Pasajes de la semana'), cap)
  const ajeno = await api(`/movimientos/${idAjeno}`, 'PUT', { tipo: 'gasto', monto: 1, fecha: iso(hoy), concepto: 'intento', categoria_id: 1 })
  const borra = await api(`/movimientos/${idAjeno}`, 'DELETE')
  prueba('PF-22b', 'Separación por usuario', 'Intentar modificar y eliminar un movimiento ajeno desde la API', `Movimiento ${idAjeno} de la primera cuenta, con el token de la segunda`, 'La API lo rechaza',
    `PUT → ${ajeno.status}; DELETE → ${borra.status}`, ajeno.status === 404 && borra.status === 404, cap)
  registro.idAjeno = idAjeno
  registro.respuestaAjeno = ajeno

  // sesión manipulada
  const falso = await api('/movimientos', 'GET', null, 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6MX0.firma-falsa')
  const sin = await api('/movimientos', 'GET', null, '')
  prueba('PF-23', 'Seguridad', 'Llamar a la API sin token y con un token falsificado', 'GET /api/movimientos', 'La API responde 401 en ambos casos',
    `Sin token → ${sin.status}; token falsificado → ${falso.status}`, sin.status === 401 && falso.status === 401, null)
  registro.respuesta401 = sin
} catch (e) {
  console.error('ERROR EN EL RECORRIDO:', e)
  await page.screenshot({ path: path.join(OUT, 'zz-error.png'), fullPage: true }).catch(() => {})
  registro.error = String(e)
}

registro.erroresConsola = erroresConsola
registro.periodo = periodo
registro.previo = previo
registro.usuarios = [U1.email, U2.email]
writeFileSync(path.join(OUT, 'resultados.json'), JSON.stringify({ resultados, registro }, null, 2))
await browser.close()
const fallos = resultados.filter((r) => r.estado !== 'Cumplido')
console.log(`\n${resultados.length} pruebas, ${fallos.length} sin cumplir. Errores de consola: ${erroresConsola.length}`)
erroresConsola.slice(0, 8).forEach((e) => console.log('  consola:', e.slice(0, 200)))
