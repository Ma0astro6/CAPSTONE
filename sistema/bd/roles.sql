-- Roles editables y vista por rol. El administrador siempre ve todo en la aplicación.
-- Después hay que ejecutar seguridad-admin.sql: ahí están el login, las funciones de administración y los accesos.

CREATE TABLE IF NOT EXISTS rol (
  codigo     TEXT PRIMARY KEY,
  nombre     TEXT NOT NULL UNIQUE,
  creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO rol (codigo, nombre) VALUES
  ('admin', 'Administrador'),
  ('invitado', 'Invitado'),
  ('extra', 'Extra'),
  ('prevencion', 'Prevencionista'),
  ('mantencion', 'Mantención'),
  ('usuario', 'Usuario')
ON CONFLICT (codigo) DO NOTHING;

ALTER TABLE usuario ALTER COLUMN rol DROP DEFAULT;
ALTER TABLE usuario ALTER COLUMN rol TYPE TEXT USING rol::text;
ALTER TABLE usuario ALTER COLUMN rol SET DEFAULT 'mantencion';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'usuario_rol_fk'
  ) THEN
    ALTER TABLE usuario
      ADD CONSTRAINT usuario_rol_fk FOREIGN KEY (rol) REFERENCES rol(codigo);
  END IF;
END $$;

DROP TYPE IF EXISTS rol_usuario;

CREATE TABLE IF NOT EXISTS permiso_menu (
  rol_codigo  TEXT NOT NULL REFERENCES rol(codigo) ON DELETE CASCADE,
  opcion      TEXT NOT NULL,
  visible     BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (rol_codigo, opcion)
);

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

INSERT INTO permiso_menu (rol_codigo, opcion, visible)
SELECT r.codigo, o.opcion, TRUE
FROM rol r
CROSS JOIN unnest(public.opciones_menu()) AS o(opcion)
ON CONFLICT (rol_codigo, opcion) DO NOTHING;

UPDATE permiso_menu SET visible = FALSE
WHERE rol_codigo = 'extra'
  AND opcion NOT IN ('mg', 'equipos');

ALTER TABLE rol ENABLE ROW LEVEL SECURITY;
ALTER TABLE permiso_menu ENABLE ROW LEVEL SECURITY;

GRANT EXECUTE ON FUNCTION public.opciones_menu() TO anon, authenticated;

-- Recuadros del inicio por tipo de usuario. Sin filas, se ve el inicio de siempre.
CREATE TABLE IF NOT EXISTS inicio_boton (
  rol_codigo  TEXT NOT NULL REFERENCES rol(codigo) ON DELETE CASCADE,
  puesto      SMALLINT NOT NULL CHECK (puesto BETWEEN 1 AND 4),
  codigo      TEXT NOT NULL,
  PRIMARY KEY (rol_codigo, puesto)
);

ALTER TABLE inicio_boton ENABLE ROW LEVEL SECURITY;
INSERT INTO inicio_boton (rol_codigo, puesto, codigo)
VALUES ('extra', 1, 'crear_eq')
ON CONFLICT (rol_codigo, puesto) DO UPDATE SET codigo = EXCLUDED.codigo;
