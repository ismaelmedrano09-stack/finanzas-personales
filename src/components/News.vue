<template>
  <section class="news-container">
    <header class="news-hero">
      <div>
        <p class="news-kicker">Panorama económico</p>
        <h2>Noticias de economía</h2>
        <span>Consulta titulares recientes para tomar mejores decisiones financieras.</span>
      </div>
      <button type="button" class="refresh-news" @click="loadNews" :disabled="loading">
        {{ loading ? 'Actualizando...' : 'Actualizar' }}
      </button>
    </header>

    <div class="news-toolbar">
      <div class="feed-selector" aria-label="Seleccionar país">
        <button type="button" @click="country = 'mx'" :class="{ active: country === 'mx' }">México</button>
        <button type="button" @click="country = 'us'" :class="{ active: country === 'us' }">EE.UU.</button>
      </div>

      <label class="news-search" data-tip="Filtra noticias por tema, fuente o palabra clave.">
        <span>Buscar</span>
        <input v-model.trim="query" type="search" placeholder="Fuente, tema o palabra clave" />
      </label>
    </div>

    <div class="news-summary">
      <article>
        <span>Fuente activa</span>
        <strong>{{ country === 'mx' ? 'México' : 'Estados Unidos' }}</strong>
      </article>
      <article>
        <span>Notas cargadas</span>
        <strong>{{ news.length }}</strong>
      </article>
      <article>
        <span>Coincidencias</span>
        <strong>{{ filteredNews.length }}</strong>
      </article>
    </div>

    <div v-if="loading" class="news-state">
      <strong>Cargando noticias...</strong>
      <span>Estamos consultando fuentes económicas recientes.</span>
    </div>

    <div v-else-if="error && !filteredNews.length" class="news-state error">
      <strong>{{ error }}</strong>
      <span>Revisa tu conexión o vuelve a intentar con el botón Actualizar.</span>
    </div>

    <div v-else-if="!filteredNews.length" class="news-state">
      <strong>No hay noticias para mostrar.</strong>
      <span>Prueba con otra búsqueda o cambia el país seleccionado.</span>
    </div>

    <div v-else class="news-list">
      <article v-for="item in filteredNews" :key="item.id" class="news-card">
        <div class="news-card-head">
          <span>{{ item.source }}</span>
          <time v-if="item.dateLabel">{{ item.dateLabel }}</time>
        </div>
        <a :href="item.link" target="_blank" rel="noopener noreferrer" class="title">
          {{ item.title }}
        </a>
        <p class="desc">{{ item.description }}</p>
        <a
          v-if="item.link !== '#'"
          :href="item.link"
          target="_blank"
          rel="noopener noreferrer"
          class="read-more"
        >
          Leer nota
        </a>
        <span v-else class="read-more muted-link">Guía local</span>
      </article>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, onMounted, watch } from 'vue'
import { api } from '../js/api'
import '../assets/styles/news.css'

const news = ref([])
const loading = ref(false)
const error = ref('')
const country = ref('mx')
const query = ref('')
const CACHE_KEY = 'finance_news_cache_v1'
const fallbackNews = [
  {
    id: 'fallback-presupuesto',
    title: 'Revisa tu presupuesto antes de contratar nuevos créditos',
    link: '#',
    description: 'Compara tu pago mensual estimado contra tus ingresos y conserva margen para ahorro, emergencias y gastos variables.',
    source: 'Guía financiera',
    dateLabel: 'Sin conexión'
  },
  {
    id: 'fallback-ahorro',
    title: 'Mantén una meta de ahorro mensual visible',
    link: '#',
    description: 'Una meta clara ayuda a detectar gastos que pueden recortarse antes de que afecten tu liquidez.',
    source: 'Guía financiera',
    dateLabel: 'Sin conexión'
  },
  {
    id: 'fallback-inflacion',
    title: 'Monitorea inflación, tasas y tipo de cambio',
    link: '#',
    description: 'Estos indicadores pueden modificar costos de crédito, precios de consumo y rendimiento de tus ahorros.',
    source: 'Guía financiera',
    dateLabel: 'Sin conexión'
  }
]

const cleanText = (value = '') => {
  const doc = new DOMParser().parseFromString(value, 'text/html')
  return (doc.body.textContent || value)
    .replace(/\s+/g, ' ')
    .trim()
}

const formatDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}

// Convierte el XML de un feed RSS en la lista de notas que muestra la interfaz.
const parseFeed = ({ source, xml }) => {
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  return Array.from(doc.querySelectorAll('item')).slice(0, 6).map((item, index) => {
    const title = cleanText(item.querySelector('title')?.textContent || 'Sin título')
    const description = cleanText(item.querySelector('description')?.textContent || 'Sin descripción disponible.')
    const rawLink = (item.querySelector('link')?.textContent || '').trim()
    const pubDate = item.querySelector('pubDate')?.textContent || item.querySelector('date')?.textContent || ''

    return {
      id: `${source}-${index}-${title}`,
      title,
      // Solo se aceptan enlaces http(s) para no abrir otros esquemas.
      link: /^https?:\/\//i.test(rawLink) ? rawLink : '#',
      description: description.length > 180 ? `${description.slice(0, 180)}...` : description,
      source,
      dateLabel: formatDate(pubDate)
    }
  })
}

const filteredNews = computed(() => {
  const term = query.value.toLowerCase()
  if (!term) return news.value

  return news.value.filter(item =>
    [item.title, item.description, item.source]
      .join(' ')
      .toLowerCase()
      .includes(term)
  )
})

const loadNews = async () => {
  loading.value = true
  error.value = ''
  news.value = []

  try {
    const feeds = await api('/noticias', { query: { pais: country.value } })
    news.value = feeds.flatMap(parseFeed)
  } catch (err) {
    console.warn('No se pudieron cargar las noticias:', err)
  }

  if (!news.value.length) {
    const cached = loadCachedNews()
    if (cached.length) {
      news.value = cached
      error.value = 'Mostrando las últimas noticias guardadas.'
    } else {
      news.value = fallbackNews
      error.value = 'No se pudieron cargar noticias en vivo.'
    }
  } else {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      country: country.value,
      items: news.value
    }))
  }

  loading.value = false
}

const loadCachedNews = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    if (cached?.country !== country.value || !Array.isArray(cached.items)) return []
    return cached.items
  } catch {
    return []
  }
}

onMounted(loadNews)
watch(country, () => {
  query.value = ''
  loadNews()
})
</script>
