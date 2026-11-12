<template>
  <div id="app" class="app-container">
    <header class="top-header">
      <div>
        <p class="eyebrow">Finanzas personales</p>
        <h1>Panel inteligente de control financiero</h1>
      </div>
      <div class="header-actions">
        <button class="theme-btn" type="button" @click="toggleTheme">
          {{ isDark ? 'Modo claro' : 'Modo oscuro' }}
        </button>
        <button class="logout-btn" type="button" @click="cerrarSesion">Cerrar sesión</button>
      </div>
    </header>

    <nav class="top-nav" aria-label="Secciones del panel">
      <button
        v-for="item in navItems"
        :key="item.id"
        type="button"
        @click="setView(item.id)"
        :class="{ active: currentView === item.id }"
        :aria-current="currentView === item.id ? 'page' : undefined"
      >
        <span class="nav-icon" aria-hidden="true">{{ item.icon }}</span>
        {{ item.label }}
      </button>
    </nav>

    <main class="main-content">
      <header class="section-heading">
        <p>{{ activeItem.kicker }}</p>
        <h2>{{ activeItem.title }}</h2>
      </header>

      <section v-if="currentView === 'inicio'"><HomeOverview @go="setView" /></section>
      <section v-if="currentView === 'movimientos'"><Movimientos /></section>
      <section v-if="currentView === 'presupuesto'"><Presupuesto /></section>
      <section v-if="currentView === 'reportes'"><Reportes /></section>
      <section v-if="currentView === 'categorias'"><Categorias /></section>
      <section v-if="currentView === 'calendario'"><Calendar /></section>
      <section v-if="currentView === 'super'"><GroceryQuick /></section>
      <section v-if="currentView === 'creditos'"><LoanCalculator /></section>
      <section v-if="currentView === 'noticias'"><News /></section>
      <section v-if="currentView === 'perfil'"><Profile /></section>
    </main>
  </div>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import '../assets/styles/header.css'

import { sesion } from '../js/api'
import HomeOverview from '../components/HomeOverview.vue'
import Movimientos from '../components/Movimientos.vue'
import Presupuesto from '../components/Presupuesto.vue'
import Reportes from '../components/Reportes.vue'
import Categorias from '../components/Categorias.vue'
import Calendar from '../components/Calendar.vue'
import GroceryQuick from '../components/GroceryQuick.vue'
import LoanCalculator from '../components/LoanCalculator.vue'
import News from '../components/News.vue'
import Profile from '../components/Profile.vue'

const router = useRouter()
const currentView = ref('inicio')
const setView = v => currentView.value = v
const isDark = ref(false)
const navItems = [
  { id: 'inicio', icon: '🏠', label: 'Inicio', kicker: 'Vista general', title: 'Resumen financiero' },
  { id: 'movimientos', icon: '💸', label: 'Movimientos', kicker: 'Ingresos y gastos', title: 'Registro de movimientos' },
  { id: 'presupuesto', icon: '📊', label: 'Presupuesto', kicker: 'Planeado contra gastado', title: 'Presupuesto por categoría' },
  { id: 'reportes', icon: '📈', label: 'Reportes', kicker: 'Resúmenes y gráficas', title: 'Reportes por periodo' },
  { id: 'categorias', icon: '🏷️', label: 'Categorías', kicker: 'Clasificación', title: 'Categorías de ingresos y gastos' },
  { id: 'calendario', icon: '📅', label: 'Calendario', kicker: 'Pagos y vencimientos', title: 'Calendario financiero' },
  { id: 'super', icon: '🛒', label: 'Súper', kicker: 'Compras de supermercado', title: 'Compras del súper' },
  { id: 'creditos', icon: '🧮', label: 'Créditos', kicker: 'Simulación de pagos', title: 'Simulador de créditos' },
  { id: 'noticias', icon: '📰', label: 'Noticias', kicker: 'Contexto económico', title: 'Noticias de economía' },
  { id: 'perfil', icon: '👤', label: 'Perfil', kicker: 'Datos personales', title: 'Tu perfil' }
]
const activeItem = computed(() => navItems.find(item => item.id === currentView.value) || navItems[0])

// Cierre de sesión: se elimina el token del navegador y se vuelve al acceso.
const cerrarSesion = () => {
  sesion.cerrar()
  router.replace('/login')
}

const applyTheme = () => {
  document.documentElement.dataset.theme = isDark.value ? 'dark' : 'light'
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

const toggleTheme = () => {
  isDark.value = !isDark.value
  applyTheme()
}

onMounted(() => {
  isDark.value = localStorage.getItem('theme') === 'dark'
  applyTheme()
})
</script>
