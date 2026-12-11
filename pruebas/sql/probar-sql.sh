#!/bin/bash
# Prueba los SQL en un PostgreSQL temporal que imita Supabase (roles anon/authenticated, encabezado x-sesion, Storage).
# No toca la base real. Necesita PostgreSQL instalado (initdb, pg_ctl, psql).
# Uso (Git Bash, desde la carpeta CAPSTONE):  bash pruebas/sql/probar-sql.sh
# Variables opcionales: PG_BIN (carpeta bin de PostgreSQL), PUERTO (por defecto 55440).
set -u
AQUI="$(cd "$(dirname "$0")" && pwd)"
BD="$AQUI/../../sistema/bd"
PG_BIN="${PG_BIN:-/c/Program Files/PostgreSQL/18/bin}"
PUERTO="${PUERTO:-55440}"
TMP="$(mktemp -d)"
win() { if command -v cygpath >/dev/null; then cygpath -w "$1"; else echo "$1"; fi; }
P() { PGCLIENTENCODING=UTF8 "$PG_BIN/psql" -X -q -v ON_ERROR_STOP=1 -p "$PUERTO" -U postgres "$@"; }
FALLAS=0

"$PG_BIN/initdb" -D "$(win "$TMP/datos")" -U postgres -A trust -E UTF8 --locale=C >/dev/null || exit 1
"$PG_BIN/pg_ctl" -D "$(win "$TMP/datos")" -o "-p $PUERTO" -l "$(win "$TMP/log.txt")" -w start >/dev/null 2>&1 </dev/null
trap '"$PG_BIN/pg_ctl" -D "$(win "$TMP/datos")" -m fast stop >/dev/null 2>&1; rm -rf "$TMP"' EXIT

montar() {
  P -d postgres -c "DROP DATABASE IF EXISTS hotel" -c "CREATE DATABASE hotel" -c "ALTER DATABASE hotel SET search_path TO public, extensions" >/dev/null 2>&1
  P -d hotel -f "$(win "$AQUI/supabase-simulado.sql")" >/dev/null || { echo "No se pudo preparar la base."; exit 1; }
  for f in esquema roles seguridad-admin cierre-visitas visita-stock permisos-datos; do
    if P -d hotel -f "$(win "$BD/$f.sql")" 2>&1 | grep -i "error"; then echo "Falló $f.sql"; exit 1; fi
  done
  P -d hotel -f "$(win "$AQUI/datos-prueba.sql")" >/dev/null && P -d hotel -c "INSERT INTO prueba.tok VALUES ('nadie','x')" >/dev/null
}

aplicar() { # archivo
  if P -d hotel -f "$(win "$BD/$1")" 2>&1 | grep -i "error"; then echo "✘ $1 dio error"; FALLAS=$((FALLAS+1)); else echo "✔ $1 se aplicó"; fi
}

caso() { # login esperado(OK|ERR) sql descripción
  local out r
  out=$(printf "%s\n" "SELECT token AS t FROM prueba.tok WHERE login='$1' \\gset" \
    "SELECT set_config('request.headers', '{\"x-sesion\":\"' || :'t' || '\"}', false) \\g /dev/null" \
    "BEGIN;" "SET LOCAL ROLE anon;" "$3" "ROLLBACK;" | PGCLIENTENCODING=UTF8 "$PG_BIN/psql" -X -q -p "$PUERTO" -U postgres -d hotel 2>&1)
  if echo "$out" | grep -q "ERROR"; then r=ERR; else r=OK; fi
  if [ "$r" = "$2" ]; then echo "✔ $4"; else echo "✘ $4 (esperaba $2, dio $r: $(echo "$out" | grep -m1 ERROR))"; FALLAS=$((FALLAS+1)); fi
}

echo "== Base igual a producción (v65)"
montar
P -d hotel -c "INSERT INTO storage.buckets VALUES ('otro','otro',true) ON CONFLICT DO NOTHING; INSERT INTO storage.objects (bucket_id,name) VALUES ('trabajadores','1/a.pdf'),('otro','x.png');" >/dev/null
caso nadie OK "SELECT 1/(count(*)::int) FROM storage.objects WHERE bucket_id='trabajadores';" "Antes de la v66, los papeles están abiertos"

echo "== v66"
aplicar v66-permisos.sql
aplicar v66-permisos.sql
aplicar v66-papeles-privados.sql
caso inv OK  "SELECT 1/(count(*)::int) FROM activo;" "Invitado consulta equipos"
caso inv ERR "SELECT public.registrar_visita('{\"fecha\":\"2026-12-11\",\"activo_id\":1,\"tipo_trabajo_id\":1,\"trabajador_id\":1,\"detalle\":\"x\",\"usuario_id\":3}'::jsonb);" "Invitado no registra visitas"
caso inv ERR "UPDATE activo SET notas = notas;" "Invitado no corrige fichas"
caso inv ERR "INSERT INTO cierre_tarea (tarea_id, fecha, resultado, usuario_id) SELECT id, current_date, 'hecho', 3 FROM tarea LIMIT 1;" "Invitado no marca el Cierre del día"
caso inv ERR "SELECT count(*) FROM idea_mejora;" "Invitado no ve Mejoras"
caso man OK  "UPDATE idea_mejora SET titulo='x' RETURNING id;" "Mantención edita ideas"
caso man OK  "INSERT INTO proyecto (nombre) VALUES ('P');" "Mantención crea proyectos"
caso man OK  "INSERT INTO tarea (pilar, tipo, codigo, nombre) VALUES ('ME','plan_anual','gantt:me1','Plan');" "Mantención pasa ideas al plan"
caso man OK  "INSERT INTO presupuesto_anual (anio,pilar,monto) VALUES (2026,'RE',100) ON CONFLICT (anio,pilar) DO UPDATE SET monto=EXCLUDED.monto;" "Mantención guarda el presupuesto"
caso man OK  "UPDATE proveedor SET rubro='X' RETURNING id;" "Mantención edita proveedores"
caso man OK  "UPDATE tarea SET nombre=nombre WHERE tipo='hito_obra';" "Mantención edita hitos"
caso man OK  "DELETE FROM visita; SELECT 1/(count(*)::int) FROM visita;" "Nadie borra visitas"
caso ext ERR "UPDATE proveedor SET rubro='X';" "Extra no edita proveedores"
caso ext ERR "INSERT INTO idea_mejora (titulo, area, proponente) VALUES ('I','obras','E');" "Extra no crea ideas"
caso ext OK  "INSERT INTO activo (categoria_id, nombre, codigo) VALUES (1,'Nuevo','mg:maquinas:z1');" "Extra agrega equipos"
caso pre OK  "SELECT 1/(count(*)::int) FROM storage.objects WHERE bucket_id='trabajadores';" "Prevención ve los papeles"
caso pre OK  "INSERT INTO storage.objects (bucket_id,name) VALUES ('trabajadores','1/b.pdf');" "Prevención sube papeles"
caso ext ERR "SELECT count(*) FROM storage.objects WHERE bucket_id='trabajadores';" "Extra no ve papeles"
caso nadie ERR "SELECT count(*) FROM storage.objects WHERE bucket_id='trabajadores';" "Sin sesión no se ven papeles"
caso nadie OK "SELECT 1/(count(*)::int) FROM storage.objects WHERE bucket_id='otro';" "Otro bucket sigue igual"
caso nadie ERR "SELECT count(*) FROM activo;" "Sin sesión no se lee nada"

echo "== Reversas"
aplicar v66-papeles-revertir.sql
if P -d hotel -f "$(win "$BD/v66-revertir.sql")" 2>&1 | grep -q "Ejecuta primero permisos-datos.sql"; then echo "✔ v66-revertir avisa el orden correcto"; else echo "✘ v66-revertir no avisó el orden"; FALLAS=$((FALLAS+1)); fi
aplicar permisos-datos.sql
aplicar v66-revertir.sql
caso nadie OK "SELECT 1/(count(*)::int) FROM storage.objects WHERE bucket_id='trabajadores';" "Tras revertir, los papeles vuelven a estar como antes"
caso inv OK "INSERT INTO idea_mejora (titulo, area, proponente) VALUES ('I9','obras','I');" "Tras revertir, Invitado vuelve a sus permisos anteriores"

echo
if [ "$FALLAS" = 0 ]; then echo "Todas las pruebas SQL pasaron."; else echo "$FALLAS pruebas SQL fallaron."; exit 1; fi
