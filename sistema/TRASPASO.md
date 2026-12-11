# Traspaso técnico — Sistema de Obras, Mantención y Mejora (Elalmendro Ecohotel)

Documento para quien continúe el sistema. Versión del código: **v66**. Está actualizado a diciembre de 2026.

## 1. Qué es

Aplicación web para el jefe de Obras, Mantención y Mejora del hotel y su equipo. Registra mantenciones de equipos, predio y habitaciones, reactivas, prevención, mejoras (ideas, plan anual y proyectos), remodelaciones (obras, compras, hitos), bodega de insumos y presupuesto. Tiene un Centro de Ayuda con tutoriales, recorridos guiados y videos.

## 2. Arquitectura

- **HTML, CSS y JavaScript puros.** No hay Node.js, compilador ni dependencias en el navegador, salvo `supabase-js` desde un CDN.
- **Supabase (PostgreSQL)** como base de datos y Storage. La app se conecta directo con la clave pública (`js/config.js`).
- **Publicación:** lo que llega a `main` en GitHub se publica solo (GitHub Pages y Netlify, conectados al mismo repositorio).

| Carpeta | Contenido |
|---|---|
| `index.html` | Login |
| `vistas/` | Una página por pantalla. Cada una llama a `mount()` de `js/app.js` |
| `js/app.js` | Sesión, barra superior, permisos de pantalla, carta Gantt, cierre del día, refresco automático, ventana de formulario (`formularioModal`), carga de Ayuda y Excel |
| `js/bd-fichas.js` | Fichas de mantención (equipos, predio, habitaciones, reactivas, prevención): leer, crear, corregir y registrar visitas |
| `js/catalogo.js`, `js/equipos.js` | Listas, Crear y Buscar |
| `js/mejoras.js`, `js/informes.js`, `js/remodelaciones.js`, `js/stock.js`, `js/trabajadores.js`, `js/usuarios.js`, `js/calendario.js` | Lógica de cada módulo |
| `js/excel.js` | Crea archivos .xlsx en el navegador, sin bibliotecas |
| `js/ayuda*.js`, `css/ayuda.css`, `videos/` | Centro de Ayuda. El contenido está en `js/ayuda-datos.js` |
| `bd/` | SQL, guía de publicación, rutina de respaldo y modelo de datos |
| `../pruebas/` | Pruebas automáticas (ver `pruebas/README.md`) |

**Versiones en caché:** cada `<script>` y `<link>` lleva `?v=N`. Si cambias un archivo, sube su número en todas las páginas que lo usan. Los archivos de la Ayuda y `excel.js` usan `AYUDA_VER` en `app.js`.

**Saltos de línea:** el repositorio tiene `.gitattributes` con `* -text`. Git guarda cada archivo tal como está. No mezcles CRLF y LF dentro de un mismo archivo.

## 3. Datos

El modelo está en `bd/MODELO_DATOS.md` y `bd/esquema.sql`. Reglas acordadas con el cliente:

- El historial de visitas **solo crece**: nadie edita ni borra visitas. El Cierre del día agrega una visita nueva enlazada a la cita (`origen_visita_id`, `origen_fecha`).
- La última fecha, el stock, el IVA y los totales se **calculan**; no se escriben a mano.
- Las fichas de mantención guardan sus columnas de pantalla en `notas` (JSON). Su `codigo` es `mg:<lista>:<n>`: así las encuentra cada lista.
- Las barras del plan del hotel y del plan anual de Mejoras son tareas con `codigo` `gantt:…`. La carta Gantt las lee de la base.

## 4. Seguridad y permisos

1. **Sesión:** `login_usuario` entrega un código. El navegador lo envía en el encabezado `x-sesion` y la base guarda solo su hash (`privado.sesion`).
2. **Pantallas:** `permiso_menu` (opción visible por tipo de usuario). `app.js` oculta lo que el tipo no puede abrir.
3. **Datos:** cada tabla tiene reglas RLS. Leer pide `exigir_permiso([módulos])`, y registrar, cambiar o quitar pide `exigir_escritura([módulos])`. Ver `bd/v66-permisos.sql`.
4. **Solo consulta:** la opción `escribir` («Puede guardar» en Permisos). Sin ella, la base rechaza cualquier escritura y la pantalla oculta los botones que guardan.
5. **Administración:** funciones `SECURITY DEFINER` de `bd/seguridad-admin.sql`, que comprueban que la cuenta sea de un administrador.
6. **Papeles:** bucket privado y enlaces de 2 minutos (`bd/v66-papeles-privados.sql`).

Pendientes conocidos: los permisos son por tabla, no por ficha; las claves de prueba están visibles en el login por decisión del equipo; no hay alertas por correo.

## 5. Cómo trabajar

- **Probar antes de publicar:** `node pruebas/correr.js` (pantallas, con base simulada) y `bash pruebas/sql/probar-sql.sh` (SQL, con PostgreSQL local). Ninguna toca la base real.
- **Cambiar la base:** escribe un SQL nuevo en `bd/`, con comprobación al final y un SQL para deshacerlo. Pruébalo con `pruebas/sql/`, haz un respaldo (`bd/RESPALDO.md`) y ejecútalo en el SQL Editor de Supabase **antes** de publicar el código que lo usa.
- **Publicar:** sigue `bd/GUIA_PUBLICACION.md`. Lo que llega a `main` queda público de inmediato.
- **Agregar un tutorial:** suma un objeto a `TUTORIALES` en `js/ayuda-datos.js` (el comentario del inicio explica cada campo) y corre `node pruebas/validar-ayuda.js`.
- **Agregar un video:** deja `videos/<id>.mp4` y `videos/<id>.jpg`, y agrega `video: { orden, titulo, dura }` al tutorial. Usa solo datos de ejemplo: los archivos quedan públicos.

## 6. Estado al traspasar

- Publicada: v65 (videos de la Ayuda). Lista para publicar: **v66** (este documento). Antes de publicarla hay que ejecutar `bd/v66-permisos.sql`.
- Pendiente: validación con Don Andrés en uso real (`Validacion/Acta_piloto_Elalmendro.md`).
