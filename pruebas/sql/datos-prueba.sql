INSERT INTO usuario (nombre, correo, login, clave_hash, rol) VALUES
 ('A','a@x.test','adm',extensions.crypt('x123456',extensions.gen_salt('bf')),'admin'),
 ('M','m@x.test','man',extensions.crypt('x123456',extensions.gen_salt('bf')),'mantencion'),
 ('I','i@x.test','inv',extensions.crypt('x123456',extensions.gen_salt('bf')),'invitado'),
 ('E','e@x.test','ext',extensions.crypt('x123456',extensions.gen_salt('bf')),'extra'),
 ('P','p@x.test','pre',extensions.crypt('x123456',extensions.gen_salt('bf')),'prevencion');
CREATE SCHEMA IF NOT EXISTS prueba; CREATE TABLE IF NOT EXISTS prueba.tok (login text PRIMARY KEY, token text);
INSERT INTO prueba.tok SELECT l, (public.login_usuario(l,'x123456')::json ->> 'token') FROM unnest(ARRAY['adm','man','inv','ext','pre']) l;
INSERT INTO trabajador (nombre) VALUES ('T1'); INSERT INTO proveedor (nombre) VALUES ('Prov1');
INSERT INTO idea_mejora (titulo, area, proponente) VALUES ('Idea 1','obras','X');
INSERT INTO categoria_activo (codigo, nombre, grupo, orden) VALUES ('maquina','Máquinas','Equipos',1) ON CONFLICT DO NOTHING;
INSERT INTO tipo_trabajo (nombre) VALUES ('Revisión') ON CONFLICT DO NOTHING;
INSERT INTO activo (categoria_id, nombre, codigo) SELECT id, 'Caldera', 'mg:maquinas:0' FROM categoria_activo WHERE codigo='maquina';
INSERT INTO visita (fecha, activo_id, tipo_trabajo_id, trabajador_id, detalle, usuario_id) SELECT current_date, (SELECT min(id) FROM activo), (SELECT min(id) FROM tipo_trabajo), 1, 'base', 1;
INSERT INTO entrega (trabajador_id, clase, item, fecha, cantidad) VALUES (1,'epp','Casco',current_date,1);
INSERT INTO zona (codigo, nombre, tipo) VALUES ('101','Habitación 101','habitacion') ON CONFLICT DO NOTHING;
INSERT INTO obra (zona_id, nombre, tipo) SELECT min(id), 'Obra', 'pintura' FROM zona;
INSERT INTO tarea (pilar, tipo, nombre, obra_id, fecha_inicio, fecha_fin) SELECT 'RE','hito_obra','Hito', min(id), current_date, current_date FROM obra;
