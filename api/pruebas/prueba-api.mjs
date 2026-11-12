// Prueba de humo de la API. Uso: node smoke.mjs
const B = 'http://localhost:4000/api'
let fallos = 0
const ok = (nombre, cond, extra = '') => {
  if (!cond) fallos++
  console.log(`${cond ? 'OK  ' : 'FALLO'} ${nombre} ${cond ? '' : extra}`)
}
const pedir = async (metodo, ruta, cuerpo, token) => {
  const r = await fetch(B + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  })
  let datos = null
  try { datos = await r.json() } catch {}
  return { s: r.status, d: datos }
}
const sufijo = Date.now()
const clave = 'Prueba-' + sufijo
const A = { nombre: 'Ana Prueba', email: `ana${sufijo}@prueba.test`, password: clave }
const Bu = { nombre: 'Beto Prueba', email: `beto${sufijo}@prueba.test`, password: clave }

let r = await pedir('GET', '/movimientos')
ok('PF-09 ruta privada sin token -> 401', r.s === 401)
r = await pedir('GET', '/movimientos', null, 'token.falso.x')
ok('token inválido -> 401', r.s === 401)
r = await pedir('POST', '/auth/registro', { ...A, password: '123' })
ok('contraseña corta -> 400', r.s === 400)
r = await pedir('POST', '/auth/registro', A)
ok('RF-01 registro -> 201 con token', r.s === 201 && r.d.token, JSON.stringify(r.d))
const ta = r.d.token
r = await pedir('POST', '/auth/registro', A)
ok('correo duplicado -> 409', r.s === 409)
r = await pedir('POST', '/auth/login', { email: A.email, password: 'incorrecta' })
ok('login con contraseña errónea -> 401', r.s === 401)
r = await pedir('POST', '/auth/login', { email: A.email, password: clave })
ok('RF-02 login -> 200', r.s === 200 && r.d.token)
const tb = (await pedir('POST', '/auth/registro', Bu)).d.token

r = await pedir('GET', '/categorias', null, ta)
ok('categorías iniciales', r.s === 200 && r.d.length === 12, r.d?.length)
const catGasto = r.d.find(c => c.nombre === 'Comida')
const catIng = r.d.find(c => c.nombre === 'Salario')
r = await pedir('POST', '/categorias', { nombre: 'Mascotas', tipo: 'gasto', color: '#ff0000' }, ta)
ok('RF-06 crear categoría', r.s === 201)
const catNueva = r.d
r = await pedir('PUT', `/categorias/${catNueva.id}`, { nombre: 'Mascota', color: '#00ff00' }, ta)
ok('RF-06 modificar categoría', r.s === 200 && r.d.nombre === 'Mascota')
r = await pedir('POST', '/categorias', { nombre: 'Comida', tipo: 'gasto' }, ta)
ok('categoría duplicada -> 409', r.s === 409)

r = await pedir('POST', '/movimientos', { tipo: 'ingreso', monto: 12000, fecha: '2026-11-01', concepto: 'Quincena', categoria_id: catIng.id }, ta)
ok('RF-04 registrar ingreso', r.s === 201 && r.d.monto === 12000, JSON.stringify(r.d))
r = await pedir('POST', '/movimientos', { tipo: 'gasto', monto: 850.5, fecha: '2026-11-03', concepto: 'Despensa', categoria_id: catGasto.id }, ta)
ok('RF-05 registrar gasto', r.s === 201 && r.d.categoria === 'Comida')
const gasto = r.d
r = await pedir('POST', '/movimientos', { tipo: 'gasto', monto: 300, fecha: '2026-10-15', concepto: 'Tacos octubre', categoria_id: catGasto.id }, ta)
ok('gasto de periodo anterior', r.s === 201)
r = await pedir('POST', '/movimientos', { tipo: 'gasto', monto: -5, fecha: '2026-11-03', concepto: 'x', categoria_id: catGasto.id }, ta)
ok('monto negativo -> 400', r.s === 400)
r = await pedir('POST', '/movimientos', { tipo: 'gasto', monto: 5, fecha: '2026-02-30', concepto: 'x', categoria_id: catGasto.id }, ta)
ok('fecha inexistente -> 400', r.s === 400)
r = await pedir('POST', '/movimientos', { tipo: 'ingreso', monto: 5, fecha: '2026-11-03', concepto: 'x', categoria_id: catGasto.id }, ta)
ok('tipo distinto al de la categoría -> 400', r.s === 400)
r = await pedir('PUT', `/movimientos/${gasto.id}`, { tipo: 'gasto', monto: 900, fecha: '2026-11-04', concepto: 'Despensa semanal', categoria_id: catGasto.id }, ta)
ok('RF-11 modificar movimiento', r.s === 200 && r.d.monto === 900 && r.d.fecha === '2026-11-04', JSON.stringify(r.d))
r = await pedir('GET', '/movimientos?periodo=2026-10', null, ta)
ok('RF-14 consultar periodo anterior', r.s === 200 && r.d.length === 1 && r.d[0].concepto === 'Tacos octubre')
r = await pedir('GET', '/movimientos?periodo=2026-11&tipo=gasto', null, ta)
ok('filtro por tipo', r.d.length === 1)

r = await pedir('PUT', '/presupuestos', { categoria_id: catGasto.id, periodo: '2026-11', monto: 1500 }, ta)
ok('RF-07 asignar presupuesto', r.s === 200)
r = await pedir('PUT', '/presupuestos', { categoria_id: catIng.id, periodo: '2026-11', monto: 1500 }, ta)
ok('presupuesto en categoría de ingreso -> 400', r.s === 400)
r = await pedir('GET', '/reportes/resumen?periodo=2026-11', null, ta)
const comida = r.d.categorias.find(c => c.categoria === 'Comida')
ok('RF-08 resumen del periodo', r.d.ingresos === 12000 && r.d.gastos === 900, JSON.stringify(r.d).slice(0, 200))
ok('RF-13 presupuesto vs gasto (1500-900=600)', comida.presupuesto === 1500 && comida.total === 900 && comida.diferencia === 600)
ok('RF-15 saldo (12000-900=11100)', r.d.saldo === 11100)
r = await pedir('POST', '/presupuestos/copiar', { periodo: '2026-12' }, ta)
ok('copiar presupuesto al mes siguiente', r.d.copiados === 1)
r = await pedir('GET', '/reportes/historico?hasta=2026-11&meses=3', null, ta)
ok('RF-09/14 histórico 3 meses', r.d.length === 3 && r.d[1].gastos === 300 && r.d[2].ingresos === 12000, JSON.stringify(r.d))
r = await pedir('GET', '/reportes/periodos', null, ta)
ok('periodos con movimientos', r.d.join() === '2026-11,2026-10')

// Aislamiento entre usuarios
r = await pedir('GET', '/movimientos', null, tb)
ok('RF-12 otro usuario no ve movimientos', r.s === 200 && r.d.length === 0)
r = await pedir('PUT', `/movimientos/${gasto.id}`, { tipo: 'gasto', monto: 1, fecha: '2026-11-04', concepto: 'hack', categoria_id: catGasto.id }, tb)
ok('RF-12 no puede modificar ajeno -> 404', r.s === 404)
r = await pedir('DELETE', `/movimientos/${gasto.id}`, null, tb)
ok('RF-12 no puede eliminar ajeno -> 404', r.s === 404)
r = await pedir('DELETE', `/categorias/${catGasto.id}`, null, tb)
ok('RF-12 no puede borrar categoría ajena -> 404', r.s === 404)
const catB = (await pedir('GET', '/categorias', null, tb)).d.find(c => c.tipo === 'gasto')
r = await pedir('POST', '/movimientos', { tipo: 'gasto', monto: 5, fecha: '2026-11-03', concepto: 'x', categoria_id: catGasto.id }, tb)
ok('RF-12 no puede usar categoría ajena -> 404', r.s === 404)

// Calendario
r = await pedir('POST', '/calendario', { concepto: 'Luz', monto: 650, fecha: '2026-11-15', frecuencia: 'mensual' }, ta)
ok('RF-10 registrar pago en calendario', r.s === 201)
const ev = r.d
r = await pedir('POST', `/calendario/${ev.id}/pago`, { fecha: '2026-11-15' }, ta)
ok('marcar pagado', r.d.pagado === true)
r = await pedir('GET', '/calendario', null, ta)
ok('RF-10 consultar calendario', r.d.length === 1 && r.d[0].paidDates[0] === '2026-11-15' && r.d[0].fecha === '2026-11-15', JSON.stringify(r.d))
r = await pedir('POST', `/calendario/${ev.id}/pago`, { fecha: '2026-11-15' }, tb)
ok('RF-12 calendario ajeno -> 404', r.s === 404)

// Súper
r = await pedir('POST', '/compras', { fecha: '2026-11-05', items: [{ producto: 'Arroz', cantidad: 2, precio: 35.5 }, { producto: 'Leche', cantidad: 3, precio: 28 }] }, ta)
ok('RF-16 compra de súper, total 155', r.s === 201 && r.d.total === 155, JSON.stringify(r.d))
const compra = r.d
r = await pedir('GET', '/reportes/resumen?periodo=2026-11', null, ta)
ok('la compra aparece como gasto en Súper', r.d.categorias.find(c => c.categoria === 'Súper').total === 155 && r.d.gastos === 1055)
r = await pedir('GET', '/compras', null, ta)
ok('historial de compras con productos', r.d[0].items.length === 2)
r = await pedir('DELETE', `/compras/${compra.id}`, null, ta)
r = await pedir('GET', '/reportes/resumen?periodo=2026-11', null, ta)
ok('eliminar compra retira su gasto', r.d.gastos === 900)

// Categorías: borrado
r = await pedir('DELETE', `/categorias/${catGasto.id}`, null, ta)
ok('categoría con movimientos no se borra -> 409', r.s === 409)
r = await pedir('DELETE', `/categorias/${catNueva.id}`, null, ta)
ok('RF-06 eliminar categoría sin uso', r.s === 204)
r = await pedir('DELETE', `/movimientos/${gasto.id}`, null, ta)
ok('RF-11 eliminar movimiento', r.s === 204)

// Perfil
r = await pedir('PUT', '/perfil', { nombre: 'Ana P.', telefono: '7441234567', ciudad: 'Acapulco', fecha_nacimiento: '2000-05-10', meta_ahorro: 1500 }, ta)
ok('perfil actualizado', r.s === 200 && r.d.ciudad === 'Acapulco' && r.d.fecha_nacimiento === '2000-05-10' && !('password_hash' in r.d), JSON.stringify(r.d))
r = await pedir('POST', '/recomendaciones', { periodo: '2026-11', ingresos: 12000, gastos: 13000, metaAhorro: 500, categorias: [{ categoria: 'Comida', tipo: 'gasto', total: 13000, presupuesto: 1000 }] }, ta)
ok('recomendaciones por reglas', r.s === 200 && r.d.tips.length >= 2, JSON.stringify(r.d))
r = await pedir('GET', '/noticias?pais=mx', null, ta)
ok('RF-18 noticias (fuentes: ' + (r.d?.length ?? 0) + ')', r.s === 200 && r.d.length > 0)

console.log(fallos ? `\n${fallos} FALLO(S)` : '\nTODO OK')
console.log(JSON.stringify({ email: A.email }))
