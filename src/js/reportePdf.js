// Genera el reporte del periodo en PDF (RF-08). jsPDF y html2canvas se
// cargan bajo demanda para no aumentar el peso inicial de la aplicación.
import { api, sesion } from './api'
import { etiquetaPeriodo, fechaCorta, moneda } from './formato'

const MARGEN = 16

// Reúne desde la API todo lo necesario para el reporte de un periodo.
export async function datosDelReporte(periodo) {
  const [resumen, historico, movimientos] = await Promise.all([
    api('/reportes/resumen', { query: { periodo } }),
    api('/reportes/historico', { query: { hasta: periodo, meses: 6 } }),
    api('/movimientos', { query: { periodo } })
  ])
  const { tips } = await api('/recomendaciones', { method: 'POST', body: resumen }).catch(() => ({ tips: [] }))
  return { resumen, historico, movimientos, tips }
}

// `graficas` es opcional: el elemento del DOM con las gráficas a incluir.
export async function descargarReportePdf({ resumen, historico, movimientos, tips = [], proximosPagos = [], graficas = null }) {
  const { default: jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  const ancho = pdf.internal.pageSize.getWidth()
  const alto = pdf.internal.pageSize.getHeight()
  const util = ancho - MARGEN * 2
  let y = 0

  const asegurar = (necesario) => {
    if (y + necesario > alto - 16) {
      pdf.addPage()
      y = 18
    }
  }

  const titulo = (texto) => {
    asegurar(24)
    y += 6
    pdf.setFillColor(15, 118, 110)
    pdf.roundedRect(MARGEN, y, util, 8, 1.5, 1.5, 'F')
    pdf.setTextColor(255, 255, 255)
    pdf.setFont(undefined, 'bold')
    pdf.setFontSize(10.5)
    pdf.text(texto, MARGEN + 3, y + 5.6)
    pdf.setTextColor(23, 32, 42)
    y += 14
  }

  // columnas: [{ titulo, ancho, derecha }] ; filas: arreglo de arreglos de texto.
  const tabla = (columnas, filas, { negritaUltima = false } = {}) => {
    const dibujarFila = (celdas, negrita, gris) => {
      asegurar(7)
      pdf.setFont(undefined, negrita ? 'bold' : 'normal')
      pdf.setFontSize(9)
      pdf.setTextColor(...(gris ? [99, 112, 131] : [23, 32, 42]))
      let x = MARGEN
      columnas.forEach((col, i) => {
        const texto = pdf.splitTextToSize(String(celdas[i] ?? ''), col.ancho - 2)[0] || ''
        if (col.derecha) pdf.text(texto, x + col.ancho - 1, y, { align: 'right' })
        else pdf.text(texto, x + 1, y)
        x += col.ancho
      })
      pdf.setDrawColor(223, 231, 239)
      pdf.line(MARGEN, y + 2, MARGEN + util, y + 2)
      y += 6.5
    }
    dibujarFila(columnas.map((c) => c.titulo), true, true)
    filas.forEach((fila, i) => dibujarFila(fila, negritaUltima && i === filas.length - 1, false))
    y += 2
  }

  const parrafo = (texto) => {
    pdf.setFont(undefined, 'normal')
    pdf.setFontSize(9.5)
    pdf.setTextColor(23, 32, 42)
    const lineas = pdf.splitTextToSize(texto, util)
    asegurar(lineas.length * 5 + 2)
    pdf.text(lineas, MARGEN, y)
    y += lineas.length * 5 + 1.5
  }

  // Encabezado
  pdf.setFillColor(18, 50, 74)
  pdf.rect(0, 0, ancho, 38, 'F')
  pdf.setTextColor(255, 255, 255)
  pdf.setFont(undefined, 'bold')
  pdf.setFontSize(17)
  pdf.text('Reporte de finanzas personales', MARGEN, 16)
  pdf.setFont(undefined, 'normal')
  pdf.setFontSize(10)
  pdf.text(`Periodo: ${etiquetaPeriodo(resumen.periodo)}`, MARGEN, 24)
  pdf.text(`Usuario: ${sesion.usuario()?.nombre || ''}   ·   Generado: ${new Date().toLocaleString('es-MX')}`, MARGEN, 31)
  y = 46

  // Indicadores
  const tarjetas = [
    ['Ingresos', moneda(resumen.ingresos)],
    ['Gastos', moneda(resumen.gastos)],
    ['Saldo del periodo', moneda(resumen.saldo)],
    ['Presupuestado', moneda(resumen.presupuestado)]
  ]
  const anchoTarjeta = (util - 9) / 4
  tarjetas.forEach(([etiqueta, valor], i) => {
    const x = MARGEN + i * (anchoTarjeta + 3)
    pdf.setDrawColor(223, 231, 239)
    pdf.setFillColor(248, 250, 252)
    pdf.roundedRect(x, y, anchoTarjeta, 19, 2, 2, 'FD')
    pdf.setFont(undefined, 'bold')
    pdf.setFontSize(7.5)
    pdf.setTextColor(99, 112, 131)
    pdf.text(etiqueta, x + 3, y + 6.5)
    pdf.setFontSize(11)
    pdf.setTextColor(23, 32, 42)
    pdf.text(valor, x + 3, y + 14)
  })
  y += 22

  // Gastos: presupuesto contra gasto real
  const gastos = resumen.categorias.filter((c) => c.tipo === 'gasto' && (c.total > 0 || c.presupuesto > 0))
  titulo('Gastos por categoría: presupuesto y gasto real')
  if (gastos.length) {
    tabla(
      [
        { titulo: 'Categoría', ancho: util - 105 },
        { titulo: 'Presupuesto', ancho: 35, derecha: true },
        { titulo: 'Gastado', ancho: 35, derecha: true },
        { titulo: 'Diferencia', ancho: 35, derecha: true }
      ],
      [
        ...gastos.map((c) => [c.categoria, moneda(c.presupuesto), moneda(c.total), moneda(c.diferencia)]),
        ['Total', moneda(resumen.presupuestado), moneda(resumen.gastos), moneda(resumen.diferenciaPresupuesto)]
      ],
      { negritaUltima: true }
    )
  } else {
    parrafo('No hay gastos ni presupuestos registrados en este periodo.')
  }

  const ingresos = resumen.categorias.filter((c) => c.tipo === 'ingreso' && c.total > 0)
  titulo('Ingresos por categoría')
  if (ingresos.length) {
    tabla(
      [
        { titulo: 'Categoría', ancho: util - 35 },
        { titulo: 'Monto', ancho: 35, derecha: true }
      ],
      [...ingresos.map((c) => [c.categoria, moneda(c.total)]), ['Total', moneda(resumen.ingresos)]],
      { negritaUltima: true }
    )
  } else {
    parrafo('No hay ingresos registrados en este periodo.')
  }

  titulo('Últimos seis meses')
  tabla(
    [
      { titulo: 'Mes', ancho: util - 105 },
      { titulo: 'Ingresos', ancho: 35, derecha: true },
      { titulo: 'Gastos', ancho: 35, derecha: true },
      { titulo: 'Saldo', ancho: 35, derecha: true }
    ],
    historico.map((h) => [etiquetaPeriodo(h.periodo), moneda(h.ingresos), moneda(h.gastos), moneda(h.saldo)])
  )

  if (graficas) {
    try {
      const { default: html2canvas } = await import('html2canvas')
      const fondo = getComputedStyle(document.body).backgroundColor
      const captura = await html2canvas(graficas, { backgroundColor: fondo, scale: 1.5 })
      const altoImagen = Math.min(120, (captura.height / captura.width) * util)
      asegurar(altoImagen + 30) // el título y la imagen quedan en la misma página
      titulo('Gráficas')
      pdf.addImage(captura.toDataURL('image/png'), 'PNG', MARGEN, y, util, altoImagen)
      y += altoImagen + 4
    } catch (e) {
      console.warn('No se pudieron incluir las gráficas en el PDF:', e)
    }
  }

  titulo(`Movimientos del periodo (${movimientos.length})`)
  if (movimientos.length) {
    tabla(
      [
        { titulo: 'Fecha', ancho: 26 },
        { titulo: 'Concepto', ancho: util - 26 - 42 - 20 - 32 },
        { titulo: 'Categoría', ancho: 42 },
        { titulo: 'Tipo', ancho: 20 },
        { titulo: 'Monto', ancho: 32, derecha: true }
      ],
      movimientos.map((m) => [fechaCorta(m.fecha), m.concepto, m.categoria, m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto', moneda(m.monto)])
    )
  } else {
    parrafo('Sin movimientos en este periodo.')
  }

  if (proximosPagos.length) {
    titulo('Pagos próximos')
    tabla(
      [
        { titulo: 'Concepto', ancho: util - 75 },
        { titulo: 'Fecha', ancho: 40 },
        { titulo: 'Monto', ancho: 35, derecha: true }
      ],
      proximosPagos.map((p) => [p.concepto, fechaCorta(p.dateKey), moneda(p.monto)])
    )
  }

  if (tips.length) {
    titulo('Recomendaciones')
    tips.forEach((tip, i) => parrafo(`${i + 1}. ${tip}`))
  }

  // Pie de página con numeración
  const paginas = pdf.getNumberOfPages()
  for (let i = 1; i <= paginas; i++) {
    pdf.setPage(i)
    pdf.setFont(undefined, 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(99, 112, 131)
    pdf.text('Reporte generado por Finanzas Personales. Información de carácter orientativo.', MARGEN, alto - 8)
    pdf.text(`Página ${i} de ${paginas}`, ancho - MARGEN, alto - 8, { align: 'right' })
  }

  pdf.save(`reporte-finanzas-${resumen.periodo}.pdf`)
}
