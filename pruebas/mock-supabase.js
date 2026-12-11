/* Supabase simulado para las pruebas: una base en memoria guardada en sessionStorage.
   Resuelve select con tablas relacionadas (trabajador(nombre), categoria_activo!inner(...), alias:col(...)),
   filtros comunes y escrituras. Nunca se conecta a internet.
   Cada escritura queda anotada en sessionStorage.__ESC para revisarla en las pruebas. */
(function () {
  const CLAVE = "__BD";
  /* Columnas que no siguen la regla «tabla_id». */
  const FK = { "activo.categoria_activo": "categoria_id" };

  function cargar() {
    try { return JSON.parse(sessionStorage.getItem(CLAVE)) || window.__SEMILLA__(); } catch (e) { return window.__SEMILLA__(); }
  }
  function guardar(bd) { sessionStorage.setItem(CLAVE, JSON.stringify(bd)); }
  function anotar(x) {
    const l = JSON.parse(sessionStorage.getItem("__ESC") || "[]");
    l.push(x);
    sessionStorage.setItem("__ESC", JSON.stringify(l));
  }

  /* Divide «a, b(c, d), e» respetando paréntesis. */
  function partes(sel) {
    const out = [];
    let nivel = 0, actual = "";
    for (const ch of String(sel || "*")) {
      if (ch === "(") nivel++;
      if (ch === ")") nivel--;
      if (ch === "," && !nivel) { out.push(actual.trim()); actual = ""; } else actual += ch;
    }
    if (actual.trim()) out.push(actual.trim());
    return out;
  }

  function expandir(bd, tabla, fila, sel) {
    const r = Object.assign({}, fila);
    let excluir = false;
    partes(sel).forEach((p) => {
      const m = p.match(/^(?:(\w+):)?(\w+)(!inner)?\((.*)\)$/s);
      if (!m) return;
      const alias = m[1] || m[2];
      let rel = m[2];
      let col = FK[tabla + "." + rel] || rel + "_id";
      if (/_id$/.test(rel)) { col = rel; rel = rel.replace(/_id$/, ""); }
      let valor;
      if (Object.prototype.hasOwnProperty.call(fila, col) || bd[rel] && !bd[rel].some((x) => (tabla + "_id") in x)) {
        const destino = (bd[rel] || []).find((x) => x.id === fila[col]);
        valor = destino ? expandir(bd, rel, destino, m[4]) : null;
        if (m[3] && !valor) excluir = true;
      } else {
        valor = (bd[rel] || []).filter((x) => x[tabla + "_id"] === fila.id).map((x) => expandir(bd, rel, x, m[4]));
      }
      r[alias] = valor;
    });
    return excluir ? null : r;
  }

  function lista(v) {
    return String(v).replace(/^\(|\)$/g, "").split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
  }

  function consulta(tabla) {
    const filtros = [];
    let sel = "*", orden = [], desde = 0, hasta = Infinity, uno = null, op = null, datos = null, opciones = {}, conSelect = false;
    const q = {};
    const prueba = (c, f) => filtros.push((r) => f(r[c], r));
    q.select = (s) => { sel = s || "*"; conSelect = true; return q; };
    q.eq = (c, v) => { prueba(c, (x) => x === v || String(x) === String(v)); return q; };
    q.neq = (c, v) => { prueba(c, (x) => x !== v); return q; };
    q.in = (c, l) => { prueba(c, (x) => l.map(String).includes(String(x))); return q; };
    q.like = (c, p) => { const re = new RegExp("^" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$"); prueba(c, (x) => re.test(String(x || ""))); return q; };
    q.ilike = (c, p) => { const re = new RegExp("^" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*") + "$", "i"); prueba(c, (x) => re.test(String(x || ""))); return q; };
    q.gte = (c, v) => { prueba(c, (x) => x != null && String(x) >= String(v)); return q; };
    q.lte = (c, v) => { prueba(c, (x) => x != null && String(x) <= String(v)); return q; };
    q.gt = (c, v) => { prueba(c, (x) => x != null && String(x) > String(v)); return q; };
    q.lt = (c, v) => { prueba(c, (x) => x != null && String(x) < String(v)); return q; };
    q.is = (c, v) => { prueba(c, (x) => (v === null ? x == null : x === v)); return q; };
    q.not = (c, o, v) => {
      if (o === "is") prueba(c, (x) => x != null);
      else if (o === "in") prueba(c, (x) => !lista(v).includes(String(x)));
      else prueba(c, (x) => String(x) !== String(v));
      return q;
    };
    q.order = (c, o) => { orden.push([c, !o || o.ascending !== false]); return q; };
    q.limit = (n) => { hasta = desde + n - 1; return q; };
    q.range = (a, b) => { desde = a; hasta = b; return q; };
    q.single = () => { uno = "single"; return q; };
    q.maybeSingle = () => { uno = "maybe"; return q; };
    ["insert", "update", "upsert", "delete"].forEach((m) => {
      q[m] = (d, o) => { op = m; datos = d; opciones = o || {}; return q; };
    });

    function ejecutar() {
      const bd = cargar();
      if (window.__FALLA__ && window.__FALLA__(tabla, op)) return { data: null, error: { message: window.__FALLA__(tabla, op) } };
      const filas = bd[tabla] = bd[tabla] || [];
      const pasa = (r) => filtros.every((f) => f(r));
      let resultado = [];
      if (op === "insert" || op === "upsert") {
        const nuevas = Array.isArray(datos) ? datos : [datos];
        nuevas.forEach((d) => {
          const claves = (opciones.onConflict || "").split(",").map((x) => x.trim()).filter(Boolean);
          const existe = op === "upsert" && claves.length ? filas.find((r) => claves.every((k) => String(r[k]) === String(d[k]))) : null;
          if (existe) { Object.assign(existe, d); resultado.push(existe); return; }
          const fila = Object.assign({ id: (filas.reduce((a, r) => Math.max(a, r.id || 0), 0) || 0) + 1 }, d);
          filas.push(fila);
          resultado.push(fila);
        });
        anotar({ t: tabla, op, datos });
      } else if (op === "update") {
        resultado = filas.filter(pasa);
        resultado.forEach((r) => Object.assign(r, datos));
        anotar({ t: tabla, op, datos, n: resultado.length });
      } else if (op === "delete") {
        resultado = filas.filter(pasa);
        bd[tabla] = filas.filter((r) => !pasa(r));
        anotar({ t: tabla, op, n: resultado.length });
      } else {
        resultado = filas.filter(pasa);
      }
      if (op) guardar(bd);
      orden.forEach(([c, asc]) => resultado.sort((a, b) => (String(a[c] ?? "") < String(b[c] ?? "") ? -1 : String(a[c] ?? "") > String(b[c] ?? "") ? 1 : 0) * (asc ? 1 : -1)));
      resultado = resultado.map((r) => expandir(bd, tabla, r, sel)).filter(Boolean).slice(desde, hasta + 1);
      if (op && !conSelect) return { data: null, error: null };
      if (uno) {
        if (uno === "single" && resultado.length !== 1) return { data: null, error: { message: "Se esperaba una fila" } };
        return { data: resultado[0] || null, error: null };
      }
      return { data: resultado, error: null };
    }
    q.then = (ok, mal) => Promise.resolve().then(ejecutar).then(ok, mal);
    return q;
  }

  function rpc(nombre, args) {
    anotar({ rpc: nombre, args });
    if (nombre === "registrar_visita") {
      const v = args.p_visita;
      return consulta("visita").insert(v).select("id").single().then((r) => {
        if (r.error) return r;
        if (args.p_insumo_id) {
          return consulta("movimiento_insumo").insert({ insumo_id: args.p_insumo_id, tipo: "salida", cantidad: args.p_cantidad, visita_id: r.data.id })
            .then(() => ({ data: r.data.id, error: null }));
        }
        return { data: r.data.id, error: null };
      });
    }
    if (nombre === "listar_usuarios") return consulta("usuario").select("*").then((r) => ({ data: JSON.stringify({ ok: true, usuarios: r.data }), error: null }));
    return Promise.resolve({ data: { ok: true }, error: null });
  }

  const storage = {
    from: (bucket) => ({
      getPublicUrl: (ruta) => ({ data: { publicUrl: "about:blank#publico-" + bucket + "-" + ruta } }),
      createSignedUrl: async (ruta, seg) => { anotar({ storage: "firmar", ruta, seg }); return { data: { signedUrl: "about:blank#firmado-" + ruta }, error: null }; },
      upload: async (ruta) => { anotar({ storage: "subir", ruta }); return { data: { path: ruta }, error: null }; },
      remove: async (rutas) => { anotar({ storage: "quitar", rutas }); return { data: [], error: null }; }
    })
  };

  window.supabase = {
    createClient: (url, clave, op) => {
      const fetchApp = op && op.global && op.global.fetch;
      const avisar = () => { if (fetchApp) window.dispatchEvent(new Event("datos-cambiaron")); };
      return {
        from: (t) => {
          const q = consulta(t);
          ["insert", "update", "upsert", "delete"].forEach((m) => {
            const orig = q[m];
            q[m] = (...a) => { setTimeout(avisar, 0); return orig(...a); };
          });
          return q;
        },
        rpc,
        storage
      };
    }
  };
})();
