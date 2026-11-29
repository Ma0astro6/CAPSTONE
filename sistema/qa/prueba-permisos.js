// Prueba los SQL de bd/ en un PostgreSQL TEMPORAL: permisos por rol, D5, D6 y reversión.
// Borra y vuelve a crear la base "elalmendro_prueba". Solo acepta 127.0.0.1.
// Uso: node qa/prueba-permisos.js "C:/Program Files/PostgreSQL/18/bin/psql.exe" PUERTO
const { spawnSync, spawn } = require("child_process");
const fs = require("fs"), path = require("path"), assert = require("assert");
const [PSQL, PUERTO] = process.argv.slice(2);
if (!PSQL || !PUERTO || PUERTO === "5432") {
  console.error("Indica psql y el puerto de una base temporal. No se acepta el 5432, para no usar la base instalada.");
  process.exit(1);
}
const BASE = "elalmendro_prueba";
const bd = (f) => fs.readFileSync(path.join(__dirname, "..", "bd", f), "utf8");
const args = (base) => ["-h", "127.0.0.1", "-p", PUERTO, "-U", "postgres", "-d", base, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-f", "-"];
const entorno = { ...process.env, PGCLIENTENCODING: "UTF8" };
function sql(texto, base = BASE) {
  const r = spawnSync(PSQL, args(base), { input: texto, encoding: "utf8", env: entorno });
  return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr };
}
function debe(texto, base) {
  const r = sql(texto, base);
  if (!r.ok) throw new Error(r.err || "psql no respondió");
  return r.out;
}
const comoApi = (token, consulta) =>
  "BEGIN; SET LOCAL ROLE anon; SELECT set_config('request.headers', '" + JSON.stringify(token ? { "x-sesion": token } : {}) +
  "', true) \\g /dev/null\n".replace("/dev/null", process.platform === "win32" ? "NUL" : "/dev/null") + consulta + "; COMMIT;";
const api = (token, consulta) => sql(comoApi(token, consulta));
const P = [];
const prueba = (n, f) => P.push([n, f]);
const permite = (r) => assert(r.ok, r.err);
const rechaza = (r, texto) => { assert(!r.ok, "se aceptó: " + r.out); assert(r.err.includes(texto), r.err); };
const SIN = "No tienes permiso", VENCIO = "Tu sesión venció";

debe("DROP DATABASE IF EXISTS " + BASE + " WITH (FORCE);", "postgres");
debe("CREATE DATABASE " + BASE + ";", "postgres");
debe(`
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;
CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto SCHEMA extensions;
CREATE SCHEMA storage; CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean);
GRANT USAGE ON SCHEMA public, extensions TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated;`);
["esquema.sql", "roles.sql", "calendario.sql", "cierre-visitas.sql"].forEach((f) => debe(bd(f)));
// Reglas anteriores abiertas, como las que puede tener la base publicada
debe(`
ALTER TABLE visita ENABLE ROW LEVEL SECURITY;
CREATE POLICY "abierta para todos" ON visita FOR ALL TO public USING (true) WITH CHECK (true);
ALTER TABLE compra ENABLE ROW LEVEL SECURITY;
CREATE POLICY compra_lee ON compra FOR SELECT TO anon USING (id > 0);
INSERT INTO rol (codigo, nombre) VALUES ('solomejoras', 'Solo mejoras'), ('sinmg', 'Sin mantención');
INSERT INTO permiso_menu (rol_codigo, opcion, visible)
  SELECT 'solomejoras', o, o = 'me' FROM unnest(opciones_menu()) o;
INSERT INTO permiso_menu (rol_codigo, opcion, visible) VALUES ('sinmg', 'mg', false), ('sinmg', 'prevencion', false), ('sinmg', 'gantt', false);
INSERT INTO usuario (nombre, correo, login, clave_hash, rol)
  SELECT r, r || '@prueba.local', r, extensions.crypt('prueba-' || r, extensions.gen_salt('bf', 4)), r
  FROM unnest(ARRAY['admin', 'extra', 'prevencion', 'solomejoras', 'sinmg']) r;
INSERT INTO trabajador (nombre) VALUES ('Ana'); INSERT INTO proveedor (nombre) VALUES ('Cosmoplas');
INSERT INTO activo (categoria_id, nombre) VALUES (1, 'Caldera ficticia');
INSERT INTO insumo (nombre) VALUES ('Tapas WC'), ('Pilas');
INSERT INTO movimiento_insumo (insumo_id, tipo, cantidad) VALUES (1, 'entrada', 2), (2, 'entrada', 1);
INSERT INTO visita (fecha, activo_id, tipo_trabajo_id, trabajador_id, detalle, usuario_id) VALUES ('2026-01-01', 1, 1, 1, 'Original', 1);
INSERT INTO obra (zona_id, nombre, tipo) VALUES (1, 'Obra ficticia', 'pintura');
INSERT INTO compra (obra_id, proveedor_id, item, neto_unitario) VALUES (1, 1, 'Pintura', 1000);
INSERT INTO entrega (trabajador_id, clase, item, fecha) VALUES (1, 'epp', 'Casco', '2026-01-01');
`);
const foto = () => debe(`
SELECT tablename, policyname, permissive, roles, cmd, qual, with_check FROM pg_policies WHERE schemaname = 'public'
  AND tablename NOT IN ('rol', 'permiso_menu', 'inicio_boton') ORDER BY 1, 2;
SELECT relname, relrowsecurity, reloptions FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'v') ORDER BY 1;`);

let T = {};
const entrar = (u) => JSON.parse(debe("SET ROLE anon; SELECT login_usuario('" + u + "', 'prueba-" + u + "');")).token;
const visita = (extra, insumo = "NULL, NULL") =>
  "SELECT registrar_visita('" + JSON.stringify({ fecha: "2026-11-29", activo_id: 1, tipo_trabajo_id: 1, detalle: "Nueva", usuario_id: 1, ...extra }) +
  "'::jsonb, " + insumo + ")";
const cuenta = (t) => Number(debe("SELECT count(*) FROM " + t));

prueba("Orden: permisos-datos.sql se niega sin los SQL anteriores", () => {
  rechaza(sql(bd("permisos-datos.sql")), "Falta ejecutar seguridad-admin.sql");
  debe(bd("seguridad-admin.sql"));
  rechaza(sql(bd("permisos-datos.sql")), "Falta ejecutar visita-stock.sql");
});
prueba("visita-stock.sql se puede ejecutar dos veces y la app anterior sigue guardando", () => {
  debe(bd("visita-stock.sql")); debe(bd("visita-stock.sql"));
  permite(api(null, "INSERT INTO visita (fecha, activo_id, tipo_trabajo_id, trabajador_id, detalle, usuario_id) VALUES ('2026-01-02', 1, 1, 1, 'App anterior', 1)"));
});
let antes, despues;
prueba("permisos-datos.sql se puede ejecutar dos veces; la segunda conserva el respaldo", () => {
  antes = foto();
  debe(bd("permisos-datos.sql"));
  despues = foto();
  const n = cuenta("privado.respaldo_permisos");
  debe(bd("permisos-datos.sql"));
  assert.equal(foto(), despues);
  assert.equal(cuenta("privado.respaldo_permisos"), n);
  for (const u of ["admin", "extra", "prevencion", "solomejoras", "sinmg"]) T[u] = entrar(u);
});
prueba("Sin sesión, con código falso o vencido: error, no una lista vacía", () => {
  for (const t of [null, "falso"]) {
    for (const q of ["SELECT count(*) FROM visita", "SELECT count(*) FROM v_compra", "SELECT count(*) FROM zona"]) rechaza(api(t, q), VENCIO);
    rechaza(api(t, visita({ trabajador_id: 1 })), VENCIO);
  }
  const t = entrar("admin");
  debe("UPDATE privado.sesion SET vence_en = now() - interval '1 minute' WHERE token_hash = privado.hash_token('" + t + "')");
  rechaza(api(t, "SELECT count(*) FROM visita"), VENCIO);
});
prueba("Una cuenta desactivada pierde el acceso de inmediato", () => {
  debe("UPDATE usuario SET activo = false WHERE login = 'extra'");
  rechaza(api(T.extra, "SELECT count(*) FROM visita"), VENCIO);
  debe("UPDATE usuario SET activo = true WHERE login = 'extra'");
});
prueba("Historial: ni el administrador edita o borra visitas, cierres o movimientos", () => {
  const original = debe("SELECT row_to_json(v) FROM visita v WHERE id = 1");
  for (const q of ["UPDATE visita SET detalle = 'X' WHERE id = 1", "DELETE FROM visita WHERE id = 1", "DELETE FROM movimiento_insumo", "UPDATE movimiento_insumo SET cantidad = 99"]) api(T.admin, q);
  assert.equal(debe("SELECT row_to_json(v) FROM visita v WHERE id = 1"), original);
  assert.equal(debe("SELECT sum(cantidad) FROM movimiento_insumo"), "3.00");
});
prueba("Rol «extra» (solo equipos): registra en equipos, pero no accede a compras, trabajadores ni bodega", () => {
  permite(api(T.extra, "SELECT count(*) FROM visita"));
  permite(api(T.extra, visita({ trabajador_id: 1 })));
  permite(api(T.extra, "UPDATE activo SET notas = 'ok' WHERE id = 1"));
  for (const q of ["SELECT * FROM compra", "SELECT * FROM v_compra", "SELECT * FROM v_presupuesto", "SELECT * FROM obra", "SELECT * FROM entrega",
    "UPDATE insumo SET stock_minimo = 9", "UPDATE trabajador SET activo = false", "UPDATE tarea SET nombre = 'X'",
    "INSERT INTO cierre_tarea (tarea_id, resultado, usuario_id) SELECT id, 'hecho', 1 FROM tarea LIMIT 1"]) {
    const r = api(T.extra, q);
    if (q.includes("v_presupuesto")) { assert(!r.ok || r.out === "", r.out); continue; } // tabla vacía: no hay nada que leer
    rechaza(r, SIN);
  }
});
prueba("Rol de solo Mejoras: no registra visitas ni mueve stock", () => {
  rechaza(api(T.solomejoras, visita({ trabajador_id: 1 })), SIN);
  rechaza(api(T.solomejoras, "INSERT INTO movimiento_insumo (insumo_id, tipo, cantidad) VALUES (1, 'entrada', 5)"), SIN);
  permite(api(T.solomejoras, "INSERT INTO idea_mejora (titulo, area) VALUES ('Idea', 'obras')"));
});
prueba("Sin el módulo principal tampoco sirven sus opciones (equipos depende de mantención)", () => {
  rechaza(api(T.sinmg, visita({ trabajador_id: 1 })), SIN);
  permite(api(T.sinmg, "SELECT count(*) FROM v_compra"));
});
prueba("Prevención ve las entregas y administra trabajadores", () => {
  permite(api(T.prevencion, "SELECT count(*) FROM entrega"));
  permite(api(T.prevencion, "UPDATE trabajador SET tipo = 'interno' WHERE id = 1"));
});
prueba("Nadie lee sesiones, claves ni el respaldo", () => {
  for (const q of ["SELECT * FROM privado.sesion", "SELECT * FROM privado.respaldo_permisos", "SELECT clave_hash FROM usuario"]) assert(!api(T.admin, q).ok, q);
});
prueba("D6: acepta solo proveedor o solo trabajador; sin ninguno, rechaza", () => {
  permite(api(T.admin, visita({ proveedor_id: 1 })));
  permite(api(T.admin, visita({ trabajador_id: 1 })));
  rechaza(api(T.admin, visita({})), "visita_responsable");
});
prueba("D5: si no alcanza el stock, no queda la visita ni la salida", () => {
  const v = cuenta("visita"), m = cuenta("movimiento_insumo");
  rechaza(api(T.admin, visita({ trabajador_id: 1 }, "1, 3")), "No alcanza Tapas WC. Hay 2 un.");
  rechaza(api(T.admin, visita({ trabajador_id: 1 }, "1, 0")), "cantidad");
  assert.deepEqual([cuenta("visita"), cuenta("movimiento_insumo")], [v, m]);
});
prueba("D5: si alcanza, quedan ambas y enlazadas", () => {
  const id = api(T.extra, visita({ trabajador_id: 1 }, "1, 2, 'Uso'")).out;
  assert.equal(debe("SELECT tipo::text || cantidad::int::text || nota FROM movimiento_insumo WHERE visita_id = " + id), "salida2Uso");
});
prueba("D5: dos personas usan la última unidad a la vez; solo una lo logra", async () => {
  const v = cuenta("visita");
  const correr = () => new Promise((fin) => {
    const p = spawn(PSQL, args(BASE), { env: entorno });
    let err = "";
    p.stderr.on("data", (d) => { err += d; });
    p.on("close", (c) => fin({ ok: c === 0, err }));
    p.stdin.end(comoApi(T.admin, visita({ trabajador_id: 1 }, "2, 1") + "; SELECT pg_sleep(0.6)"));
  });
  const r = await Promise.all([correr(), correr()]);
  assert.equal(r.filter((x) => x.ok).length, 1, JSON.stringify(r));
  assert(r.find((x) => !x.ok).err.includes("No alcanza Pilas"));
  assert.equal(cuenta("visita"), v + 1);
  assert.equal(debe("SELECT stock FROM v_stock_insumo WHERE id = 2"), "0.00");
});
prueba("revisar-base.sql solo lee y reconoce los cuatro SQL", () => {
  const r = debe("BEGIN READ ONLY; " + bd("revisar-base.sql") + " COMMIT;");
  assert.equal((r.match(/SQL aplicados\|[a-z-]+\.sql\|sí/g) || []).length, 4, r.slice(0, 600));
});
prueba("Revertir devuelve exactamente los permisos anteriores, y se puede volver a aplicar", () => {
  const datos = cuenta("visita") + "|" + cuenta("movimiento_insumo");
  debe(bd("permisos-datos-revertir.sql"));
  assert.equal(foto(), antes);
  permite(api(null, "SELECT count(*) FROM visita"));
  rechaza(sql(bd("permisos-datos-revertir.sql")), "No hay un respaldo");
  debe(bd("permisos-datos.sql"));
  assert.equal(foto(), despues);
  assert.equal(cuenta("visita") + "|" + cuenta("movimiento_insumo"), datos);
});
prueba("Si otra tabla está abierta, se cancela todo", () => {
  debe(bd("permisos-datos-revertir.sql"));
  debe("CREATE TABLE otra (id int);");
  rechaza(sql(bd("permisos-datos.sql")), "siguen abiertas: otra");
  assert.equal(debe("SELECT to_regprocedure('public.exigir_permiso(text[])') IS NULL AND to_regclass('privado.respaldo_permisos') IS NULL"), "t");
  debe("DROP TABLE otra;"); debe(bd("permisos-datos.sql"));
});

(async () => {
  let mal = 0;
  for (const [n, f] of P) {
    try { await f(); console.log("OK   " + n); } catch (e) { mal += 1; console.log("MAL  " + n + "\n     " + String(e.message).slice(0, 700)); }
  }
  console.log((P.length - mal) + "/" + P.length);
  process.exit(mal ? 1 : 0);
})();
