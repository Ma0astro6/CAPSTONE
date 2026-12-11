-- v66: permisos para las funciones nuevas y tipos de usuario que solo consultan.
-- Ejecutar en el SQL Editor de Supabase DESPUÉS de permisos-datos.sql y ANTES de publicar la v66.
-- El código v65 sigue funcionando con este SQL. Se puede ejecutar más de una vez.
-- No cambia datos del hotel, solo permisos. Si algo queda mal, se cancela todo.
--
-- Qué agrega:
--   1. La opción «escribir» (Puede guardar cambios). Sin ella, el tipo de usuario solo consulta:
--      la base rechaza cualquier registro, cambio o eliminación, aunque lo intente por la API.
--   2. Invitado: solo consulta Mantención general (equipos, predio, habitaciones y calendario) y la Carta Gantt.
--   3. Permisos para editar ideas, proyectos, presupuesto, proveedores, hitos y el plan anual.
--
-- Para deshacerlo: ejecutar permisos-datos.sql y después v66-revertir.sql.
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Opción «escribir» en el menú de permisos
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.opciones_menu()
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ARRAY[
    'mg','me','re','gantt','reactivas','equipos','predio',
    'habitaciones','prevencion','proveedores','bodega','escribir'
  ]
$$;
GRANT EXECUTE ON FUNCTION public.opciones_menu() TO anon, authenticated;

-- Respaldo de los permisos del Invitado, solo la primera vez, para poder deshacerlo.
CREATE TABLE IF NOT EXISTS privado.respaldo_v66 (
  rol_codigo text NOT NULL,
  opcion     text NOT NULL,
  visible    boolean,                 -- NULL: no había fila
  guardado   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (rol_codigo, opcion)
);
ALTER TABLE privado.respaldo_v66 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON privado.respaldo_v66 FROM PUBLIC, anon, authenticated;

INSERT INTO privado.respaldo_v66 (rol_codigo, opcion, visible)
SELECT 'invitado', o.opcion, p.visible
FROM unnest(public.opciones_menu()) AS o(opcion)
LEFT JOIN public.permiso_menu p ON p.rol_codigo = 'invitado' AND p.opcion = o.opcion
WHERE EXISTS (SELECT 1 FROM public.rol WHERE codigo = 'invitado')
ON CONFLICT DO NOTHING;

-- Todos los tipos pueden guardar, como hasta ahora.
INSERT INTO public.permiso_menu (rol_codigo, opcion, visible)
SELECT r.codigo, 'escribir', TRUE FROM public.rol r
ON CONFLICT (rol_codigo, opcion) DO NOTHING;

-- Invitado: solo consulta.
INSERT INTO public.permiso_menu (rol_codigo, opcion, visible)
SELECT 'invitado', o.opcion, o.opcion IN ('mg', 'equipos', 'predio', 'habitaciones', 'gantt')
FROM unnest(public.opciones_menu()) AS o(opcion)
WHERE EXISTS (SELECT 1 FROM public.rol WHERE codigo = 'invitado')
ON CONFLICT (rol_codigo, opcion) DO UPDATE SET visible = EXCLUDED.visible;

-- ---------------------------------------------------------------------
-- 2. Escribir exige el permiso del módulo y, además, poder guardar cambios
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exigir_escritura(p_opciones text[] DEFAULT '{}')
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'pg_temp'
AS $$
DECLARE
  v_rol text;
  v_token text := nullif(current_setting('request.headers', true), '')::json ->> 'x-sesion';
BEGIN
  PERFORM public.exigir_permiso(p_opciones);   -- da el error de sesión o de módulo

  SELECT u.rol INTO v_rol
  FROM privado.sesion s
  JOIN public.usuario u ON u.id = s.usuario_id
  WHERE s.token_hash = privado.hash_token(v_token);

  IF v_rol IS DISTINCT FROM 'admin' AND EXISTS (
    SELECT 1 FROM public.permiso_menu p
    WHERE p.rol_codigo = v_rol AND p.opcion = 'escribir' AND NOT p.visible
  ) THEN
    RAISE EXCEPTION 'Tu tipo de usuario solo puede consultar.' USING ERRCODE = '42501';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.exigir_escritura(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.exigir_escritura(text[]) TO anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. Reglas por tabla. Es la lista de permisos-datos.sql más lo nuevo (marcado «v66»).
--    Lo que no está en la lista queda cerrado.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE regla (tabla text, accion text, opciones text[]) ON COMMIT DROP;

INSERT INTO regla
SELECT t, 'SELECT', '{}'::text[]
FROM unnest(ARRAY[
  'zona', 'proveedor', 'trabajador', 'tipo_trabajo', 'categoria_activo', 'activo', 'activo_tv',
  'componente', 'tarea', 'cierre_tarea', 'aviso', 'insumo', 'movimiento_insumo', 'visita'
]) AS t;

INSERT INTO regla
SELECT t, 'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion']
FROM unnest(ARRAY['zona', 'trabajador', 'tipo_trabajo', 'categoria_activo']) AS t;

INSERT INTO regla VALUES
  ('proveedor',          'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion', 're', 'proveedores']),
  ('proveedor',          'UPDATE', ARRAY['re', 'proveedores']),                                 -- v66
  ('trabajador',         'UPDATE', ARRAY['prevencion']),
  ('activo',             'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas']),
  ('activo',             'UPDATE', ARRAY['mg']),
  ('activo_tv',          'INSERT', ARRAY['habitaciones']),
  ('activo_tv',          'UPDATE', ARRAY['habitaciones']),
  ('tarea',              'INSERT', ARRAY['predio', 'prevencion', 're', 'me']),                   -- v66: me
  ('tarea',              'UPDATE', ARRAY['predio', 'prevencion', 'gantt', 're', 'me']),          -- v66: re, me
  ('visita',             'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion', 'gantt']),
  ('cierre_tarea',       'INSERT', ARRAY['gantt']),
  ('movimiento_insumo',  'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion', 'bodega']),
  ('insumo',             'INSERT', ARRAY['bodega']),
  ('insumo',             'UPDATE', ARRAY['bodega']),
  ('entrega',            'SELECT', ARRAY['prevencion']),
  ('entrega',            'INSERT', ARRAY['prevencion']),
  ('entrega',            'DELETE', ARRAY['prevencion']),
  ('charla',             'SELECT', ARRAY['prevencion']),
  ('charla',             'INSERT', ARRAY['prevencion']),
  ('charla',             'DELETE', ARRAY['prevencion']),
  ('archivo_trabajador', 'SELECT', ARRAY['prevencion']),
  ('archivo_trabajador', 'INSERT', ARRAY['prevencion']),
  ('archivo_trabajador', 'DELETE', ARRAY['prevencion']),
  ('obra',               'SELECT', ARRAY['re']),
  ('obra',               'INSERT', ARRAY['re']),
  ('obra',               'UPDATE', ARRAY['re']),
  ('compra',             'SELECT', ARRAY['re']),
  ('compra',             'INSERT', ARRAY['re']),
  ('compra',             'UPDATE', ARRAY['re']),
  ('presupuesto_anual',  'SELECT', ARRAY['re']),
  ('presupuesto_anual',  'INSERT', ARRAY['re']),                                                 -- v66
  ('presupuesto_anual',  'UPDATE', ARRAY['re']),                                                 -- v66
  ('idea_mejora',        'SELECT', ARRAY['me']),
  ('idea_mejora',        'INSERT', ARRAY['me']),
  ('idea_mejora',        'UPDATE', ARRAY['me']),                                                 -- v66
  ('proyecto',           'SELECT', ARRAY['me']),
  ('proyecto',           'INSERT', ARRAY['me']),                                                 -- v66
  ('proyecto',           'UPDATE', ARRAY['me']);                                                 -- v66

-- ---------------------------------------------------------------------
-- 4. Aplicar: leer usa exigir_permiso; registrar, cambiar o quitar usa exigir_escritura
-- ---------------------------------------------------------------------
DO $$
DECLARE
  r record;
  v_leer text;
  v_escribir text;
BEGIN
  FOR r IN
    SELECT p.policyname, p.tablename FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename IN (SELECT tabla FROM regla)
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;

  FOR r IN SELECT DISTINCT tabla FROM regla LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tabla);
  END LOOP;

  FOR r IN SELECT * FROM regla LOOP
    v_leer := format('((SELECT public.exigir_permiso(%L::text[])))', r.opciones);
    v_escribir := format('((SELECT public.exigir_escritura(%L::text[])))', r.opciones);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR %s TO anon, authenticated',
                   'app_' || lower(r.accion), r.tabla, r.accion)
      || CASE r.accion
           WHEN 'SELECT' THEN ' USING ' || v_leer
           WHEN 'INSERT' THEN ' WITH CHECK ' || v_escribir
           WHEN 'UPDATE' THEN ' USING ' || v_escribir || ' WITH CHECK ' || v_escribir
           ELSE ' USING ' || v_escribir
         END;
  END LOOP;

  FOR r IN
    SELECT relname FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind = 'v' AND relname LIKE 'v\_%'
  LOOP
    EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', r.relname);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 5. Comprobación: si algo no quedó como la lista, se cancela todo
-- ---------------------------------------------------------------------
DO $$
DECLARE
  v_mal text;
BEGIN
  SELECT string_agg(c.relname, ', ') INTO v_mal
  FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
    AND c.relname <> 'usuario'
    AND (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE')
      OR has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE'));
  IF v_mal IS NOT NULL THEN
    RAISE EXCEPTION 'Estas tablas siguen abiertas: %. No se aplicó ningún cambio.', v_mal;
  END IF;

  IF (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename IN (SELECT tabla FROM regla))
     <> (SELECT count(*) FROM regla) THEN
    RAISE EXCEPTION 'Las reglas no coinciden con la lista. No se aplicó ningún cambio.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename IN (SELECT tabla FROM regla)
      AND p.cmd <> 'SELECT'
      AND coalesce(p.qual, '') || coalesce(p.with_check, '') NOT LIKE '%exigir_escritura%'
  ) THEN
    RAISE EXCEPTION 'Una regla de escritura no revisa si el usuario puede guardar. No se aplicó ningún cambio.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.rol r WHERE NOT EXISTS (
    SELECT 1 FROM public.permiso_menu p WHERE p.rol_codigo = r.codigo AND p.opcion = 'escribir')) THEN
    RAISE EXCEPTION 'Falta la opción escribir en un tipo de usuario. No se aplicó ningún cambio.';
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Resultado esperado: «Success. No rows returned». Después, todos tienen que salir y volver a entrar.
