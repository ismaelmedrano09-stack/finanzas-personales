<template>
  <section class="card cal-card">
    <header class="calendar-hero">
      <div>
        <p class="cal-kicker">Pagos y vencimientos</p>
        <h2>Calendario financiero</h2>
        <span>Organiza pagos únicos o mensuales y marca cada vencimiento como pagado.</span>
      </div>
      <button type="button" class="today-btn" @click="goToday">Hoy</button>
    </header>

    <div class="cal-summary">
      <article>
        <span>Total del mes</span>
        <strong>{{ formatCurrency(monthlyTotal) }}</strong>
      </article>
      <article>
        <span>Pendiente</span>
        <strong>{{ formatCurrency(pendingTotal) }}</strong>
      </article>
      <article>
        <span>Pagos del mes</span>
        <strong>{{ visibleOccurrences.length }}</strong>
      </article>
      <article :class="{ danger: urgentPayments.length }">
        <span>Próximos 3 días</span>
        <strong>{{ urgentPayments.length }}</strong>
      </article>
    </div>

    <form class="cal-form" @submit.prevent="agregar">
      <label data-tip="Nombre del pago. Ejemplo: luz, renta o tarjeta.">
        Concepto
        <input v-model.trim="concepto" type="text" placeholder="Ej. Luz, renta, tarjeta" required />
      </label>
      <label data-tip="Cantidad a pagar en pesos. Ejemplo: 650.">
        Monto
        <input v-model.number="monto" type="number" min="0" step="0.01" placeholder="$ 0.00" required />
      </label>
      <label data-tip="Día en que vence o inicia este pago.">
        Fecha
        <input v-model="fechaBase" type="date" required />
      </label>
      <label data-tip="Único para una vez; mensual para repetir cada mes.">
        Frecuencia
        <select v-model="frecuencia">
          <option value="unico">Único</option>
          <option value="mensual">Mensual</option>
        </select>
      </label>
      <button class="btn primary" type="submit">Agregar pago</button>
    </form>

    <p v-if="error" class="fin-aviso error" role="alert">{{ error }}</p>

    <div class="cal-tools">
      <div class="cal-header">
        <button class="btn ghost" type="button" @click="prevMonth">Anterior</button>
        <h3>{{ monthLabel }}</h3>
        <button class="btn ghost" type="button" @click="nextMonth">Siguiente</button>
      </div>

      <div class="cal-filter">
        <button type="button" @click="filter = 'all'" :class="{ active: filter === 'all' }">Todos</button>
        <button type="button" @click="filter = 'pending'" :class="{ active: filter === 'pending' }">Pendientes</button>
        <button type="button" @click="filter = 'paid'" :class="{ active: filter === 'paid' }">Pagados</button>
      </div>
    </div>

    <div v-if="urgentPayments.length" class="cal-alert">
      <strong>Pagos próximos:</strong>
      <span>{{ urgentPayments.map(p => p.concepto).join(', ') }}</span>
    </div>

    <div class="cal-grid cal-weekdays">
      <div v-for="d in weekDays" :key="d" class="weekday">{{ d }}</div>
    </div>

    <div class="cal-grid cal-days">
      <div v-for="n in startPad" :key="'pad-' + n" class="day-cell pad"></div>

      <div
        v-for="day in daysInMonth"
        :key="'day-' + day"
        class="day-cell"
        :class="{ today: isToday(currentYear, currentMonth, day) }"
      >
        <div class="day-number">{{ day }}</div>

        <div class="events">
          <button
            v-for="evt in filteredPaymentsForDate(currentYear, currentMonth, day)"
            :key="evt.id + '-' + evt.dateKey"
            class="event-chip"
            type="button"
            :class="{ paid: isPaidOn(evt, evt.dateKey), due: diasPara(evt.dateKey) <= 3 && !isPaidOn(evt, evt.dateKey) }"
            @click="togglePago(evt, evt.dateKey)"
            title="Click para marcar o desmarcar como pagado"
          >
            <span class="evt-name">{{ evt.concepto }}</span>
            <span class="evt-amount">{{ formatCurrency(evt.monto) }}</span>
            <span class="evt-status">{{ isPaidOn(evt, evt.dateKey) ? 'Pagado' : 'Pendiente' }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="cal-list" v-if="pagosOrdenados.length">
      <div class="cal-row cal-head">
        <span>Concepto</span>
        <span>Monto</span>
        <span>Frecuencia</span>
        <span>Próxima fecha</span>
        <span>Días</span>
        <span></span>
      </div>
      <div v-for="p in pagosOrdenados" :key="p.id" class="cal-row">
        <span>{{ p.concepto }}</span>
        <span>{{ formatCurrency(p.monto) }}</span>
        <span>{{ p.frecuencia === 'mensual' ? 'Mensual' : 'Único' }}</span>
        <span>{{ formatDate(nextOccurrenceInView(p)) }}</span>
        <span :class="{ due: diasPara(nextOccurrenceInView(p)) <= 3 }">
          {{ diasPara(nextOccurrenceInView(p)) === 9999 ? '-' : diasPara(nextOccurrenceInView(p)) }}
        </span>
        <button class="btn ghost" type="button" @click="eliminarPago(p.id)">Eliminar</button>
      </div>
    </div>

    <div v-else class="empty-calendar">
      <strong>No hay pagos registrados.</strong>
      <span>Agrega tu primer pago para empezar a organizar tus vencimientos.</span>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import '../assets/styles/calendar.css'
import '../assets/styles/finance.css'
import { api } from '../js/api'
import { aISO, hoyISO } from '../js/formato'

const concepto = ref('')
const monto = ref(0)
const fechaBase = ref(hoyISO())
const frecuencia = ref('unico')
const pagos = ref([])
const filter = ref('all')

const today = new Date()
const currentYear = ref(today.getFullYear())
const currentMonth = ref(today.getMonth())

const error = ref('')

// Los pagos se guardan en el servidor, ligados a la cuenta del usuario.
const cargar = async () => {
  try {
    pagos.value = await api('/calendario')
  } catch (e) {
    error.value = e.message
  }
}

onMounted(cargar)

const monthNames = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre'
]
const weekDays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

const monthLabel = computed(() => `${monthNames[currentMonth.value]} ${currentYear.value}`)
const firstDayOfMonth = (year, month) => new Date(year, month, 1)
const daysInMonth = computed(() => new Date(currentYear.value, currentMonth.value + 1, 0).getDate())

const startPad = computed(() => {
  const fd = firstDayOfMonth(currentYear.value, currentMonth.value)
  let wd = fd.getDay()
  if (wd === 0) wd = 7
  return wd - 1
})

const formatCurrency = (value) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(value) || 0)

const isSameDate = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

const isToday = (y, m, d) => isSameDate(new Date(), new Date(y, m, d))

const toISODate = (y, m, d) => aISO(new Date(y, m, d))

const normalizeDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate())
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

const formatDate = (d) => {
  const dt = normalizeDate(d)
  if (!dt) return '-'
  return dt.toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' })
}

const agregar = async () => {
  error.value = ''
  try {
    await api('/calendario', {
      method: 'POST',
      body: {
        concepto: concepto.value || 'Pago',
        monto: Number(monto.value) || 0,
        fecha: fechaBase.value,
        frecuencia: frecuencia.value
      }
    })
    concepto.value = ''
    monto.value = 0
    fechaBase.value = hoyISO()
    frecuencia.value = 'unico'
    await cargar()
  } catch (e) {
    error.value = e.message
  }
}

const eliminarPago = async (id) => {
  error.value = ''
  try {
    await api(`/calendario/${id}`, { method: 'DELETE' })
    await cargar()
  } catch (e) {
    error.value = e.message
  }
}

const paymentsForDate = (y, m, d) => {
  const list = []
  const cellISO = toISODate(y, m, d)
  const lastDayOfMonth = new Date(y, m + 1, 0).getDate()

  for (const p of pagos.value) {
    const base = normalizeDate(p.fecha)
    if (!base) continue

    if (p.frecuencia === 'unico') {
      if (base.getFullYear() === y && base.getMonth() === m && base.getDate() === d) {
        list.push({ ...p, dateKey: cellISO })
      }
    } else if (p.frecuencia === 'mensual') {
      const day = Math.min(base.getDate(), lastDayOfMonth)
      const iniciado = y > base.getFullYear() || (y === base.getFullYear() && m >= base.getMonth())
      if (iniciado && d === day) list.push({ ...p, dateKey: cellISO })
    }
  }
  return list
}

const filteredPaymentsForDate = (y, m, d) =>
  paymentsForDate(y, m, d).filter((evt) => {
    if (filter.value === 'paid') return isPaidOn(evt, evt.dateKey)
    if (filter.value === 'pending') return !isPaidOn(evt, evt.dateKey)
    return true
  })

const togglePago = async (pago, isoDate) => {
  error.value = ''
  try {
    await api(`/calendario/${pago.id}/pago`, { method: 'POST', body: { fecha: isoDate } })
    await cargar()
  } catch (e) {
    error.value = e.message
  }
}

const isPaidOn = (pago, isoDate) =>
  Array.isArray(pago.paidDates) && pago.paidDates.includes(isoDate)

const nextOccurrenceInView = (p) => {
  const y = currentYear.value
  const m = currentMonth.value
  const lastDayOfMonth = new Date(y, m + 1, 0).getDate()
  const base = normalizeDate(p.fecha)
  if (!base) return null

  if (p.frecuencia === 'unico') {
    if (base.getFullYear() === y && base.getMonth() === m) return base
    return null
  }

  if (y < base.getFullYear() || (y === base.getFullYear() && m < base.getMonth())) return null
  const day = Math.min(base.getDate(), lastDayOfMonth)
  return new Date(y, m, day)
}

const diasPara = (d) => {
  const due = normalizeDate(d)
  if (!due) return 9999
  const now = new Date()
  const nowMid = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.ceil((due - nowMid) / (1000 * 60 * 60 * 24))
}

const visibleOccurrences = computed(() => {
  const occurrences = []
  for (let day = 1; day <= daysInMonth.value; day++) {
    occurrences.push(...paymentsForDate(currentYear.value, currentMonth.value, day))
  }
  return occurrences
})

const monthlyTotal = computed(() =>
  visibleOccurrences.value.reduce((acc, evt) => acc + (Number(evt.monto) || 0), 0)
)

const pendingTotal = computed(() =>
  visibleOccurrences.value.reduce((acc, evt) => {
    if (isPaidOn(evt, evt.dateKey)) return acc
    return acc + (Number(evt.monto) || 0)
  }, 0)
)

const urgentPayments = computed(() =>
  visibleOccurrences.value.filter(evt => {
    const days = diasPara(evt.dateKey)
    return days >= 0 && days <= 3 && !isPaidOn(evt, evt.dateKey)
  })
)

const pagosOrdenados = computed(() => {
  return [...pagos.value].sort((a, b) => {
    const da = nextOccurrenceInView(a)
    const db = nextOccurrenceInView(b)
    if (!da && !db) return 0
    if (!da) return 1
    if (!db) return -1
    return da - db
  })
})

const prevMonth = () => {
  if (currentMonth.value === 0) {
    currentMonth.value = 11
    currentYear.value -= 1
  } else {
    currentMonth.value -= 1
  }
}

const nextMonth = () => {
  if (currentMonth.value === 11) {
    currentMonth.value = 0
    currentYear.value += 1
  } else {
    currentMonth.value += 1
  }
}

const goToday = () => {
  const now = new Date()
  currentYear.value = now.getFullYear()
  currentMonth.value = now.getMonth()
}
</script>
