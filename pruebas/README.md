# Pruebas automáticas

Ninguna prueba se conecta a la base real del hotel.

## Pantallas: `node pruebas/correr.js`

Desde la carpeta `CAPSTONE`. Necesita Node 18 o más y Edge o Chrome instalados. No hay que instalar nada más.

1. Revisa el catálogo de la Ayuda contra las pantallas reales (`validar-ayuda.js`).
2. Levanta un servidor local (`servidor.js`) que reemplaza Supabase por una base simulada en memoria (`mock-supabase.js`, datos ficticios en `semilla.js`) y bloquea cualquier conexión externa.
3. Abre `pruebas.html` en el navegador sin ventana y ejecuta los casos de `casos.js`: carga de todas las vistas, permisos, altas, ediciones, Mejoras, Presupuesto, Informes y Excel, papeles con enlace temporal, modo solo consulta, buscador de la Ayuda y los 14 recorridos guiados.

Para correr solo algunos casos: `node pruebas/correr.js "Mejoras"`.
Para verlos en pantalla: `node pruebas/servidor.js` y abre `http://127.0.0.1:4180/pruebas/pruebas.html`.

## SQL: `bash pruebas/sql/probar-sql.sh`

Desde Git Bash, en la carpeta `CAPSTONE`. Necesita PostgreSQL instalado (por defecto en `C:\Program Files\PostgreSQL\18\bin`; si está en otra carpeta, usa la variable `PG_BIN`).

Crea un PostgreSQL temporal que imita Supabase (roles `anon` y `authenticated`, encabezado `x-sesion` y Storage). Ahí carga los SQL de producción en orden, aplica la v66, prueba qué puede hacer cada tipo de usuario y prueba los SQL de reversa. Al terminar, borra todo.

## Qué no cubren

- La base real de Supabase ni su Storage. En particular, si Storage recibe la sesión: eso se prueba en el paso 6 de `sistema/bd/GUIA_PUBLICACION.md`.
- Celulares reales y lectores de pantalla.
