/* Corre todas las pruebas sin abrir ventanas. Sin dependencias: usa Edge (o Chrome) y Node 18+.
   Uso (desde la carpeta CAPSTONE):  node pruebas/correr.js [parte del nombre de un caso]
   1. Revisa el catálogo de la Ayuda.  2. Levanta el servidor con la base simulada.
   3. Abre pruebas.html en el navegador sin ventana y espera el resultado.
   Termina con código 1 si algo falla. */
const { spawn, execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { servidor } = require("./servidor");

const PUERTO = 4180;
const DEPURACION = 9333;
const NAVEGADORES = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
];
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log("== Catálogo de la Ayuda");
  try {
    execFileSync(process.execPath, [path.join(__dirname, "validar-ayuda.js")], { stdio: "inherit" });
  } catch (e) {
    process.exitCode = 1;
  }

  const exe = NAVEGADORES.find((p) => fs.existsSync(p));
  if (!exe) throw new Error("No encontré Edge ni Chrome.");
  await new Promise((r) => servidor.listen(PUERTO, "127.0.0.1", r));
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), "pruebas-elalmendro-"));
  const nav = spawn(exe, ["--headless=new", "--remote-debugging-port=" + DEPURACION, "--user-data-dir=" + perfil,
    "--no-first-run", "--disable-extensions", "--window-size=1400,1000", "about:blank"], { stdio: "ignore" });

  let ws;
  try {
    let pagina;
    for (let i = 0; i < 50 && !pagina; i += 1) {
      try {
        const lista = await (await fetch("http://127.0.0.1:" + DEPURACION + "/json")).json();
        pagina = lista.find((x) => x.type === "page");
      } catch (e) { /* el navegador aún no abre */ }
      if (!pagina) await espera(200);
    }
    if (!pagina) throw new Error("El navegador no respondió.");
    ws = new WebSocket(pagina.webSocketDebuggerUrl);
    await new Promise((r, m) => { ws.onopen = r; ws.onerror = m; });
    let id = 0;
    const pendientes = {};
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pendientes[m.id]) { pendientes[m.id](m); delete pendientes[m.id]; }
    };
    const cdp = (method, params) => new Promise((r) => { id += 1; pendientes[id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const evaluar = async (expr) => ((await cdp("Runtime.evaluate", { expression: expr, returnByValue: true })).result || {}).result;

    console.log("\n== Pantallas (base simulada en http://127.0.0.1:" + PUERTO + ")");
    const solo = process.argv[2] ? "?solo=" + encodeURIComponent(process.argv[2]) : "";
    await cdp("Page.navigate", { url: "http://127.0.0.1:" + PUERTO + "/pruebas/pruebas.html" + solo });
    let resultado = null;
    let mostrados = 0;
    const fin = Date.now() + 15 * 60000;
    while (!resultado && Date.now() < fin) {
      await espera(1000);
      const avance = await evaluar("[...document.querySelectorAll('#lista li')].map((li) => li.textContent)");
      const items = (avance && avance.value) || [];
      items.slice(mostrados).forEach((t) => console.log(t));
      mostrados = items.length;
      const r = await evaluar("window.__resultado || null");
      resultado = r && r.value;
    }
    if (!resultado) throw new Error("Las pruebas no terminaron en 15 minutos.");
    const malos = resultado.filter((x) => !x.ok);
    console.log("\n" + (resultado.length - malos.length) + " de " + resultado.length + " casos pasaron.");
    if (malos.length) process.exitCode = 1;
  } finally {
    if (ws) ws.close();
    nav.kill();
    servidor.close();
    setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) { /* Edge aún lo usa */ } }, 1500);
  }
}

main().catch((e) => { console.error(e.message || e); process.exitCode = 1; });
