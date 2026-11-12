<template>
  <div class="login-container">
    <div class="login-left">
      <h1>Bienvenido</h1>
      <p>Tu asistente de Finanzas Personales</p>
    </div>

    <div class="login-right">
      <div class="login-box">
        <h2>Iniciar sesión</h2>
        <form @submit.prevent="login">
          <label class="auth-field">
            Correo electrónico
            <input v-model.trim="email" type="email" autocomplete="email" placeholder="tu@correo.com" required />
          </label>
          <label class="auth-field">
            Contraseña
            <input v-model="password" type="password" autocomplete="current-password" placeholder="Tu contraseña" required />
          </label>
          <button type="submit" :disabled="loading">{{ loading ? 'Entrando...' : 'Entrar' }}</button>
        </form>
        <p v-if="error" class="form-error" role="alert">{{ error }}</p>
        <p>¿No tienes cuenta?
          <RouterLink class="auth-link" to="/register">Regístrate</RouterLink>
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
const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

const login = async () => {
  error.value = ''
  loading.value = true
  try {
    sesion.guardar(await api('/auth/login', { method: 'POST', body: { email: email.value, password: password.value } }))
    router.push('/dashboard')
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>
