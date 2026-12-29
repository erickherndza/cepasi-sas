-- Perfil del cliente y su organigrama.
ALTER TABLE empresa ADD COLUMN direccion text, ADD COLUMN logo_ruta text;

CREATE TABLE contacto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  empresa_id uuid NOT NULL,
  superior_id uuid CHECK (superior_id <> id),
  nombre text NOT NULL,
  cargo text NOT NULL,
  correo text,
  telefono text,
  enlace boolean NOT NULL DEFAULT false,
  activo boolean NOT NULL DEFAULT true,
  orden int NOT NULL DEFAULT 0,
  UNIQUE (organizacion_id, empresa_id, id),
  FOREIGN KEY (organizacion_id, empresa_id) REFERENCES empresa (organizacion_id, id),
  FOREIGN KEY (organizacion_id, empresa_id, superior_id) REFERENCES contacto (organizacion_id, empresa_id, id)
);
-- Una sola persona de enlace con Cepasi por empresa.
CREATE UNIQUE INDEX un_enlace ON contacto (empresa_id) WHERE enlace AND activo;

ALTER TABLE contacto ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacto FORCE ROW LEVEL SECURITY;
CREATE POLICY por_organizacion ON contacto
  USING (organizacion_id = org_actual()) WITH CHECK (organizacion_id = org_actual());
GRANT SELECT, INSERT, UPDATE ON contacto TO cepasi_app;
