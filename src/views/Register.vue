<template>
  <div class="login-container">
    <div class="login-left">
      <h1>Crear cuenta</h1>
      <p>Únete y gestiona tus finanzas fácilmente</p>
    </div>

    <div class="login-right">
      <div class="login-box">
        <h2>Registro</h2>
        <form @submit.prevent="register">
          <label class="auth-field">
            Nombre
            <input v-model.trim="nombre" type="text" autocomplete="name" placeholder="Tu nombre" required />
          </label>
          <label class="auth-field">
            Correo electrónico
            <input v-model.trim="email" type="email" autocomplete="email" placeholder="tu@correo.com" required />
          </label>
          <label class="auth-field">
            Contraseña
            <input v-model="password" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" minlength="8" required />
          </label>
          <label class="auth-field">
            Confirmar contraseña
            <input v-model="confirm" type="password" autocomplete="new-password" placeholder="Repite la contraseña" required />
          </label>
          <button type="submit" :disabled="loading">{{ loading ? 'Creando cuenta...' : 'Crear cuenta' }}</button>
        </form>

        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <p class="form-hint">Solo pedimos nombre, correo y contraseña. Tu contraseña se guarda cifrada.</p>
        <p>¿Ya tienes cuenta?
          <RouterLink class="auth-link" to="/login">Inicia sesión</RouterLink>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import '../assets/styles/login.css'
import { api, sesion } from '../js/api'

const router = useRouter()
const nombre = ref('')
const email = ref('')
const password = ref('')
const confirm = ref('')
const error = ref('')
const loading = ref(false)

const register = async () => {
  error.value = ''
  if (password.value !== confirm.value) {
    error.value = 'Las contraseñas no coinciden.'
    return
  }
  loading.value = true
  try {
    // El registro devuelve el token: la cuenta queda con sesión iniciada.
    sesion.guardar(
      await api('/auth/registro', {
        method: 'POST',
        body: { nombre: nombre.value, email: email.value, password: password.value }
      })
    )
    router.push('/dashboard')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>
