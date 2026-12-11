/* Servidor local para las pruebas. Sirve sistema/ y reemplaza Supabase por la base simulada.
   Bloquea cualquier conexión externa (Content-Security-Policy), así ninguna prueba toca la base real.
   Uso: node pruebas/servidor.js [puerto]   (por defecto 4180) */
const http = require("http");
const fs = require("fs");
const path = require("path");

const SISTEMA = path.join(__dirname, "..", "sistema");
const PRUEBAS = __dirname;
const PUERTO = Number(process.argv[2]) || 4180;
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4", ".svg": "image/svg+xml" };

function servir(res, archivo, url) {
  let datos = fs.readFileSync(archivo);
  const ext = path.extname(archivo);
  if (ext === ".html") {
    datos = datos.toString().replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2"><\/script>/,
      '<script src="/pruebas/semilla.js"></script><script src="/pruebas/mock-supabase.js"></script>')
      .replace(/<link[^>]+fonts\.googleapis[^>]+>/g, "");
  }
  if (url.endsWith("/js/config.js")) datos = 'window.SUPABASE_URL = "http://base-simulada.test"; window.SUPABASE_ANON_KEY = "simulada";';
  res.writeHead(200, {
    "Content-Type": TIPOS[ext] || "application/octet-stream",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: about:; connect-src 'self' blob: data:; img-src 'self' data: blob:; media-src 'self' blob:"
  });
  res.end(datos);
}

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (url === "/__vistas") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(fs.readdirSync(path.join(SISTEMA, "vistas")).filter((f) => f.endsWith(".html"))));
    return;
  }
  const base = url.startsWith("/pruebas/") ? PRUEBAS : SISTEMA;
  let archivo = path.join(base, url.replace(/^\/pruebas\//, "/").replace(/^\/$/, "/index.html"));
  if (!path.extname(archivo) && fs.existsSync(archivo + ".html")) archivo += ".html";   // enlaces sin .html
  if (!archivo.startsWith(base) || !fs.existsSync(archivo) || !fs.statSync(archivo).isFile()) {
    res.writeHead(404);
    res.end("No existe");
    return;
  }
  servir(res, archivo, url);
});

if (require.main === module) servidor.listen(PUERTO, "127.0.0.1", () => console.log("Pruebas en http://127.0.0.1:" + PUERTO + "/pruebas/pruebas.html"));
module.exports = { servidor };
