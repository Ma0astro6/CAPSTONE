-- Deshace v66-papeles-privados.sql: el bucket vuelve a ser público y vuelven sus reglas anteriores.
-- No borra ni cambia archivos.
BEGIN;

DROP POLICY IF EXISTS app_trabajadores_select ON storage.objects;
DROP POLICY IF EXISTS app_trabajadores_insert ON storage.objects;
DROP POLICY IF EXISTS app_trabajadores_delete ON storage.objects;

DO $$
DECLARE
  r record;
BEGIN
  IF to_regclass('privado.respaldo_storage') IS NULL THEN
    RETURN;
  END IF;
  FOR r IN SELECT * FROM privado.respaldo_storage LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
                   AND policyname = r.policyname) THEN
      EXECUTE format('CREATE POLICY %I ON storage.objects AS %s FOR %s TO %s',
          r.policyname, r.permissive, r.cmd,
          (SELECT string_agg(CASE WHEN x = 'public' THEN 'PUBLIC' ELSE quote_ident(x) END, ', ')
           FROM unnest(r.roles) AS x))
        || coalesce(' USING (' || r.qual || ')', '')
        || coalesce(' WITH CHECK (' || r.with_check || ')', '');
    END IF;
  END LOOP;
END $$;

UPDATE storage.buckets SET public = true WHERE id = 'trabajadores';

COMMIT;
