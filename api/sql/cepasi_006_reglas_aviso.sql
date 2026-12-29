-- Qué se avisa por correo y a quién. Una fila por organización. Todavía no hay envío.
CREATE TABLE regla_aviso (
  organizacion_id uuid PRIMARY KEY REFERENCES organizacion,
  eventos text[] NOT NULL CHECK (eventos <@ ARRAY['uso','falla','por_vencer','vencido','inspeccion','reporte']),
  correos_cepasi text[] NOT NULL DEFAULT '{}' CHECK (cardinality(correos_cepasi) <= 5),
  al_enlace boolean NOT NULL DEFAULT false
);
ALTER TABLE regla_aviso ENABLE ROW LEVEL SECURITY;
ALTER TABLE regla_aviso FORCE ROW LEVEL SECURITY;
CREATE POLICY por_organizacion ON regla_aviso
  USING (organizacion_id = org_actual()) WITH CHECK (organizacion_id = org_actual());
GRANT SELECT, INSERT, UPDATE ON regla_aviso TO cepasi_app;
