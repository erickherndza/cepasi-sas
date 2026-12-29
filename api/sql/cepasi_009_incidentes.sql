-- Un incidente reportado no se reescribe: la API solo puede resolverlo o asignarle el equipo.
REVOKE UPDATE ON reporte FROM cepasi_app;
GRANT UPDATE (estado, equipo_id) ON reporte TO cepasi_app;

CREATE OR REPLACE FUNCTION reportar_publico(p_codigo text, p_mensaje text, p_contacto text, p_mensaje_id text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  anterior text := coalesce(current_setting('cepasi.organizacion', true), '');
  v_org uuid; v_equipo uuid; ok boolean;
BEGIN
  PERFORM set_config('cepasi.codigo', p_codigo, true);
  SELECT t.organizacion_id, t.equipo_id INTO v_org, v_equipo
  FROM tarjeta_qr t WHERE t.codigo = p_codigo AND t.activa;
  PERFORM set_config('cepasi.codigo', '', true);
  IF v_org IS NULL THEN RETURN false; END IF;

  PERFORM set_config('cepasi.organizacion', v_org::text, true);
  -- Tope por equipo. Devuelve NULL para que quien reporta sepa que NO quedó registrado.
  IF EXISTS (SELECT 1 FROM reporte r WHERE r.mensaje_id = p_mensaje_id) THEN
    ok := true;
  ELSIF (SELECT count(*) FROM reporte r WHERE r.equipo_id = v_equipo AND r.estado = 'por_confirmar') < 10 THEN
    INSERT INTO reporte (organizacion_id, equipo_id, origen, mensaje, contacto, mensaje_id)
    VALUES (v_org, v_equipo, 'qr', p_mensaje, p_contacto, p_mensaje_id)
    ON CONFLICT (organizacion_id, mensaje_id) DO NOTHING;
    ok := true;
  END IF;
  PERFORM set_config('cepasi.organizacion', anterior, true);
  RETURN ok;
END $$;
