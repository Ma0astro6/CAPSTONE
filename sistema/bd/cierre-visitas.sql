-- Cierre del día: cada cierre es una visita nueva que indica qué cita cierra.
-- Ejecutar una vez en el SQL Editor de Supabase, antes de usar el código nuevo.
-- Solo agrega dos columnas vacías y sus reglas. No cambia ni borra visitas.
BEGIN;

ALTER TABLE public.visita
  ADD COLUMN IF NOT EXISTS origen_visita_id INT REFERENCES public.visita(id),
  ADD COLUMN IF NOT EXISTS origen_fecha DATE;

ALTER TABLE public.visita DROP CONSTRAINT IF EXISTS visita_origen_completo;
ALTER TABLE public.visita ADD CONSTRAINT visita_origen_completo
  CHECK ((origen_visita_id IS NULL) = (origen_fecha IS NULL));

-- Una cita se cierra una sola vez.
CREATE UNIQUE INDEX IF NOT EXISTS ux_visita_origen
  ON public.visita(origen_visita_id, origen_fecha);

COMMIT;

NOTIFY pgrst, 'reload schema';
