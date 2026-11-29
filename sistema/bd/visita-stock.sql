-- D5: la visita y su salida de stock se guardan juntas, o no se guarda ninguna.
-- D6: una visita puede tener trabajador, proveedor o ambos, pero al menos uno.
-- Ejecutar ANTES de publicar el código nuevo. El código anterior sigue funcionando.
-- Se puede ejecutar más de una vez. No cambia ni borra visitas ni movimientos.
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Responsable: trabajador o proveedor
-- ---------------------------------------------------------------------
ALTER TABLE public.visita ALTER COLUMN trabajador_id DROP NOT NULL;
ALTER TABLE public.visita DROP CONSTRAINT IF EXISTS visita_responsable;
ALTER TABLE public.visita ADD CONSTRAINT visita_responsable
  CHECK (trabajador_id IS NOT NULL OR proveedor_id IS NOT NULL);

-- ---------------------------------------------------------------------
-- 2. Ninguna salida puede dejar el stock negativo, venga de donde venga.
--    El bloqueo hace esperar a otra salida del mismo insumo.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.revisar_salida_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_stock numeric;
  v_nombre text;
  v_unidad text;
BEGIN
  IF NEW.tipo <> 'salida' THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('stock_insumo'), NEW.insumo_id);
  SELECT coalesce(sum(CASE WHEN m.tipo = 'salida' THEN -m.cantidad ELSE m.cantidad END), 0)
  INTO v_stock
  FROM public.movimiento_insumo m
  WHERE m.insumo_id = NEW.insumo_id;
  IF NEW.cantidad > v_stock THEN
    SELECT nombre, unidad INTO v_nombre, v_unidad FROM public.insumo WHERE id = NEW.insumo_id;
    RAISE EXCEPTION 'No alcanza %. Hay % %.', coalesce(v_nombre, 'el insumo'), trim_scale(v_stock), coalesce(v_unidad, 'un');
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.revisar_salida_stock() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS movimiento_revisa_salida ON public.movimiento_insumo;
CREATE TRIGGER movimiento_revisa_salida
  BEFORE INSERT ON public.movimiento_insumo
  FOR EACH ROW
  EXECUTE FUNCTION public.revisar_salida_stock();

-- ---------------------------------------------------------------------
-- 3. Guarda la visita y, si se usó un insumo, su salida. Todo en una operación.
--    Usa los permisos de quien la llama (no es SECURITY DEFINER).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.registrar_visita(
  p_visita jsonb,
  p_insumo_id int DEFAULT NULL,
  p_cantidad numeric DEFAULT NULL,
  p_nota text DEFAULT NULL
)
RETURNS int
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v public.visita;
  v_id int;
BEGIN
  v := jsonb_populate_record(NULL::public.visita, p_visita);

  INSERT INTO public.visita (
    fecha, estado, activo_id, tarea_id, tipo_trabajo_id, trabajador_id,
    proveedor_id, detalle, costo, proxima_fecha, usuario_id
  ) VALUES (
    v.fecha, coalesce(v.estado, 'terminada'), v.activo_id, v.tarea_id, v.tipo_trabajo_id, v.trabajador_id,
    v.proveedor_id, v.detalle, v.costo, v.proxima_fecha, v.usuario_id
  )
  RETURNING id INTO v_id;

  IF p_insumo_id IS NOT NULL THEN
    INSERT INTO public.movimiento_insumo (insumo_id, tipo, cantidad, visita_id, usuario_id, nota)
    VALUES (p_insumo_id, 'salida', p_cantidad, v_id, v.usuario_id, left(p_nota, 200));
  END IF;

  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.registrar_visita(jsonb, int, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_visita(jsonb, int, numeric, text) TO anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
