-- Datos ficticios para ver el sistema en local. Repetirlo no duplica nada.
BEGIN;
SET LOCAL cepasi.organizacion = '00000000-0000-4000-8000-000000000001';
INSERT INTO organizacion (id, nombre) VALUES (org_actual(), 'Organización de prueba') ON CONFLICT DO NOTHING;
INSERT INTO usuario (id, organizacion_id, ficha, nombre, rol) VALUES
 (md5('T-001')::uuid, org_actual(), 'T-001', 'Técnico de prueba', 'tecnico'),
 (md5('T-002')::uuid, org_actual(), 'T-002', 'Técnica de prueba', 'tecnico') ON CONFLICT DO NOTHING;
INSERT INTO categoria (id, organizacion_id, nombre) VALUES (md5('extintor')::uuid, org_actual(), 'Extintor') ON CONFLICT DO NOTHING;

-- Listas de cada campo. Cepasi debe validarlas.
INSERT INTO campo (organizacion_id, categoria_id, clave, etiqueta, opciones)
 SELECT org_actual(), md5('extintor')::uuid, c.clave, c.etiqueta, c.opciones::jsonb FROM (VALUES
  ('agente','Agente','["PQS ABC","PQS BC","CO₂","Agua","Espuma AFFF","Agente limpio","Acetato de potasio","Polvo clase D"]'),
  ('clases','Clases de fuego','["A","B","C","D","K"]'),
  ('uso','Categoría de uso','["Residencial o vehicular","Comercial","Industrial","Especializado"]'),
  ('tamano','Capacidad','["2.5 lb","5 lb","10 lb","20 lb","30 lb","6 L","2.5 gal","50 lb","150 lb"]'),
  ('activacion','Activación','["manual","automático"]'),
  ('montaje','Montaje','["pared","móvil","aéreo"]')) c(clave, etiqueta, opciones)
 ON CONFLICT DO NOTHING;

-- Tipos de extintor. El mantenimiento anual es un supuesto por confirmar.
INSERT INTO articulo (id, organizacion_id, categoria_id, nombre, meses_mantenimiento, datos)
 SELECT md5(a.ref)::uuid, org_actual(), md5('extintor')::uuid, a.nombre, 12,
        jsonb_build_object('agente', a.agente, 'clases', to_jsonb(string_to_array(a.clases, ',')),
          'tamano', a.tamano, 'uso', a.uso, 'montaje', a.montaje, 'activacion', a.activacion)
 FROM (VALUES
  ('abc5','PQS ABC 5 lb','PQS ABC','A,B,C','5 lb','Residencial o vehicular','pared','manual'),
  ('abc10','PQS ABC 10 lb','PQS ABC','A,B,C','10 lb','Comercial','pared','manual'),
  ('abc20','PQS ABC 20 lb','PQS ABC','A,B,C','20 lb','Industrial','pared','manual'),
  ('co5','CO₂ 5 lb','CO₂','B,C','5 lb','Comercial','pared','manual'),
  ('co10','CO₂ 10 lb','CO₂','B,C','10 lb','Comercial','pared','manual'),
  ('agua','Agua 2.5 gal','Agua','A','2.5 gal','Comercial','pared','manual'),
  ('k6','Clase K 6 L','Acetato de potasio','K','6 L','Comercial','pared','manual'),
  ('limpio','Agente limpio 10 lb','Agente limpio','B,C','10 lb','Comercial','pared','manual'),
  ('afff','Espuma AFFF 2.5 gal','Espuma AFFF','A,B','2.5 gal','Industrial','pared','manual'),
  ('movil150','PQS ABC 150 lb sobre ruedas','PQS ABC','A,B,C','150 lb','Industrial','móvil','manual'),
  ('aereo','PQS ABC 20 lb automático','PQS ABC','A,B,C','20 lb','Industrial','aéreo','automático'),
  ('d30','Polvo clase D 30 lb','Polvo clase D','D','30 lb','Especializado','pared','manual')
 ) a(ref, nombre, agente, clases, tamano, uso, montaje, activacion)
 ON CONFLICT DO NOTHING;

INSERT INTO empresa (id, organizacion_id, nombre, actividad)
 SELECT md5('c' || n)::uuid, org_actual(), 'Cliente 0' || n, actividad FROM (VALUES
  (1,'Tienda pequeña'), (2,'Restaurante con cocina comercial'), (3,'Colegio y clínica'),
  (4,'Taller y almacén de distribución'), (5,'Industria con naves y varias plantas')) v(n, actividad)
 ON CONFLICT DO NOTHING;

-- Cliente, planta, tipo de extintor y cantidad.
CREATE TEMP TABLE reparto ON COMMIT DROP AS
SELECT row_number() OVER () AS orden, * FROM (VALUES
 (1,'Tienda','abc10',6), (1,'Tienda','abc5',2), (1,'Tienda','co5',2),
 (2,'Restaurante','abc10',8), (2,'Restaurante','k6',4), (2,'Restaurante','co10',4), (2,'Restaurante','abc5',2),
 (3,'Colegio','abc10',14), (3,'Colegio','agua',6), (3,'Clínica','abc10',8), (3,'Clínica','co10',4), (3,'Clínica','limpio',4),
 (4,'Taller','abc20',18), (4,'Taller','co10',6), (4,'Taller','movil150',2), (4,'Almacén','abc20',30), (4,'Almacén','agua',8), (4,'Almacén','abc5',6),
 (5,'Nave de producción','abc20',60), (5,'Nave de producción','co10',24), (5,'Nave de producción','aereo',12),
 (5,'Nave de almacén','abc20',30), (5,'Nave de almacén','movil150',6), (5,'Planta química','afff',20),
 (5,'Planta química','movil150',4), (5,'Planta química','d30',6), (5,'Oficinas y comedor','abc10',12),
 (5,'Oficinas y comedor','limpio',6), (5,'Oficinas y comedor','k6',2)
) v(cliente, planta, ref, cantidad);

INSERT INTO planta (id, organizacion_id, empresa_id, nombre)
 SELECT DISTINCT md5(cliente || planta)::uuid, org_actual(), md5('c' || cliente)::uuid, planta FROM reparto
 ON CONFLICT DO NOTHING;

CREATE TEMP TABLE unidad ON COMMIT DROP AS
SELECT row_number() OVER (ORDER BY orden, i) AS n, cliente, planta, ref
FROM reparto, generate_series(1, cantidad) i;

INSERT INTO equipo (id, organizacion_id, articulo_id, numero)
 SELECT md5('eq' || n)::uuid, org_actual(), md5(ref)::uuid, 'EXT-' || lpad(n::text, 5, '0') FROM unidad
 ON CONFLICT DO NOTHING;
INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo)
 SELECT org_actual(), md5('eq' || n)::uuid, 'DEMO' || lpad(n::text, 4, '0') FROM unidad
 ON CONFLICT DO NOTHING;

-- La mayoría operativos; unos pocos usados, vencidos, con falla, por vencer, retirados o despachados.
INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id)
 SELECT md5('ev1-' || n)::uuid, org_actual(), md5('eq' || n)::uuid,
   CASE WHEN n % 29 = 7 THEN 'despacho' ELSE 'instalacion' END,
   now() - CASE WHEN n % 29 = 3 THEN interval '14 months' WHEN n % 29 = 5 THEN interval '350 days'
                ELSE make_interval(days => 40 + (n % 9)::int * 30) END,
   md5('T-00' || (1 + n % 2))::uuid, md5(cliente || planta)::uuid
 FROM unidad ON CONFLICT (id) DO NOTHING;
INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, nota)
 SELECT md5('ev2-' || n)::uuid, org_actual(), md5('eq' || n)::uuid,
   CASE n % 29 WHEN 2 THEN 'uso' WHEN 4 THEN 'falla' ELSE 'retiro' END,
   now() - make_interval(hours => (n % 40)::int + 1), md5('T-00' || (1 + n % 2))::uuid,
   md5(cliente || planta)::uuid, CASE WHEN n % 29 = 4 THEN 'Sin presión' END
 FROM unidad WHERE n % 29 IN (2, 4, 6) ON CONFLICT (id) DO NOTHING;

INSERT INTO reporte (organizacion_id, equipo_id, origen, mensaje, mensaje_id)
 VALUES (org_actual(), md5('eq1')::uuid, 'correo', 'El sello está roto.', 'demo-1')
 ON CONFLICT (organizacion_id, mensaje_id) DO NOTHING;
SELECT revisar_vencimientos((now() AT TIME ZONE 'America/Santo_Domingo')::date);
COMMIT;
