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
  ('montaje','Montaje','["pared","móvil","aéreo"]'),
  ('marca','Marca','["Marca demo A","Marca demo B","Marca demo C"]')) c(clave, etiqueta, opciones)
 ON CONFLICT DO NOTHING;

-- Tipos de extintor. El mantenimiento anual es un supuesto por confirmar.
INSERT INTO articulo (id, organizacion_id, categoria_id, nombre, meses_mantenimiento, datos)
 SELECT md5(a.ref)::uuid, org_actual(), md5('extintor')::uuid, a.nombre, 12,
        jsonb_build_object('agente', a.agente, 'clases', to_jsonb(string_to_array(a.clases, ',')),
          'tamano', a.tamano, 'uso', a.uso,
          'marca', 'Marca demo ' || (array['A','B','C'])[1 + length(a.ref) % 3], 'montaje', a.montaje, 'activacion', a.activacion)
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

UPDATE empresa SET
  direccion = 'Calle de Ejemplo ' || right(nombre, 1) || ', Santo Domingo, República Dominicana',
  telefono = '809-555-010' || right(nombre, 1), correo = 'info@cliente0' || right(nombre, 1) || '.ejemplo.com',
  logo_ruta = '/demo/logo-cliente-' || right(nombre, 1) || '.svg'
 WHERE organizacion_id = org_actual();

UPDATE empresa SET rnc = '000-0000' || right(nombre, 1) || '-0' WHERE organizacion_id = org_actual();

-- Organigrama ficticio: cliente, orden, clave, superior, cargo, nombre, es el enlace.
INSERT INTO contacto (id, organizacion_id, empresa_id, superior_id, nombre, cargo, correo, telefono, enlace, orden)
 SELECT md5('p' || c || clave)::uuid, org_actual(), md5('c' || c)::uuid, md5('p' || c || jefe)::uuid,
        nombre, cargo, clave || '@cliente0' || c || '.ejemplo.com', '809-555-0' || (100 + c * 10 + orden), enlace, orden
 FROM (VALUES
  (1,1,'dueno',NULL,'Propietaria','Ana Ejemplo',false), (1,2,'tienda','dueno','Encargado de tienda','Luis Prueba',true),
  (1,3,'secretaria','tienda','Secretaria','Marta Demo',false),
  (2,1,'general',NULL,'Director general','Pedro Ejemplo',false), (2,2,'admin','general','Gerente administrativa','Rosa Prueba',true),
  (2,3,'chef','general','Jefe de cocina','Juan Demo',false), (2,4,'secretaria','admin','Secretaria','Elena Ficticia',false),
  (3,1,'general',NULL,'Directora general','Carmen Ejemplo',false), (3,2,'rrhh','general','Gerente de RR. HH.','Diego Prueba',true),
  (3,3,'academica','general','Directora académica','Laura Demo',false), (3,4,'clinica','general','Director médico','Mario Ficticio',false),
  (3,5,'secretaria','rrhh','Secretaria','Sara Modelo',false),
  (4,1,'general',NULL,'Gerente general','Rafael Ejemplo',false), (4,2,'operaciones','general','Gerente de operaciones','Nora Prueba',false),
  (4,3,'rrhh','general','Gerente de RR. HH.','Iván Demo',false), (4,4,'mantenimiento','operaciones','Encargado de mantenimiento','Hugo Ficticio',true),
  (4,5,'secretaria','general','Secretaria','Paula Modelo',false),
  (5,1,'ceo',NULL,'CEO','Alberto Ejemplo',false), (5,2,'rrhh','ceo','Gerente de RR. HH.','Beatriz Prueba',false),
  (5,3,'planta','ceo','Gerente de planta','Carlos Demo',false), (5,4,'finanzas','ceo','Gerente de finanzas','Daniela Ficticia',false),
  (5,5,'mantenimiento','planta','Gerente de mantenimiento','Esteban Modelo',true), (5,6,'produccion','planta','Gerente de producción','Fabiola Muestra',false),
  (5,7,'seguridad','mantenimiento','Supervisor de seguridad','Gabriel Ensayo',false), (5,8,'secretaria','ceo','Secretaria de dirección','Helena Supuesta',false)
 ) v(c, orden, clave, jefe, cargo, nombre, enlace)
 ORDER BY c, orden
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

INSERT INTO plano (id, organizacion_id, planta_id, nombre, ruta)
 VALUES (md5('plano-nave')::uuid, org_actual(), md5('5Nave de producción')::uuid, 'Nave de producción', '/demo/nave-produccion.svg')
 ON CONFLICT DO NOTHING;

-- Posición de cada equipo de la nave: tipo, orden dentro del tipo, x e y en porcentaje.
CREATE TEMP TABLE puesto (ref text, i int, x numeric, y numeric) ON COMMIT DROP;
INSERT INTO puesto VALUES
 ('abc20',1,6.33,7),
 ('abc20',2,10.67,7),
 ('abc20',3,20.0,7),
 ('abc20',4,25.0,7),
 ('abc20',5,40.67,7),
 ('abc20',6,46.33,7),
 ('abc20',7,40.67,19),
 ('abc20',8,58.5,7),
 ('abc20',9,58.5,19),
 ('abc20',10,69.5,7),
 ('abc20',11,76.2,7),
 ('abc20',12,88.25,7),
 ('abc20',13,91.5,7),
 ('abc20',14,94.75,7),
 ('abc20',15,6.5,32),
 ('abc20',16,11.0,32),
 ('abc20',17,15.5,32),
 ('abc20',18,6.5,54),
 ('abc20',19,11.0,54),
 ('abc20',20,15.5,54),
 ('abc20',21,24.0,32),
 ('abc20',22,28.0,32),
 ('abc20',23,32.0,32),
 ('abc20',24,25.33,54),
 ('abc20',25,40.5,32),
 ('abc20',26,45.0,32),
 ('abc20',27,49.5,32),
 ('abc20',28,40.5,54),
 ('abc20',29,57.0,32),
 ('abc20',30,60.0,32),
 ('abc20',31,63.0,32),
 ('abc20',32,66.0,32),
 ('abc20',33,69.0,32),
 ('abc20',34,74.8,32),
 ('abc20',35,77.6,32),
 ('abc20',36,80.4,32),
 ('abc20',37,88.4,32),
 ('abc20',38,90.8,32),
 ('abc20',39,93.2,32),
 ('abc20',40,6.86,67),
 ('abc20',41,11.71,67),
 ('abc20',42,16.57,67),
 ('abc20',43,21.43,67),
 ('abc20',44,26.29,67),
 ('abc20',45,31.14,67),
 ('abc20',46,7.67,93),
 ('abc20',47,13.33,93),
 ('abc20',48,41.0,67),
 ('abc20',49,46.0,67),
 ('abc20',50,55.0,67),
 ('abc20',51,59.0,67),
 ('abc20',52,57.0,93),
 ('abc20',53,68.25,67),
 ('abc20',54,73.5,67),
 ('abc20',55,78.75,67),
 ('abc20',56,68.25,93),
 ('abc20',57,73.5,93),
 ('abc20',58,78.75,93),
 ('abc20',59,88.67,67),
 ('abc20',60,93.33,67),
 ('co10',1,8.5,19),
 ('co10',2,30.0,7),
 ('co10',3,20.0,19),
 ('co10',4,25.0,19),
 ('co10',5,30.0,19),
 ('co10',6,46.33,19),
 ('co10',7,69.5,19),
 ('co10',8,78.4,7),
 ('co10',9,80.6,7),
 ('co10',10,82.8,7),
 ('co10',11,76.75,19),
 ('co10',12,89.33,19),
 ('co10',13,93.67,19),
 ('co10',14,30.67,54),
 ('co10',15,45.0,54),
 ('co10',16,49.5,54),
 ('co10',17,57.6,54),
 ('co10',18,61.2,54),
 ('co10',19,19.0,93),
 ('co10',20,24.67,93),
 ('co10',21,30.33,93),
 ('co10',22,43.5,93),
 ('co10',23,88.67,93),
 ('co10',24,93.33,93),
 ('aereo',1,79.5,19),
 ('aereo',2,82.25,19),
 ('aereo',3,64.8,54),
 ('aereo',4,68.4,54),
 ('aereo',5,83.2,32),
 ('aereo',6,75.5,54),
 ('aereo',7,79.0,54),
 ('aereo',8,82.5,54),
 ('aereo',9,95.6,32),
 ('aereo',10,89.0,54),
 ('aereo',11,92.0,54),
 ('aereo',12,95.0,54);
CREATE TEMP TABLE ubicado ON COMMIT DROP AS
SELECT u.n, md5('plano-nave')::uuid AS plano_id, p.x, p.y
FROM (SELECT *, row_number() OVER (PARTITION BY ref ORDER BY n) AS i FROM unidad
      WHERE cliente = 5 AND planta = 'Nave de producción') u
JOIN puesto p ON p.ref = u.ref AND p.i = u.i;

INSERT INTO equipo (id, organizacion_id, articulo_id, numero)
 SELECT md5('eq' || n)::uuid, org_actual(), md5(ref)::uuid, 'EXT-' || lpad(n::text, 5, '0') FROM unidad
 ON CONFLICT DO NOTHING;
INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo)
 SELECT org_actual(), md5('eq' || n)::uuid, 'DEMO' || lpad(n::text, 4, '0') FROM unidad
 ON CONFLICT DO NOTHING;

-- La mayoría operativos; unos pocos usados, vencidos, con falla, por vencer, retirados o despachados.
-- Ubicación específica: el área del plano donde cae el punto, o una referencia genérica.
CREATE TEMP TABLE area (nombre text, x numeric, y numeric, w numeric, h numeric) ON COMMIT DROP;
INSERT INTO area VALUES
 ('Recepción',2,3,13,20), ('Oficinas',15,3,20,20), ('Comedor',35,3,17,20), ('Vestidores y baños',52,3,13,20),
 ('Enfermería',65,3,9,20), ('Cuarto eléctrico',74,3,11,20), ('Mantenimiento',85,3,13,20),
 ('Materia prima',2,28,18,30), ('Corte',20,28,16,30), ('Mecanizado',36,28,18,30), ('Soldadura',54,28,18,30),
 ('Pintura',72,28,14,30), ('Químicos',86,28,12,30), ('Ensamblaje',2,63,34,34), ('Control de calidad',36,63,15,34),
 ('Empaque',51,63,12,34), ('Producto terminado',63,63,21,34), ('Muelle de carga',84,63,14,34);

INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, plano_id, pos_x, pos_y, datos)
 SELECT md5('ev1-' || n)::uuid, org_actual(), md5('eq' || n)::uuid,
   CASE WHEN n % 29 = 7 THEN 'despacho' ELSE 'instalacion' END,
   now() - CASE WHEN n % 29 = 3 THEN interval '14 months' WHEN n % 29 = 5 THEN interval '350 days'
                ELSE make_interval(days => 40 + (n % 9)::int * 30) END,
   md5('T-00' || (1 + n % 2))::uuid, md5(cliente || planta)::uuid, plano_id, x, y,
   jsonb_build_object('ubicacion', coalesce(
     (SELECT a.nombre FROM area a WHERE ubicado.x BETWEEN a.x AND a.x + a.w AND ubicado.y BETWEEN a.y AND a.y + a.h),
     (array['Entrada principal','Pasillo A','Pasillo B','Salida de emergencia','Área de trabajo'])[1 + (n % 5)::int]))
 FROM unidad LEFT JOIN ubicado USING (n) ON CONFLICT (id) DO NOTHING;
INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, nota)
 SELECT md5('ev2-' || n)::uuid, org_actual(), md5('eq' || n)::uuid,
   CASE n % 29 WHEN 2 THEN 'uso' WHEN 4 THEN 'falla' ELSE 'retiro' END,
   now() - make_interval(hours => (n % 40)::int + 1), md5('T-00' || (1 + n % 2))::uuid,
   md5(cliente || planta)::uuid, CASE WHEN n % 29 = 4 THEN 'Sin presión' END
 FROM unidad WHERE n % 29 IN (2, 4, 6) ON CONFLICT (id) DO NOTHING;

-- Inspección mensual: la mayoría al día; uno de cada nueve queda pendiente.
INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id)
 SELECT md5('ev3-' || n)::uuid, org_actual(), md5('eq' || n)::uuid, 'inspeccion',
   now() - make_interval(days => (n % 20)::int), md5('T-00' || (1 + n % 2))::uuid, md5(cliente || planta)::uuid
 FROM unidad WHERE n % 9 <> 0 AND n % 29 NOT IN (2, 4, 6, 7) ON CONFLICT (id) DO NOTHING;

INSERT INTO reporte (organizacion_id, equipo_id, origen, mensaje, mensaje_id)
 VALUES (org_actual(), md5('eq1')::uuid, 'correo', 'El sello está roto.', 'demo-1')
 ON CONFLICT (organizacion_id, mensaje_id) DO NOTHING;
-- Ubicaciones de ejemplo en Santo Domingo. No pisa las que se hayan fijado a mano.
UPDATE planta p SET latitud = 18.47 + s.n * 0.004, longitud = -69.94 + s.n * 0.005
 FROM (SELECT id, row_number() OVER (ORDER BY nombre) AS n FROM planta WHERE organizacion_id = org_actual()) s
 WHERE p.id = s.id AND p.latitud IS NULL;
-- Equipos libres en el almacén, para préstamos y sustituciones.
INSERT INTO equipo (id, organizacion_id, articulo_id, numero)
 SELECT md5('stock' || n)::uuid, org_actual(), md5('abc10')::uuid, 'EXT-' || lpad((900 + n)::text, 5, '0') FROM generate_series(1, 5) n
 ON CONFLICT DO NOTHING;
INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo)
 SELECT org_actual(), md5('stock' || n)::uuid, 'DEMO09' || lpad(n::text, 2, '0') FROM generate_series(1, 5) n
 ON CONFLICT DO NOTHING;
SELECT revisar_vencimientos((now() AT TIME ZONE 'America/Santo_Domingo')::date);
COMMIT;
