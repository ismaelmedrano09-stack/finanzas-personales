<!-- Presupuesto por categoría y periodo, comparado con el gasto real
     (RF-07, RF-13, RF-15). -->
<template>
  <div class="fin-page">
    <section class="fin-card">
      <div class="fin-head">
        <div>
          <h3>Presupuesto de {{ etiquetaPeriodo(estado.periodo) }}</h3>
          <p>Asigna un monto planeado a cada categoría y compáralo con lo que llevas gastado.</p>
        </div>
        <PeriodoSelector v-model="estado.periodo" />
      </div>

      <div v-if="resumen" class="fin-metrics">
        <article>
          <span>Presupuestado</span>
          <strong>{{ moneda(resumen.presupuestado) }}</strong>
        </article>
        <article>
          <span>Gastado</span>
          <strong>{{ moneda(resumen.gastos) }}</strong>
        </article>
        <article>
          <span>{{ resumen.diferenciaPresupuesto < 0 ? 'Excedido del presupuesto' : 'Disponible del presupuesto' }}</span>
          <strong :class="resumen.diferenciaPresupuesto < 0 ? 'negativo' : 'positivo'">
            {{ moneda(Math.abs(resumen.diferenciaPresupuesto)) }}
          </strong>
        </article>
        <article>
          <span>Saldo del periodo</span>
          <strong :class="resumen.saldo < 0 ? 'negativo' : ''">{{ moneda(resumen.saldo) }}</strong>
          <small>Ingresos {{ moneda(resumen.ingresos) }} − gastos</small>
        </article>
      </div>
      <p v-if="error" class="fin-aviso error" role="alert" style="margin-top:.75rem">{{ error }}</p>
      <p v-if="aviso" class="fin-aviso ok" role="status" style="margin-top:.75rem">{{ aviso }}</p>
    </section>

    <section class="fin-card">
      <div class="fin-head">
        <div>
          <h3>Presupuesto vs. gasto real por categoría</h3>
          <p>Escribe el monto planeado; se guarda al salir del campo.</p>
        </div>
        <button class="btn ghost" type="button" @click="copiar">Copiar del mes anterior</button>
      </div>

      <p v-if="cargando && !resumen" class="muted">Cargando presupuesto...</p>

      <div v-else-if="gastos.length" class="fin-tabla-wrap">
        <table class="fin-tabla apilable">
          <thead>
            <tr>
              <th>Categoría</th>
              <th class="num">Presupuesto</th>
              <th class="num">Gastado</th>
              <th class="num">Diferencia</th>
              <th>Avance</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in gastos" :key="c.categoria_id">
              <td class="fila-completa"><span class="cat-chip"><i :style="{ background: c.color }"></i>{{ c.categoria }}</span></td>
              <td class="num fila-completa">
                <input
                  type="number"
                  inputmode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  :aria-label="`Presupuesto de ${c.categoria}`"
                  :value="c.presupuesto || ''"
                  @change="asignar(c, $event.target.value)"
                />
              </td>
              <td class="num" data-etiqueta="Gastado">{{ moneda(c.total) }}</td>
              <td class="num" data-etiqueta="Diferencia" :class="c.diferencia < 0 ? 'negativo' : ''" style="font-weight:800">
                <template v-if="c.presupuesto || c.total">{{ c.diferencia < 0 ? '−' : '' }}{{ moneda(Math.abs(c.diferencia)) }}</template>
                <template v-else>—</template>
              </td>
              <td class="fila-completa">
                <template v-if="c.presupuesto">
                  <div class="barra" :class="claseBarra(c)"><i :style="{ width: `${Math.min(100, avance(c))}%` }"></i></div>
                  <small class="muted">{{ avance(c) }} % usado{{ c.diferencia < 0 ? ' · excedido' : '' }}</small>
                </template>
                <small v-else class="muted">{{ c.total ? 'Sin presupuesto asignado' : '' }}</small>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td class="num" data-etiqueta="Presupuesto">{{ moneda(resumen.presupuestado) }}</td>
              <td class="num" data-etiqueta="Gastado">{{ moneda(resumen.gastos) }}</td>
              <td class="num" data-etiqueta="Diferencia" :class="resumen.diferenciaPresupuesto < 0 ? 'negativo' : ''">
                {{ resumen.diferenciaPresupuesto < 0 ? '−' : '' }}{{ moneda(Math.abs(resumen.diferenciaPresupuesto)) }}
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div v-else class="fin-vacio">
        <strong>No tienes categorías de gasto.</strong>
        <span>Créalas en la sección Categorías para poder presupuestar.</span>
      </div>
    </section>

    <div class="fin-grid-2">
      <section class="fin-card">
        <h3>Planeado contra gastado</h3>
        <p class="muted">Categorías con presupuesto o gasto en el periodo.</p>
        <div class="fin-chart" style="margin-top:.8rem">
          <canvas ref="lienzo"></canvas>
        </div>
        <p v-if="!conDatos.length" class="muted">Sin datos para graficar todavía.</p>
      </section>

      <div class="fin-page">
        <section class="fin-card">
          <h3>Meta de ahorro mensual</h3>
          <p class="muted">Cuánto quieres conservar de tus ingresos cada mes.</p>
          <form class="fin-form" style="margin-top:.8rem" @submit.prevent="guardarMeta">
            <label>
              Meta
              <input v-model.number="meta" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" />
            </label>
            <button class="btn primary" type="submit">Guardar meta</button>
          </form>
          <p v-if="resumen && resumen.metaAhorro > 0" class="fin-aviso" :class="faltaMeta > 0 ? 'info' : 'ok'" style="margin-top:.75rem">
            <template v-if="faltaMeta > 0">Te faltan {{ moneda(faltaMeta) }} para tu meta de {{ moneda(resumen.metaAhorro) }}.</template>
            <template v-else>Tu saldo del periodo cubre tu meta de {{ moneda(resumen.metaAhorro) }}.</template>
          </p>
        </section>
        <Recomendaciones :resumen="resumen" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Chart from 'chart.js/auto'
import '../assets/styles/finance.css'
import PeriodoSelector from './PeriodoSelector.vue'
import Recomendaciones from './Recomendaciones.vue'
import { api } from '../js/api'
import { estado } from '../js/estado'
import { etiquetaPeriodo, moneda } from '../js/formato'

const resumen = ref(null)
const cargando = ref(true)
const error = ref('')
const aviso = ref('')
const meta = ref(0)
const lienzo = ref(null)
let grafica = null

const gastos = computed(() => (resumen.value?.categorias || []).filter((c) => c.tipo === 'gasto'))
const conDatos = computed(() => gastos.value.filter((c) => c.presupuesto > 0 || c.total > 0))
const faltaMeta = computed(() => Math.max(0, (resumen.value?.metaAhorro || 0) - Math.max(0, resumen.value?.saldo || 0)))

const avance = (c) => (c.presupuesto ? Math.round((c.total / c.presupuesto) * 100) : 0)
const claseBarra = (c) => (avance(c) > 100 ? 'excedido' : avance(c) >= 80 ? 'alerta' : '')

const dibujar = () => {
  if (!lienzo.value) return
  grafica?.destroy()
  const estilo = getComputedStyle(document.documentElement)
  const texto = estilo.getPropertyValue('--muted').trim() || '#637083'
  grafica = new Chart(lienzo.value, {
    type: 'bar',
    data: {
      labels: conDatos.value.map((c) => c.categoria),
      datasets: [
        { label: 'Presupuesto', data: conDatos.value.map((c) => c.presupuesto), backgroundColor: '#94a3b8', borderRadius: 4 },
        { label: 'Gastado', data: conDatos.value.map((c) => c.total), backgroundColor: '#0f766e', borderRadius: 4 }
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

const cargar = async () => {
  cargando.value = true
  try {
    resumen.value = await api('/reportes/resumen', { query: { periodo: estado.periodo } })
    meta.value = resumen.value.metaAhorro
    await nextTick()
    dibujar()
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

const asignar = async (categoria, valor) => {
  error.value = ''
  aviso.value = ''
  try {
    await api('/presupuestos', {
      method: 'PUT',
      body: { categoria_id: categoria.categoria_id, periodo: estado.periodo, monto: Number(valor) || 0 }
    })
    aviso.value = `Presupuesto de ${categoria.categoria} guardado.`
  } catch (e) {
    error.value = e.message
  }
  await cargar()
}

const copiar = async () => {
  error.value = ''
  aviso.value = ''
  try {
    const r = await api('/presupuestos/copiar', { method: 'POST', body: { periodo: estado.periodo } })
    aviso.value = r.copiados
      ? `Se copiaron ${r.copiados} presupuesto(s) de ${etiquetaPeriodo(r.desde)}.`
      : `No había presupuestos por copiar de ${etiquetaPeriodo(r.desde)}.`
    await cargar()
  } catch (e) {
    error.value = e.message
  }
}

const guardarMeta = async () => {
  error.value = ''
  aviso.value = ''
  try {
    await api('/perfil/meta-ahorro', { method: 'PUT', body: { meta_ahorro: Number(meta.value) || 0 } })
    aviso.value = 'Meta de ahorro guardada.'
    await cargar()
  } catch (e) {
    error.value = e.message
  }
}

watch(() => estado.periodo, cargar)
onMounted(cargar)
onBeforeUnmount(() => grafica?.destroy())
</script>
