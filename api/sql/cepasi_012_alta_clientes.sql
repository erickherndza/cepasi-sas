-- Un cliente no se repite por nombre dentro de la organización.
CREATE UNIQUE INDEX empresa_nombre ON empresa (organizacion_id, lower(nombre));

-- Llave para que otro sistema envíe clientes. Solo se guarda su huella.
CREATE TABLE clave_integracion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  huella text NOT NULL UNIQUE,
  creada_en timestamptz NOT NULL DEFAULT now(),
  revocada_en timestamptz
);
ALTER TABLE clave_integracion ENABLE ROW LEVEL SECURITY;
ALTER TABLE clave_integracion FORCE ROW LEVEL SECURITY;
CREATE POLICY por_organizacion ON clave_integracion
  USING (organizacion_id = org_actual()) WITH CHECK (organizacion_id = org_actual());
-- Para hallar la organización de quien presenta una llave: solo ve esa fila.
CREATE POLICY por_huella ON clave_integracion FOR SELECT
  USING (revocada_en IS NULL AND huella = current_setting('cepasi.huella', true));
GRANT SELECT, INSERT ON clave_integracion TO cepasi_app;
GRANT UPDATE (revocada_en) ON clave_integracion TO cepasi_app;
