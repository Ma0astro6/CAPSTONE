-- Revisión de solo lectura. No cambia nada y no muestra datos del hotel.
-- Ejecutar antes y después de los otros SQL, y guardar el resultado de cada vez.
SELECT * FROM (
  SELECT 1 AS orden, 'Versión' AS tema, 'PostgreSQL' AS nombre, current_setting('server_version') AS detalle
  UNION ALL
  SELECT 2, 'SQL aplicados', x.archivo, CASE WHEN x.listo THEN 'sí' ELSE 'NO' END
  FROM (VALUES
    ('cierre-visitas.sql', to_regclass('public.ux_visita_origen') IS NOT NULL
       AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'visita_origen_completo')),
    ('seguridad-admin.sql', to_regclass('privado.sesion') IS NOT NULL),
    ('visita-stock.sql', to_regprocedure('public.registrar_visita(jsonb, integer, numeric, text)') IS NOT NULL),
    ('permisos-datos.sql', to_regprocedure('public.exigir_permiso(text[])') IS NOT NULL)
  ) AS x(archivo, listo)
  UNION ALL
  SELECT 3, 'Tabla', c.relname::text,
         CASE WHEN c.relrowsecurity THEN 'con RLS' ELSE 'SIN RLS' END
         || ' · reglas: ' || (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid)
         || CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
                  AND has_table_privilege('anon', c.oid, 'INSERT, UPDATE, DELETE') THEN ' · la API puede intentar escribir' ELSE '' END
  FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r', 'p')
  UNION ALL
  SELECT 4, 'Regla', p.tablename || '.' || p.policyname,
         p.cmd || ' · ' || array_to_string(p.roles, ', ')
         || coalesce(' · USING ' || p.qual, '') || coalesce(' · CHECK ' || p.with_check, '')
  FROM pg_policies p
  WHERE p.schemaname IN ('public', 'storage')
  UNION ALL
  SELECT 5, 'Vista', c.relname::text, coalesce(array_to_string(c.reloptions, ', '), 'usa los permisos de su dueño')
  FROM pg_class c
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'v'
  UNION ALL
  SELECT 6, 'Función con permisos del dueño', p.oid::regprocedure::text, 'revisar si la API puede llamarla'
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef
) AS revision
ORDER BY orden, nombre;
