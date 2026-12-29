-- Nota de oficina sobre una tarjeta (dónde va pegada, por qué se cambió). No sale en la ficha pública.
ALTER TABLE tarjeta_qr ADD COLUMN nota text CHECK (length(nota) <= 500);
