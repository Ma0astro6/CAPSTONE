-- v66: los papeles de los trabajadores dejan de tener un enlace público.
-- Solo quien tiene Prevención puede abrirlos, con un enlace que dura 2 minutos.
-- Ejecutar DESPUÉS de v66-permisos.sql y DESPUÉS de publicar la v66
-- (la v65 abre los papeles con el enlace público, que deja de funcionar).
-- Si algo queda mal, se cancela todo. Para deshacerlo: v66-papeles-revertir.sql.
--
-- PRUEBA OBLIGATORIA después de ejecutarlo:
--   1. Entra como Prevencionista, abre Archivo, elige a una persona y presiona el nombre de un papel.
--      Debe abrirse. Sube un papel de prueba y quítalo.
--   2. Copia en otra pestaña la dirección pública de antes, terminada en
--      /storage/v1/object/public/trabajadores/...: debe responder con un error.
--   Si el paso 1 falla con «Tu sesión venció», Storage no recibió la sesión:
--   ejecuta v66-papeles-revertir.sql y avísale al equipo.
BEGIN;

CREATE TABLE IF NOT EXISTS privado.respaldo_storage (
  policyname  text PRIMARY KEY,
  permissive  text,
  cmd         text,
  roles       text[],
  qual        text,
  with_check  text,
  guardado    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE privado.respaldo_storage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON privado.respaldo_storage FROM PUBLIC, anon, authenticated;

-- Las reglas anteriores de este bucket se guardan y se quitan: una regla abierta anularía las nuevas.
INSERT INTO privado.respaldo_storage (policyname, permissive, cmd, roles, qual, with_check)
SELECT p.policyname, p.permissive, p.cmd, p.roles::text[], p.qual, p.with_check
FROM pg_policies p
WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
  AND p.policyname NOT LIKE 'app\_trabajadores\_%'
  AND coalesce(p.qual, '') || coalesce(p.with_check, '') LIKE '%trabajadores%'
ON CONFLICT (policyname) DO NOTHING;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.policyname FROM pg_policies p
    WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
      AND (p.policyname LIKE 'app\_trabajadores\_%'
        OR coalesce(p.qual, '') || coalesce(p.with_check, '') LIKE '%trabajadores%')
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', r.policyname);
  END LOOP;
END $$;

UPDATE storage.buckets SET public = false WHERE id = 'trabajadores';

-- CASE evita revisar la sesión cuando la consulta es de otro bucket.
CREATE POLICY app_trabajadores_select ON storage.objects FOR SELECT TO anon, authenticated
  USING (CASE WHEN bucket_id = 'trabajadores'
              THEN (SELECT public.exigir_permiso(ARRAY['prevencion'])) ELSE false END);

CREATE POLICY app_trabajadores_insert ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (CASE WHEN bucket_id = 'trabajadores'
                   THEN (SELECT public.exigir_escritura(ARRAY['prevencion'])) ELSE false END);

CREATE POLICY app_trabajadores_delete ON storage.objects FOR DELETE TO anon, authenticated
  USING (CASE WHEN bucket_id = 'trabajadores'
              THEN (SELECT public.exigir_escritura(ARRAY['prevencion'])) ELSE false END);

DO $$
BEGIN
  IF (SELECT public FROM storage.buckets WHERE id = 'trabajadores') IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'El bucket trabajadores sigue público. No se aplicó ningún cambio.';
  END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
        AND policyname LIKE 'app\_trabajadores\_%') <> 3 THEN
    RAISE EXCEPTION 'Faltan reglas del bucket. No se aplicó ningún cambio.';
  END IF;
  -- Una regla general para cualquier bucket también abriría los papeles.
  IF EXISTS (SELECT 1 FROM pg_policies p
             WHERE p.schemaname = 'storage' AND p.tablename = 'objects'
               AND p.policyname NOT LIKE 'app\_trabajadores\_%'
               AND p.permissive = 'PERMISSIVE'
               AND p.roles && ARRAY['public', 'anon', 'authenticated']::name[]
               AND coalesce(p.qual, '') || coalesce(p.with_check, '') NOT LIKE '%bucket_id%') THEN
    RAISE EXCEPTION 'Hay una regla de Storage para todos los buckets que dejaría los papeles abiertos. No se aplicó ningún cambio: avísale al equipo.';
  END IF;
END $$;

COMMIT;
