-- Permisos por rol en las tablas de trabajo, comprobados en la base.
-- Ejecutar AL FINAL: después de seguridad-admin.sql, visita-stock.sql y de publicar
-- y comprobar el código nuevo. Con el código anterior, la aplicación deja de leer datos.
-- Después de ejecutarlo, todos tienen que salir y volver a entrar.
--
-- Guarda los permisos anteriores en privado.respaldo_permisos. Para volver a ellos:
-- permisos-datos-revertir.sql. Se puede ejecutar más de una vez. No cambia datos.
-- Si algo queda mal, se cancela todo.
--
-- Límites: los permisos son por tabla, no por ficha. Quien puede registrar visitas en un
-- módulo también podría hacerlo en otro si llama directamente a la API. No cambia los
-- archivos guardados en Storage (bucket trabajadores).
BEGIN;

DO $$
BEGIN
  IF to_regclass('privado.sesion') IS NULL THEN
    RAISE EXCEPTION 'Falta ejecutar seguridad-admin.sql. No se aplicó ningún cambio.';
  END IF;
  IF to_regprocedure('public.registrar_visita(jsonb, integer, numeric, text)') IS NULL THEN
    RAISE EXCEPTION 'Falta ejecutar visita-stock.sql. No se aplicó ningún cambio.';
  END IF;
  IF current_setting('server_version_num')::int < 150000 THEN
    RAISE EXCEPTION 'Se necesita PostgreSQL 15 o posterior. No se aplicó ningún cambio.';
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 1. Quién llama y qué puede hacer
--    El navegador envía el código de sesión en el encabezado x-sesion.
--    Si no alcanza, la función da un error: una lista vacía parecería una base
--    sin datos y un cambio rechazado parecería guardado.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.exigir_permiso(p_opciones text[] DEFAULT '{}')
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
  SELECT u.rol INTO v_rol
  FROM privado.sesion s
  JOIN public.usuario u ON u.id = s.usuario_id
  WHERE s.token_hash = privado.hash_token(v_token)
    AND s.vence_en > now()
    AND u.activo;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tu sesión venció. Sal y vuelve a entrar.' USING ERRCODE = '42501';
  END IF;
  IF v_rol = 'admin' OR cardinality(p_opciones) = 0 THEN
    RETURN true;
  END IF;

  -- Igual que el menú: una opción sin fila es visible, y su módulo principal también debe serlo.
  IF EXISTS (
    SELECT 1
    FROM unnest(p_opciones) AS o(opcion)
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.permiso_menu p
      WHERE p.rol_codigo = v_rol
        AND NOT p.visible
        AND p.opcion IN (o.opcion, CASE
          WHEN o.opcion IN ('reactivas', 'equipos', 'predio', 'habitaciones') THEN 'mg'
          WHEN o.opcion IN ('proveedores', 'bodega') THEN 're'
          ELSE o.opcion
        END)
    )
  ) THEN
    RETURN true;
  END IF;
  RAISE EXCEPTION 'No tienes permiso para hacer esto.' USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION public.exigir_permiso(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.exigir_permiso(text[]) TO anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Qué se permite. Lo que no está en la lista queda cerrado.
--    Una lista vacía significa: cualquier cuenta con la sesión vigente.
--    Nadie puede editar ni borrar visitas, cierres ni movimientos de stock.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE regla (tabla text, accion text, opciones text[]) ON COMMIT DROP;

INSERT INTO regla
SELECT t, 'SELECT', '{}'::text[]
FROM unnest(ARRAY[
  'zona', 'proveedor', 'trabajador', 'tipo_trabajo', 'categoria_activo', 'activo', 'activo_tv',
  'componente', 'tarea', 'cierre_tarea', 'aviso', 'insumo', 'movimiento_insumo', 'visita'
]) AS t;

-- Catálogos que se completan al registrar trabajos
INSERT INTO regla
SELECT t, 'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion']
FROM unnest(ARRAY['zona', 'trabajador', 'tipo_trabajo', 'categoria_activo']) AS t;

INSERT INTO regla VALUES
  ('proveedor',          'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion', 're', 'proveedores']),
  ('trabajador',         'UPDATE', ARRAY['prevencion']),
  ('activo',             'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas']),
  ('activo',             'UPDATE', ARRAY['mg']),           -- incluye programar desde el calendario
  ('activo_tv',          'INSERT', ARRAY['habitaciones']),
  ('activo_tv',          'UPDATE', ARRAY['habitaciones']),
  ('tarea',              'INSERT', ARRAY['predio', 'prevencion', 're']),
  ('tarea',              'UPDATE', ARRAY['predio', 'prevencion', 'gantt']),
  ('visita',             'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion', 'gantt']),
  ('cierre_tarea',       'INSERT', ARRAY['gantt']),
  ('movimiento_insumo',  'INSERT', ARRAY['equipos', 'predio', 'habitaciones', 'reactivas', 'prevencion', 'bodega']),
  ('insumo',             'INSERT', ARRAY['bodega']),
  ('insumo',             'UPDATE', ARRAY['bodega']),
  -- Datos de los trabajadores: solo Prevención
  ('entrega',            'SELECT', ARRAY['prevencion']),
  ('entrega',            'INSERT', ARRAY['prevencion']),
  ('entrega',            'DELETE', ARRAY['prevencion']),
  ('charla',             'SELECT', ARRAY['prevencion']),
  ('charla',             'INSERT', ARRAY['prevencion']),
  ('charla',             'DELETE', ARRAY['prevencion']),
  ('archivo_trabajador', 'SELECT', ARRAY['prevencion']),
  ('archivo_trabajador', 'INSERT', ARRAY['prevencion']),
  ('archivo_trabajador', 'DELETE', ARRAY['prevencion']),
  -- Montos y obras: solo Remodelaciones. Ideas y proyectos: solo Mejoras
  ('obra',               'SELECT', ARRAY['re']),
  ('obra',               'INSERT', ARRAY['re']),
  ('obra',               'UPDATE', ARRAY['re']),
  ('compra',             'SELECT', ARRAY['re']),
  ('compra',             'INSERT', ARRAY['re']),
  ('compra',             'UPDATE', ARRAY['re']),
  ('presupuesto_anual',  'SELECT', ARRAY['re']),
  ('idea_mejora',        'SELECT', ARRAY['me']),
  ('idea_mejora',        'INSERT', ARRAY['me']),
  ('proyecto',           'SELECT', ARRAY['me']);

-- ---------------------------------------------------------------------
-- 3. Respaldo de los permisos actuales. Solo la primera vez.
-- ---------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN SELECT DISTINCT tabla FROM regla LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE EXCEPTION 'No existe la tabla %. No se aplicó ningún cambio.', t;
    END IF;
  END LOOP;

  IF to_regclass('privado.respaldo_permisos') IS NULL THEN
    CREATE TABLE privado.respaldo_permisos AS
      SELECT 'tabla'::text AS clase, c.relname::text AS objeto,
             jsonb_build_object('rls', c.relrowsecurity) AS datos, now() AS guardado_en
      FROM pg_class c
      WHERE c.relnamespace = 'public'::regnamespace AND c.relname IN (SELECT tabla FROM regla)
      UNION ALL
      SELECT 'politica', p.tablename::text, to_jsonb(p), now()
      FROM pg_policies p
      WHERE p.schemaname = 'public' AND p.tablename IN (SELECT tabla FROM regla)
      UNION ALL
      SELECT 'vista', c.relname::text,
             jsonb_build_object('invoker', (
               SELECT option_value FROM pg_options_to_table(c.reloptions) WHERE option_name = 'security_invoker'
             )), now()
      FROM pg_class c
      WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'v' AND c.relname LIKE 'v\_%';
    ALTER TABLE privado.respaldo_permisos ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON privado.respaldo_permisos FROM PUBLIC, anon, authenticated;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- 4. Aplicar
-- ---------------------------------------------------------------------
DO $$
DECLARE
  r record;
  v_llamada text;
BEGIN
  -- Las políticas se suman entre sí: una anterior abierta anularía las nuevas.
  FOR r IN
    SELECT p.policyname, p.tablename FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename IN (SELECT tabla FROM regla)
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;

  FOR r IN SELECT DISTINCT tabla FROM regla LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tabla);
  END LOOP;

  -- El SELECT interior hace que se compruebe una vez por consulta y no por cada fila.
  FOR r IN SELECT * FROM regla LOOP
    v_llamada := format('((SELECT public.exigir_permiso(%L::text[])))', r.opciones);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR %s TO anon, authenticated',
                   'app_' || lower(r.accion), r.tabla, r.accion)
      || CASE WHEN r.accion = 'INSERT' THEN '' ELSE ' USING ' || v_llamada END
      || CASE WHEN r.accion IN ('INSERT', 'UPDATE') THEN ' WITH CHECK ' || v_llamada ELSE '' END;
  END LOOP;

  -- Sin esto, las vistas leerían con los permisos de su dueño y saltarían las reglas.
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
    AND c.relname <> 'usuario'  -- seguridad-admin.sql ya dejó solo la lectura del id
    AND (has_table_privilege('anon', c.oid, 'SELECT, INSERT, UPDATE, DELETE')
      OR has_table_privilege('authenticated', c.oid, 'SELECT, INSERT, UPDATE, DELETE'));
  IF v_mal IS NOT NULL THEN
    RAISE EXCEPTION 'Estas tablas siguen abiertas: %. No se aplicó ningún cambio.', v_mal;
  END IF;

  IF (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename IN (SELECT tabla FROM regla))
     <> (SELECT count(*) FROM regla) THEN
    RAISE EXCEPTION 'Las reglas no coinciden con la lista. No se aplicó ningún cambio.';
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
