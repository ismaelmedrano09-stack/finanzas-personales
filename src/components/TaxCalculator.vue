<template>
  <div class="card">
    <h2>Calculadora de Impuestos (SAT Acapulco)</h2>
    <p>Demo simple: ingresa ingresos y deducciones.</p>
    <div class="row">
      <input v-model.number="ingresos" type="number" placeholder="Ingresos anuales" />
      <input v-model.number="deducciones" type="number" placeholder="Deducciones" />
      <button @click="calcular">Calcular</button>
    </div>
    <div v-if="resultado !== null">
      <p><strong>Base:</strong> ${{ (ingresos - deducciones).toFixed(2) }}</p>
      <p><strong>Impuesto estimado:</strong> ${{ resultado.toFixed(2) }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import '../assets/styles/tax.css'

const ingresos = ref(0)
const deducciones = ref(0)
const resultado = ref(null)

const calcular = () => {
  const base = Math.max(ingresos.value - deducciones.value, 0)
  // regla simple demo 15%
  resultado.value = base * 0.15
}
</script>
