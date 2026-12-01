# Compila la interfaz sin incluir secretos en el proceso de construcción.
FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY src ./src
COPY public ./public
RUN npm run build

# bcrypt puede compilar su módulo nativo si no hay un binario precompilado.
FROM node:22-bookworm-slim AS api-deps
WORKDIR /app/api
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# Un único servicio sirve la web y /api; MySQL se ejecuta por separado.
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PORT=4000
WORKDIR /app
COPY --from=frontend --chown=node:node /app/dist ./dist
COPY --from=api-deps --chown=node:node /app/api/node_modules ./api/node_modules
COPY --chown=node:node api/package.json api/package-lock.json ./api/
COPY --chown=node:node api/server.js ./api/server.js
COPY --chown=node:node api/src ./api/src
COPY --chown=node:node db/schema.sql ./db/schema.sql
WORKDIR /app/api
USER node
EXPOSE 4000
CMD ["node", "server.js"]
