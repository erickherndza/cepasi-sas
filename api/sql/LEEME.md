Aquí van las migraciones, numeradas: `cepasi_001_esquema.sql`, `cepasi_002_...sql`.
No se edita una ya aplicada. Cada archivo corre dentro de una transacción,
así que no debe traer su propio `BEGIN` ni `COMMIT`.
El rol `cepasi_app` se crea fuera de las migraciones (en local, `docker/inicio.sql`).
