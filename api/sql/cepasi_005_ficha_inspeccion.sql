-- La ficha pública muestra también la última inspección mensual. Solo la fecha: ni técnico ni notas.
DROP FUNCTION ficha_publica(text);
CREATE FUNCTION ficha_publica(p_codigo text) RETURNS TABLE (
  numero text, categoria text, articulo text, datos jsonb, estado text,
  ultimo_mantenimiento date, proximo_mantenimiento date, vencido boolean, ultima_revision date)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
#variable_conflict use_column
DECLARE
  anterior text := coalesce(current_setting('cepasi.organizacion', true), '');
  v_org uuid; v_equipo uuid;
BEGIN
  PERFORM set_config('cepasi.codigo', p_codigo, true);
  SELECT t.organizacion_id, t.equipo_id INTO v_org, v_equipo
  FROM tarjeta_qr t WHERE t.codigo = p_codigo AND t.activa;
  PERFORM set_config('cepasi.codigo', '', true);
  IF v_org IS NULL THEN RETURN; END IF;

  PERFORM set_config('cepasi.organizacion', v_org::text, true);
  RETURN QUERY
    SELECT q.numero, c.nombre, a.nombre, a.datos, q.estado,
           q.ultimo_mantenimiento, q.proximo_mantenimiento,
           coalesce(q.proximo_mantenimiento < (now() AT TIME ZONE 'America/Santo_Domingo')::date, false),
           (SELECT (max(v.ocurrido_en) AT TIME ZONE 'America/Santo_Domingo')::date FROM evento v
             WHERE v.equipo_id = q.id AND v.tipo IN ('inspeccion','instalacion','recarga','mantenimiento')
               AND NOT EXISTS (SELECT 1 FROM evento x WHERE x.equipo_id = q.id AND x.anula_id = v.id))
    FROM equipo q
    JOIN articulo a ON a.id = q.articulo_id
    JOIN categoria c ON c.id = a.categoria_id
    WHERE q.id = v_equipo AND q.organizacion_id = v_org;
  PERFORM set_config('cepasi.organizacion', anterior, true);
END $$;
REVOKE EXECUTE ON FUNCTION ficha_publica(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ficha_publica(text) TO cepasi_app;
