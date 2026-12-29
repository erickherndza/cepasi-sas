-- Ubicación de cada sede (para llegar a ella) y registro fiscal del cliente.
-- La posición de cada equipo sigue siendo un punto sobre el plano, no GPS.
ALTER TABLE planta
  ADD COLUMN latitud numeric(9,6) CHECK (latitud BETWEEN -90 AND 90),
  ADD COLUMN longitud numeric(9,6) CHECK (longitud BETWEEN -180 AND 180),
  ADD CONSTRAINT ubicacion_completa CHECK ((latitud IS NULL) = (longitud IS NULL));
ALTER TABLE empresa ADD COLUMN rnc text;
