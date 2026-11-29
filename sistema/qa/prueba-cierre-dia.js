// Cierre del día: prueba el código real con una base falsa en memoria, sin red. Uso: node qa/prueba-cierre-dia.js
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
const raiz = path.join(__dirname, "..");
const lee = (f) => fs.readFileSync(path.join(raiz, "js", f), "utf8").replace(/\r\n/g, "\n");
const app = lee("app.js"), cal = lee("calendario.js");
const corte = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert(i >= 0 && j > i, a); return s.slice(i, j); };
const codigo = corte(app, "async function cargarVisitasCarta()", "function calTarjetas(hoy)");
const citas = corte(cal, "function citasDe(row, hoy)", "function claseGrupo(");

function entorno(t, hoy = "2026-11-29") {
  t = Object.assign({ visita: [], tarea: [], cierre_tarea: [] }, t);
  const log = [], avisos = []; let n = 100, dia = hoy;
  const from = (tabla) => {
    const filtros = []; let op = "select", d, uno = false, ord = null;
    const q = {
      select() { return q; },
      order(c, o) { ord = [c, o && o.ascending === false ? -1 : 1]; return q; },
      eq(c, v) { filtros.push((r) => r[c] === v); return q; },
      gte(c, v) { filtros.push((r) => r[c] != null && r[c] >= v); return q; },
      lte(c, v) { filtros.push((r) => r[c] != null && r[c] <= v); return q; },
      in(c, l) { filtros.push((r) => l.includes(r[c])); return q; },
      not(c, o, v) { assert.equal(o, "in"); filtros.push((r) => !v.slice(1, -1).split(",").includes(r[c])); return q; },
      update(x) { op = "update"; d = x; return q; },
      insert(x) { op = "insert"; d = x; return q; },
      maybeSingle() { uno = true; return q; },
      then(ok, mal) {
        return Promise.resolve().then(() => {
          if (op === "insert") {
            if (tabla === "visita") {
              assert.equal(d.origen_visita_id == null, d.origen_fecha == null);
              if (t.visita.some((v) => v.origen_visita_id === d.origen_visita_id && v.origen_fecha === d.origen_fecha)) {
                return { error: { code: "23505", message: "duplicado" } };
              }
            }
            const f = { id: ++n, creado_en: n, ...d };
            if (tabla === "visita") {
              const o = t.visita.find((v) => v.id === d.origen_visita_id);
              f.activo = o.activo; f.tarea = o.tarea; f.trabajador = { nombre: "T" + d.trabajador_id };
            }
            t[tabla].push(f); log.push({ op, tabla, d });
            return { error: null };
          }
          let l = t[tabla].filter((r) => filtros.every((f) => f(r)));
          if (op === "update") { log.push({ op, tabla, d }); l.forEach((r) => Object.assign(r, d)); return { error: null }; }
          if (ord) l = l.slice().sort((a, b) => (a[ord[0]] < b[ord[0]] ? -1 : a[ord[0]] > b[ord[0]] ? 1 : 0) * ord[1]);
          return { data: uno ? l[0] || null : JSON.parse(JSON.stringify(l)), error: null };
        }).then(ok, mal);
      }
    };
    return q;
  };
  const window = { db: { from }, cuadro(a, b) { avisos.push(a + ": " + b); } };
  const ctx = vm.createContext({
    window, console, cuadro: window.cuadro, renderAgenda() {}, getSesion: () => ({ id: 9 }), hoyISO: () => dia,
    isoMasDias: (i, k) => { const x = new Date(i + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); },
    Date: class extends Date { constructor(...a) { a.length ? super(...a) : super(dia + "T12:00:00"); } }
  });
  vm.runInContext(codigo + citas, ctx);
  return { t, log, avisos, ctx, window, irA: (d) => { dia = d; }, pend: () => Array.from(window.PENDIENTES_VISITA, (x) => x.visitaId + "|" + x.ini).sort() };
}

const V = (o = {}) => ({
  id: 7, fecha: "2026-11-10", proxima_fecha: null, detalle: "Detalle original", estado: "por_hacer", activo_id: 5, componente_id: null,
  tarea_id: null, aviso_id: null, tipo_trabajo_id: 2, trabajador_id: 3, proveedor_id: 4, costo: 1000, origen_visita_id: null, origen_fecha: null,
  activo: { nombre: "Caldera", categoria_activo: { grupo: "Equipos" } }, tarea: null, trabajador: { nombre: "Ana" }, ...o
});
const CAP = (o = {}) => ({ id: 3, tipo: "prevencion", nombre: "Extintores", fecha_inicio: "2026-11-01", fecha_fin: "2026-11-20", estado: "planificada", ...o });
const copia = (x) => JSON.parse(JSON.stringify(x));
const soloInsert = (e) => assert(!e.log.some((l) => l.tabla === "visita" && l.op !== "insert"));
const hecho = { fecha: "2026-11-29", trabajadorId: "3", detalle: "Se cambió la válvula" };
const P = [];
const prueba = (n, f) => P.push([n, f]);

prueba("1. Pendiente con nota: original intacta y visita nueva con la nota", async () => {
  const e = entorno({ visita: [V()] }), o = copia(e.t.visita[0]);
  assert.equal(await e.ctx.cerrarVisita("7", "2026-11-10", "por_hacer", { proxima: "2026-12-01", nota: "Faltó repuesto" }), true);
  assert.deepEqual(copia(e.t.visita[0]), o); soloInsert(e);
  const n = e.t.visita[1];
  assert.deepEqual([n.detalle, n.estado, n.fecha, n.costo, n.proveedor_id], ["Faltó repuesto", "por_hacer", "2026-12-01", undefined, 4]);
  assert.deepEqual(e.pend(), []);
  e.irA("2026-12-01"); await e.ctx.cargarVisitasCarta();
  assert.deepEqual(e.pend(), [n.id + "|2026-12-01"]);
});
prueba("1b. Pendiente sin nota: copia el detalle original", async () => {
  const e = entorno({ visita: [V()] });
  await e.ctx.cerrarVisita("7", "2026-11-10", "por_hacer", { proxima: "2026-12-01", nota: "" });
  assert.equal(e.t.visita[1].detalle, "Detalle original"); soloInsert(e);
});
prueba("2a. Próxima visita, Se hizo: sale de la lista y la original sigue intacta", async () => {
  const e = entorno({ visita: [V({ estado: "terminada", proxima_fecha: "2026-11-28" })] }), o = copia(e.t.visita[0]);
  await e.ctx.cargarVisitasCarta(); assert.deepEqual(e.pend(), ["7|2026-11-28"]);
  await e.ctx.cerrarVisita("7", "2026-11-28", "terminada", hecho);
  assert.deepEqual(e.pend(), []); assert.deepEqual(copia(e.t.visita[0]), o);
  assert.equal(e.t.visita[1].estado, "terminada"); soloInsert(e);
});
prueba("2b. Próxima visita, pendiente: original intacta y la nueva se puede cerrar", async () => {
  const e = entorno({ visita: [V({ estado: "terminada", proxima_fecha: "2026-11-28" })] }), o = copia(e.t.visita[0]);
  await e.ctx.cerrarVisita("7", "2026-11-28", "por_hacer", { proxima: "2026-11-29", nota: "x" });
  const n = e.t.visita[1].id; assert.deepEqual(e.pend(), [n + "|2026-11-29"]);
  await e.ctx.cerrarVisita(String(n), "2026-11-29", "terminada", hecho);
  assert.deepEqual(e.pend(), []); assert.deepEqual(copia(e.t.visita[0]), o); assert.equal(e.t.visita.length, 3); soloInsert(e);
});
prueba("2c. Una visita con dos citas: cerrar una no cierra la otra", async () => {
  const e = entorno({ visita: [V({ proxima_fecha: "2026-11-28" })] });
  await e.ctx.cerrarVisita("7", "2026-11-10", "terminada", hecho);
  assert.deepEqual(e.pend(), ["7|2026-11-28"]);
});
prueba("3. Capacitación: guarda la nota, la muestra al volver y se puede cerrar", async () => {
  const e = entorno({ tarea: [CAP()] });
  assert.equal(await e.ctx.cerrarTarea("3", "pendiente", { proxima: "2026-12-01", nota: "Faltó el relator" }), true);
  const c = e.t.cierre_tarea[0];
  assert.deepEqual([c.nota, c.fecha_retoma, c.usuario_id, e.t.tarea[0].fecha_fin], ["Faltó el relator", "2026-12-01", 9, "2026-12-01"]);
  e.irA("2026-12-01"); await e.ctx.cargarVisitasCarta();
  assert.equal(e.window.PENDIENTES_PREV[0].nota, "Faltó el relator");
  await e.ctx.cerrarTarea("3", "hecha", {});
  assert.equal(e.t.cierre_tarea[1].fecha_retoma, null);
  assert.equal(e.t.cierre_tarea[0].nota, "Faltó el relator");
  assert.equal(e.t.tarea[0].estado, "hecha"); assert.equal(e.window.PENDIENTES_PREV.length, 0);
});
prueba("3b. Capacitación con una fecha inválida: no escribe nada", async () => {
  const e = entorno({ tarea: [CAP({ fecha_inicio: "2026-11-10" })] });
  assert.equal(await e.ctx.cerrarTarea("3", "pendiente", { proxima: "2026-11-05", nota: "x" }), false);
  assert.equal(e.log.length, 0);
});
prueba("4. Dos cierres de la misma cita a la vez: una sola visita nueva", async () => {
  const e = entorno({ visita: [V()] });
  await Promise.all([1, 2].map(() => e.ctx.cerrarVisita("7", "2026-11-10", "terminada", hecho)));
  assert.equal(e.t.visita.length, 2); assert(e.avisos.some((a) => /ya estaba cerrada/.test(a)));
});
prueba("5. Retomada el año siguiente: no reaparece este año y vuelve en su fecha", async () => {
  const e = entorno({ visita: [V({ fecha: "2026-12-28" })] }, "2026-12-30");
  await e.ctx.cerrarVisita("7", "2026-12-28", "por_hacer", { proxima: "2027-01-04", nota: "" });
  assert.deepEqual(e.pend(), []);
  e.irA("2027-01-04"); await e.ctx.cargarVisitasCarta();
  assert.deepEqual(e.pend(), [e.t.visita[1].id + "|2027-01-04"]);
});
prueba("6. Faltan datos o la fecha es futura: no guarda", async () => {
  const e = entorno({ visita: [V()] });
  for (const x of [{ trabajadorId: "" }, { detalle: " " }, { fecha: "" }, { fecha: "2026-12-05" }]) {
    assert.equal(await e.ctx.cerrarVisita("7", "2026-11-10", "terminada", { ...hecho, ...x }), false);
  }
  assert.equal(e.log.length, 0);
});
prueba("7. Cambiar el responsable: no copia la empresa", async () => {
  const e = entorno({ visita: [V()] });
  await e.ctx.cerrarVisita("7", "2026-11-10", "terminada", { ...hecho, trabajadorId: "8" });
  assert.equal(e.t.visita[1].proveedor_id, null);
});
prueba("8. Una visita hecha no tapa otras citas abiertas del mismo día y nombre", async () => {
  const e = entorno({ visita: [V(), V({ id: 8, activo_id: 6, fecha: "2026-11-29" }), V({ id: 9, fecha: "2026-11-29" })] });
  await e.ctx.cerrarVisita("7", "2026-11-10", "terminada", hecho);
  assert.deepEqual(e.pend(), ["8|2026-11-29", "9|2026-11-29"]);
});
prueba("9. Calendario: la cita cerrada sale y la nueva aparece", async () => {
  const e = entorno({ visita: [V({ proxima_fecha: "2026-12-10" })] });
  const dias = () => Array.from(e.ctx.citasDe({ visita: e.t.visita }, "2026-11-29"), (c) => c.fecha);
  await e.ctx.cerrarVisita("7", "2026-11-10", "por_hacer", { proxima: "2026-12-01", nota: "" });
  assert.deepEqual(dias(), ["2026-12-01", "2026-12-10"]);
  await e.ctx.cerrarVisita("7", "2026-12-10", "terminada", hecho);
  assert.deepEqual(dias(), ["2026-12-01"]);
});

(async () => {
  let mal = 0;
  for (const [n, f] of P) {
    try { await f(); console.log("OK   " + n); } catch (x) { mal += 1; console.log("MAL  " + n + "\n" + x.stack); }
  }
  console.log((P.length - mal) + "/" + P.length);
  process.exit(mal ? 1 : 0);
})();
