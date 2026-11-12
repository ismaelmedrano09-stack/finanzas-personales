<!-- Crear, consultar, modificar y eliminar categorías (RF-06). -->
<template>
  <div class="fin-page">
    <section class="fin-card">
      <h3>Nueva categoría</h3>
      <p class="muted">Las categorías agrupan tus ingresos y gastos.</p>
      <form class="fin-form" style="margin-top:.8rem" @submit.prevent="crear">
        <label class="ancho">
          Nombre
          <input v-model.trim="nueva.nombre" type="text" maxlength="80" placeholder="Ej. Mascotas" required />
        </label>
        <label>
          Tipo
          <select v-model="nueva.tipo">
            <option value="gasto">Gasto</option>
            <option value="ingreso">Ingreso</option>
          </select>
        </label>
        <label>
          Color
          <input v-model="nueva.color" type="color" style="padding:.2rem" />
        </label>
        <div class="fin-acciones completo">
          <button class="btn primary" type="submit" :disabled="guardando">Agregar categoría</button>
        </div>
      </form>
      <p v-if="error" class="fin-aviso error" role="alert" style="margin-top:.75rem">{{ error }}</p>
      <p v-if="aviso" class="fin-aviso ok" role="status" style="margin-top:.75rem">{{ aviso }}</p>
    </section>

    <div class="fin-grid-2">
      <section v-for="grupo in grupos" :key="grupo.tipo" class="fin-card">
        <h3>{{ grupo.titulo }}</h3>
        <p class="muted">{{ grupo.lista.length }} categoría{{ grupo.lista.length === 1 ? '' : 's' }}</p>

        <ul v-if="grupo.lista.length" class="fin-lista" style="margin-top:.8rem">
          <li v-for="c in grupo.lista" :key="c.id">
            <form v-if="edicion.id === c.id" class="fin-form" @submit.prevent="actualizar">
              <label class="ancho">
                Nombre
                <input v-model.trim="edicion.nombre" type="text" maxlength="80" required />
              </label>
              <label>
                Color
                <input v-model="edicion.color" type="color" style="padding:.2rem" />
              </label>
              <div class="fin-acciones completo">
                <button class="btn chico primary" type="submit" :disabled="guardando">Guardar</button>
                <button class="btn chico ghost" type="button" @click="edicion.id = null">Cancelar</button>
              </div>
            </form>

            <div v-else class="fin-head" style="margin:0">
              <div>
                <span class="cat-chip"><i :style="{ background: c.color }"></i>{{ c.nombre }}</span>
                <div class="muted" style="font-size:.82rem">{{ c.movimientos }} movimiento{{ c.movimientos === 1 ? '' : 's' }}</div>
              </div>
              <div v-if="porEliminar === c.id" class="fin-acciones">
                <button class="btn chico peligro" type="button" @click="eliminar(c)">Sí, eliminar</button>
                <button class="btn chico ghost" type="button" @click="porEliminar = null">No</button>
              </div>
              <div v-else class="fin-acciones">
                <button class="btn chico ghost" type="button" @click="editar(c)">Editar</button>
                <button class="btn chico peligro" type="button" @click="porEliminar = c.id">Eliminar</button>
              </div>
            </div>
          </li>
        </ul>
        <div v-else class="fin-vacio" style="margin-top:.8rem">Aún no hay categorías de este tipo.</div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import '../assets/styles/finance.css'
import { api } from '../js/api'

const categorias = ref([])
const guardando = ref(false)
const error = ref('')
const aviso = ref('')
const porEliminar = ref(null)
const nueva = reactive({ nombre: '', tipo: 'gasto', color: '#0f766e' })
const edicion = reactive({ id: null, nombre: '', color: '#0f766e' })

const grupos = computed(() => [
  { tipo: 'gasto', titulo: 'Categorías de gasto', lista: categorias.value.filter((c) => c.tipo === 'gasto') },
  { tipo: 'ingreso', titulo: 'Categorías de ingreso', lista: categorias.value.filter((c) => c.tipo === 'ingreso') }
])

const cargar = async () => {
  categorias.value = await api('/categorias')
}

// Ejecuta una operación mostrando su resultado o su error.
const operar = async (accion, mensaje) => {
  error.value = ''
  aviso.value = ''
  guardando.value = true
  try {
    await accion()
    await cargar()
    aviso.value = mensaje
  } catch (e) {
    error.value = e.message
  } finally {
    guardando.value = false
  }
}

const crear = () =>
  operar(async () => {
    await api('/categorias', { method: 'POST', body: { ...nueva } })
    nueva.nombre = ''
  }, 'Categoría creada.')

const editar = (c) => {
  porEliminar.value = null
  Object.assign(edicion, { id: c.id, nombre: c.nombre, color: c.color })
}

const actualizar = () =>
  operar(async () => {
    await api(`/categorias/${edicion.id}`, { method: 'PUT', body: { nombre: edicion.nombre, color: edicion.color } })
    edicion.id = null
  }, 'Categoría actualizada.')

const eliminar = (c) =>
  operar(async () => {
    porEliminar.value = null
    await api(`/categorias/${c.id}`, { method: 'DELETE' })
  }, 'Categoría eliminada.')

onMounted(() => cargar().catch((e) => { error.value = e.message }))
</script>
