import { createRouter, createWebHashHistory } from 'vue-router'
import { sesion } from '../js/api'

const Login = () => import('../views/Login.vue')
const Register = () => import('../views/Register.vue')
const Dashboard = () => import('../views/Dashboard.vue')

const routes = [
  { path: '/', redirect: '/dashboard' },
  { path: '/login', component: Login, meta: { publica: true } },
  { path: '/register', component: Register, meta: { publica: true } },
  { path: '/dashboard', component: Dashboard },
  { path: '/:resto(.*)*', redirect: '/dashboard' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// Las rutas privadas exigen una sesión vigente (token JWT sin expirar).
// La API valida además el token en cada petición.
router.beforeEach((to) => {
  const activa = sesion.activa()
  if (!to.meta.publica && !activa) return '/login'
  if (to.meta.publica && activa) return '/dashboard'
})

export default router
