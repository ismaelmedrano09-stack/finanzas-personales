<!-- Selector de periodo mensual: permite consultar meses anteriores (RF-14). -->
<template>
  <div class="periodo-selector" role="group" aria-label="Periodo">
    <button type="button" class="btn ghost" aria-label="Mes anterior" @click="mover(-1)">‹</button>
    <label class="periodo-actual">
      <span>{{ etiquetaPeriodo(modelValue) }}</span>
      <input type="month" :value="modelValue" aria-label="Elegir mes" @change="elegir($event.target.value)" />
    </label>
    <button type="button" class="btn ghost" aria-label="Mes siguiente" @click="mover(1)">›</button>
    <button v-if="modelValue !== actual" type="button" class="btn ghost" @click="elegir(actual)">Mes actual</button>
  </div>
</template>

<script setup>
import { etiquetaPeriodo, moverPeriodo, periodoActual } from '../js/formato'

const props = defineProps({ modelValue: { type: String, required: true } })
const emit = defineEmits(['update:modelValue'])
const actual = periodoActual()

const elegir = (valor) => {
  if (/^\d{4}-\d{2}$/.test(valor)) emit('update:modelValue', valor)
}
const mover = (delta) => elegir(moverPeriodo(props.modelValue, delta))
</script>
