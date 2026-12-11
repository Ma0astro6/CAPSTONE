-- Deshace v66-permisos.sql. No cambia datos del hotel.
-- ORDEN: primero ejecutar permisos-datos.sql (devuelve las reglas de la v64)
-- y después este archivo (quita la opción «escribir» y devuelve los permisos del Invitado).
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies p
    WHERE coalesce(p.qual, '') || coalesce(p.with_check, '') LIKE '%exigir_escritura%'
  ) THEN
    RAISE EXCEPTION 'Todavía hay reglas que usan exigir_escritura. Ejecuta primero permisos-datos.sql (y v66-papeles-revertir.sql si aplicaste los papeles privados). No se aplicó ningún cambio.';
  END IF;
END $$;

-- Permisos del Invitado como estaban antes de la v66
DO $$
BEGIN
  IF to_regclass('privado.respaldo_v66') IS NOT NULL THEN
    DELETE FROM public.permiso_menu p
    USING privado.respaldo_v66 r
    WHERE p.rol_codigo = r.rol_codigo AND p.opcion = r.opcion AND r.visible IS NULL;

    UPDATE public.permiso_menu p SET visible = r.visible
    FROM privado.respaldo_v66 r
    WHERE p.rol_codigo = r.rol_codigo AND p.opcion = r.opcion AND r.visible IS NOT NULL;
  END IF;
END $$;

DELETE FROM public.permiso_menu WHERE opcion = 'escribir';

CREATE OR REPLACE FUNCTION public.opciones_menu()
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ARRAY[
    'mg','me','re','gantt','reactivas','equipos','predio',
    'habitaciones','prevencion','proveedores','bodega'
  ]
$$;

DROP FUNCTION IF EXISTS public.exigir_escritura(text[]);
DROP TABLE IF EXISTS privado.respaldo_v66;

COMMIT;

NOTIFY pgrst, 'reload schema';
