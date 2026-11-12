<!-- Recomendaciones generales a partir del resumen del periodo. -->
<template>
  <section class="fin-card">
    <h3>Recomendaciones</h3>
    <p class="muted">Sugerencias generales con base en tus datos del periodo. No sustituyen la asesoría profesional.</p>

    <ul v-if="tips.length" class="fin-lista" style="margin-top:.8rem">
      <li v-for="(tip, i) in tips" :key="i">{{ tip }}</li>
    </ul>
    <p v-if="error" class="fin-aviso error" role="alert" style="margin-top:.75rem">{{ error }}</p>

    <div v-if="iaDisponible" class="fin-acciones" style="margin-top:.8rem">
      <button class="btn ghost" type="button" :disabled="cargando" @click="cargar(true)">
        {{ cargando ? 'Consultando...' : 'Ampliar con IA' }}
      </button>
    </div>
    <p v-if="iaDisponible" class="muted" style="margin-top:.5rem; font-size:.8rem">
      «Ampliar con IA» envía a un servicio externo solo los totales por categoría del periodo, sin tu nombre ni tu correo.
    </p>
  </section>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { api } from '../js/api'

const props = defineProps({ resumen: { type: Object, default: null } })

const tips = ref([])
const error = ref('')
const cargando = ref(false)
const iaDisponible = ref(false)

const cargar = async (usarIA = false) => {
  if (!props.resumen) return
  error.value = ''
  cargando.value = true
  try {
    const { periodo, ingresos, gastos, metaAhorro, categorias } = props.resumen
    const r = await api('/recomendaciones', {
      method: 'POST',
      body: { periodo, ingresos, gastos, metaAhorro, categorias, usarIA }
    })
    tips.value = r.tips
    if (usarIA && r.origen !== 'ia') error.value = 'El servicio de IA no respondió; se muestran las recomendaciones básicas.'
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

watch(() => props.resumen, () => cargar(false))
onMounted(async () => {
  cargar(false)
  iaDisponible.value = await api('/recomendaciones/estado').then((r) => r.disponible).catch(() => false)
})
</script>
