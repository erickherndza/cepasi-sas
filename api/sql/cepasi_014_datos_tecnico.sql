-- Datos del técnico que pide la pantalla "Nuevo técnico". Todos son opcionales.
ALTER TABLE usuario
  ADD COLUMN cedula text,
  ADD COLUMN correo text,
  ADD COLUMN telefono text,
  ADD COLUMN celular text CHECK (celular IN ('cepasi','propio')),
  ADD COLUMN imei text,
  ADD COLUMN base text,
  ADD COLUMN licencia text,
  ADD COLUMN vehiculo text,
  ADD COLUMN zonas text[] NOT NULL DEFAULT '{}';
