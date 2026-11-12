<template>
  <section class="card loan-card">
    <h2>🧮 Calculadora de Créditos (México)</h2>
    <p class="muted">Simulación con fines informativos: la plataforma no contrata créditos ni realiza operaciones bancarias. Las condiciones reales dependen de cada institución.</p>

    <div class="loan-grid">
      <div class="field" data-tip="Selecciona el tipo de financiamiento que quieres simular.">
        <label>Tipo de crédito</label>
        <select v-model="tipo">
          <option value="hipotecario">Hipotecario</option>
          <option value="automotriz">Automotriz</option>
          <option value="personal">Personal</option>
        </select>
      </div>

      <div class="field" data-tip="Cantidad total solicitada. Ejemplo: 250000.">
        <label>Monto del crédito (MXN)</label>
        <input type="number" v-model.number="monto" min="0" />
      </div>

      <div class="field" data-tip="Tasa anual del crédito. Ejemplo: 12.5.">
        <label>Tasa anual (%)</label>
        <input type="number" v-model.number="tasaAnual" min="0" step="0.01" />
      </div>

      <div class="field" data-tip="Tiempo para pagar el crédito en años. Ejemplo: 5.">
        <label>Plazo (años)</label>
        <input type="number" v-model.number="plazoAnios" min="1" />
      </div>

      <div class="field" data-tip="Porcentaje que pagarás al inicio. Ejemplo: 10.">
        <label>Enganche (%)</label>
        <input type="number" v-model.number="enganchePct" min="0" step="0.01" />
      </div>

      <div class="field" data-tip="Costo anual de seguro si aplica. Puedes dejarlo en 0.">
        <label>Seguro anual (MXN)</label>
        <input type="number" v-model.number="seguroAnual" min="0" />
      </div>

      <div class="field" data-tip="Cargo inicial del banco. Ejemplo: 1.5.">
        <label>Comisión por apertura (%)</label>
        <input type="number" v-model.number="comisionPct" min="0" step="0.01" />
      </div>
    </div>

    <div class="loan-results">
      <h3>Resultados</h3>
      <ul>
        <li><span>Enganche:</span> <strong>${{ engancheMonto.toFixed(2) }}</strong></li>
        <li><span>Monto financiado:</span> <strong>${{ principal.toFixed(2) }}</strong></li>
        <li><span>Pago mensual (cap+int):</span> <strong>${{ pagoMensualBase.toFixed(2) }}</strong></li>
        <li><span>Seguro mensual aprox.:</span> <strong>${{ seguroMensual.toFixed(2) }}</strong></li>
        <li><span>Pago mensual total:</span> <strong>${{ pagoMensualTotal.toFixed(2) }}</strong></li>
        <li><span>Comisión apertura:</span> <strong>${{ comisionApertura.toFixed(2) }}</strong></li>
        <li><span>Total pagado aprox.:</span> <strong>${{ totalPagadoAprox.toFixed(2) }}</strong></li>
        <li><span>Intereses aprox.:</span> <strong>${{ interesesAprox.toFixed(2) }}</strong></li>
      </ul>
    </div>

    <details class="amort-toggle">
      <summary>Ver tabla de amortización (simplificada)</summary>
      <div class="amort-table">
        <div class="amort-row amort-head">
          <span>Mes</span><span>Saldo</span><span>Interés</span><span>Capital</span><span>Pago</span>
        </div>
        <div v-for="r in amortizacion" :key="r.mes" class="amort-row">
          <span>{{ r.mes }}</span>
          <span>${{ r.saldo.toFixed(2) }}</span>
          <span>${{ r.interes.toFixed(2) }}</span>
          <span>${{ r.capital.toFixed(2) }}</span>
          <span>${{ r.pago.toFixed(2) }}</span>
        </div>
      </div>
    </details>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import '../assets/styles/loan.css'

const tipo = ref('hipotecario')
const monto = ref(0)
const tasaAnual = ref(0)
const plazoAnios = ref(0)
const enganchePct = ref(0)
const seguroAnual = ref(0)
const comisionPct = ref(0)

const engancheMonto = computed(() => (Number(monto.value)||0) * (Number(enganchePct.value)||0) / 100)
const principal = computed(() => Math.max(0, (Number(monto.value)||0) - engancheMonto.value))
const n = computed(() => (Number(plazoAnios.value)||0) * 12)
const i = computed(() => (Number(tasaAnual.value)||0) / 100 / 12)
const seguroMensual = computed(() => (Number(seguroAnual.value)||0) / 12)
const comisionApertura = computed(() => (Number(monto.value)||0) * (Number(comisionPct.value)||0) / 100)

const pagoMensualBase = computed(() => {
  const pv = principal.value, r = i.value, nn = n.value
  if (pv <= 0 || nn <= 0) return 0
  if (r <= 0) return pv / nn // sin intereses: el capital se reparte entre los meses
  // Fórmula anualidad
  return pv * (r * Math.pow(1 + r, nn)) / (Math.pow(1 + r, nn) - 1)
})

const pagoMensualTotal = computed(() => pagoMensualBase.value + seguroMensual.value)
const totalPagadoAprox = computed(() => (pagoMensualTotal.value * n.value) + comisionApertura.value + engancheMonto.value)
// Intereses = suma de los pagos de capital e interés menos el monto financiado.
const interesesAprox = computed(() => Math.max(0, pagoMensualBase.value * n.value - principal.value))

const amortizacion = computed(() => {
  const arr = []
  let saldo = principal.value
  const r = i.value
  const pago = pagoMensualBase.value
  const nn = n.value
  if (!pago || !nn) return arr

  for (let mes = 1; mes <= nn; mes++) {
    const interes = saldo * r
    const capital = Math.max(0, pago - interes)
    saldo = Math.max(0, saldo - capital)
    arr.push({ mes, saldo, interes, capital, pago })
    if (saldo <= 0) break
  }
  return arr
})
</script>
