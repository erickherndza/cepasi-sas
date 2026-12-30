-- Foto pequeña del técnico (JPEG reducido en el navegador). Provisional: cuando haya Spaces, aquí irá solo la ruta.
ALTER TABLE usuario ADD COLUMN foto text CHECK (length(foto) <= 200000);
