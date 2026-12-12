/* Casos de prueba. Cada caso recibe h (ver pruebas.html) y anota fallas con h.ok.
   Para agregar uno: window.CASOS.push(["Nombre", async (h) => { ... }]). */
window.CASOS = [];
const caso = (nombre, fn) => window.CASOS.push([nombre, fn]);
const anioActual = new Date().getFullYear();

caso("Todas las vistas cargan sin errores (administrador)", async (h) => {
  h.preparar();
  const vistas = await (await fetch("/__vistas")).json();
  for (const v of vistas) {
    await h.abrir("/vistas/" + v + (v === "zona.html" ? "?z=102" : ""));
    h.ok(h.qa(".topbar").length === 1, v + " muestra la barra superior");
    h.ok(h.q(".btn-ayuda"), v + " tiene el botón Ayuda");
  }
  h.ok(h.escrituras().filter((e) => e.op && e.t !== "categoria_activo" && e.t !== "tipo_trabajo").length === 0, "Abrir pantallas no escribe datos");
});

caso("Enlaces sin .html respetan los permisos", async (h) => {
  h.preparar({ rol: "extra", permisos: { me: false } });
  await h.abrir("/vistas/mejoras");
  await h.esperar(() => /inicio/.test(h.win().location.pathname), "una pantalla bloqueada sin .html vuelve al inicio");
});

caso("Carta Gantt: las barras vienen de la base", async (h) => {
  h.preparar();
  await h.abrir("/vistas/inicio.html");
  const barras = () => h.win().eval("typeof GANTT_OBRAS === 'undefined' ? [] : GANTT_OBRAS");
  await h.esperar(() => barras().length >= 4, "se cargan las 4 barras gantt: de la base");
  const nombres = barras().map((x) => x.nom).join(" | ");
  h.ok(/Pintar reja \(ejemplo\)/.test(nombres) && /Techos \(ejemplo\)/.test(nombres), "Las barras usan los nombres de la base: " + nombres);
  h.ok(!/Sellado ventanas/.test(nombres), "No quedan barras fijas de datos.js");
  await h.esperar(() => /Pintar reja/.test((h.q(".cierre-board") || {}).textContent || ""), "la tarea atrasada aparece en el Cierre del día");
});

caso("Listas: + Nuevo agrega un equipo", async (h) => {
  h.preparar();
  await h.abrir("/vistas/maquinas.html");
  await h.esperar(() => h.qa("#tbl tbody tr[data-i]").length === 2, "la lista muestra 2 máquinas");
  h.clic("#btn-nuevo");
  await h.esperar(() => h.q("[data-nk=equipo]"), "se abre el formulario Nuevo");
  h.clic("#nuevo-ok");
  await h.esperar(() => h.aviso() === "Falta un dato", "sin nombre pide completar");
  h.clic("#aviso-resultado-x");
  h.escribir("[data-nk=equipo]", "EQUIPO DE PRUEBA");
  h.escribir("[data-nk=ubicacion]", "Sala de Caldera");
  h.clic("#nuevo-ok");
  await h.esperar(() => h.aviso() === "Ítem agregado", "aparece «Ítem agregado»");
  const ins = h.escrituras().find((e) => e.t === "activo" && e.op === "insert");
  h.ok(ins && /^mg:maquinas:n/.test(ins.datos.codigo), "Se guarda con código mg:maquinas:…");
  h.ok(h.qa("#tbl tbody tr[data-i]").length === 3, "La lista muestra el equipo nuevo");
});

caso("Mantención: + Nuevo lleva a la lista con la ventana abierta", async (h) => {
  h.preparar();
  await h.abrir("/vistas/mantencion.html");
  const btn = h.q('a.mg-choice.nuevo[href="equipos-buscar.html?nuevo=1"]');
  h.ok(h.visible(btn), "Equipos muestra + Nuevo");
  h.ok(h.qa("a.mg-choice.nuevo").length === 3, "Equipos, Predio y Habitaciones tienen + Nuevo");
  h.clic(btn);
  await h.esperar(() => h.q("#fm-tipo"), "Buscar abre «¿Qué vas a agregar?»");
  h.ok(h.visible(h.q("#btn-nuevo-grupo")), "Buscar también tiene + Nuevo");
  h.ok(!/nuevo=1/.test(h.win().location.search), "Se limpia ?nuevo=1 de la dirección");
  h.q("#fm-tipo").value = "radiadores";
  h.q("#fm-tipo").form.requestSubmit();
  await h.esperar(() => /radiadores/.test(h.win().location.pathname) && h.q("[data-nk]") && h.visible(h.q("#nuevo-ok")), "Radiadores abre la ventana para agregar");
  h.ok(h.escrituras().filter((e) => e.op === "insert" && e.t === "activo").length === 0, "Llegar no guarda nada");
});

caso("Inicio: el cuadro se abre con una animación liviana", async (h) => {
  h.preparar();
  await h.abrir("/vistas/inicio.html");
  const tile = await h.esperar(() => h.q('a.tile[href$="mantencion.html"]'), "aparece el cuadro de Mantención");
  if (!tile) return;
  h.win().matchMedia = () => ({ matches: false });
  h.clic(tile);
  const capa = await h.esperar(() => h.q(".tile-abre"), "aparece la capa que crece", 1000);
  h.ok(capa && /inset/.test(capa.style.clipPath), "Anima el recorte (clip-path), no el tamaño");
  await h.esperar(() => /mantencion/.test(h.win().location.pathname), "llega a Mantención general", 3000);
});

caso("Listas: + Nuevo en Televisores guarda marca y pulgadas", async (h) => {
  h.preparar();
  await h.abrir("/vistas/tvs.html");
  await h.esperar(() => h.q("#btn-nuevo"), "aparece + Nuevo");
  h.clic("#btn-nuevo");
  h.escribir("[data-nk=zona]", "102");
  h.escribir("[data-nk=marca]", "Marca2");
  h.clic("#nuevo-ok");
  await h.esperar(() => h.aviso() === "Ítem agregado", "aparece «Ítem agregado»");
  h.ok(h.escrituras().some((e) => e.t === "activo_tv" && e.op === "insert" && e.datos.marca === "Marca2"), "Se guarda activo_tv");
});

caso("Listas: Descargar Excel crea un .xlsx", async (h) => {
  h.preparar();
  await h.abrir("/vistas/fosas.html");
  await h.esperar(() => h.q("#btn-excel"), "aparece Descargar Excel");
  h.clic("#btn-excel");
  const bytes = await h.blobXlsx();
  h.ok(bytes && bytes.length > 2000, "El archivo tiene contenido");
});

caso("Mejoras: totales, Al plan y A proyecto", async (h) => {
  h.preparar();
  await h.abrir("/vistas/mejoras.html");
  await h.esperar(() => h.q("#kpi-carpeta").textContent === "$ 800.000", "Carpeta valorizada suma el proyecto en carpeta ($ 800.000)");
  h.ok(!h.doc().body.textContent.includes("Pérgola jardín"), "Ya no hay proyectos fijos en la página");
  h.clic('[data-idea="1"][data-hacer="plan"]');
  await h.esperar(() => h.q("#fm-inicio"), "se abre «Pasar la idea al plan anual»");
  h.escribir("#fm-inicio", anioActual + "-11-01");
  h.escribir("#fm-fin", anioActual + "-11-15");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Agregada al plan", "aparece «Agregada al plan»");
  const t = h.escrituras().find((e) => e.t === "tarea" && e.op === "insert");
  h.ok(t && t.datos.pilar === "ME" && /^gantt:m/.test(t.datos.codigo) && t.datos.costo_estimado === 150000, "Crea la tarea ME gantt:… con el valor de la idea");
  h.ok(h.escrituras().some((e) => e.t === "idea_mejora" && e.op === "update" && e.datos.pasa_a === "Plan anual " + anioActual), "La idea queda «Plan anual " + anioActual + "»");
  await h.esperar(() => /Idea de ejemplo/.test(h.q("#tbl-plan").textContent), "la tarea aparece en Plan anual");
  h.clic("#aviso-resultado-x");
  h.clic('[data-idea="2"][data-hacer="proyecto"]');
  await h.esperar(() => h.q("#fm-materiales"), "se abre «Pasar la idea a proyecto»");
  h.escribir("#fm-materiales", "200.000");
  h.escribir("#fm-carpeta", "si");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Proyecto guardado", "aparece «Proyecto guardado»");
  await h.esperar(() => h.q("#kpi-carpeta").textContent === "$ 1.000.000", "Carpeta valorizada sube a $ 1.000.000");
});

caso("Mejoras: editar una idea y una tarea del plan", async (h) => {
  h.preparar();
  await h.abrir("/vistas/mejoras.html");
  await h.esperar(() => h.q('[data-idea="2"][data-hacer="editar"]'), "aparece Editar");
  h.clic('[data-idea="2"][data-hacer="editar"]');
  h.escribir("#fm-titulo", "Otra idea corregida");
  h.escribir("#fm-estado", "descartada");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Idea actualizada", "aparece «Idea actualizada»");
  h.ok(/Otra idea corregida/.test(h.q("#tbl-ideas").textContent), "La tabla muestra el cambio: " + h.q("#tbl-ideas tbody").textContent.replace(/\s+/g, " ").slice(0, 200) + " · BD: " + JSON.stringify((h.bd().idea_mejora || []).map((i) => i.titulo)));
  h.clic("#aviso-resultado-x");
  await h.esperar(() => h.q("[data-plan]"), "hay tareas en el plan del año");
  h.clic("[data-plan]");
  h.escribir("#fm-estado", "cancelada");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Plan actualizado", "aparece «Plan actualizado»");
});

caso("Presupuesto: calcula lo gastado y guarda el monto", async (h) => {
  h.preparar();
  await h.abrir("/vistas/presupuesto.html");
  await h.esperar(() => /\$1\.000\.000/.test(h.q("#tbl-pre").textContent) && /\$23\.800/.test(h.q("#tbl-pre").textContent), "Remodelaciones muestra $1.000.000 y $23.800 gastado");
  h.clic('[data-pilar="MG"]');
  h.escribir("#fm-monto", "500.000");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Presupuesto guardado", "aparece «Presupuesto guardado»");
  h.ok(h.escrituras().some((e) => e.t === "presupuesto_anual" && e.op === "upsert" && e.datos.monto === 500000 && e.datos.pilar === "MG"), "Guarda MG con $500.000");
});

caso("Proveedores: Editar", async (h) => {
  h.preparar();
  await h.abrir("/vistas/proveedores.html");
  await h.esperar(() => h.q('[data-prov="2"]'), "aparece Editar");
  h.clic('[data-prov="2"]');
  h.escribir("#fm-telefono", "+56 9 0000 0000");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Proveedor actualizado", "aparece «Proveedor actualizado»");
  h.ok(h.escrituras().some((e) => e.t === "proveedor" && e.op === "update" && e.n === 1), "Actualiza un proveedor");
});

caso("Obra: Editar un hito", async (h) => {
  h.preparar();
  await h.abrir("/vistas/zona.html?z=102&anio=" + anioActual);
  await h.esperar(() => h.q("[data-hito]"), "aparece Editar en el hito");
  h.clic("[data-hito]");
  h.escribir("#fm-nombre", "Hito corregido");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Hito actualizado", "aparece «Hito actualizado»");
  h.ok(h.escrituras().some((e) => e.t === "tarea" && e.op === "update" && e.datos.nombre === "Hito corregido"), "Guarda el nombre nuevo");
});

caso("Bodega: Editar cambia el mínimo sin tocar el stock", async (h) => {
  h.preparar();
  await h.abrir("/vistas/bodega-insumos.html");
  await h.esperar(() => h.q('[data-insumo="1"]'), "aparece Editar");
  h.clic('[data-insumo="1"]');
  h.escribir("#fm-minimo", "5");
  h.clic("#fm-form button[type=submit]");
  await h.esperar(() => h.aviso() === "Insumo actualizado", "aparece «Insumo actualizado»");
  h.ok(h.escrituras().some((e) => e.t === "insumo" && e.op === "update" && e.datos.stock_minimo === 5), "Guarda el mínimo 5");
  h.ok(!h.escrituras().some((e) => e.t === "movimiento_insumo"), "No agrega movimientos de stock");
});

caso("Informes: Excel y vista para imprimir", async (h) => {
  h.preparar();
  await h.abrir("/vistas/informes.html");
  await h.esperar(() => h.qa("[data-inf]").length === 5, "el administrador ve 5 informes");
  h.clic('[data-inf="visitas"] [data-modo="excel"]');
  await h.blobXlsx();
  h.clic('[data-inf="stock"] [data-modo="imprimir"]');
  await h.esperar(() => h.win().__imprimio && /Tapas WC/.test(h.q("#vista").textContent), "se abre la vista para imprimir con el stock");
});

caso("Informes: solo los de los módulos permitidos", async (h) => {
  h.preparar({ rol: "mantencion", permisos: { re: false, me: false, bodega: false } });
  await h.abrir("/vistas/informes.html");
  await h.esperar(() => h.qa("[data-inf]").length === 2, "ve solo Historial de visitas y Prevención");
  h.ok(h.q('[data-inf="visitas"]') && h.q('[data-inf="prevencion"]'), "Son visitas y prevención");
});

caso("Archivo: los papeles se abren con enlace temporal", async (h) => {
  h.preparar();
  const w = await h.abrir("/vistas/trabajadores.html");
  const falsa = { location: { href: "" }, close() {} };
  w.open = () => falsa;
  await h.esperar(() => h.q(".trab-persona"), "aparece la lista de personas");
  h.clic(".trab-persona");
  await h.esperar(() => h.q("[data-papel]"), "aparece el papel");
  h.clic("[data-papel]");
  await h.esperar(() => /firmado-1\/contrato\.pdf/.test(falsa.location.href), "se abre el enlace firmado");
  h.ok(h.escrituras().some((e) => e.storage === "firmar" && e.seg === 120), "El enlace dura 120 segundos");
  h.ok(!/publico-/.test(h.q("#trab-root").innerHTML), "La página no muestra enlaces públicos");
});

caso("Solo consulta: se ocultan las acciones que guardan", async (h) => {
  const perm = { escribir: false, me: false, re: false, reactivas: false, prevencion: false, proveedores: false, bodega: false };
  h.preparar({ rol: "invitado", permisos: perm });
  await h.abrir("/vistas/maquinas.html");
  await h.esperar(() => h.qa("#tbl tbody tr[data-i]").length, "la lista carga");
  h.ok(h.q(".aviso-consulta"), "Muestra el aviso de solo consulta");
  h.ok(!h.visible(h.q("#btn-visita")) && !h.visible(h.q("#btn-nuevo")) && !h.visible(h.q('[data-act="edit"]')), "Oculta Agregar visita, Nuevo y Modificar");
  h.ok(h.visible(h.q('[data-act="detalle"]')) && h.visible(h.q("#btn-excel")), "Deja Ver detalle y Descargar Excel");
  await h.abrir("/vistas/equipos-crear.html");
  await h.esperar(() => /Solo consulta/.test(h.q(".page-title").textContent), "Crear muestra «Solo consulta» sin formulario");
  h.ok(!h.q("#f"), "No hay formulario");
  await h.abrir("/vistas/mantencion.html");
  h.ok(!h.visible(h.q('a[href="equipos-crear.html"]')) && h.visible(h.q('a[href="equipos-buscar.html"]')), "En Mantención general se ve Buscar y no Crear");
  h.ok(!h.visible(h.q("a.mg-choice.nuevo")), "Tampoco se ve + Nuevo");
  await h.win().usarAyuda(() => 0);
  h.ok(!h.win().AYUDA.tutorial("crear-equipo") && h.win().AYUDA.tutorial("buscar-equipo"), "La Ayuda muestra solo tutoriales de consulta");
});

caso("Permisos: columna «Puede guardar»", async (h) => {
  h.preparar();
  await h.abrir("/vistas/vista-usuario.html");
  await h.esperar(() => /Puede guardar/.test(h.q("#perm-root").textContent), "la tabla de Módulos tiene «Puede guardar»");
});

caso("Ayuda: el buscador encuentra lo nuevo", async (h) => {
  h.preparar();
  await h.abrir("/vistas/inicio.html");
  await h.win().usarAyuda(() => 0);
  const A = h.win().AYUDA;
  const primero = (q) => (A.buscar(q).lista[0] || {}).id;
  h.ok(primero("¿Cómo generar un informe?") === "informes", "Informe → tutorial Informes (dio " + primero("¿Cómo generar un informe?") + ")");
  h.ok(A.buscar("agregar equipo nuevo").lista.some((t) => t.id === "alta-equipo"), "Agregar equipo nuevo → alta-equipo");
  h.ok(primero("presupuesto") === "presupuesto", "Presupuesto → tutorial Presupuesto");
  h.ok(A.buscar("pasar idea al plan").lista.some((t) => t.id === "idea-al-plan"), "Pasar idea al plan → idea-al-plan");
});

/* Los 14 recorridos guiados: avanzan hasta el final sin escribir datos. */
window.CASOS_GUIAS = true;
caso("Recorridos guiados: los 14 terminan sin escribir datos", async (h) => {
  h.preparar();
  await h.abrir("/vistas/inicio.html");
  await h.win().usarAyuda(() => 0);
  const guias = h.win().AYUDA_DATOS.tutoriales.filter((t) => t.guia);
  h.ok(guias.length === 14, "Hay 14 recorridos (hay " + guias.length + ")");
  for (const t of guias) {
    h.preparar();
    await h.abrir("/vistas/" + t.guia[0].p);
    let eventos = 0;
    ["input", "change", "submit"].forEach((ev) => h.doc().addEventListener(ev, () => eventos++, true));
    await h.win().usarAyuda((a) => h.win().AYUDA_GUIA.iniciar(a.tutorial(t.id)));
    const g = (x) => h.q('[data-g="' + x + '"]');
    for (let i = 0; i < t.guia.length; i += 1) {
      const p = t.guia[i];
      const total = t.guia.length;
      if (!await h.esperar(() => g("num") && g("num").textContent === "Paso " + (i + 1) + " de " + total && h.q(".ayuda-guia-foco"), t.id + ": paso " + (i + 1) + " marcado", 6000)) break;
      if (p.hasta) {
        const el = h.qa(p.sel).find((e) => h.visible(e));
        if (!h.ok(el, t.id + ": falta el elemento del paso " + (i + 1))) break;
        el.click();
        await new Promise((r) => setTimeout(r, 700));
      } else if (p.cruza) {
        const zona = h.qa("#tableros a").find((a) => /z=101/.test(a.href));
        if (!h.ok(zona, t.id + ": falta la zona 101")) break;
        await new Promise((r) => { h.win().frameElement.onload = r; zona.click(); });
        await new Promise((r) => setTimeout(r, 900));
        ["input", "change", "submit"].forEach((ev) => h.doc().addEventListener(ev, () => eventos++, true));
      } else if (i === total - 1) {
        h.ok(g("seguir").textContent === "Terminar", t.id + ": el último paso dice Terminar");
        g("seguir").click();
      } else {
        g("seguir").click();
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    await new Promise((r) => setTimeout(r, 300));
    h.ok(!h.q(".ayuda-guia") && !sessionStorage.getItem("GUIA"), t.id + ": la guía se cierra al terminar");
    h.ok(eventos === 0, t.id + ": la guía no cambió campos");
    const esc = h.escrituras().filter((e) => (e.op && e.t !== "categoria_activo" && e.t !== "tipo_trabajo") || e.storage);
    h.ok(!esc.length, t.id + ": la guía no escribió datos " + JSON.stringify(esc).slice(0, 120));
  }
});
