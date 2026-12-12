/* Tablas MG: visita nueva (no edita la fila), historial, modificar en modal, ordenar. */

(function loadMGSession() {
  try {
    const raw = sessionStorage.getItem("MG_PATCH");
    if (!raw || typeof MG === "undefined") return;
    const patch = JSON.parse(raw);
    Object.keys(patch).forEach((k) => {
      if (Array.isArray(MG[k]) && Array.isArray(patch[k])) MG[k] = patch[k];
    });
  } catch (e) { /* prototipo */ }
})();

function saveMG() {
  try {
    sessionStorage.setItem("MG_PATCH", JSON.stringify(MG));
  } catch (e) { /* prototipo */ }
}

function uniqueVals(rows, key) {
  return [...new Set(rows.map((r) => (r[key] || "").trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "es")
  );
}

function esc(val) {
  return String(val == null ? "" : val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function cellHTML(val) {
  const s = val == null || val === "" ? "" : String(val);
  if (!s) return '<span class="chip warn">Sin fecha</span>';
  return esc(s);
}

function hoyISO() {
  const t = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

function isoToCl(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}-${m}-${y}`;
}

function clToSort(s) {
  const p = String(s || "").match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!p) return 0;
  return Number(p[3] + p[2] + p[1]);
}

function seedVisitas(row, dateKey) {
  if (!Array.isArray(row.visitas)) row.visitas = [];
  if (row.visitas.length || row._bd) return;
  const fecha = dateKey ? row[dateKey] : row.ultima;
  if (fecha || row.quien || row.detalle) {
    row.visitas.push({
      fecha: fecha || "",
      quien: row.quien || "",
      detalle: row.detalle || ""
    });
  }
}

function tabsGrupo(actual, items) {
  const visibles = items.filter(([h]) => h === actual || typeof puedeAbrirHref !== "function" || puedeAbrirHref(h));
  if (visibles.length < 2) return "";
  return `<div class="tabs">${visibles.map(([h, l]) =>
    `<a class="${actual === h ? "on" : ""}" href="${h}">${l}</a>`
  ).join("")}</div>`;
}

function tabsEquipos(actual) {
  return tabsGrupo(actual, [
    ["maquinas.html", "Máquinas"],
    ["radiadores.html", "Radiadores"],
    ["refrigeradores.html", "Refrigeradores"]
  ]);
}

function tabsPredio(actual) {
  return tabsGrupo(actual, [
    ["fosas.html", "Fosas y agua"],
    ["bodegas.html", "Bodegas"],
    ["jardin.html", "Jardinería"]
  ]);
}

function tabsHab(actual) {
  return tabsGrupo(actual, [
    ["banos.html", "Baños"],
    ["tvs.html", "Televisores"],
    ["pilas.html", "Pilas"],
    ["puertas.html", "Puertas"]
  ]);
}

function tabsUrg(actual) {
  return tabsGrupo(actual, [
    ["reactivas.html", "Reactivas"],
    ["prevencion.html", "Prevención"]
  ]);
}

function catalogo(cfg) {
  const main = document.querySelector("#shell main");
  if (!main) return;
  if (cfg.fuente && window.cargarFichas && window.db) {
    main.innerHTML = '<p class="note">Cargando las fichas desde la base…</p>';
    window.cargarFichas(cfg.fuente).then((rows) => {
      cfg.rows = rows;
      cfg.enBase = true;
      montarCatalogo(cfg);
    }).catch((err) => {
      console.error(err);
      cfg.note = "No se pudo usar la base (" + (err.message || "error") + "). Se muestran los datos de esta sesión. " + (cfg.note || "");
      montarCatalogo(cfg);
    });
    return;
  }
  montarCatalogo(cfg);
}

function montarCatalogo(cfg) {
  const main = document.querySelector("#shell main");
  if (!main) return;
  const cols = cfg.cols;
  const filterKey = cfg.filterKey;
  const searchKeys = cfg.searchKeys || cols.map((c) => c.key);
  const dateKey = cfg.dateKey || "ultima";
  const nameKey = cfg.nameKey || cols[0].key;
  const editKeys = cfg.editKeys || cols.map((c) => c.key).filter((k) => k !== dateKey);
  let selected = -1;
  let sortMode = "fecha-desc";

  cfg.rows.forEach((r) => seedVisitas(r, cfg.dateKey));

  main.innerHTML = `
    <p class="page-kicker">Mantención general</p>
    <h2 class="page-title">${cfg.title}</h2>
    <p class="note">${cfg.note || ""}</p>
    ${cfg.extra || ""}
    <div class="cat-toolbar">
      <div class="filters" style="justify-content:flex-start;margin:0;flex:1">
        <input id="q" type="search" placeholder="${cfg.searchPlaceholder || "Buscar…"}" />
        ${filterKey ? `<select id="f"><option value="">${cfg.filterAll || "Todos"}</option></select>` : ""}
        <select id="ord">
          <option value="fecha-desc">Última visita: más reciente</option>
          <option value="fecha-asc">Última visita: más antigua</option>
          <option value="nombre">Nombre A–Z</option>
          ${filterKey ? `<option value="filtro">${cfg.filterAll ? cfg.filterAll.replace("Todas", "Por").replace("Todos", "Por") : "Por categoría"}</option>` : ""}
        </select>
        <span class="cat-count" id="cnt"></span>
      </div>
      <div class="cat-botones">
        <button type="button" class="btn" id="btn-excel">Descargar Excel</button>
        ${cfg.fuente && cfg.fuente !== "prevencion" ? '<button type="button" class="btn" id="btn-nuevo">+ Nuevo</button>' : ""}
        <button type="button" class="btn btn-green" id="btn-visita">+ Agregar visita</button>
      </div>
    </div>
    <div class="table-scroll">
      <table class="data" id="tbl">
        <thead><tr>${cols.map((c, i) => `<th class="${i === 0 ? "col-nom" : ""} ${c.chip ? "col-fecha" : ""}">${c.label}</th>`).join("")}<th class="col-act">Acciones</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <div class="modal-bg" id="modal" hidden>
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <h3 id="modal-title">Detalle</h3>
          <button class="btn btn-ghost" type="button" id="modal-x">Cerrar</button>
        </div>
        <div id="modal-body"></div>
      </div>
    </div>`;

  const q = main.querySelector("#q");
  const f = main.querySelector("#f");
  const ord = main.querySelector("#ord");
  const tbody = main.querySelector("#tbl tbody");
  const cnt = main.querySelector("#cnt");
  const modal = main.querySelector("#modal");
  const modalBody = main.querySelector("#modal-body");
  const modalTitle = main.querySelector("#modal-title");
  let stockLista = [];

  function opcionesStock() {
    return '<option value="">No descuenta stock</option>' + stockLista.map((it) =>
      `<option value="${it.id}">${esc(it.nombre)} · hay ${window.textoCantidad ? window.textoCantidad(it.stock) : it.stock}</option>`).join("");
  }

  /* Cambia los números de la bodega sin perder el insumo elegido en la visita. */
  function usarStock(lista) {
    stockLista = lista;
    const box = main.querySelector("#stock-box");
    if (box) box.innerHTML = window.htmlStock(lista);
    const sel = modalBody.querySelector("#v-ins");
    if (!sel) return;
    const elegido = sel.value;
    sel.innerHTML = opcionesStock();
    if (lista.some((it) => String(it.id) === elegido)) sel.value = elegido;
  }

  async function refrescarStock() {
    const box = main.querySelector("#stock-box");
    if (!cfg.conStock || !box || !window.cargarStock) return;
    try {
      usarStock(await window.cargarStock());
    } catch (err) {
      box.innerHTML = '<p class="muted-mini">' + esc(err.message || "No se pudo leer el stock.") + "</p>";
    }
  }

  function llenarFiltro() {
    if (!f || !filterKey) return;
    const elegido = f.value;
    f.length = 1;
    uniqueVals(cfg.rows, filterKey).forEach((v) => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = v;
      f.appendChild(o);
    });
    f.value = elegido;
    if (f.selectedIndex < 0) f.value = "";
  }
  llenarFiltro();

  function labelOf(row) {
    return cfg.pickLabel ? cfg.pickLabel(row) : (row[nameKey] || "Ítem");
  }

  function fechaOf(row) {
    return cfg.dateKey ? row[cfg.dateKey] : row.ultima;
  }

  function filtered() {
    const term = (q.value || "").toLowerCase().trim();
    const fv = f ? f.value : "";
    let list = cfg.rows.map((row, i) => ({ row, i })).filter(({ row }) => {
      if (fv && String(row[filterKey] || "") !== fv) return false;
      if (!term) return true;
      return searchKeys.some((k) => String(row[k] || "").toLowerCase().includes(term));
    });
    sortMode = ord.value;
    list.sort((a, b) => {
      if (sortMode === "nombre") return String(a.row[nameKey] || "").localeCompare(String(b.row[nameKey] || ""), "es");
      if (sortMode === "filtro" && filterKey) {
        return String(a.row[filterKey] || "").localeCompare(String(b.row[filterKey] || ""), "es");
      }
      const da = clToSort(fechaOf(a.row));
      const db = clToSort(fechaOf(b.row));
      if (sortMode === "fecha-asc") {
        if (!da && !db) return 0;
        if (!da) return -1;
        if (!db) return 1;
        return da - db;
      }
      if (!da && !db) return 0;
      if (!da) return 1;
      if (!db) return -1;
      return db - da;
    });
    return list;
  }

  function paint() {
    const list = filtered();
    cnt.textContent = list.length + " de " + cfg.rows.length;
    tbody.innerHTML = list.map(({ row, i }) => {
      const on = i === selected ? " class=\"on\"" : "";
      const cells = cols.map((c) => {
        const raw = row[c.key];
        if (c.chip && (!raw)) return `<td>${cellHTML(raw)}</td>`;
        if (c.chip && c.warnEmpty) return `<td>${raw ? esc(raw) : cellHTML("")}</td>`;
        return `<td>${raw ? esc(raw) : "—"}</td>`;
      }).join("");
      return `<tr data-i="${i}"${on}>${cells}<td class="acciones">
        <button type="button" class="btn-mini" data-act="detalle">Ver detalle</button>
        <button type="button" class="btn-mini" data-act="edit">Modificar</button>
      </td></tr>`;
    }).join("") || `<tr><td colspan="${cols.length + 1}">No hay filas con ese filtro.</td></tr>`;
  }

  function closeModal() {
    modal.hidden = true;
    modalBody.innerHTML = "";
  }

  function openDetalle(row) {
    seedVisitas(row, cfg.dateKey);
    const hist = (row.visitas || []).slice().sort((a, b) => clToSort(b.fecha) - clToSort(a.fecha));
    modalTitle.textContent = "Detalle · " + labelOf(row);
    modalBody.innerHTML = `
      <dl class="ficha-dl">${cols.map((c) =>
        `<div><dt>${c.label}</dt><dd>${row[c.key] ? esc(row[c.key]) : "—"}</dd></div>`
      ).join("")}</dl>
      <h4 class="mini-h">Historial de visitas</h4>
      ${hist.length ? `<table class="data hist"><thead><tr><th>Fecha</th><th>Tipo</th><th>Quién</th><th>Empresa</th><th>Trabajo</th><th>Costo</th><th>Próxima</th></tr></thead>
        <tbody>${hist.map((v) => `<tr>
          <td>${v.fecha ? esc(v.fecha) : "—"}</td>
          <td>${esc(v.tipo) || "—"}</td>
          <td>${esc(v.quien) || "—"}</td>
          <td>${esc(v.empresa) || "—"}</td>
          <td>${v.estado === "por_hacer" ? "Programada: " : ""}${esc(v.detalle) || "—"}</td>
          <td>${v.costo ? esc(window.textoMonto ? textoMonto(v.costo) : v.costo) : "—"}</td>
          <td>${esc(v.proxima) || "—"}</td>
        </tr>`).join("")}</tbody></table>`
        : "<p class=\"muted-mini\">Aún no hay visitas registradas.</p>"}
      <p class="muted-mini" style="margin-top:12px">Usa <b>+ Agregar visita</b> arriba para una línea nueva. No se borra lo anterior.</p>`;
    modal.hidden = false;
  }

  function openEditar(i) {
    const row = cfg.rows[i];
    modalTitle.textContent = "Modificar · " + labelOf(row);
    modalBody.innerHTML = `
      ${editKeys.map((k) => {
        const col = cols.find((c) => c.key === k);
        const lab = col ? col.label : k;
        const monto = /costo|monto|presupuesto|precio|neto/i.test(k);
        return `<label>${esc(lab)}</label><input data-ek="${k}"${monto ? " data-monto" : ""} type="text"${monto ? ' inputmode="numeric"' : ""} value="${esc(row[k] || "")}" />`;
      }).join("")}
      <button class="btn btn-full" type="button" id="edit-ok" style="margin-top:14px">Guardar cambios de la ficha</button>
      <p class="muted-mini">Esto no registra una visita. Solo corrige los datos de la fila (como en el Excel).</p>`;
    if (window.bindMontos) bindMontos(modalBody);
    modal.hidden = false;
    modalBody.querySelector("#edit-ok").onclick = async () => {
      modalBody.querySelectorAll("[data-ek]").forEach((inp) => {
        row[inp.getAttribute("data-ek")] = inp.value.trim();
      });
      try {
        if (window.guardarFicha) await window.guardarFicha(row);
      } catch (err) {
        const p = document.createElement("p");
        p.className = "muted-mini";
        p.textContent = err.message || "No se pudo guardar en la base.";
        modalBody.appendChild(p);
        if (window.cuadro) cuadro("No se guardó", p.textContent);
        return;
      }
      saveMG();
      closeModal();
      paint();
      if (window.cuadro) cuadro("Ficha guardada", "Los datos de " + labelOf(row) + " quedaron en la base. El historial de visitas no se tocó.");
    };
  }

  /* Ítem nuevo con los mismos datos que se corrigen en Modificar. */
  function openNuevo() {
    modalTitle.textContent = "Nuevo · " + cfg.title;
    modalBody.innerHTML = `
      <p class="muted-mini">Agrega un ítem que no está en la lista. Después puedes registrarle visitas.</p>
      ${editKeys.map((k) => {
        const col = cols.find((c) => c.key === k);
        const lab = (col ? col.label : k.charAt(0).toUpperCase() + k.slice(1)) + (k === nameKey ? " *" : "");
        return `<label>${esc(lab)}</label><input data-nk="${k}" type="text" />`;
      }).join("")}
      <p class="muted-mini" id="nuevo-msg"></p>
      <button class="btn btn-full" type="button" id="nuevo-ok" style="margin-top:14px">Agregar a la lista</button>`;
    modal.hidden = false;
    const primero = modalBody.querySelector("[data-nk]");
    if (primero) primero.focus();
    modalBody.querySelector("#nuevo-ok").onclick = async () => {
      const datos = {};
      modalBody.querySelectorAll("[data-nk]").forEach((inp) => { datos[inp.getAttribute("data-nk")] = inp.value.trim(); });
      const msg = modalBody.querySelector("#nuevo-msg");
      if (!datos[nameKey]) {
        msg.textContent = "Completa los campos marcados con *.";
        if (window.cuadro) cuadro("Falta un dato", msg.textContent);
        return;
      }
      const btn = modalBody.querySelector("#nuevo-ok");
      btn.disabled = true;
      try {
        const row = await window.crearFicha(cfg.fuente, datos);
        cfg.rows.push(row);
        selected = cfg.rows.length - 1;
        llenarFiltro();
        closeModal();
        paint();
        if (window.cuadro) cuadro("Ítem agregado", labelOf(row) + " quedó en la lista. Ya puedes agregarle visitas.");
      } catch (err) {
        msg.textContent = err.message || "No se pudo agregar.";
        if (window.cuadro) cuadro("No se guardó", msg.textContent);
        btn.disabled = false;
      }
    };
  }

  function descargar() {
    if (!window.descargarExcel) return;
    const lista = filtered();
    window.descargarExcel(cfg.title, [{
      nombre: cfg.title,
      columnas: cols.map((c) => c.label),
      filas: lista.map(({ row }) => cols.map((c) => row[c.key] || ""))
    }]);
  }

  async function openVisita(preselect) {
    if (cfg.conStock && !stockLista.length && window.cargarStock) {
      try { await refrescarStock(); } catch (e) { /* el recuadro ya muestra el error */ }
    }
    if (typeof preselect === "number" && preselect >= 0) selected = preselect;
    const hasPre = selected >= 0 && cfg.rows[selected];
    const opts = cfg.rows.map((row, i) =>
      `<option value="${i}"${hasPre && i === selected ? " selected" : ""}>${esc(labelOf(row))}${row.ubicacion ? " · " + esc(row.ubicacion) : ""}</option>`
    ).join("");
    modalTitle.textContent = "Agregar visita";
    modalBody.innerHTML = `
      <p class="muted-mini" id="sel-label">Visita nueva. No edita la ficha; queda en el historial.</p>
      <label for="v-item">Ítem *</label>
      <select id="v-item">
        <option value=""${!hasPre ? " selected" : ""}>— Elige el ítem —</option>
        ${opts || ""}
      </select>
      <div class="ficha-pick" id="v-ficha" style="margin-top:10px"></div>
      <div class="form-grid" style="margin-top:8px">
        <div>
          <label for="v-fecha">Fecha *</label>
          <input id="v-fecha" type="date" value="${hoyISO()}" />
        </div>
        <div>
          <label for="v-tipo">Tipo de trabajo *</label>
          <select id="v-tipo">
            <option value="Revisión">Revisión</option>
            <option value="Limpieza">Limpieza</option>
            <option value="Reparación">Reparación</option>
            <option value="Recambio">Recambio</option>
            <option value="Succión / tratamiento">Succión / tratamiento</option>
            <option value="Preventiva">Preventiva</option>
            <option value="Otro">Otro</option>
          </select>
        </div>
        <div>
          <label for="v-quien">Quién lo hizo</label>
          <input id="v-quien" type="text" placeholder="Nombre (ej. Palito-Jorge)" />
          <small class="muted-mini">Escribe quién lo hizo, la empresa o ambos.</small>
        </div>
        <div>
          <label for="v-emp">Empresa / proveedor</label>
          <input id="v-emp" type="text" list="v-emp-lista" placeholder="Cosmoplas, camión…" />
          <datalist id="v-emp-lista"></datalist>
        </div>
        <div class="full">
          <label for="v-det">Trabajo realizado *</label>
          <textarea id="v-det" rows="3" placeholder="Qué se hizo, piezas, observaciones"></textarea>
        </div>
        <div>
          <label for="v-costo">Costo (CLP)</label>
          <input id="v-costo" data-monto type="text" inputmode="numeric" placeholder="Opcional, ej. 18.000" />
        </div>
        <div>
          <label for="v-prox">Próxima visita</label>
          <input id="v-prox" type="date" />
        </div>
        <div>
          <label for="v-estado">Estado</label>
          <select id="v-estado">
            <option value="terminada">Terminada</option>
            <option value="por_hacer">Por hacerse</option>
          </select>
        </div>
        ${cfg.conStock ? `
        <div>
          <label for="v-ins">Descontar de bodega</label>
          <select id="v-ins">
            ${opcionesStock()}
          </select>
        </div>
        <div>
          <label for="v-cant">Cantidad</label>
          <input id="v-cant" type="number" min="1" step="1" value="1" />
        </div>` : ""}
      </div>
      <button class="btn btn-full btn-green" type="button" id="v-ok" style="margin-top:14px">Guardar visita</button>`;
    if (window.bindMontos) bindMontos(modalBody);
    modal.hidden = false;
    if (cfg.conStock) refrescarStock();

    const itemSel = modalBody.querySelector("#v-item");
    const ficha = modalBody.querySelector("#v-ficha");
    function syncFicha() {
      if (itemSel.value === "") {
        ficha.innerHTML = "<small>Elige el ítem al que corresponde esta visita.</small>";
        return;
      }
      const i = Number(itemSel.value);
      const row = cfg.rows[i];
      if (!row) {
        ficha.innerHTML = "<small>Elige el ítem al que corresponde esta visita.</small>";
        return;
      }
      selected = i;
      ficha.innerHTML =
        "<b>" + esc(labelOf(row)) + "</b>" +
        (row.ubicacion ? "<small>" + esc(row.ubicacion) + "</small>" : "") +
        (row.proveedor ? "<small>Proveedor ficha: " + esc(row.proveedor) + "</small>" : "");
      /* Solo se sugiere: si se completara sola, un olvido dejaría a la empresa como responsable. */
      modalBody.querySelector("#v-emp-lista").innerHTML = row.proveedor
        ? `<option value="${esc(row.proveedor)}"></option>` : "";
    }
    itemSel.addEventListener("change", syncFicha);
    syncFicha();

    modalBody.querySelector("#v-ok").onclick = async () => {
      const msg = modalBody.querySelector("#sel-label");
      if (itemSel.value === "") {
        msg.textContent = "Elige un ítem de la lista.";
        if (window.cuadro) cuadro("Falta un dato", msg.textContent);
        return;
      }
      const i = Number(itemSel.value);
      const row = cfg.rows[i];
      if (!row) {
        msg.textContent = "Elige un ítem de la lista.";
        if (window.cuadro) cuadro("Falta un dato", msg.textContent);
        return;
      }
      seedVisitas(row, cfg.dateKey);
      const fecha = isoToCl(modalBody.querySelector("#v-fecha").value);
      const tipo = modalBody.querySelector("#v-tipo").value;
      const quien = modalBody.querySelector("#v-quien").value.trim();
      const empresa = modalBody.querySelector("#v-emp").value.trim();
      const detalle = modalBody.querySelector("#v-det").value.trim();
      const costo = modalBody.querySelector("#v-costo").value.trim();
      const proxima = isoToCl(modalBody.querySelector("#v-prox").value);
      const estado = (modalBody.querySelector("#v-estado") || {}).value || "terminada";
      if (!fecha || (!quien && !empresa) || !detalle) {
        msg.textContent = "Faltan fecha, quién o la empresa, o el trabajo realizado.";
        if (window.cuadro) cuadro("Falta un dato", msg.textContent);
        return;
      }
      const visita = { fecha, tipo, quien, empresa, detalle, costo, proxima, estado };
      let insumoId = null;
      let cantidad = 0;
      if (cfg.conStock) {
        const selIns = modalBody.querySelector("#v-ins");
        const cantInp = modalBody.querySelector("#v-cant");
        if (selIns && selIns.value) {
          insumoId = Number(selIns.value);
          cantidad = Number(cantInp && cantInp.value);
          const item = (stockLista || []).find((it) => it.id === insumoId);
          if (!item) {
            msg.textContent = "Ese insumo no está en la bodega.";
            if (window.cuadro) cuadro("No se guardó", msg.textContent);
            return;
          }
          if (!cantidad || cantidad <= 0) {
            msg.textContent = "La cantidad tiene que ser mayor que cero.";
            if (window.cuadro) cuadro("Falta un dato", msg.textContent);
            return;
          }
          if (cantidad > item.stock) {
            msg.textContent = "No alcanza " + item.nombre + ". Hay " + (window.textoCantidad ? window.textoCantidad(item.stock) : item.stock) + ".";
            if (window.cuadro) cuadro("No se guardó", msg.textContent);
            return;
          }
        }
      }
      const btn = modalBody.querySelector("#v-ok");
      btn.disabled = true;
      let visitaId = null;
      try {
        if (!window.guardarVisita) throw new Error("Esta lista no está conectada a la base.");
        visitaId = await window.guardarVisita(row, visita, insumoId
          ? { insumoId, cantidad, nota: "Salida por " + labelOf(row) }
          : null);
      } catch (err) {
        msg.textContent = err.message || "No se pudo guardar la visita en la base.";
        if (window.cuadro) cuadro("No se guardó", msg.textContent);
        btn.disabled = false;
        return;
      }
      visita.id = visitaId;
      row.visitas.push(visita);
      if (window.aplicarUltima) window.aplicarUltima(row);
      saveMG();
      selected = i;
      closeModal();
      paint();
      if (cfg.conStock) refrescarStock();
      if (window.cuadro) {
        cuadro(
          "Visita guardada",
          estado === "por_hacer"
            ? "Quedó por hacerse en " + labelOf(row) + "."
            : "Quedó en el historial de " + labelOf(row) + "."
        );
      }
    };
  }

  tbody.addEventListener("click", (ev) => {
    const btn = ev.target.closest("button[data-act]");
    const tr = ev.target.closest("tr[data-i]");
    if (!tr) return;
    const i = Number(tr.getAttribute("data-i"));
    if (btn) {
      ev.stopPropagation();
      const act = btn.getAttribute("data-act");
      if (act === "detalle") openDetalle(cfg.rows[i]);
      if (act === "edit") openEditar(i);
      return;
    }
    selected = i;
    paint();
  });

  main.querySelector("#btn-visita").addEventListener("click", () => openVisita(selected));
  main.querySelector("#btn-excel").addEventListener("click", descargar);
  const btnNuevo = main.querySelector("#btn-nuevo");
  if (btnNuevo) btnNuevo.addEventListener("click", () => {
    if (!window.crearFicha || !cfg.enBase) {
      if (window.cuadro) cuadro("No se puede agregar", "La lista no está conectada a la base. Recarga la pantalla.");
      return;
    }
    openNuevo();
  });
  main.querySelector("#modal-x").addEventListener("click", closeModal);
  modal.addEventListener("click", (ev) => { if (ev.target === modal) closeModal(); });

  q.addEventListener("input", paint);
  if (f) f.addEventListener("change", paint);
  ord.addEventListener("change", paint);
  paint();
  if (cfg.conStock) refrescarStock();

  /* Llegó desde «+ Nuevo» de Mantención: abre la ventana para agregar. */
  if (/[?&]nuevo=1/.test(location.search)) {
    history.replaceState(null, "", location.pathname + location.hash);
    if (btnNuevo && cfg.enBase && window.crearFicha && (!window.puedeGuardar || window.puedeGuardar())) openNuevo();
  }

  if (!cfg.enBase || !window.autoActualizar) return;
  autoActualizar("lista", () => window.cargarFichas(cfg.fuente, true), (rows) => {
    if (!rows.length) return;
    const antes = cfg.rows[selected];
    cfg.rows = rows;
    selected = antes && antes._bd ? rows.findIndex((r) => r._bd.id === antes._bd.id) : -1;
    llenarFiltro();
    paint();
  });
  if (cfg.conStock && window.cargarStock) {
    autoActualizar("lista-stock", window.cargarStock, usarStock, {
      segundos: 30,
      conCuadro: true,
      ocupado: () => {
        const ok = modalBody.querySelector("#v-ok");
        return !!(ok && ok.disabled);
      }
    });
  }
}
