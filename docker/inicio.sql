-- Solo para desarrollo local y CI. Ninguno es superusuario, igual que en un servidor gestionado.
CREATE ROLE cepasi_dueno LOGIN PASSWORD 'solo_local' NOSUPERUSER NOBYPASSRLS;
-- Rol de la API: no es dueño de nada.
CREATE ROLE cepasi_app LOGIN PASSWORD 'solo_local' NOSUPERUSER NOBYPASSRLS;
ALTER DATABASE cepasi OWNER TO cepasi_dueno;
-- Base aparte para las pruebas: el historial no se puede borrar.
CREATE DATABASE cepasi_pruebas OWNER cepasi_dueno;
