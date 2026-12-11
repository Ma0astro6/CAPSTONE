# Rutina de respaldo

Cómo sacar el respaldo está en `GUIA_PUBLICACION.md`, paso 1 (`pg_dump` y la comprobación con `pg_restore --list`). Aquí está **cuándo** hacerlo, **dónde** guardarlo y **cómo probarlo**.

## Cuándo

| Momento | Por qué |
|---|---|
| Antes de ejecutar cualquier SQL en Supabase | Si algo sale mal, se puede volver atrás |
| Antes de publicar una versión nueva en `main` | Lo mismo |
| El primer día hábil de cada mes | Para no perder más de un mes de registros |

Revisa también en Supabase, **Database → Backups**, qué respaldos automáticos incluye el plan del proyecto. No reemplazan este respaldo: no se pueden descargar en todos los planes.

## Dónde

- Nombre: `respaldo-elalmendro-AAAA-MM-DD.dump`.
- Dos copias: una en el computador del responsable y otra en una carpeta privada (por ejemplo, el Drive del hotel con acceso restringido).
- **Nunca en GitHub ni en el sitio publicado.** Tiene datos de trabajadores y claves protegidas.
- Conserva al menos los últimos 3 respaldos mensuales.

## Qué no incluye

- **Papeles de los trabajadores** (Storage, bucket `trabajadores`). Descárgalos desde Supabase, **Storage → trabajadores**, y guárdalos junto al respaldo.
- **Videos de la Ayuda:** están en GitHub (`sistema/videos`).

## Probar que se puede restaurar (cada 3 meses)

Un respaldo que nunca se probó puede no servir. Pruébalo en tu computador, **nunca sobre la base del hotel**:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U postgres prueba_respaldo
& "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" -U postgres -d prueba_respaldo --no-owner --no-privileges "$HOME\respaldo-elalmendro-AAAA-MM-DD.dump"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d prueba_respaldo -c "SELECT count(*) AS visitas FROM public.visita;"
& "C:\Program Files\PostgreSQL\18\bin\dropdb.exe" -U postgres prueba_respaldo
```

El número de visitas debe parecerse al que muestra el sistema. Algunos avisos sobre roles o esquemas que no existen en tu computador (`anon`, `extensions`, `storage`) son normales.

## Copia legible para Don Andrés

Además del respaldo técnico, una vez al mes descarga desde **Informes** el **Historial de visitas** del año y el **Stock de bodega** en Excel. Sirven para revisar sin conocimientos técnicos, pero **no reemplazan** el respaldo: no se pueden restaurar en la base.
