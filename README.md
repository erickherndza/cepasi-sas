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

Las rutas de la API (acceso, ficha del QR, viaje y registros), el service worker y
IndexedDB, las pantallas, la subida a Spaces y la recepción de correo.
