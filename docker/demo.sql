-- Datos ficticios para ver el sistema en local. Repetirlo no duplica nada.
BEGIN;
SET LOCAL cepasi.organizacion = '00000000-0000-4000-8000-000000000001';
INSERT INTO organizacion (id, nombre) VALUES (current_setting('cepasi.organizacion')::uuid, 'Organización de prueba') ON CONFLICT DO NOTHING;
INSERT INTO usuario (id, organizacion_id, ficha, nombre, rol) VALUES
 ('00000000-0000-4000-8000-000000000002', org_actual(), 'T-001', 'Técnico de prueba', 'tecnico') ON CONFLICT DO NOTHING;
INSERT INTO empresa (id, organizacion_id, nombre) VALUES ('00000000-0000-4000-8000-000000000003', org_actual(), 'Cliente ficticio') ON CONFLICT DO NOTHING;
INSERT INTO planta (id, organizacion_id, empresa_id, nombre) VALUES
 ('00000000-0000-4000-8000-000000000004', org_actual(), '00000000-0000-4000-8000-000000000003', 'Planta ficticia') ON CONFLICT DO NOTHING;
INSERT INTO categoria (id, organizacion_id, nombre) VALUES ('00000000-0000-4000-8000-000000000005', org_actual(), 'Extintor') ON CONFLICT DO NOTHING;
INSERT INTO articulo (id, organizacion_id, categoria_id, nombre, meses_mantenimiento, datos) VALUES
 ('00000000-0000-4000-8000-000000000006', org_actual(), '00000000-0000-4000-8000-000000000005', 'PQS 10 lb', 12,
  '{"agente":"PQS","tamano":"10 lb","activacion":"manual","montaje":"pared","uso":"industrial"}') ON CONFLICT DO NOTHING;
INSERT INTO equipo (id, organizacion_id, articulo_id, numero)
 SELECT ('00000000-0000-4000-8000-00000000010' || n)::uuid, org_actual(), '00000000-0000-4000-8000-000000000006', 'EXT-0000' || n
 FROM generate_series(1,3) n ON CONFLICT DO NOTHING;
INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo)
 SELECT org_actual(), ('00000000-0000-4000-8000-00000000010' || n)::uuid, 'DEMO000' || n
 FROM generate_series(1,3) n ON CONFLICT DO NOTHING;
-- 1: al día. 2: usado. 3: vencido.
INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id)
 SELECT ('00000000-0000-4000-8000-000000000' || v.id)::uuid, org_actual(),
        ('00000000-0000-4000-8000-00000000010' || v.equipo)::uuid, v.tipo, now() - v.hace::interval,
        '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000004'
 FROM (VALUES ('201',1,'instalacion','2 months'), ('202',2,'instalacion','5 months'),
              ('203',2,'uso','1 day'), ('204',3,'instalacion','14 months')) v(id, equipo, tipo, hace)
 ON CONFLICT (id) DO NOTHING;
INSERT INTO usuario (id, organizacion_id, ficha, nombre, rol) VALUES
 ('00000000-0000-4000-8000-000000000007', org_actual(), 'T-002', 'Técnica de prueba', 'tecnico') ON CONFLICT DO NOTHING;
INSERT INTO equipo (id, organizacion_id, articulo_id, numero)
 SELECT ('00000000-0000-4000-8000-00000000010' || n)::uuid, org_actual(), '00000000-0000-4000-8000-000000000006', 'EXT-0000' || n
 FROM generate_series(4,8) n ON CONFLICT DO NOTHING;
INSERT INTO tarjeta_qr (organizacion_id, equipo_id, codigo)
 SELECT org_actual(), ('00000000-0000-4000-8000-00000000010' || n)::uuid, 'DEMO000' || n
 FROM generate_series(4,8) n ON CONFLICT DO NOTHING;
-- 4: con falla. 5: por vencer. 6: en servicio. 7: despachado. 8: recién recargado.
INSERT INTO evento (id, organizacion_id, equipo_id, tipo, ocurrido_en, usuario_id, planta_id, nota)
 SELECT ('00000000-0000-4000-8000-000000000' || v.id)::uuid, org_actual(),
        ('00000000-0000-4000-8000-00000000010' || v.equipo)::uuid, v.tipo, now() - v.hace::interval,
        ('00000000-0000-4000-8000-00000000000' || v.tecnico)::uuid, '00000000-0000-4000-8000-000000000004', v.nota
 FROM (VALUES ('205',4,'instalacion','3 months',2,NULL), ('206',4,'falla','3 hours',7,'Sin presión'),
              ('207',5,'instalacion','350 days',2,NULL), ('208',6,'instalacion','8 months',7,NULL),
              ('209',6,'retiro','2 days',7,NULL), ('210',7,'despacho','4 days',2,NULL),
              ('211',8,'instalacion','1 year',2,NULL), ('212',8,'recarga','5 hours',2,NULL))
      v(id, equipo, tipo, hace, tecnico, nota)
 ON CONFLICT (id) DO NOTHING;
INSERT INTO reporte (organizacion_id, equipo_id, origen, mensaje, mensaje_id) VALUES
 (org_actual(), '00000000-0000-4000-8000-000000000101', 'correo', 'El sello está roto.', 'demo-1')
 ON CONFLICT (organizacion_id, mensaje_id) DO NOTHING;
SELECT revisar_vencimientos((now() AT TIME ZONE 'America/Santo_Domingo')::date);
COMMIT;
