# Cepasi: control de extintores

Base del proyecto. Este repositorio es público: nunca subir `.env`, claves ni datos reales.

```
api/   Fastify + PostgreSQL
web/   Next.js: panel y PWA del técnico
docs/  Servicios por contratar
```

## Arrancar en local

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
