# Guía para publicar sin perder datos

Sigue los pasos **en orden**. Si algo no resulta como dice la guía, detente y no sigas con el siguiente.
Elige un momento en que nadie use el sistema y avisa a Don Andrés. Al final, todos tendrán que salir y volver a entrar.

| Archivo | Qué hace | ¿Funciona con la app publicada (v60)? |
|---|---|---|
| `revisar-base.sql` | Solo lee y muestra cómo está la base | Sí |
| `visita-stock.sql` | D5 y D6 | Sí |
| `seguridad-admin.sql` | Protege cuentas, roles y permisos | Sí, pero **Usuarios** no carga hasta publicar el código nuevo |
| `permisos-datos.sql` | Aplica permisos por rol en los datos | **No.** Va al final |
| `permisos-datos-revertir.sql` | Deshace `permisos-datos.sql` | — |

No ejecutes `esquema.sql` ni una versión anterior de `roles.sql` en la base del hotel.

## 1. Respaldo

Sin un respaldo comprobado, no sigas.

1. En Supabase, abre el proyecto, presiona **Connect** y busca **Session pooler**. Ahí están el servidor (*host*) y el usuario (*user*).
2. En PowerShell, reemplaza `SERVIDOR` y `USUARIO`. El programa pedirá la contraseña de la base. **No la escribas en el comando ni la compartas.**

   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" -h SERVIDOR -p 5432 -U USUARIO -d postgres -n public -Fc -f "$HOME\respaldo-elalmendro.dump"
   ```

3. Comprueba que se pueda leer. Debe mostrar una lista que incluya `TABLE DATA public visita`:

   ```powershell
   & "C:\Program Files\PostgreSQL\18\bin\pg_restore.exe" --list "$HOME\respaldo-elalmendro.dump"
   ```

4. Guarda otra copia fuera del computador, en un lugar privado. Tiene datos del hotel y claves protegidas: **no la subas a GitHub**.

El respaldo no incluye los archivos de los trabajadores guardados en Storage. Estos SQL tampoco los modifican.

Si hay que restaurarlo, no lo hagas directamente sobre la base en uso: pide ayuda y pruébalo antes en una base aparte.

## 2. Revisar la base

En **SQL Editor**, ejecuta `revisar-base.sql` y guarda el resultado. No muestra datos del hotel. Comprueba que:

- PostgreSQL sea 15 o posterior.
- `cierre-visitas.sql` diga **sí**.
- No haya tablas, vistas ni funciones que no estén en los archivos de `bd/`. Si aparece alguna, detente y pide que la revisen.

## 3. D5 y D6

Ejecuta `visita-stock.sql`. La app publicada debe seguir funcionando: entra y abre una lista.

## 4. Cuentas y código nuevo, sin pausa entre ambos

1. Ten lista la versión nueva para publicarla (v63).
2. Ejecuta `seguridad-admin.sql`. Si da un error, no se aplica nada: detente.
3. **Publica el código de inmediato.**
4. Abre el enlace público, recarga con **Ctrl + F5**, sal y vuelve a entrar.
5. En la página, presiona **F12** y abre **Red** (*Network*). Al recargar, deben aparecer `app.js?v=63` y `supabase-client.js?v=1`. Si no, la versión nueva aún no está publicada: espera.
6. Comprueba que:
   - **Usuarios** cargue con la cuenta de administrador.
   - Las listas, el calendario y Bodega carguen.
   - Se pueda registrar una visita **real**, idealmente una que use un insumo. No inventes una: quedará en el historial.

**Si falla:** vuelve a publicar la versión anterior (commit `be462b8`). Todo debería funcionar como antes, excepto **Usuarios**. No ejecutes el `roles.sql` anterior: volvería a abrir el acceso a las cuentas.

## 5. Permisos por rol

Continúa solo si todo el paso 4 funcionó.

1. Ejecuta `permisos-datos.sql`. Si dice que hay tablas abiertas, no se aplicó nada: guarda el mensaje y detente.
2. Sal y vuelve a entrar con **cada tipo de usuario**. Comprueba que pueda abrir sus pantallas y que no aparezca «No tienes permiso» en algo que sí debe usar.
3. Cierra una cita real desde **Cierre del día**. Debe salir de la lista, y la visita original debe quedar igual.
4. Ejecuta de nuevo `revisar-base.sql`. Los cuatro SQL deben decir **sí**.

**Si falla:** ejecuta `permisos-datos-revertir.sql`. Devuelve los permisos anteriores sin cambiar datos. Hazlo **antes** de volver a publicar un código anterior, porque ese código no funciona con los permisos nuevos.

## 6. Validación con Don Andrés

Háganlo en su celular y con trabajos reales. Anoten la fecha, quién participó y el resultado.

| N.º | Prueba | Resultado |
|---|---|---|
| 1 | Entra y entiende los íconos del inicio | |
| 2 | Encuentra un equipo y revisa su historial | |
| 3 | Registra una visita hecha por una persona | |
| 4 | Registra una visita hecha solo por una empresa | |
| 5 | Usa un insumo y comprueba el stock en Bodega | |
| 6 | Marca «Se hizo» y «Quedó pendiente» en Cierre del día | |
| 7 | Confirma si necesita editar los datos fijos de Mejoras y la Gantt | |
| 8 | Aprueba lo que puede ver y hacer cada tipo de usuario | |

## Qué queda fuera

- **Archivos de los trabajadores:** el espacio de archivos es público, así que quien tenga el enlace de un archivo puede abrirlo. Hay que cambiarlo aparte, junto con la forma en que la app abre los archivos.
- **Permisos por tabla:** quien puede registrar visitas en un módulo también podría hacerlo en otro si llama directamente a la base.
- **Claves visibles en el login:** siguen por decisión del equipo durante la prueba. Mientras estén ahí, cualquier persona con el enlace puede entrar con esas cuentas, aunque los permisos estén activos. Hay que cambiarlas y quitarlas antes del uso diario.
