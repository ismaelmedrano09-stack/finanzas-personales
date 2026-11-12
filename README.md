# Finanzas Personales

Plataforma web para la gestión de finanzas personales dirigida a jóvenes y adultos. Arquitectura cliente-servidor de tres capas:

| Capa | Tecnología | Carpeta |
|------|-----------|---------|
| Interfaz | Vue.js 3, Vite, Chart.js, jsPDF | `src/` |
| API | Node.js, Express, JWT, bcrypt | `api/` |
| Base de datos | MySQL 8 | `db/schema.sql` |

## Funcionalidades

- Registro, inicio y cierre de sesión. Contraseñas con hash bcrypt y rutas privadas con JWT.
- Ingresos y gastos con monto, fecha, concepto y categoría; edición, eliminación y consulta de meses anteriores.
- Categorías: crear, modificar y eliminar.
- Presupuesto por categoría y mes, comparado con el gasto real.
- Reportes con gráficas, histórico mensual y descarga en PDF.
- Calendario de pagos únicos o mensuales.
- Compras de supermercado con total calculado, registradas como gasto.
- Simulador de créditos (solo simulación) y noticias económicas.
- Cada usuario ve únicamente su propia información.

## Requisitos

- Node.js 20 o superior.
- Docker Desktop (para MySQL), o un servidor MySQL 8 propio.

## Puesta en marcha

1. Instalar dependencias (solo la primera vez):

```bash
npm install
npm --prefix api install
```

2. Crear `api/.env` a partir de `api/.env.example` y definir `JWT_SECRET` con una cadena larga y aleatoria.

3. Levantar la base de datos (Docker Desktop debe estar abierto):

```bash
npm run db
```

4. Arrancar la API (crea las tablas si no existen):

```bash
npm run api
```

5. En otra terminal, arrancar la interfaz:

```bash
npm run dev
```

La plataforma queda en `http://localhost:3000` y la API en `http://localhost:4000/api`.

### Un solo puerto

Con `npm run build`, la API sirve también la interfaz compilada. Basta `npm run api` y abrir `http://localhost:4000`.

### MySQL sin Docker

Crea una base y un usuario en tu servidor MySQL y ajusta `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME` en `api/.env`.

## Pruebas

- API: con la API en ejecución, `npm --prefix api test` comprueba registro, acceso, movimientos, presupuesto, calendario, compras y separación por usuario.
- Interfaz: `pruebas/recorrido-interfaz.mjs` opera la plataforma en Chrome, registra datos de prueba y guarda capturas (instrucciones al inicio del archivo).
- Evidencias generadas: `docs/evidencias/`.

## Estructura

```
api/
  server.js              arranque de Express
  src/config/db.js       conexión a MySQL y creación del esquema
  src/middlewares/auth.js verificación del JWT
  src/controllers/       lógica de cada módulo
  src/routes/index.js    rutas públicas y privadas
db/schema.sql            tablas y relaciones
docker-compose.yml       contenedor de MySQL 8
src/
  views/                 acceso, registro y panel
  components/            módulos de la plataforma
  js/                    cliente de la API, formato, PDF
  router/index.js        protección de rutas
```

## Recomendaciones con IA (opcional)

Si se define `OPENROUTER_API_KEY` en `api/.env`, el botón «Ampliar con IA» envía a OpenRouter los totales por categoría del periodo, sin nombre ni correo. Sin esa clave, las recomendaciones se generan con reglas locales.

## Android

La interfaz puede empaquetarse con Capacitor (`npm run android:build`). La app necesita alcanzar la API, por lo que requiere publicarla en un servidor.
