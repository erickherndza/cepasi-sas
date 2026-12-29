-- Un incidente reportado es urgente: sale arriba hasta que un técnico lo confirme o descarte.
CREATE OR REPLACE FUNCTION al_recibir_reporte() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  INSERT INTO alerta (organizacion_id, equipo_id, reporte_id, tipo, urgente)
  VALUES (NEW.organizacion_id, NEW.equipo_id, NEW.id, 'reporte', true);
  RETURN NULL;
END $$;

-- El dueño también está sujeto al aislamiento: se suspende solo para corregir las ya abiertas.
ALTER TABLE alerta NO FORCE ROW LEVEL SECURITY;
UPDATE alerta SET urgente = true WHERE tipo = 'reporte' AND cerrada_en IS NULL;
ALTER TABLE alerta FORCE ROW LEVEL SECURITY;
