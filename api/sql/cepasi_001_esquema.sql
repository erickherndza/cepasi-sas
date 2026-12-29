-- Fase 1: extintores. Toda tabla lleva RLS forzada y todo cruce entre tablas
-- incluye organizacion_id, para que no pueda apuntar a otra organización.
-- La organización activa la fija la API: SET LOCAL cepasi.organizacion = '<uuid>'.

CREATE FUNCTION org_actual() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('cepasi.organizacion', true), '')::uuid $$;

CREATE TABLE organizacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  creada_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usuario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  ficha text NOT NULL,
  nombre text NOT NULL,
  rol text NOT NULL CHECK (rol IN ('administrador','tecnico')),
  firebase_uid text UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  UNIQUE (organizacion_id, id),
  UNIQUE (organizacion_id, ficha)
);

CREATE TABLE empresa (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  nombre text NOT NULL,
  contacto text,
  correo text,
  telefono text,
  UNIQUE (organizacion_id, id)
);

CREATE TABLE planta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  empresa_id uuid NOT NULL,
  nombre text NOT NULL,
  direccion text,
  UNIQUE (organizacion_id, id),
  FOREIGN KEY (organizacion_id, empresa_id) REFERENCES empresa (organizacion_id, id)
);

CREATE TABLE plano (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  planta_id uuid NOT NULL,
  nombre text NOT NULL,
  ruta text NOT NULL,
  UNIQUE (organizacion_id, planta_id, id),
  FOREIGN KEY (organizacion_id, planta_id) REFERENCES planta (organizacion_id, id)
);

CREATE TABLE categoria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  nombre text NOT NULL,
  UNIQUE (organizacion_id, id),
  UNIQUE (organizacion_id, nombre)
);

CREATE TABLE campo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  categoria_id uuid NOT NULL,
  clave text NOT NULL,
  etiqueta text NOT NULL,
  opciones jsonb NOT NULL DEFAULT '[]',
  UNIQUE (organizacion_id, categoria_id, clave),
  FOREIGN KEY (organizacion_id, categoria_id) REFERENCES categoria (organizacion_id, id)
);

CREATE TABLE articulo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  categoria_id uuid NOT NULL,
  nombre text NOT NULL,
  meses_mantenimiento int NOT NULL CHECK (meses_mantenimiento > 0),
  datos jsonb NOT NULL DEFAULT '{}',
  UNIQUE (organizacion_id, id),
  FOREIGN KEY (organizacion_id, categoria_id) REFERENCES categoria (organizacion_id, id)
);

-- Desde estado hasta pos_y lo calcula la base a partir de los eventos.
CREATE TABLE equipo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  articulo_id uuid NOT NULL,
  numero text NOT NULL CHECK (numero ~ '^EXT-[0-9]{5,}$'),
  lote text,
  datos jsonb NOT NULL DEFAULT '{}',
  estado text CHECK (estado IN ('despachado','operativo','utilizado','con_falla','en_servicio','de_baja')),
  ultimo_mantenimiento date,
  proximo_mantenimiento date,
  planta_id uuid,
  plano_id uuid,
  pos_x numeric(5,2) CHECK (pos_x BETWEEN 0 AND 100),
  pos_y numeric(5,2) CHECK (pos_y BETWEEN 0 AND 100),
  UNIQUE (organizacion_id, id),
  UNIQUE (organizacion_id, numero),
  FOREIGN KEY (organizacion_id, articulo_id) REFERENCES articulo (organizacion_id, id),
  FOREIGN KEY (organizacion_id, planta_id) REFERENCES planta (organizacion_id, id)
);

CREATE TABLE tarjeta_qr (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  equipo_id uuid NOT NULL,
  codigo text NOT NULL UNIQUE CHECK (codigo ~ '^[A-Z0-9]{8,16}$'),
  activa boolean NOT NULL DEFAULT true,
  emitida_en timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organizacion_id, equipo_id) REFERENCES equipo (organizacion_id, id)
);
CREATE UNIQUE INDEX una_tarjeta_activa ON tarjeta_qr (equipo_id) WHERE activa;

-- El id lo crea el celular. ocurrido_en es la hora real del trabajo.
CREATE TABLE evento (
  id uuid PRIMARY KEY,
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  equipo_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('despacho','instalacion','inspeccion','uso','falla',
                                     'retiro','recarga','mantenimiento','baja','anulacion')),
  ocurrido_en timestamptz NOT NULL,
  recibido_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  usuario_id uuid NOT NULL,
  planta_id uuid,
  plano_id uuid,
  pos_x numeric(5,2) CHECK (pos_x BETWEEN 0 AND 100),
  pos_y numeric(5,2) CHECK (pos_y BETWEEN 0 AND 100),
  nota text,
  datos jsonb NOT NULL DEFAULT '{}',
  anula_id uuid,
  CHECK ((tipo = 'anulacion') = (anula_id IS NOT NULL)),
  CHECK (plano_id IS NULL OR planta_id IS NOT NULL),
  UNIQUE (organizacion_id, equipo_id, id),
  FOREIGN KEY (organizacion_id, equipo_id) REFERENCES equipo (organizacion_id, id),
  FOREIGN KEY (organizacion_id, usuario_id) REFERENCES usuario (organizacion_id, id),
  FOREIGN KEY (organizacion_id, planta_id) REFERENCES planta (organizacion_id, id),
  FOREIGN KEY (organizacion_id, planta_id, plano_id) REFERENCES plano (organizacion_id, planta_id, id),
  FOREIGN KEY (organizacion_id, equipo_id, anula_id) REFERENCES evento (organizacion_id, equipo_id, id)
);
CREATE INDEX evento_por_equipo ON evento (equipo_id, ocurrido_en);

CREATE TABLE reporte (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  equipo_id uuid,
  origen text NOT NULL CHECK (origen IN ('qr','correo')),
  mensaje text NOT NULL CHECK (length(mensaje) <= 4000),
  contacto text,
  mensaje_id text,
  estado text NOT NULL DEFAULT 'por_confirmar' CHECK (estado IN ('por_confirmar','confirmado','descartado')),
  creado_en timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacion_id, id),
  UNIQUE (organizacion_id, mensaje_id),
  FOREIGN KEY (organizacion_id, equipo_id) REFERENCES equipo (organizacion_id, id)
);

CREATE TABLE alerta (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES organizacion,
  equipo_id uuid,
  reporte_id uuid,
  tipo text NOT NULL CHECK (tipo IN ('uso','falla','por_vencer','vencido','reporte')),
  urgente boolean NOT NULL DEFAULT false,
  vence date,
  creada_en timestamptz NOT NULL DEFAULT now(),
  cerrada_en timestamptz,
  FOREIGN KEY (organizacion_id, equipo_id) REFERENCES equipo (organizacion_id, id),
  FOREIGN KEY (organizacion_id, reporte_id) REFERENCES reporte (organizacion_id, id)
);
-- Una sola alerta abierta de cada tipo por equipo.
CREATE UNIQUE INDEX alerta_abierta ON alerta (equipo_id, tipo) WHERE cerrada_en IS NULL AND tipo <> 'reporte';

-- Aislamiento ---------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY por_organizacion ON %I USING (%I = org_actual()) WITH CHECK (%I = org_actual())',
      t, CASE t WHEN 'organizacion' THEN 'id' ELSE 'organizacion_id' END,
         CASE t WHEN 'organizacion' THEN 'id' ELSE 'organizacion_id' END);
  END LOOP;
END $$;

-- Permite hallar la organización de un código escaneado sin sesión: solo ve esa tarjeta.
CREATE POLICY por_codigo ON tarjeta_qr FOR SELECT
  USING (codigo = current_setting('cepasi.codigo', true));

-- Historial inmutable --------------------------------------------------------
CREATE FUNCTION historial_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'El historial no se edita ni se borra: registre un evento nuevo';
END $$;
CREATE TRIGGER evento_inmutable BEFORE UPDATE OR DELETE ON evento
  FOR EACH ROW EXECUTE FUNCTION historial_inmutable();
CREATE TRIGGER evento_sin_vaciar BEFORE TRUNCATE ON evento
  FOR EACH STATEMENT EXECUTE FUNCTION historial_inmutable();

-- Motor de eventos -----------------------------------------------------------
-- Recalcula desde cero, en orden de ocurrido_en: un registro atrasado cae en su lugar.
CREATE FUNCTION recalcular_equipo(p_equipo uuid) RETURNS void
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

CREATE FUNCTION al_registrar_evento() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.tipo = 'anulacion' AND EXISTS (SELECT 1 FROM evento WHERE id = NEW.anula_id AND tipo = 'anulacion') THEN
    RAISE EXCEPTION 'Una anulación no se anula: registre de nuevo el evento';
  END IF;
  PERFORM recalcular_equipo(NEW.equipo_id);
  RETURN NULL;
END $$;
CREATE TRIGGER evento_recalcula AFTER INSERT ON evento
  FOR EACH ROW EXECUTE FUNCTION al_registrar_evento();

-- Se ejecuta una vez al día por organización.
CREATE FUNCTION revisar_vencimientos(p_fecha date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE alerta a SET cerrada_en = now() FROM equipo q
  WHERE a.equipo_id = q.id AND a.organizacion_id = org_actual() AND a.cerrada_en IS NULL
    AND a.tipo = 'por_vencer' AND q.proximo_mantenimiento < p_fecha;

  INSERT INTO alerta (organizacion_id, equipo_id, tipo, urgente, vence)
  SELECT organizacion_id, id,
         CASE WHEN proximo_mantenimiento < p_fecha THEN 'vencido' ELSE 'por_vencer' END,
         proximo_mantenimiento < p_fecha, proximo_mantenimiento
  FROM equipo
  WHERE organizacion_id = org_actual() AND estado IS DISTINCT FROM 'de_baja'
    AND proximo_mantenimiento <= p_fecha + 30
  ON CONFLICT (equipo_id, tipo) WHERE cerrada_en IS NULL AND tipo <> 'reporte' DO NOTHING;
END $$;

-- Un reporte no cambia el estado: solo avisa para que un técnico lo confirme.
CREATE FUNCTION al_recibir_reporte() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  INSERT INTO alerta (organizacion_id, equipo_id, reporte_id, tipo)
  VALUES (NEW.organizacion_id, NEW.equipo_id, NEW.id, 'reporte');
  RETURN NULL;
END $$;
CREATE TRIGGER reporte_avisa AFTER INSERT ON reporte
  FOR EACH ROW EXECUTE FUNCTION al_recibir_reporte();

-- Única puerta sin sesión. No devuelve notas, cliente ni datos de contacto.
CREATE FUNCTION ficha_publica(p_codigo text) RETURNS TABLE (
  numero text, categoria text, articulo text, datos jsonb, estado text,
  ultimo_mantenimiento date, proximo_mantenimiento date, vencido boolean)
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
           coalesce(q.proximo_mantenimiento < (now() AT TIME ZONE 'America/Santo_Domingo')::date, false)
    FROM equipo q
    JOIN articulo a ON a.id = q.articulo_id
    JOIN categoria c ON c.id = a.categoria_id
    WHERE q.id = v_equipo AND q.organizacion_id = v_org;
  PERFORM set_config('cepasi.organizacion', anterior, true);
END $$;

-- Permisos de la API ---------------------------------------------------------
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION org_actual(), ficha_publica(text), revisar_vencimientos(date) TO cepasi_app;
GRANT USAGE ON SCHEMA public TO cepasi_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO cepasi_app;
GRANT INSERT, UPDATE ON usuario, empresa, planta, plano, categoria, campo, articulo, tarjeta_qr, reporte TO cepasi_app;
GRANT INSERT (id, organizacion_id, articulo_id, numero, lote, datos) ON equipo TO cepasi_app;
GRANT UPDATE (articulo_id, lote, datos) ON equipo TO cepasi_app;
GRANT INSERT (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id,
              plano_id, pos_x, pos_y, nota, datos, anula_id) ON evento TO cepasi_app;
GRANT UPDATE (cerrada_en) ON alerta TO cepasi_app;
