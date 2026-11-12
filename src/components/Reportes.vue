<!-- Reportes y gráficas de ingresos, gastos y categorías, con consulta de
     periodos anteriores (RF-08, RF-09, RF-14, RF-15). -->
<template>
  <div class="fin-page">
    <section class="fin-card">
      <div class="fin-head">
        <div>
          <h3>Reporte de {{ etiquetaPeriodo(estado.periodo) }}</h3>
          <p>Resumen de ingresos, gastos y saldo del periodo elegido.</p>
        </div>
        <div class="fin-acciones">
          <PeriodoSelector v-model="estado.periodo" />
          <button class="btn primary" type="button" :disabled="!resumen || generando" @click="descargar">
            {{ generando ? 'Generando...' : 'Descargar PDF' }}
          </button>
        </div>
      </div>

      <div v-if="resumen" class="fin-metrics">
        <article><span>Ingresos</span><strong class="positivo">{{ moneda(resumen.ingresos) }}</strong></article>
        <article><span>Gastos</span><strong class="negativo">{{ moneda(resumen.gastos) }}</strong></article>
        <article>
          <span>Saldo del periodo</span>
          <strong :class="resumen.saldo < 0 ? 'negativo' : ''">{{ moneda(resumen.saldo) }}</strong>
        </article>
        <article>
          <span>Presupuesto restante</span>
          <strong :class="resumen.diferenciaPresupuesto < 0 ? 'negativo' : ''">
            {{ resumen.presupuestado ? moneda(resumen.diferenciaPresupuesto) : 'Sin presupuesto' }}
          </strong>
          <small v-if="resumen.presupuestado">de {{ moneda(resumen.presupuestado) }} planeados</small>
        </article>
      </div>
      <p v-if="periodosConDatos.length" class="muted" style="margin-top:.75rem; font-size:.88rem">
        Periodos con movimientos:
        <button
          v-for="p in periodosConDatos"
          :key="p"
          type="button"
          class="btn chico ghost"
          style="margin:.15rem"
          :aria-pressed="p === estado.periodo"
          @click="estado.periodo = p"
        >{{ etiquetaPeriodoCorta(p) }}</button>
      </p>
      <p v-if="error" class="fin-aviso error" role="alert" style="margin-top:.75rem">{{ error }}</p>
    </section>

    <div ref="graficas" class="fin-grid-2">
      <section class="fin-card">
        <h3>Gastos por categoría</h3>
        <p class="muted">{{ etiquetaPeriodo(estado.periodo) }}</p>
        <div v-show="gastos.length" class="fin-chart" style="margin-top:.8rem"><canvas ref="lienzoDona"></canvas></div>
        <div v-if="!gastos.length" class="fin-vacio" style="margin-top:.8rem">Sin gastos registrados en este periodo.</div>
      </section>
      <section class="fin-card">
        <h3>Ingresos y gastos por mes</h3>
        <p class="muted">Últimos seis meses hasta {{ etiquetaPeriodo(estado.periodo) }}</p>
        <div class="fin-chart" style="margin-top:.8rem"><canvas ref="lienzoBarras"></canvas></div>
      </section>
    </div>

    <div class="fin-grid-2">
      <section class="fin-card">
        <h3>Gastos por categoría</h3>
        <div v-if="gastos.length" class="fin-tabla-wrap">
          <table class="fin-tabla">
            <thead><tr><th>Categoría</th><th class="num">Gastado</th><th class="num">% del gasto</th><th class="num">Presupuesto</th></tr></thead>
            <tbody>
              <tr v-for="c in gastos" :key="c.categoria_id">
                <td><span class="cat-chip"><i :style="{ background: c.color }"></i>{{ c.categoria }}</span></td>
                <td class="num">{{ moneda(c.total) }}</td>
                <td class="num">{{ porcentaje(c.total, resumen.gastos) }} %</td>
                <td class="num">{{ c.presupuesto ? moneda(c.presupuesto) : '—' }}</td>
              </tr>
            </tbody>
            <tfoot><tr><td>Total</td><td class="num">{{ moneda(resumen.gastos) }}</td><td class="num">100 %</td><td class="num">{{ moneda(resumen.presupuestado) }}</td></tr></tfoot>
          </table>
        </div>
        <p v-else class="muted">Sin gastos en este periodo.</p>
      </section>

      <section class="fin-card">
        <h3>Ingresos por categoría</h3>
        <div v-if="ingresos.length" class="fin-tabla-wrap">
          <table class="fin-tabla">
            <thead><tr><th>Categoría</th><th class="num">Monto</th><th class="num">% del ingreso</th></tr></thead>
            <tbody>
              <tr v-for="c in ingresos" :key="c.categoria_id">
                <td><span class="cat-chip"><i :style="{ background: c.color }"></i>{{ c.categoria }}</span></td>
                <td class="num">{{ moneda(c.total) }}</td>
                <td class="num">{{ porcentaje(c.total, resumen.ingresos) }} %</td>
              </tr>
            </tbody>
            <tfoot><tr><td>Total</td><td class="num">{{ moneda(resumen.ingresos) }}</td><td class="num">100 %</td></tr></tfoot>
          </table>
        </div>
        <p v-else class="muted">Sin ingresos en este periodo.</p>
      </section>
    </div>

    <section class="fin-card">
      <h3>Histórico mensual</h3>
      <div class="fin-tabla-wrap">
        <table class="fin-tabla">
          <thead><tr><th>Mes</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Saldo</th><th></th></tr></thead>
          <tbody>
            <tr v-for="h in historico" :key="h.periodo">
              <td><span class="mes-inicial">{{ etiquetaPeriodo(h.periodo) }}</span></td>
              <td class="num">{{ moneda(h.ingresos) }}</td>
              <td class="num">{{ moneda(h.gastos) }}</td>
              <td class="num" :class="h.saldo < 0 ? 'negativo' : ''">{{ moneda(h.saldo) }}</td>
              <td class="num">
                <button v-if="h.periodo !== estado.periodo" class="btn chico ghost" type="button" @click="estado.periodo = h.periodo">Ver</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="fin-card">
      <h3>Movimientos del periodo ({{ movimientos.length }})</h3>
      <div v-if="movimientos.length" class="fin-tabla-wrap">
        <table class="fin-tabla">
          <thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th class="num">Monto</th></tr></thead>
          <tbody>
            <tr v-for="m in movimientos" :key="m.id">
              <td style="white-space:nowrap">{{ fechaCorta(m.fecha) }}</td>
              <td>{{ m.concepto }}</td>
              <td><span class="cat-chip"><i :style="{ background: m.color }"></i>{{ m.categoria }}</span></td>
              <td class="num" :class="m.tipo === 'ingreso' ? 'positivo' : 'negativo'">{{ m.tipo === 'ingreso' ? '+' : '−' }}{{ moneda(m.monto) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="muted">Sin movimientos en este periodo.</p>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Chart from 'chart.js/auto'
import '../assets/styles/finance.css'
import PeriodoSelector from './PeriodoSelector.vue'
import { api } from '../js/api'
import { estado } from '../js/estado'
import { etiquetaPeriodo, etiquetaPeriodoCorta, fechaCorta, moneda } from '../js/formato'
import { descargarReportePdf } from '../js/reportePdf'

const resumen = ref(null)
const historico = ref([])
const movimientos = ref([])
const periodosConDatos = ref([])
const error = ref('')
const generando = ref(false)
const graficas = ref(null)
const lienzoDona = ref(null)
const lienzoBarras = ref(null)
let dona = null
let barras = null

const gastos = computed(() => (resumen.value?.categorias || []).filter((c) => c.tipo === 'gasto' && c.total > 0))
const ingresos = computed(() => (resumen.value?.categorias || []).filter((c) => c.tipo === 'ingreso' && c.total > 0))
const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0)

const dibujar = () => {
  const texto = getComputedStyle(document.documentElement).getPropertyValue('--muted').trim() || '#637083'
  dona?.destroy()
  barras?.destroy()
  if (lienzoDona.value && gastos.value.length) {
    dona = new Chart(lienzoDona.value, {
      type: 'doughnut',
      data: {
        labels: gastos.value.map((c) => c.categoria),
        datasets: [{ data: gastos.value.map((c) => c.total), backgroundColor: gastos.value.map((c) => c.color), borderWidth: 0 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { color: texto } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${moneda(ctx.parsed)}` } }
        }
      }
    })
  }
  if (lienzoBarras.value) {
    barras = new Chart(lienzoBarras.value, {
      type: 'bar',
      data: {
        labels: historico.value.map((h) => etiquetaPeriodoCorta(h.periodo)),
        datasets: [
          { label: 'Ingresos', data: historico.value.map((h) => h.ingresos), backgroundColor: '#15803d', borderRadius: 4 },
          { label: 'Gastos', data: historico.value.map((h) => h.gastos), backgroundColor: '#b91c1c', borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { color: texto } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${moneda(ctx.parsed.y)}` } }
        },
        scales: {
          x: { ticks: { color: texto }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: texto, callback: (v) => moneda(v) } }
        }
      }
    })
  }
}

const cargar = async () => {
  error.value = ''
  try {
    const periodo = estado.periodo
    const [r, h, m, p] = await Promise.all([
      api('/reportes/resumen', { query: { periodo } }),
      api('/reportes/historico', { query: { hasta: periodo, meses: 6 } }),
      api('/movimientos', { query: { periodo } }),
      api('/reportes/periodos')
    ])
    resumen.value = r
    historico.value = h
    movimientos.value = m
    periodosConDatos.value = p.slice(0, 12)
    await nextTick()
    dibujar()
  } catch (e) {
    error.value = e.message
  }
}

const descargar = async () => {
  generando.value = true
  error.value = ''
  try {
    const { tips } = await api('/recomendaciones', { method: 'POST', body: resumen.value }).catch(() => ({ tips: [] }))
    await descargarReportePdf({
      resumen: resumen.value,
      historico: historico.value,
      movimientos: movimientos.value,
      tips,
      graficas: graficas.value
    })
  } catch (e) {
    error.value = `No se pudo generar el PDF: ${e.message}`
  } finally {
    generando.value = false
  }
}

watch(() => estado.periodo, cargar)
onMounted(cargar)
onBeforeUnmount(() => {
  dona?.destroy()
  barras?.destroy()
})
</script>
