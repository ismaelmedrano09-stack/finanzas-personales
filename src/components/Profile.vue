<template>
  <div class="profile-page">
    <section class="profile-overview">
      <div class="profile-identity">
        <div class="avatar" aria-hidden="true">{{ initials }}</div>
        <div>
          <p class="profile-kicker">Cuenta personal</p>
          <h2>{{ form.nombre || 'Perfil del usuario' }}</h2>
          <span>{{ form.correo || 'Completa tus datos para personalizar tu experiencia.' }}</span>
        </div>
      </div>

      <div class="completion-card">
        <span>Completitud del perfil</span>
        <strong>{{ completion }}%</strong>
        <div class="completion-bar"><i :style="{ width: `${completion}%` }"></i></div>
      </div>
    </section>

    <div class="profile-grid-outer">
      <section class="card profile-card">
        <header class="profile-header">
          <div>
            <p class="profile-kicker">Datos principales</p>
            <h3>Información personal</h3>
            <span>Solo el nombre es obligatorio. Los demás datos son opcionales y únicamente personalizan tus reportes.</span>
          </div>
          <p v-if="saved" class="save-badge">Cambios guardados</p>
        </header>

        <form class="form-grid" @submit.prevent="guardar">
          <div class="field" data-tip="Escribe tu nombre completo como aparecerá en el perfil.">
            <label class="label" for="profile-name">Nombre completo</label>
            <input id="profile-name" class="input" type="text" v-model.trim="form.nombre" placeholder="Tu nombre" required />
          </div>

          <div class="field" data-tip="Correo de tu cuenta.">
            <label class="label" for="profile-email">Correo</label>
            <input id="profile-email" class="input" type="email" :value="form.correo" readonly />
            <p class="hint">Es el correo con el que inicias sesión.</p>
          </div>

          <div class="field" data-tip="Selecciona tu fecha de nacimiento.">
            <label class="label" for="profile-birth">Fecha de nacimiento (opcional)</label>
            <input id="profile-birth" class="input" type="date" v-model="form.fechaNacimiento" />
          </div>

          <div class="field" data-tip="Número telefónico de 10 dígitos.">
            <label class="label" for="profile-phone">Teléfono (opcional)</label>
            <input id="profile-phone" class="input" type="tel" v-model.trim="form.telefono" placeholder="Ej. 7441234567" maxlength="10" />
          </div>

          <div class="field" data-tip="Ciudad o municipio donde vives. Este dato es opcional.">
            <label class="label" for="profile-city">Ciudad (opcional)</label>
            <input id="profile-city" class="input" type="text" v-model.trim="form.ciudad" placeholder="Ej. Acapulco, Gro." />
          </div>

          <div class="actions full">
            <button type="button" class="btn ghost" @click="restablecer">Restablecer</button>
            <button type="submit" class="btn primary">Guardar cambios</button>
          </div>
          <p v-if="error" class="profile-error">{{ error }}</p>
        </form>
      </section>

      <aside class="card summary-card">
        <div class="summary-head">
          <p class="profile-kicker">Vista rápida</p>
          <h3>Resumen</h3>
        </div>

        <ul class="summary-list">
          <li><span>Nombre</span><strong>{{ form.nombre || 'Pendiente' }}</strong></li>
          <li><span>Correo</span><strong>{{ form.correo || 'Pendiente' }}</strong></li>
          <li><span>Teléfono</span><strong>{{ form.telefono || 'Pendiente' }}</strong></li>
          <li><span>Nacimiento</span><strong>{{ form.fechaNacimiento || 'Pendiente' }}</strong></li>
          <li><span>Ciudad</span><strong>{{ form.ciudad || 'Pendiente' }}</strong></li>
        </ul>

        <div class="profile-advice">
          <strong>{{ adviceTitle }}</strong>
          <span>{{ adviceMessage }}</span>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, onMounted } from 'vue'
import '../assets/styles/profile.css'
import { api, sesion } from '../js/api'

const saved = ref(false)
const error = ref('')
let guardado = {} // último perfil confirmado por el servidor
let metaAhorro = 0 // se conserva al guardar; se edita en Presupuesto

const form = reactive({
  nombre: '',
  correo: '',
  fechaNacimiento: '',
  telefono: '',
  ciudad: ''
})

const fields = ['nombre', 'correo', 'fechaNacimiento', 'telefono', 'ciudad']

const completion = computed(() => {
  const filled = fields.filter(key => String(form[key] || '').trim()).length
  return Math.round((filled / fields.length) * 100)
})

const initials = computed(() => {
  const parts = String(form.nombre || 'Usuario').trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'U'
})

const adviceTitle = computed(() => completion.value === 100 ? 'Perfil completo' : 'Perfil básico listo')
const adviceMessage = computed(() => {
  if (completion.value === 100) return 'Tus datos acompañarán tus reportes.'
  return 'Los campos pendientes son opcionales; puedes usar la plataforma sin llenarlos.'
})

const aplicar = (perfil) => {
  guardado = {
    nombre: perfil.nombre || '',
    correo: perfil.email || '',
    fechaNacimiento: perfil.fecha_nacimiento || '',
    telefono: perfil.telefono || '',
    ciudad: perfil.ciudad || ''
  }
  metaAhorro = perfil.meta_ahorro || 0
  Object.assign(form, guardado)
}

onMounted(async () => {
  try {
    aplicar(await api('/perfil'))
  } catch (e) {
    error.value = e.message
  }
})

const guardar = async () => {
  error.value = ''
  if (form.telefono && !/^\d{10}$/.test(form.telefono)) {
    error.value = 'El teléfono debe tener 10 dígitos.'
    return
  }
  try {
    const perfil = await api('/perfil', {
      method: 'PUT',
      body: {
        nombre: form.nombre,
        telefono: form.telefono,
        ciudad: form.ciudad,
        fecha_nacimiento: form.fechaNacimiento || null,
        meta_ahorro: metaAhorro
      }
    })
    aplicar(perfil)
    sesion.actualizarUsuario({ nombre: perfil.nombre })
    saved.value = true
    window.setTimeout(() => { saved.value = false }, 2200)
  } catch (e) {
    error.value = e.message
  }
}

const restablecer = () => Object.assign(form, guardado)
</script>
