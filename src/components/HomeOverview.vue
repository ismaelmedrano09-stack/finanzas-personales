<!-- Panel principal: resumen del mes en curso, presupuesto, pagos próximos
     y accesos rápidos (RF-09, RF-10, RF-13, RF-15). -->
<template>
  <section class="home-overview">
    <div class="home-hero">
      <div>
        <p class="home-kicker">Resumen de {{ etiquetaPeriodo(periodo) }}</p>
        <h2>Hola, {{ nombre }}</h2>
        <span>{{ mensaje }}</span>
      </div>
      <div class="fin-acciones">
        <button type="button" class="home-report-btn" @click="$emit('go', 'movimientos')">Registrar movimiento</button>
        <button type="button" class="home-report-btn" :disabled="generando" @click="reporteGeneral">
          {{ generando ? 'Generando...' : 'Reporte general' }}
        </button>
      </div>
    </div>

    <p v-if="error" class="fin-aviso error" role="alert">{{ error }}</p>

    <div class="home-metrics">
      <article>
        <span>Ingresos</span>
        <strong>{{ moneda(resumen.ingresos) }}</strong>
      </article>
      <article>
        <span>Gastos</span>
        <strong>{{ moneda(resumen.gastos) }}</strong>
      </article>
      <article :class="{ danger: resumen.saldo < 0 }">
        <span>Saldo del periodo</span>
        <strong>{{ moneda(resumen.saldo) }}</strong>
      </article>
      <article :class="{ danger: pagos.length }">
        <span>Pagos próximos</span>
        <strong>{{ pagos.length }}</strong>
      </article>
    </div>

    <div class="home-grid">
      <article class="home-card">
        <h3>Presupuesto del mes</h3>
        <div class="health-ring" :style="{ '--avance': `${Math.min(100, usoPresupuesto)}%` }">
          <strong>{{ resumen.presupuestado ? `${usoPresupuesto}%` : '—' }}</strong>
          <span>{{ resumen.presupuestado ? 'usado' : 'sin presupuesto' }}</span>
        </div>
        <p>{{ mensajePresupuesto }}</p>
        <ul v-if="excedidas.length" class="home-list">
          <li v-for="c in excedidas" :key="c.categoria_id">
            <span>{{ c.categoria }}</span>
            <strong class="negativo">+{{ moneda(-c.diferencia) }}</strong>
          </li>
        </ul>
      </article>

      <article class="home-card">
        <h3>Próximos pagos (7 días)</h3>
        <ul v-if="pagos.length" class="home-list">
          <li v-for="p in pagos.slice(0, 5)" :key="p.id + p.dateKey">
            <span>{{ p.concepto }}<br /><small class="muted">{{ cuando(p) }}</small></span>
            <strong>{{ moneda(p.monto) }}</strong>
          </li>
        </ul>
        <p v-else class="muted">No tienes pagos pendientes en los próximos días.</p>
      </article>

      <article class="home-card">
        <h3>Accesos rápidos</h3>
        <div class="quick-actions">
          <button type="button" @click="$emit('go', 'movimientos')">Movimientos</button>
          <button type="button" @click="$emit('go', 'presupuesto')">Presupuesto</button>
          <button type="button" @click="$emit('go', 'reportes')">Reportes</button>
          <button type="button" @click="$emit('go', 'calendario')">Calendario</button>
          <button type="button" @click="$emit('go', 'super')">Súper</button>
          <button type="button" @click="$emit('go', 'creditos')">Créditos</button>
        </div>
      </article>
    </div>

    <article v-if="gastos.length" class="home-card">
      <h3>En qué se fue el dinero este mes</h3>
      <ul class="home-list">
        <li v-for="c in gastos.slice(0, 5)" :key="c.categoria_id">
          <span class="cat-chip"><i :style="{ background: c.color }"></i>{{ c.categoria }}</span>
          <strong>{{ moneda(c.total) }} · {{ Math.round((c.total / resumen.gastos) * 100) }} %</strong>
        </li>
      </ul>
    </article>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import '../assets/styles/homeOverview.css'
import '../assets/styles/finance.css'
import { api, sesion } from '../js/api'
import { etiquetaPeriodo, fechaCorta, moneda, periodoActual } from '../js/formato'
import { proximosPagos } from '../js/pagos'
import { datosDelReporte, descargarReportePdf } from '../js/reportePdf'

defineEmits(['go'])

const periodo = periodoActual()
const nombre = computed(() => (sesion.usuario()?.nombre || '').split(' ')[0] || 'bienvenido')
const resumen = ref({ ingresos: 0, gastos: 0, saldo: 0, presupuestado: 0, diferenciaPresupuesto: 0, categorias: [] })
const eventos = ref([])
const error = ref('')
const generando = ref(false)

const pagos = computed(() => proximosPagos(eventos.value, 7))
const gastos = computed(() => resumen.value.categorias.filter((c) => c.tipo === 'gasto' && c.total > 0))
const excedidas = computed(() => gastos.value.filter((c) => c.presupuesto > 0 && c.diferencia < 0).slice(0, 3))
const usoPresupuesto = computed(() =>
  resumen.value.presupuestado ? Math.round((resumen.value.gastos / resumen.value.presupuestado) * 100) : 0
)

const mensaje = computed(() => {
  const r = resumen.value
  if (!r.ingresos && !r.gastos) return 'Empieza registrando tus ingresos y gastos para ver tu panorama financiero.'
  if (r.saldo < 0) return `Este mes has gastado ${moneda(-r.saldo)} más de lo que ingresaste.`
  return `Te quedan ${moneda(r.saldo)} de tus ingresos del mes.`
})

const mensajePresupuesto = computed(() => {
  const r = resumen.value
  if (!r.presupuestado) return 'Asigna un presupuesto por categoría para comparar lo planeado con lo gastado.'
  if (r.diferenciaPresupuesto < 0) return `Excediste tu presupuesto por ${moneda(-r.diferenciaPresupuesto)}.`
  return `Has gastado ${moneda(r.gastos)} de ${moneda(r.presupuestado)}. Te quedan ${moneda(r.diferenciaPresupuesto)}.`
})

const cuando = (p) => {
  if (p.diasRestantes === 0) return 'Vence hoy'
  if (p.diasRestantes === 1) return 'Vence mañana'
  return `${fechaCorta(p.dateKey)} · en ${p.diasRestantes} días`
}

const reporteGeneral = async () => {
  generando.value = true
  error.value = ''
  try {
    const datos = await datosDelReporte(periodo)
    await descargarReportePdf({ ...datos, proximosPagos: pagos.value })
  } catch (e) {
    error.value = `No se pudo generar el reporte: ${e.message}`
  } finally {
    generando.value = false
  }
}

onMounted(async () => {
  try {
    const [r, c] = await Promise.all([api('/reportes/resumen', { query: { periodo } }), api('/calendario')])
    resumen.value = r
    eventos.value = c
  } catch (e) {
    error.value = e.message
  }
})
</script>
