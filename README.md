# Cepasi: control de extintores

Base del proyecto. Este repositorio es público: nunca subir `.env`, claves ni datos reales.

```
api/   Fastify + PostgreSQL
web/   Next.js: panel y PWA del técnico
docs/  Servicios por contratar
```

## Ver todo en Docker

```
npm run arriba    # base, migraciones, API y web
npm run demo      # datos ficticios; ver http://localhost:3000/e/DEMO0001 (a 0003)
npm run pruebas   # en una base aparte
npm run logs
npm run abajo     # detiene; los datos se conservan
```

Web en http://localhost:3000 y API en http://localhost:8090/salud. Los cambios en
`api/src` y `web/src` se ven sin reconstruir. Si cambian las dependencias o hay
una migración nueva, repetir `npm run arriba`.

## Arrancar sin Docker (solo la base en Docker)

```
npm install
cp .env.example api/.env
cp web/.env.example web/.env.local
npm run bd
npm run migrar
npm run api
npm run web
```

## Qué falta

Acceso con ficha y PIN, descarga del viaje, recepción de registros, botón Reportar,
service worker e IndexedDB, panel, subida a Spaces y correo.
