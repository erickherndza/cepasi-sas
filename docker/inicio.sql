-- Solo para desarrollo local y CI: rol de la API, sin privilegios.
CREATE ROLE cepasi_app LOGIN PASSWORD 'solo_local' NOSUPERUSER NOBYPASSRLS;
