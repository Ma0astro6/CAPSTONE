-- Sesiones y permisos de administración comprobados en la base.
-- Ejecutar después de roles.sql y junto con la publicación del código nuevo:
-- con el código anterior se puede entrar, pero no administrar usuarios ni permisos.
-- Se puede ejecutar más de una vez. No cambia usuarios, roles ni permisos guardados.
-- Si al final queda un acceso abierto, se cancela todo.
--
-- Primer administrador de una instalación nueva (reemplazar los datos en el SQL Editor):
--   INSERT INTO public.usuario (nombre, correo, login, clave_hash, rol)
--   VALUES ('Nombre', 'correo', 'usuario', extensions.crypt('CLAVE', extensions.gen_salt('bf')), 'admin');
BEGIN;

-- ---------------------------------------------------------------------
-- 1. Sesiones: fuera del esquema public y sin acceso desde la API
-- ---------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS privado;
REVOKE ALL ON SCHEMA privado FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS privado.sesion (
  token_hash  TEXT PRIMARY KEY,                 -- SHA-256; el código solo lo tiene el navegador
  usuario_id  INT NOT NULL REFERENCES public.usuario(id) ON DELETE CASCADE,
  creada_en   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  vence_en    TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_sesion_usuario ON privado.sesion(usuario_id);
ALTER TABLE privado.sesion ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON privado.sesion FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION privado.hash_token(p_token text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog', 'pg_temp'
AS $$
  SELECT encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
$$;

-- Devuelve NULL si la sesión está vigente y la cuenta es de un administrador activo.
-- El rol se lee de la tabla en cada llamada: no se confía en lo que envía el navegador.
CREATE OR REPLACE FUNCTION privado.error_admin(p_token text)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path TO 'pg_catalog', 'pg_temp'
AS $$
DECLARE
  v_rol text;
BEGIN
  SELECT u.rol INTO v_rol
  FROM privado.sesion s
  JOIN public.usuario u ON u.id = s.usuario_id
  WHERE s.token_hash = privado.hash_token(p_token)
    AND s.vence_en > now()
    AND u.activo;

  IF NOT FOUND THEN
    RETURN 'Tu sesión venció. Sal y vuelve a entrar.';
  END IF;
  IF v_rol IS DISTINCT FROM 'admin' THEN
    RETURN 'No tienes permiso para hacer esto.';
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA privado FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Se eliminan todas las versiones anteriores, incluidas las que no piden sesión
-- ---------------------------------------------------------------------
DO $$
DECLARE
  f regprocedure;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('login_usuario', 'cerrar_sesion', 'listar_usuarios', 'crear_usuario',
                        'modificar_usuario', 'eliminar_usuario', 'crear_rol', 'guardar_vista', 'guardar_inicio')
  LOOP
    EXECUTE 'DROP FUNCTION ' || f;
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 3. Entrar y salir
-- ---------------------------------------------------------------------
CREATE FUNCTION public.login_usuario(p_login text, p_clave text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  u public.usuario%ROWTYPE;
  v_login text := lower(trim(coalesce(p_login, '')));
  v_rol text;
  v_token text;
BEGIN
  IF v_login = '' OR coalesce(p_clave, '') = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Usuario y contraseña son obligatorios');
  END IF;

  SELECT * INTO u
  FROM public.usuario
  WHERE activo
    AND (
      lower(correo) = v_login
      OR lower(coalesce(login, '')) = v_login
    )
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Usuario o contraseña incorrectos');
  END IF;

  IF u.clave_hash::text IS DISTINCT FROM crypt(p_clave, u.clave_hash::text) THEN
    RETURN json_build_object('ok', false, 'error', 'Usuario o contraseña incorrectos');
  END IF;

  SELECT nombre INTO v_rol FROM public.rol WHERE codigo = u.rol;

  DELETE FROM privado.sesion WHERE vence_en <= now();
  v_token := encode(gen_random_bytes(32), 'hex');
  INSERT INTO privado.sesion (token_hash, usuario_id, vence_en)
  VALUES (privado.hash_token(v_token), u.id, now() + interval '12 hours');

  RETURN json_build_object(
    'ok', true,
    'id', u.id,
    'nombre', u.nombre,
    'correo', u.correo,
    'login', u.login,
    'rol', u.rol,
    'rol_nombre', coalesce(v_rol, u.rol),
    'token', v_token
  );
END;
$$;

CREATE FUNCTION public.cerrar_sesion(p_token text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  DELETE FROM privado.sesion WHERE token_hash = privado.hash_token(p_token);
  RETURN json_build_object('ok', true);
END;
$$;

-- ---------------------------------------------------------------------
-- 4. Administración: cada función comprueba la sesión y el rol antes de actuar
-- ---------------------------------------------------------------------
CREATE FUNCTION public.listar_usuarios(p_token text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;

  RETURN json_build_object('ok', true, 'usuarios', (
    SELECT coalesce(json_agg(x ORDER BY x.nombre), '[]'::json)
    FROM (SELECT id, nombre, login, correo, rol, activo FROM public.usuario) x
  ));
END;
$$;

CREATE FUNCTION public.crear_usuario(
  p_token text,
  p_nombre text,
  p_login text,
  p_correo text,
  p_clave text,
  p_rol text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
  v_id int;
  v_rol text := lower(trim(coalesce(p_rol, '')));
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;
  IF coalesce(trim(p_nombre), '') = ''
     OR coalesce(trim(p_login), '') = ''
     OR coalesce(trim(p_correo), '') = ''
     OR coalesce(p_clave, '') = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Faltan nombre, usuario, correo o contraseña');
  END IF;
  IF length(p_clave) < 6 THEN
    RETURN json_build_object('ok', false, 'error', 'La contraseña necesita al menos 6 caracteres');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rol WHERE codigo = v_rol) THEN
    RETURN json_build_object('ok', false, 'error', 'Ese tipo de usuario no existe');
  END IF;

  INSERT INTO public.usuario (nombre, correo, login, clave_hash, rol, activo)
  VALUES (
    trim(p_nombre),
    lower(trim(p_correo)),
    lower(trim(p_login)),
    crypt(p_clave, gen_salt('bf')),
    v_rol,
    TRUE
  )
  RETURNING id INTO v_id;

  RETURN json_build_object('ok', true, 'id', v_id);
EXCEPTION WHEN unique_violation THEN
  RETURN json_build_object('ok', false, 'error', 'Ese correo o usuario ya existe');
END;
$$;

CREATE FUNCTION public.modificar_usuario(
  p_token text,
  p_id int,
  p_nombre text,
  p_login text,
  p_correo text,
  p_rol text,
  p_clave text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
  v_rol text := lower(trim(coalesce(p_rol, '')));
  v_rol_actual text;
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;
  SELECT rol INTO v_rol_actual FROM public.usuario WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Ese usuario no existe');
  END IF;
  IF coalesce(trim(p_nombre), '') = ''
     OR coalesce(trim(p_login), '') = ''
     OR coalesce(trim(p_correo), '') = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Faltan nombre, usuario o correo');
  END IF;
  IF coalesce(p_clave, '') <> '' AND length(p_clave) < 6 THEN
    RETURN json_build_object('ok', false, 'error', 'La contraseña nueva necesita al menos 6 caracteres');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rol WHERE codigo = v_rol) THEN
    RETURN json_build_object('ok', false, 'error', 'Ese tipo de usuario no existe');
  END IF;
  -- Sin un administrador, nadie podría volver a administrar desde la aplicación.
  IF v_rol_actual = 'admin' AND v_rol <> 'admin' AND NOT EXISTS (
    SELECT 1 FROM public.usuario WHERE rol = 'admin' AND activo AND id <> p_id
  ) THEN
    RETURN json_build_object('ok', false, 'error', 'Tiene que quedar al menos un administrador');
  END IF;

  UPDATE public.usuario
  SET nombre = trim(p_nombre),
      login = lower(trim(p_login)),
      correo = lower(trim(p_correo)),
      rol = v_rol,
      clave_hash = CASE
        WHEN coalesce(p_clave, '') = '' THEN clave_hash
        ELSE crypt(p_clave, gen_salt('bf'))
      END
  WHERE id = p_id;

  -- Una contraseña nueva cierra las otras sesiones de esa cuenta.
  IF coalesce(p_clave, '') <> '' THEN
    DELETE FROM privado.sesion
    WHERE usuario_id = p_id AND token_hash <> privado.hash_token(p_token);
  END IF;

  RETURN json_build_object('ok', true, 'id', p_id);
EXCEPTION WHEN unique_violation THEN
  RETURN json_build_object('ok', false, 'error', 'Ese correo o usuario ya existe');
END;
$$;

CREATE FUNCTION public.eliminar_usuario(p_token text, p_id int)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
  v_rol text;
  v_admins int;
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;
  SELECT rol INTO v_rol FROM public.usuario WHERE id = p_id;
  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Ese usuario no existe');
  END IF;

  SELECT count(*) INTO v_admins
  FROM public.usuario
  WHERE rol = 'admin' AND activo AND id <> p_id;

  IF v_rol = 'admin' AND v_admins = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'Tiene que quedar al menos un administrador');
  END IF;

  DELETE FROM public.usuario WHERE id = p_id;
  RETURN json_build_object('ok', true);
EXCEPTION WHEN foreign_key_violation THEN
  RETURN json_build_object('ok', false, 'error', 'Este usuario tiene visitas o compras. No se puede eliminar.');
END;
$$;

CREATE FUNCTION public.crear_rol(p_token text, p_nombre text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
  v_nombre text := trim(coalesce(p_nombre, ''));
  v_codigo text;
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;
  IF v_nombre = '' THEN
    RETURN json_build_object('ok', false, 'error', 'Falta el nombre del tipo');
  END IF;
  v_codigo := lower(regexp_replace(v_nombre, '[^a-zA-Z0-9]+', '', 'g'));
  IF v_codigo = '' THEN
    RETURN json_build_object('ok', false, 'error', 'El nombre necesita letras o números');
  END IF;

  INSERT INTO public.rol (codigo, nombre) VALUES (v_codigo, v_nombre);

  INSERT INTO public.permiso_menu (rol_codigo, opcion, visible)
  SELECT v_codigo, o.opcion, TRUE
  FROM unnest(public.opciones_menu()) AS o(opcion);

  RETURN json_build_object('ok', true, 'codigo', v_codigo, 'nombre', v_nombre);
EXCEPTION WHEN unique_violation THEN
  RETURN json_build_object('ok', false, 'error', 'Ese tipo de usuario ya existe');
END;
$$;

CREATE FUNCTION public.guardar_vista(p_token text, p_rol text, p_opciones jsonb)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
  v_rol text := lower(trim(coalesce(p_rol, '')));
  v_opcion text;
  v_visible boolean;
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rol WHERE codigo = v_rol) THEN
    RETURN json_build_object('ok', false, 'error', 'Ese rol no existe');
  END IF;
  IF p_opciones IS NULL OR jsonb_typeof(p_opciones) <> 'object' THEN
    RETURN json_build_object('ok', false, 'error', 'Faltan las opciones');
  END IF;

  FOR v_opcion, v_visible IN
    SELECT key, value::boolean
    FROM jsonb_each_text(p_opciones)
    WHERE key = ANY (public.opciones_menu())
  LOOP
    INSERT INTO public.permiso_menu (rol_codigo, opcion, visible)
    VALUES (v_rol, v_opcion, coalesce(v_visible, TRUE))
    ON CONFLICT (rol_codigo, opcion)
    DO UPDATE SET visible = EXCLUDED.visible;
  END LOOP;

  RETURN json_build_object('ok', true);
END;
$$;

CREATE FUNCTION public.guardar_inicio(p_token text, p_rol text, p_puestos jsonb)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_error text := privado.error_admin(p_token);
  v_rol text := lower(trim(coalesce(p_rol, '')));
  v_puesto int;
  v_codigo text;
  v_ok text[] := ARRAY[
    'mg','me','re','bodega','gantt','reactivas','calendario','proveedores','prevencion','plan_prev',
    'crear_eq','buscar_eq','crear_predio','buscar_predio','crear_hab','crear_prev','buscar_prev'
  ];
BEGIN
  IF v_error IS NOT NULL THEN
    RETURN json_build_object('ok', false, 'error', v_error);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rol WHERE codigo = v_rol) THEN
    RETURN json_build_object('ok', false, 'error', 'Ese tipo de usuario no existe');
  END IF;
  IF p_puestos IS NULL OR jsonb_typeof(p_puestos) <> 'object' THEN
    p_puestos := '{}'::jsonb;
  END IF;

  FOR v_puesto, v_codigo IN
    SELECT key::int, value
    FROM jsonb_each_text(p_puestos)
    WHERE key ~ '^[1-4]$'
      AND coalesce(value, '') <> ''
  LOOP
    IF NOT (v_codigo = ANY (v_ok)) THEN
      RETURN json_build_object('ok', false, 'error', 'Ese botón no existe');
    END IF;
  END LOOP;

  DELETE FROM public.inicio_boton WHERE rol_codigo = v_rol;

  INSERT INTO public.inicio_boton (rol_codigo, puesto, codigo)
  SELECT v_rol, key::int, value
  FROM jsonb_each_text(p_puestos)
  WHERE key ~ '^[1-4]$'
    AND coalesce(value, '') <> ''
    AND value = ANY (v_ok);

  RETURN json_build_object('ok', true);
END;
$$;

-- La API puede llamarlas; el control está dentro de cada función.
DO $$
DECLARE
  f regprocedure;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.proname IN ('login_usuario', 'cerrar_sesion', 'listar_usuarios', 'crear_usuario',
                        'modificar_usuario', 'eliminar_usuario', 'crear_rol', 'guardar_vista', 'guardar_inicio')
  LOOP
    EXECUTE 'REVOKE ALL ON FUNCTION ' || f || ' FROM PUBLIC';
    EXECUTE 'GRANT EXECUTE ON FUNCTION ' || f || ' TO anon, authenticated';
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 5. Tablas: sin cambios directos. De usuario, la API solo lee el id.
-- ---------------------------------------------------------------------
REVOKE ALL ON public.usuario, public.rol, public.permiso_menu, public.inicio_boton
  FROM PUBLIC, anon, authenticated;
GRANT SELECT (id) ON public.usuario TO anon, authenticated;
GRANT SELECT ON public.rol, public.permiso_menu, public.inicio_boton TO anon, authenticated;

ALTER TABLE public.rol ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permiso_menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inicio_boton ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rol_app ON public.rol;
DROP POLICY IF EXISTS permiso_app ON public.permiso_menu;
DROP POLICY IF EXISTS inicio_boton_app ON public.inicio_boton;
CREATE POLICY rol_app ON public.rol FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY permiso_app ON public.permiso_menu FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY inicio_boton_app ON public.inicio_boton FOR SELECT TO anon, authenticated USING (true);

-- ---------------------------------------------------------------------
-- 6. Comprobación: si algo quedó abierto, se cancela todo
-- ---------------------------------------------------------------------
DO $$
DECLARE
  r text;
  t text;
  c text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH t IN ARRAY ARRAY['public.usuario', 'public.rol', 'public.permiso_menu', 'public.inicio_boton'] LOOP
      IF has_any_column_privilege(r, t, 'INSERT, UPDATE') OR has_table_privilege(r, t, 'DELETE, TRUNCATE') THEN
        RAISE EXCEPTION 'El rol % todavía puede modificar %. No se aplicó ningún cambio.', r, t;
      END IF;
    END LOOP;
    FOR c IN
      SELECT attname FROM pg_attribute
      WHERE attrelid = 'public.usuario'::regclass AND attnum > 0 AND NOT attisdropped AND attname <> 'id'
    LOOP
      IF has_column_privilege(r, 'public.usuario', c, 'SELECT') THEN
        RAISE EXCEPTION 'El rol % todavía puede leer usuario.%. No se aplicó ningún cambio.', r, c;
      END IF;
    END LOOP;
    IF has_schema_privilege(r, 'privado', 'USAGE')
       OR has_table_privilege(r, 'privado.sesion', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE') THEN
      RAISE EXCEPTION 'El rol % todavía puede acceder a las sesiones. No se aplicó ningún cambio.', r;
    END IF;
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
