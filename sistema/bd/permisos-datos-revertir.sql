-- Deshace permisos-datos.sql: devuelve las tablas de trabajo y las vistas a los permisos
-- que tenían antes. No cambia datos ni deshace seguridad-admin.sql o visita-stock.sql.
-- Usar solo si la aplicación deja de funcionar después de permisos-datos.sql.
BEGIN;

DO $$
DECLARE
  r record;
BEGIN
  IF to_regclass('privado.respaldo_permisos') IS NULL THEN
    RAISE EXCEPTION 'No hay un respaldo de permisos. No se aplicó ningún cambio.';
  END IF;

  FOR r IN
    SELECT p.policyname, p.tablename FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.tablename IN (SELECT objeto FROM privado.respaldo_permisos WHERE clase = 'tabla')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;

  FOR r IN SELECT objeto, datos FROM privado.respaldo_permisos WHERE clase = 'politica' LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I AS %s FOR %s TO %s',
        r.datos ->> 'policyname', r.objeto, r.datos ->> 'permissive', r.datos ->> 'cmd',
        (SELECT string_agg(CASE WHEN x = 'public' THEN 'PUBLIC' ELSE quote_ident(x) END, ', ')
         FROM jsonb_array_elements_text(r.datos -> 'roles') AS x))
      || coalesce(' USING (' || (r.datos ->> 'qual') || ')', '')
      || coalesce(' WITH CHECK (' || (r.datos ->> 'with_check') || ')', '');
  END LOOP;

  FOR r IN SELECT objeto, datos FROM privado.respaldo_permisos WHERE clase = 'tabla' LOOP
    EXECUTE format('ALTER TABLE public.%I %s ROW LEVEL SECURITY', r.objeto,
      CASE WHEN (r.datos ->> 'rls')::boolean THEN 'ENABLE' ELSE 'DISABLE' END);
  END LOOP;

  FOR r IN SELECT objeto, datos ->> 'invoker' AS invoker FROM privado.respaldo_permisos WHERE clase = 'vista' LOOP
    IF r.invoker IS NULL THEN
      EXECUTE format('ALTER VIEW public.%I RESET (security_invoker)', r.objeto);
    ELSE
      EXECUTE format('ALTER VIEW public.%I SET (security_invoker = %s)', r.objeto, r.invoker);
    END IF;
  END LOOP;

  -- Se borra para que una nueva aplicación guarde los permisos de ese momento.
  DROP TABLE privado.respaldo_permisos;
END $$;

DROP FUNCTION IF EXISTS public.exigir_permiso(text[]);

COMMIT;

NOTIFY pgrst, 'reload schema';
