/* Revisa el catálogo de la Ayuda contra las pantallas reales. Sin dependencias.
   Uso (desde la carpeta CAPSTONE):  node pruebas/validar-ayuda.js
   Termina con código 1 si encuentra un error. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..", "sistema");
const leer = (p) => fs.readFileSync(path.join(RAIZ, p), "utf8");
const errores = [];
const avisos = [];

const w = {};
vm.runInNewContext(leer("js/ayuda-datos.js"), { window: w });
const D = w.AYUDA_DATOS;

const app = leer("js/app.js");
const menu = vm.runInNewContext("(" + app.match(/const PAGINA_MENU = (\{[\s\S]*?\});/)[1] + ")");
const codigos = new Set(["todos", "admin", "escribir", ...Object.values(menu)]);
const ids = D.tutoriales.map((t) => t.id);
const cats = D.categorias.map((c) => c.id);
const iconos = [...leer("js/ayuda.js").match(/const ICONOS = \{([\s\S]*?)\n  \};/)[1].matchAll(/^\s+(\w+):/gm)].map((m) => m[1]);

const vistas = {};
fs.readdirSync(path.join(RAIZ, "vistas")).forEach((f) => { vistas[f] = leer("vistas/" + f); });
const fuentes = Object.values(vistas).join("\n") +
  fs.readdirSync(path.join(RAIZ, "js")).filter((f) => f.endsWith(".js") && !f.startsWith("ayuda") && f !== "datos-mg.js")
    .map((f) => leer("js/" + f)).join("\n") +
  fs.readdirSync(path.join(RAIZ, "bd")).filter((f) => f.endsWith(".sql")).map((f) => leer("bd/" + f)).join("\n");

if (new Set(ids).size !== ids.length) errores.push("Hay identificadores de tutorial repetidos.");
const ref = (de, lista) => (lista || []).forEach((i) => { if (!ids.includes(i)) errores.push(de + " enlaza a un tutorial que no existe: " + i); });

for (const t of D.tutoriales) {
  for (const k of ["titulo", "categoria", "descripcion", "objetivo", "resultado", "accion", "ruta"]) if (!t[k]) errores.push(t.id + ": falta " + k);
  for (const k of ["palabras", "permisos", "pasos", "relacionados"]) if (!Array.isArray(t[k]) || !t[k].length) errores.push(t.id + ": falta " + k);
  if (!cats.includes(t.categoria)) errores.push(t.id + ": categoría desconocida " + t.categoria);
  if (t.icono && !iconos.includes(t.icono)) errores.push(t.id + ": ícono desconocido " + t.icono);
  (t.permisos || []).forEach((p) => { if (!codigos.has(p)) errores.push(t.id + ": permiso desconocido " + p); });
  for (const r0 of [t.ruta, ...(t.accesos || []).map((a) => a[1]), ...(t.guia || []).map((g) => g.p)]) {
    const r = String(r0).split("?")[0];
    if (!vistas[r]) errores.push(t.id + ": la pantalla " + r + " no existe");
    else if (r !== "inicio.html" && menu[r] && !t.permisos.includes(menu[r]) && !t.permisos.includes("admin")) {
      errores.push(t.id + ": " + r + " pide el permiso " + menu[r] + " y el tutorial no lo exige");
    }
  }
  ref(t.id, t.relacionados);
  if ((t.relacionados || []).includes(t.id)) errores.push(t.id + ": se relaciona consigo mismo");
  (t.guia || []).forEach((g, i) => {
    if (!g.sel || !g.t || !g.x) errores.push(t.id + ": el paso guiado " + (i + 1) + " está incompleto");
    [...(g.sel + " " + (g.hasta || "")).matchAll(/#([\w-]+)/g)].map((m) => m[1]).forEach((id) => {
      if (!new RegExp('id="' + id + '"|id=\\\\"' + id + '\\\\"|\\.id = "' + id + '"|"#' + id + '"|id="\' \\+').test(fuentes) && !fuentes.includes('id="' + id + '"') && !fuentes.includes("id=\\\"" + id)) {
        if (!fuentes.includes(id)) errores.push(t.id + ": el paso guiado usa #" + id + " y no existe en las pantallas");
      }
    });
  });
  (t.botones || []).forEach((b) => {
    const x = b.replace(/ \(.*/, "");
    if (!["≡", "←", "→"].includes(x) && !fuentes.includes(x)) errores.push(t.id + ": el botón «" + x + "» no aparece en las pantallas");
  });
  (t.errores || []).forEach(([e]) => {
    if (/\.$/.test(e) && !fuentes.includes(e.replace(/…?\.$/, "")) && !leer("js/bd-fichas.js").includes(e.replace(/\.$/, ""))) {
      avisos.push(t.id + ": mensaje de error a revisar: " + e);
    }
  });
}
D.preguntas.forEach((p) => { ref(p.pregunta, p.tutoriales); if (!p.permisos) errores.push("Pregunta sin permisos: " + p.pregunta); });
D.limites.forEach((l) => {
  ref(l.titulo, l.tutoriales);
  l.claves.forEach((c) => { if (!D.sinonimos[c]) errores.push("Límite con clave desconocida: " + c); });
  l.lineas.forEach((x) => x.permisos.forEach((p) => { if (!codigos.has(p)) errores.push("Límite con permiso desconocido: " + p); }));
});
D.verbos.forEach((v) => { if (!D.sinonimos[v]) errores.push("Verbo sin grupo de sinónimos: " + v); });
const vistos = {};
Object.entries(D.sinonimos).forEach(([g, l]) => l.forEach((p) => {
  if (vistos[p]) errores.push("Sinónimo repetido: " + p);
  vistos[p] = g;
}));
D.tutoriales.filter((t) => t.video).forEach((t) => ["mp4", "jpg"].forEach((e) => {
  if (!fs.existsSync(path.join(RAIZ, "videos", t.id + "." + e))) errores.push(t.id + ": falta videos/" + t.id + "." + e);
}));

console.log("Tutoriales: " + ids.length + " · con recorrido guiado: " + D.tutoriales.filter((t) => t.guia).length +
  " · de lectura: " + D.tutoriales.filter((t) => t.lectura).length + " · con video: " + D.tutoriales.filter((t) => t.video).length);
cats.forEach((c) => console.log("  " + c.padEnd(16) + D.tutoriales.filter((t) => t.categoria === c).length));
avisos.forEach((a) => console.log("Aviso: " + a));
if (errores.length) {
  errores.forEach((e) => console.log("ERROR: " + e));
  process.exit(1);
}
console.log("Catálogo sin errores.");
