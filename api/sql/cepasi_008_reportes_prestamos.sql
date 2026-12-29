-- Reporte desde el QR, fecha de instalación en la ficha pública y equipos de préstamo.
DROP FUNCTION ficha_publica(text);
CREATE FUNCTION ficha_publica(p_codigo text) RETURNS TABLE (
  numero text, categoria text, articulo text, datos jsonb, estado text,
  ultimo_mantenimiento date, proximo_mantenimiento date, vencido boolean, ultima_revision date, instalado date)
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
               AND NOT EXISTS (SELECT 1 FROM evento x WHERE x.equipo_id = q.id AND x.anula_id = v.id)),
           (SELECT (max(v.ocurrido_en) AT TIME ZONE 'America/Santo_Domingo')::date FROM evento v
             WHERE v.equipo_id = q.id AND v.tipo = 'instalacion'
               AND NOT EXISTS (SELECT 1 FROM evento x WHERE x.equipo_id = q.id AND x.anula_id = v.id))
    FROM equipo q
    JOIN articulo a ON a.id = q.articulo_id
    JOIN categoria c ON c.id = a.categoria_id
    WHERE q.id = v_equipo AND q.organizacion_id = v_org;
  PERFORM set_config('cepasi.organizacion', anterior, true);
END $$;
REVOKE EXECUTE ON FUNCTION ficha_publica(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ficha_publica(text) TO cepasi_app;

-- Segunda puerta sin sesión: deja un reporte por confirmar. No cambia el estado del equipo.
CREATE FUNCTION reportar_publico(p_codigo text, p_mensaje text, p_contacto text, p_mensaje_id text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  anterior text := coalesce(current_setting('cepasi.organizacion', true), '');
  v_org uuid; v_equipo uuid;
BEGIN
  PERFORM set_config('cepasi.codigo', p_codigo, true);
  SELECT t.organizacion_id, t.equipo_id INTO v_org, v_equipo
  FROM tarjeta_qr t WHERE t.codigo = p_codigo AND t.activa;
  PERFORM set_config('cepasi.codigo', '', true);
  IF v_org IS NULL THEN RETURN false; END IF;

  PERFORM set_config('cepasi.organizacion', v_org::text, true);
  -- Tope por equipo, para que nadie llene la bandeja desde una tarjeta.
  IF (SELECT count(*) FROM reporte r WHERE r.equipo_id = v_equipo AND r.estado = 'por_confirmar') < 10 THEN
    INSERT INTO reporte (organizacion_id, equipo_id, origen, mensaje, contacto, mensaje_id)
    VALUES (v_org, v_equipo, 'qr', p_mensaje, p_contacto, p_mensaje_id)
    ON CONFLICT (organizacion_id, mensaje_id) DO NOTHING;
  END IF;
  PERFORM set_config('cepasi.organizacion', anterior, true);
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION reportar_publico(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reportar_publico(text, text, text, text) TO cepasi_app;

CREATE OR REPLACE FUNCTION recalcular_equipo(p_equipo uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  e evento;
  v_estado text;
  v_ultimo date;
  v_planta uuid; v_plano uuid; v_x numeric; v_y numeric;
  v_proximo date;
  v_org uuid;
BEGIN
  -- Serializa dos envíos del mismo equipo sin chocar con las llaves foráneas.
  SELECT organizacion_id INTO v_org FROM equipo WHERE id = p_equipo FOR NO KEY UPDATE;

  FOR e IN
    SELECT * FROM evento x
    WHERE x.equipo_id = p_equipo AND x.tipo <> 'anulacion'
      AND NOT EXISTS (SELECT 1 FROM evento a WHERE a.equipo_id = p_equipo AND a.anula_id = x.id)
    ORDER BY x.ocurrido_en, x.recibido_en, x.id
  LOOP
    CONTINUE WHEN v_estado = 'de_baja';
    v_estado := CASE e.tipo
      WHEN 'despacho' THEN 'despachado'
      WHEN 'instalacion' THEN 'operativo'
      WHEN 'uso' THEN 'utilizado'
      WHEN 'falla' THEN 'con_falla'
      WHEN 'retiro' THEN 'en_servicio'
      WHEN 'baja' THEN 'de_baja'
      -- Recargado en el taller sigue en servicio hasta que se instale.
      WHEN 'recarga' THEN CASE WHEN v_estado = 'en_servicio' THEN v_estado ELSE 'operativo' END
      WHEN 'mantenimiento' THEN CASE WHEN v_estado = 'en_servicio' THEN v_estado ELSE 'operativo' END
      ELSE v_estado
    END;
    IF e.tipo IN ('instalacion','recarga','mantenimiento') THEN
      v_ultimo := (e.ocurrido_en AT TIME ZONE 'America/Santo_Domingo')::date;
    END IF;
    IF e.tipo IN ('despacho','instalacion') AND e.planta_id IS NOT NULL THEN
      v_planta := e.planta_id; v_plano := e.plano_id; v_x := e.pos_x; v_y := e.pos_y;
    END IF;
    -- Un préstamo que vuelve al almacén deja de estar en la sede del cliente.
    IF e.tipo = 'retiro' AND e.datos->>'a_almacen' = 'true' THEN
      v_planta := NULL; v_plano := NULL; v_x := NULL; v_y := NULL;
    END IF;
  END LOOP;

  SELECT (v_ultimo + make_interval(months => a.meses_mantenimiento))::date INTO v_proximo
  FROM equipo q JOIN articulo a ON a.id = q.articulo_id WHERE q.id = p_equipo;

  UPDATE equipo SET estado = v_estado, ultimo_mantenimiento = v_ultimo,
    proximo_mantenimiento = v_proximo, planta_id = v_planta, plano_id = v_plano,
    pos_x = v_x, pos_y = v_y
  WHERE id = p_equipo;

  UPDATE alerta SET cerrada_en = now()
  WHERE equipo_id = p_equipo AND cerrada_en IS NULL AND (
       (tipo = 'uso' AND v_estado IS DISTINCT FROM 'utilizado')
    OR (tipo = 'falla' AND v_estado IS DISTINCT FROM 'con_falla')
    OR (tipo IN ('por_vencer','vencido') AND (v_estado = 'de_baja' OR vence IS DISTINCT FROM v_proximo)));

  IF v_estado IN ('utilizado','con_falla') THEN
    INSERT INTO alerta (organizacion_id, equipo_id, tipo, urgente)
    VALUES (v_org, p_equipo, CASE v_estado WHEN 'utilizado' THEN 'uso' ELSE 'falla' END, true)
    ON CONFLICT (equipo_id, tipo) WHERE cerrada_en IS NULL AND tipo <> 'reporte' DO NOTHING;
  END IF;
END $$;
