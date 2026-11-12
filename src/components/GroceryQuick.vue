<!-- Compras de supermercado: productos, cantidades, precios y total (RF-16).
     Al guardar la compra se registra también como gasto en la categoría «Súper». -->
<template>
  <div class="fin-page">
    <section class="fin-card">
      <h3>Lista de compra</h3>
      <p class="muted">Agrega cada producto con su cantidad y precio unitario; el total se calcula solo.</p>

      <form class="fin-form" style="margin-top:.8rem" @submit.prevent="agregar">
        <label class="ancho">
          Producto
          <input ref="campoProducto" v-model.trim="producto" type="text" maxlength="120" placeholder="Ej. Arroz" required />
        </label>
        <label>
          Cantidad
          <input v-model.number="cantidad" type="number" inputmode="decimal" min="0.01" step="0.01" required />
        </label>
        <label>
          Precio unitario
          <input v-model.number="precio" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0.00" required />
        </label>
        <div class="fin-acciones completo">
          <button class="btn primary" type="submit">Agregar producto</button>
        </div>
      </form>

      <div v-if="articulos.length" class="fin-tabla-wrap" style="margin-top:1rem">
        <table class="fin-tabla">
          <thead>
            <tr><th>Producto</th><th class="num">Cant.</th><th class="num">Precio</th><th class="num">Importe</th><th></th></tr>
          </thead>
          <tbody>
            <tr v-for="it in articulos" :key="it.id">
              <td>{{ it.producto }}</td>
              <td class="num">{{ it.cantidad }}</td>
              <td class="num">{{ moneda(it.precio) }}</td>
              <td class="num" style="font-weight:800">{{ moneda(it.precio * it.cantidad) }}</td>
              <td class="num">
                <button class="btn chico peligro" type="button" :aria-label="`Quitar ${it.producto}`" @click="quitar(it.id)">Quitar</button>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr><td colspan="3">Total de la compra</td><td class="num">{{ moneda(total) }}</td><td></td></tr>
          </tfoot>
        </table>
      </div>
      <div v-else class="fin-vacio" style="margin-top:1rem">
        <strong>Total de la compra: {{ moneda(0) }}</strong>
        <span>Agrega tu primer producto.</span>
      </div>

      <form v-if="articulos.length" class="fin-form" style="margin-top:1rem" @submit.prevent="guardar">
        <label>
          Fecha de la compra
          <input v-model="fecha" type="date" required />
        </label>
        <div class="fin-acciones">
          <button class="btn primary" type="submit" :disabled="guardando">
            {{ guardando ? 'Guardando...' : `Guardar compra (${moneda(total)})` }}
          </button>
          <button class="btn ghost" type="button" @click="articulos = []">Vaciar lista</button>
        </div>
      </form>

      <p v-if="error" class="fin-aviso error" role="alert" style="margin-top:.75rem">{{ error }}</p>
      <p v-if="aviso" class="fin-aviso ok" role="status" style="margin-top:.75rem">{{ aviso }}</p>
    </section>

    <section class="fin-card">
      <h3>Compras guardadas</h3>
      <p class="muted">Cada compra aparece también como gasto en la categoría «Súper».</p>
      <ul v-if="compras.length" class="fin-lista" style="margin-top:.8rem">
        <li v-for="c in compras" :key="c.id">
          <details>
            <summary style="cursor:pointer">
              <strong>{{ fechaCorta(c.fecha) }}</strong> · {{ c.items.length }} producto{{ c.items.length === 1 ? '' : 's' }} ·
              <strong>{{ moneda(c.total) }}</strong>
            </summary>
            <table class="fin-tabla" style="margin-top:.5rem">
              <tbody>
                <tr v-for="(it, i) in c.items" :key="i">
                  <td>{{ it.producto }}</td>
                  <td class="num">{{ it.cantidad }} × {{ moneda(it.precio) }}</td>
                  <td class="num">{{ moneda(it.cantidad * it.precio) }}</td>
                </tr>
              </tbody>
            </table>
            <div class="fin-acciones" style="margin-top:.5rem">
              <template v-if="porEliminar === c.id">
                <span class="muted">Se eliminará también su gasto.</span>
                <button class="btn chico peligro" type="button" @click="eliminar(c)">Sí, eliminar</button>
                <button class="btn chico ghost" type="button" @click="porEliminar = null">No</button>
              </template>
              <button v-else class="btn chico peligro" type="button" @click="porEliminar = c.id">Eliminar compra</button>
            </div>
          </details>
        </li>
      </ul>
      <div v-else class="fin-vacio" style="margin-top:.8rem">Aún no has guardado compras.</div>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import '../assets/styles/finance.css'
import { api, sesion } from '../js/api'
import { fechaCorta, hoyISO, moneda } from '../js/formato'

// La lista en curso se conserva en el navegador (por usuario) hasta guardarla,
// para no perderla si se cierra la página o falla la conexión.
const CLAVE_BORRADOR = `super_borrador_${sesion.usuario()?.id ?? 'anonimo'}`

const producto = ref('')
const cantidad = ref(1)
const precio = ref(null)
const fecha = ref(hoyISO())
const articulos = ref([])
const compras = ref([])
const guardando = ref(false)
const error = ref('')
const aviso = ref('')
const porEliminar = ref(null)
const campoProducto = ref(null)

const redondear = (n) => Math.round(n * 100) / 100
const total = computed(() => redondear(articulos.value.reduce((t, it) => t + it.precio * it.cantidad, 0)))

const agregar = () => {
  aviso.value = ''
  articulos.value.push({
    id: Date.now() + Math.random(),
    producto: producto.value,
    cantidad: Number(cantidad.value) || 1,
    precio: Number(precio.value) || 0
  })
  producto.value = ''
  cantidad.value = 1
  precio.value = null
  campoProducto.value?.focus()
}

const quitar = (id) => {
  articulos.value = articulos.value.filter((it) => it.id !== id)
}

const cargar = async () => {
  compras.value = await api('/compras')
}

const guardar = async () => {
  error.value = ''
  aviso.value = ''
  guardando.value = true
  try {
    const r = await api('/compras', {
      method: 'POST',
      body: { fecha: fecha.value, items: articulos.value.map(({ producto, cantidad, precio }) => ({ producto, cantidad, precio })) }
    })
    articulos.value = []
    aviso.value = `Compra guardada por ${moneda(r.total)} y registrada como gasto en «Súper».`
    await cargar()
  } catch (e) {
    error.value = e.message
  } finally {
    guardando.value = false
  }
}

const eliminar = async (c) => {
  error.value = ''
  aviso.value = ''
  try {
    await api(`/compras/${c.id}`, { method: 'DELETE' })
    porEliminar.value = null
    aviso.value = 'Compra eliminada.'
    await cargar()
  } catch (e) {
    error.value = e.message
  }
}

watch(articulos, (lista) => localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(lista)), { deep: true })

onMounted(() => {
  try {
    const borrador = JSON.parse(localStorage.getItem(CLAVE_BORRADOR) || '[]')
    if (Array.isArray(borrador)) articulos.value = borrador
  } catch {
    /* borrador ilegible: se ignora */
  }
  cargar().catch((e) => { error.value = e.message })
})
</script>
