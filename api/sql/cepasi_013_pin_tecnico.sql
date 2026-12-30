-- Entrada del técnico con ficha y PIN. Del PIN y de la sesión solo se guarda la huella.
ALTER TABLE usuario
  ADD COLUMN pin_hash text,
  ADD COLUMN pin_intentos int NOT NULL DEFAULT 0,
  ADD COLUMN pin_bloqueado_hasta timestamptz;

CREATE TABLE sesion_campo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  usuario_id uuid NOT NULL,
  huella text NOT NULL UNIQUE,
  creada_en timestamptz NOT NULL DEFAULT now(),
  vence_en timestamptz NOT NULL DEFAULT now() + interval '30 days',
  revocada_en timestamptz,
  FOREIGN KEY (organizacion_id, usuario_id) REFERENCES usuario (organizacion_id, id)
);
ALTER TABLE sesion_campo ENABLE ROW LEVEL SECURITY;
ALTER TABLE sesion_campo FORCE ROW LEVEL SECURITY;
CREATE POLICY por_organizacion ON sesion_campo
  USING (organizacion_id = org_actual()) WITH CHECK (organizacion_id = org_actual());
-- Para hallar la organización de quien presenta su sesión: solo ve esa fila.
CREATE POLICY por_huella ON sesion_campo FOR SELECT
  USING (revocada_en IS NULL AND vence_en > now() AND huella = current_setting('cepasi.huella', true));
GRANT SELECT, INSERT ON sesion_campo TO cepasi_app;
GRANT UPDATE (revocada_en) ON sesion_campo TO cepasi_app;
