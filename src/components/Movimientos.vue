<!-- Registro, consulta, edición y eliminación de ingresos y gastos
     (RF-04, RF-05, RF-11, RF-14). -->
<template>
  <div class="fin-page">
    <section class="fin-card">
      <div class="fin-head">
        <div>
          <h3>{{ editando ? 'Editar movimiento' : 'Nuevo movimiento' }}</h3>
          <p>Captura monto, fecha, concepto y categoría.</p>
        </div>
        <div class="tipo-toggle" role="group" aria-label="Tipo de movimiento">
          <button type="button" :class="{ activo: form.tipo === 'gasto', gasto: true }" @click="cambiarTipo('gasto')">Gasto</button>
          <button type="button" :class="{ activo: form.tipo === 'ingreso', ingreso: true }" @click="cambiarTipo('ingreso')">Ingreso</button>
        </div>
      </div>

      <form class="fin-form" @submit.prevent="guardar">
        <label>
          Monto
          <input ref="campoMonto" v-model.number="form.monto" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0.00" required />
        </label>
        <label>
          Fecha
          <input v-model="form.fecha" type="date" required />
        </label>
        <label class="ancho">
          Concepto
          <input v-model.trim="form.concepto" type="text" maxlength="200" :placeholder="form.tipo === 'gasto' ? 'Ej. Despensa de la semana' : 'Ej. Pago quincenal'" required />
        </label>
        <label>
          Categoría
          <select v-model.number="form.categoria_id" required>
            <option v-for="c in categoriasDelTipo" :key="c.id" :value="c.id">{{ c.nombre }}</option>
          </select>
        </label>
        <div class="fin-acciones completo">
          <button class="btn primary" type="submit" :disabled="guardando">
            {{ guardando ? 'Guardando...' : editando ? 'Guardar cambios' : `Registrar ${form.tipo}` }}
          </button>
          <button v-if="editando" class="btn ghost" type="button" @click="cancelarEdicion">Cancelar</button>
        </div>
      </form>
      <p v-if="!categoriasDelTipo.length && !cargando" class="fin-aviso info" style="margin-top:.75rem">
        No tienes categorías de {{ form.tipo }}. Créalas en la sección Categorías.
      </p>
      <p v-if="error" class="fin-aviso error" role="alert" style="margin-top:.75rem">{{ error }}</p>
      <p v-if="aviso" class="fin-aviso ok" role="status" style="margin-top:.75rem">{{ aviso }}</p>
    </section>

    <section class="fin-card">
      <div class="fin-head">
        <div>
          <h3>Movimientos de {{ etiquetaPeriodo(estado.periodo) }}</h3>
          <p>Cambia de mes para consultar periodos anteriores.</p>
        </div>
        <PeriodoSelector v-model="estado.periodo" />
      </div>

      <div class="fin-metrics" style="margin-bottom:1rem">
        <article><span>Ingresos</span><strong class="positivo">{{ moneda(totales.ingresos) }}</strong></article>
        <article><span>Gastos</span><strong class="negativo">{{ moneda(totales.gastos) }}</strong></article>
        <article>
          <span>Saldo del periodo</span>
          <strong :class="totales.saldo < 0 ? 'negativo' : ''">{{ moneda(totales.saldo) }}</strong>
        </article>
        <article><span>Movimientos</span><strong>{{ movimientos.length }}</strong></article>
      </div>

      <div class="fin-form" style="margin-bottom:1rem">
        <label>
          Tipo
          <select v-model="filtro.tipo">
            <option value="">Todos</option>
            <option value="ingreso">Ingresos</option>
            <option value="gasto">Gastos</option>
          </select>
        </label>
        <label>
          Categoría
          <select v-model="filtro.categoria_id">
            <option value="">Todas</option>
            <option v-for="c in categoriasFiltro" :key="c.id" :value="c.id">{{ c.nombre }}</option>
          </select>
        </label>
        <label class="ancho">
          Buscar por concepto
          <input v-model.trim="filtro.buscar" type="search" placeholder="Ej. despensa" />
        </label>
      </div>

      <p v-if="cargando" class="muted">Cargando movimientos...</p>

      <div v-else-if="visibles.length" class="fin-tabla-wrap">
        <table class="fin-tabla apilable">
          <thead>
            <tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th class="num">Monto</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-for="m in visibles" :key="m.id">
              <!-- `order` solo aplica en teléfono, donde la fila se muestra como tarjeta -->
              <td style="order:1">{{ fechaCorta(m.fecha) }}</td>
              <td class="fila-completa" style="order:3">{{ m.concepto }}</td>
              <td class="fila-completa" style="order:4"><span class="cat-chip"><i :style="{ background: m.color }"></i>{{ m.categoria }}</span></td>
              <td class="num" :class="m.tipo === 'ingreso' ? 'positivo' : 'negativo'" style="font-weight:800; order:2">
                {{ m.tipo === 'ingreso' ? '+' : '−' }}{{ moneda(m.monto) }}
              </td>
              <td class="fila-completa" style="order:5">
                <div v-if="porEliminar === m.id" class="fin-acciones">
                  <span class="muted">¿Eliminar?</span>
                  <button class="btn chico peligro" type="button" @click="eliminar(m)">Sí, eliminar</button>
                  <button class="btn chico ghost" type="button" @click="porEliminar = null">No</button>
                </div>
                <div v-else class="fin-acciones">
                  <button class="btn chico ghost" type="button" @click="editar(m)">Editar</button>
                  <button class="btn chico peligro" type="button" @click="porEliminar = m.id">Eliminar</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-else class="fin-vacio">
        <strong>{{ movimientos.length ? 'Ningún movimiento coincide con los filtros.' : 'Sin movimientos en este periodo.' }}</strong>
        <span v-if="!movimientos.length">Registra tu primer ingreso o gasto con el formulario de arriba.</span>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import '../assets/styles/finance.css'
import PeriodoSelector from './PeriodoSelector.vue'
import { api } from '../js/api'
import { estado } from '../js/estado'
import { etiquetaPeriodo, fechaCorta, fechaSugerida, moneda } from '../js/formato'

const categorias = ref([])
const movimientos = ref([])
const cargando = ref(true)
const guardando = ref(false)
const error = ref('')
const aviso = ref('')
const editando = ref(null)
const porEliminar = ref(null)
const campoMonto = ref(null)

const form = reactive({ tipo: 'gasto', monto: null, fecha: fechaSugerida(estado.periodo), concepto: '', categoria_id: null })
const filtro = reactive({ tipo: '', categoria_id: '', buscar: '' })

const categoriasDelTipo = computed(() => categorias.value.filter((c) => c.tipo === form.tipo))
const categoriasFiltro = computed(() => categorias.value.filter((c) => !filtro.tipo || c.tipo === filtro.tipo))

// Los totales siempre corresponden al periodo completo; los filtros solo afectan la lista.
const totales = computed(() => {
  const suma = (tipo) => movimientos.value.filter((m) => m.tipo === tipo).reduce((t, m) => t + m.monto, 0)
  const ingresos = suma('ingreso')
  const gastos = suma('gasto')
  return { ingresos, gastos, saldo: ingresos - gastos }
})

const visibles = computed(() => {
  const texto = filtro.buscar.toLowerCase()
  return movimientos.value.filter(
    (m) =>
      (!filtro.tipo || m.tipo === filtro.tipo) &&
      (!filtro.categoria_id || m.categoria_id === Number(filtro.categoria_id)) &&
      (!texto || m.concepto.toLowerCase().includes(texto))
  )
})

const elegirCategoriaPorDefecto = () => {
  if (!categoriasDelTipo.value.some((c) => c.id === form.categoria_id)) {
    form.categoria_id = categoriasDelTipo.value[0]?.id ?? null
  }
}

const cambiarTipo = (tipo) => {
  form.tipo = tipo
  elegirCategoriaPorDefecto()
}

const cargarMovimientos = async () => {
  cargando.value = true
  try {
    movimientos.value = await api('/movimientos', { query: { periodo: estado.periodo } })
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

const limpiarFormulario = () => {
  editando.value = null
  form.monto = null
  form.concepto = ''
  form.fecha = fechaSugerida(estado.periodo)
}

const guardar = async () => {
  error.value = ''
  aviso.value = ''
  guardando.value = true
  try {
    const body = { ...form }
    if (editando.value) {
      await api(`/movimientos/${editando.value}`, { method: 'PUT', body })
      aviso.value = 'Movimiento actualizado.'
    } else {
      await api('/movimientos', { method: 'POST', body })
      aviso.value = `${form.tipo === 'gasto' ? 'Gasto' : 'Ingreso'} registrado.`
    }
    // Si la fecha cae en otro mes, se muestra ese periodo para que el registro quede a la vista.
    const periodoDelRegistro = form.fecha.slice(0, 7)
    limpiarFormulario()
    if (periodoDelRegistro !== estado.periodo) estado.periodo = periodoDelRegistro
    else await cargarMovimientos()
    campoMonto.value?.focus()
  } catch (e) {
    error.value = e.message
  } finally {
    guardando.value = false
  }
}

const editar = async (m) => {
  error.value = ''
  aviso.value = ''
  editando.value = m.id
  Object.assign(form, { tipo: m.tipo, monto: m.monto, fecha: m.fecha, concepto: m.concepto, categoria_id: m.categoria_id })
  await nextTick()
  campoMonto.value?.scrollIntoView({ block: 'center' })
  campoMonto.value?.focus()
}

const cancelarEdicion = () => {
  limpiarFormulario()
  elegirCategoriaPorDefecto()
}

const eliminar = async (m) => {
  error.value = ''
  aviso.value = ''
  try {
    await api(`/movimientos/${m.id}`, { method: 'DELETE' })
    porEliminar.value = null
    if (editando.value === m.id) cancelarEdicion()
    aviso.value = 'Movimiento eliminado.'
    await cargarMovimientos()
  } catch (e) {
    error.value = e.message
  }
}

watch(
  () => estado.periodo,
  () => {
    if (!editando.value) form.fecha = fechaSugerida(estado.periodo)
    cargarMovimientos()
  }
)
watch(() => filtro.tipo, () => { filtro.categoria_id = '' })

onMounted(async () => {
  try {
    categorias.value = await api('/categorias')
    elegirCategoriaPorDefecto()
  } catch (e) {
    error.value = e.message
  }
  await cargarMovimientos()
})
</script>
