/* Centro de Ayuda: panel, buscador y permisos. El contenido está en ayuda-datos.js. */
(function () {
  const D = window.AYUDA_DATOS;
  const ICONOS = {
    inicio: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>',
    equipo: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    predio: '<path d="M12 21v-8"/><path d="M12 13c-5 0-7-3-7-8 5 0 7 3 7 8z"/><path d="M12 15c0-4 2-6 7-6 0 4-2 6-7 6z"/>',
    pieza: '<path d="M3 19v-8M3 16h18v3M21 16v-2a3 3 0 0 0-3-3h-8v5"/><circle cx="6.5" cy="12.5" r="1.5"/>',
    alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.1"/>',
    calendario: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
    idea: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.700 1-2.500A6 6 0 0 0 12 3z"/>',
    obra: '<rect x="4" y="4" width="13" height="6" rx="1.500"/><path d="M17 7h3v5h-8v3"/><rect x="10.500" y="15" width="3" height="6" rx="1"/>',
    video: '<rect x="3" y="6.500" width="12" height="11" rx="2.500"/><path d="M15 10.500l5.500-3v9l-5.500-3z"/>',
    caja: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    barras: '<path d="M4 6h9M8 12h10M6 18h7"/>',
    llave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8-8M16 7l3 3"/>',
    buscar: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
    editar: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M13 7l4 4"/>',
    mas: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    listo: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    quitar: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
    compra: '<path d="M4 5h2l2 10h10l2-7H7"/><circle cx="10" cy="19" r="1.300"/><circle cx="17" cy="19" r="1.300"/>',
    papel: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>'
  };

  let panel = null;
  let consulta = "";
  let vista = "";
  let alCerrar = null;
  let inertes = [];
  let volverFoco = null;
  let volviendo = false;
  let cineAbierto = "";
  let botonVideo = null;
  const alturas = {};

  function icono(nombre) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONOS[nombre] || ICONOS.papel) + "</svg>";
  }

  /* Escapa el texto y convierte **así** en negrita. */
  function texto(val) {
    return escHtml(val).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  }

  /* ---------- Permisos: las mismas reglas de los menús ---------- */

  function tienePermiso(codigo) {
    if (codigo === "todos") return true;
    if (codigo === "admin") return !!(getSesion() && getSesion().rol === "admin");
    if (!opcionVisible(codigo)) return false;
    const padre = PADRE_MENU[codigo];
    return !padre || opcionVisible(padre);
  }

  function permitido(item) {
    if (!item || !Array.isArray(item.permisos) || !item.permisos.length) return false;
    /* Quien solo consulta ve los tutoriales de lectura: los demás piden guardar datos. */
    if (item.pasos && !item.lectura && window.puedeGuardar && !window.puedeGuardar()) return false;
    return item.permisos.every(tienePermiso) && (!item.ruta || puedeAbrirHref(item.ruta));
  }

  function tutorial(id) {
    const t = D.tutoriales.find((x) => x.id === id);
    return permitido(t) ? t : null;
  }

  function visibles() {
    return D.tutoriales.filter(permitido);
  }

  function categoria(id) {
    return D.categorias.find((c) => c.id === id) || D.categorias[0];
  }

  /* ---------- Buscador ---------- */

  function normalizar(val) {
    return String(val || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, " ").trim();
  }

  function raiz(palabra) {
    const corta = palabra.replace(/(aciones|amiento|imiento|ciones|acion|iendo|ando|cion|ar|er|ir|as|es|os|a|e|o|s)$/, "");
    return corta.length >= 3 ? corta : palabra;
  }

  const GRUPO = {};
  Object.keys(D.sinonimos).forEach((grupo) => {
    D.sinonimos[grupo].forEach((p) => { GRUPO[normalizar(p)] = "=" + grupo; });
  });
  const VACIAS = new Set(D.vacias.map(normalizar));
  const VERBOS = new Set(D.verbos.map((v) => "=" + v));

  function tokens(val) {
    return normalizar(val).split(" ").filter((p) => p && !VACIAS.has(p))
      .map((p) => ({ palabra: p, clave: GRUPO[p] || raiz(p) }));
  }

  const PESOS = { titulo: 12, palabras: 8, descripcion: 4, categoria: 4, resto: 1.5 };
  const indice = {};
  D.tutoriales.forEach((t) => {
    indice[t.id] = {
      titulo: tokens(t.titulo),
      palabras: tokens((t.palabras || []).join(" ")),
      descripcion: tokens(t.descripcion),
      categoria: tokens(categoria(t.categoria).nombre),
      resto: tokens([t.objetivo].concat(
        (t.campos || []).map((c) => c[0]),
        t.botones || []
      ).join(" "))
    };
  });

  function puntaje(id, termino) {
    let mejor = 0;
    Object.keys(PESOS).forEach((campo) => {
      indice[id][campo].forEach((tok) => {
        if (tok.clave === termino.clave) mejor = Math.max(mejor, PESOS[campo]);
        else if (termino.palabra.length > 1 && tok.palabra.startsWith(termino.palabra)) {
          mejor = Math.max(mejor, PESOS[campo] * 0.8);
        }
      });
    });
    return mejor;
  }

  function buscar(val) {
    const terminos = tokens(val);
    const temas = terminos.filter((t) => !VERBOS.has(t.clave));
    let lista = [];
    if (terminos.length) {
      visibles().forEach((t) => {
        let total = 0;
        let hallados = 0;
        let hallaTema = !temas.length;
        terminos.forEach((termino) => {
          const esVerbo = VERBOS.has(termino.clave);
          const p = puntaje(t.id, termino);
          if (!p) return;
          hallados += 1;
          total += esVerbo ? p * 0.6 : p;
          if (!esVerbo) hallaTema = true;
        });
        if (hallaTema && hallados >= terminos.length / 2) lista.push({ t, total: total * hallados / terminos.length });
      });
      lista.sort((a, b) => b.total - a.total);
      const corte = lista.length ? lista[0].total * 0.4 : 0;
      lista = lista.filter((x) => x.total >= corte).slice(0, 12);
    }
    const claves = terminos.map((t) => t.clave);
    const limites = D.limites.filter((l) => permitido(l) && l.claves.some((c) => claves.includes("=" + c)));
    return { lista: lista.map((x) => x.t), limites, general: !temas.length };
  }

  /* ---------- Piezas de la interfaz ---------- */

  function tarjeta(t) {
    return '<div class="ayuda-tarjeta-caja tono-' + categoria(t.categoria).tono + (t.video ? " con-video" : "") + '">' +
      '<a class="ayuda-tarjeta" href="#ayuda=' + t.id + '">' +
      '<span class="ayuda-icono">' + icono(t.icono || categoria(t.categoria).icono) + "</span>" +
      '<span class="ayuda-tarjeta-txt"><b>' + texto(t.titulo) + "</b><small>" + texto(t.descripcion) + "</small>" +
      '<span class="ayuda-ver">Ver tutorial <span aria-hidden="true">→</span></span></span></a>' +
      (t.video
        ? '<button type="button" class="ayuda-ver-video" data-cine="' + t.id + '" title="Ver video (' + escHtml(t.video.dura) + ')" aria-label="Ver video: ' +
          escHtml(t.video.titulo) + '">' + icono("video") + "</button>"
        : "") + "</div>";
  }

  function tarjetas(lista) {
    return '<div class="ayuda-tarjetas">' + lista.map(tarjeta).join("") + "</div>";
  }

  function rutaVideo(t, ext) {
    return AYUDA_BASE + "videos/" + t.id + "." + ext + "?v=" + AYUDA_VER;
  }

  function videoHTML(t) {
    return '<div class="ayuda-video"><video controls muted playsinline preload="none" width="1280" height="960" poster="' + rutaVideo(t, "jpg") +
      '" src="' + rutaVideo(t, "mp4") + '" aria-label="Video: ' + escHtml(t.video.titulo) + '"></video>' +
      '<p class="muted-mini">Dura ' + escHtml(t.video.dura) + ". No tiene sonido: las instrucciones aparecen escritas. Los datos son de ejemplo.</p>" +
      '<p class="ayuda-video-error" role="alert" hidden>No se pudo cargar el video. Revisa la conexión o sigue los pasos escritos.</p></div>';
  }

  function prepararVideo(caja) {
    const video = caja.querySelector("video");
    if (!video) return null;
    video.muted = true;
    video.addEventListener("error", () => { caja.querySelector(".ayuda-video-error").hidden = false; });
    return video;
  }

  /* Ventana con el video. Está en el historial: la flecha atrás la cierra sin salir de la ayuda. */
  function abrirCine(id, boton) {
    botonVideo = boton;
    history.pushState({ ayuda: saltos() + 1, cine: id }, "", location.href);
    ponerCine();
  }

  function ponerCine() {
    const id = (!panel.hidden && history.state && history.state.cine) || "";
    const t = id && tutorial(id);
    const nuevo = t && t.video ? t.id : "";
    if (nuevo === cineAbierto) return;
    const cine = panel.querySelector("#ayuda-cine");
    const resto = [panel.querySelector(".ayuda-barra"), panel.querySelector("#ayuda-main")];
    pausarVideos();
    cineAbierto = nuevo;
    cine.hidden = !nuevo;
    cine.inert = false;
    resto.forEach((el) => { el.inert = !!nuevo; });
    if (!nuevo) {
      cine.innerHTML = "";
      if (!panel.hidden && botonVideo && botonVideo.isConnected) botonVideo.focus({ preventScroll: true });
      botonVideo = null;
      return;
    }
    cine.innerHTML = '<div class="ayuda-cine-hoja" role="dialog" aria-modal="true" aria-labelledby="ayuda-cine-titulo">' +
      '<div class="ayuda-cine-cabeza"><h3 id="ayuda-cine-titulo">' + texto(t.video.titulo) + "</h3>" +
      '<button type="button" class="btn btn-ghost" data-cine-cerrar>Cerrar video</button></div>' + videoHTML(t) +
      '<div class="ayuda-acciones">' +
      (t.guia ? '<button type="button" class="btn btn-green" data-guia="' + t.id + '">Hacer el recorrido</button>' : "") +
      '<a class="btn' + (t.guia ? "" : " btn-green") + '" href="#ayuda=' + t.id + '" data-pasos>Ver los pasos</a></div></div>';
    const video = prepararVideo(cine);
    cine.querySelector("[data-cine-cerrar]").focus({ preventScroll: true });
    video.play().catch(() => { /* queda listo para reproducirlo a mano */ });
  }

  /* Un doble clic no debe retroceder dos veces. */
  function cerrarCine() {
    const cine = panel.querySelector("#ayuda-cine");
    if (!cineAbierto || cine.inert) return;
    cine.inert = true;
    history.back();
  }

  function pausarVideos() {
    panel.querySelectorAll("video").forEach((v) => v.pause());
  }

  function enlaces(ids) {
    return (ids || []).map(tutorial).filter(Boolean).map((t) =>
      '<a class="ayuda-enlace" href="#ayuda=' + t.id + '">' + texto(t.titulo) + "</a>"
    ).join("");
  }

  function limiteHTML(l) {
    return '<section class="ayuda-limite"><h4>' + texto(l.titulo) + "</h4><ul>" +
      l.lineas.filter(permitido).map((x) => "<li>" + texto(x.texto) + "</li>").join("") + "</ul>" +
      '<div class="ayuda-enlaces">' + enlaces(l.tutoriales) + "</div></section>";
  }

  function portadaHTML() {
    const lista = visibles();
    /* Primero lo que la persona tiene en su inicio. */
    const propias = (botonesAsignados() || []).map((f) => (botonInicio(f.codigo) || {}).href);
    const destacados = lista.filter((t) => t.destacado);
    const orden = destacados.filter((t) => propias.includes(t.ruta))
      .concat(destacados.filter((t) => !propias.includes(t.ruta)));
    const rapidas = orden.filter((t) => t.video).sort((a, b) => a.video.orden - b.video.orden)
      .concat(orden.filter((t) => !t.video)).slice(0, 6);
    const cats = D.categorias
      .map((c) => ({ c, n: lista.filter((t) => t.categoria === c.id).length }))
      .filter((x) => x.n);
    const preguntas = D.preguntas.filter(permitido);
    return '<section class="ayuda-bloque"><div class="ayuda-titulo-fila"><h3>Acceso rápido</h3>' +
      (rapidas.some((t) => t.video) ? '<span class="ayuda-leyenda"><span>' + icono("video") + "</span>Tiene video</span>" : "") +
      "</div>" + tarjetas(rapidas) + "</section>" +
      '<section class="ayuda-bloque"><h3>Por módulo</h3><div class="ayuda-modulos">' +
      cats.map(({ c, n }) =>
        '<a class="ayuda-modulo tono-' + c.tono + '" href="#ayuda=modulo-' + c.id + '">' +
        '<span class="ayuda-icono">' + icono(c.icono) + "</span><span><b>" + texto(c.nombre) + "</b><small>" +
        n + (n === 1 ? " tutorial" : " tutoriales") + "</small></span></a>"
      ).join("") + "</div></section>" +
      '<section class="ayuda-bloque"><h3>Preguntas frecuentes</h3>' +
      preguntas.map((p) =>
        '<details class="ayuda-pregunta"><summary>' + texto(p.pregunta) + "</summary><p>" + texto(p.respuesta) + "</p>" +
        '<div class="ayuda-enlaces">' + enlaces(p.tutoriales) + "</div></details>"
      ).join("") + "</section>";
  }

  function resultadosHTML() {
    const r = buscar(consulta);
    const limites = r.limites.map(limiteHTML).join("");
    if (!r.lista.length) {
      const aviso = limites
        ? ""
        : '<div class="ayuda-vacio"><h3>No encontramos resultados para «' + escHtml(consulta.trim()) + "»</h3>" +
          "<p>Prueba con una sola palabra, por ejemplo el nombre de la pantalla o de lo que quieres anotar. Solo se buscan tutoriales de las pantallas que puedes abrir.</p></div>";
      return {
        html: limites + aviso + '<section class="ayuda-bloque"><h3>Quizás te sirva</h3>' +
          tarjetas(visibles().filter((t) => t.destacado).slice(0, 3)) + "</section>",
        aviso: limites ? "No hay un tutorial para eso. Hay una explicación." : "Sin resultados."
      };
    }
    const n = r.lista.length;
    const cuenta = n + (n === 1 ? " tutorial encontrado" : " tutoriales encontrados");
    const bloque = '<section class="ayuda-bloque"><h3>' + cuenta + "</h3>" + tarjetas(r.lista) + "</section>";
    return { html: r.general ? limites + bloque : bloque + limites, aviso: cuenta + "." };
  }

  function pintarCuerpo() {
    const cuerpo = panel.querySelector("#ayuda-cuerpo");
    const aviso = panel.querySelector("#ayuda-aviso");
    if (!tokens(consulta).length) {
      cuerpo.innerHTML = portadaHTML();
      aviso.textContent = "";
      return;
    }
    const r = resultadosHTML();
    cuerpo.innerHTML = r.html;
    aviso.textContent = r.aviso;
  }

  function pintarPortada(main) {
    main.innerHTML =
      '<header class="ayuda-portada"><p class="page-kicker">Centro de Ayuda</p>' +
      '<h2 id="ayuda-titulo" tabindex="-1">¿En qué podemos ayudarte?</h2>' +
      "<p>Busca una tarea o elige un módulo. Te mostramos los pasos, uno por uno.</p>" +
      '<div class="ayuda-buscador">' + icono("buscar") +
      '<input id="ayuda-q" type="search" autocomplete="off" aria-label="Buscar en la ayuda" aria-controls="ayuda-cuerpo" placeholder="Ej. crear mantención, idea, pilas" /></div>' +
      '<p class="ayuda-oculto" id="ayuda-aviso" role="status"></p></header>' +
      '<div id="ayuda-cuerpo"></div>';
    const q = main.querySelector("#ayuda-q");
    q.value = consulta;
    q.addEventListener("input", () => {
      consulta = q.value;
      pintarCuerpo();
    });
    pintarCuerpo();
  }

  function rutaHTML(c, titulo) {
    return '<nav class="ayuda-ruta" aria-label="Ubicación en la ayuda"><a href="#ayuda">Ayuda</a><span aria-hidden="true">▸</span>' +
      (titulo
        ? '<a href="#ayuda=modulo-' + c.id + '">' + texto(c.nombre) + '</a><span aria-hidden="true">▸</span><span>' + texto(titulo) + "</span>"
        : "<span>" + texto(c.nombre) + "</span>") + "</nav>";
  }

  function pintarModulo(main, c) {
    const lista = visibles().filter((t) => t.categoria === c.id);
    if (!lista.length) return pintarNoDisponible(main);
    main.innerHTML = rutaHTML(c) +
      '<header class="ayuda-cabeza tono-' + c.tono + '"><span class="ayuda-icono">' + icono(c.icono) + "</span><div>" +
      '<h2 id="ayuda-titulo" tabindex="-1">' + texto(c.nombre) + "</h2><p>" + texto(c.descripcion) + "</p></div></header>" +
      tarjetas(lista);
  }

  function pintarNoDisponible(main) {
    main.innerHTML = '<div class="ayuda-vacio"><h2 id="ayuda-titulo" tabindex="-1">Este tutorial no está disponible</h2>' +
      "<p>No existe o corresponde a una pantalla que tu tipo de usuario no puede abrir.</p>" +
      '<a class="btn" href="#ayuda">Ver la ayuda disponible</a></div>';
  }

  function seccion(titulo, html, clase) {
    return html ? '<section class="ayuda-seccion ' + (clase || "") + '"><h3>' + titulo + "</h3>" + html + "</section>" : "";
  }

  function listaHTML(items) {
    return items && items.length ? "<ul>" + items.map((x) => "<li>" + texto(x) + "</li>").join("") + "</ul>" : "";
  }

  function accionesDe(t) {
    const otras = (t.accesos || []).filter((a) => puedeAbrirHref(a[1]));
    const lista = otras.length ? otras : (t.ruta ? [[t.accion, t.ruta]] : []);
    return lista.map((a, i) =>
      '<a class="btn' + (i || otras.length ? " btn-ghost" : " btn-green") + '" href="' + escHtml(a[1]) + '" data-ir="1">' + texto(a[0]) + "</a>"
    ).join("");
  }

  function pintarTutorial(main, t) {
    const c = categoria(t.categoria);
    const campos = (t.campos || []).length
      ? '<dl class="ayuda-campos">' + t.campos.map(([nombre, detalle]) =>
        "<div><dt>" + texto(nombre) + "</dt><dd>" + texto(detalle) + "</dd></div>").join("") + "</dl>"
      : "";
    const errores = (t.errores || []).length
      ? '<dl class="ayuda-campos">' + t.errores.map(([error, arreglo]) =>
        "<div><dt>" + texto(error) + "</dt><dd>" + texto(arreglo) + "</dd></div>").join("") + "</dl>"
      : "";
    const relacionados = (t.relacionados || []).map(tutorial).filter(Boolean);
    main.innerHTML = rutaHTML(c, t.titulo) +
      '<article class="ayuda-tutorial"><header class="ayuda-cabeza tono-' + c.tono + '"><span class="ayuda-icono">' +
      icono(t.icono || c.icono) + '</span><div><h2 id="ayuda-titulo" tabindex="-1">' + texto(t.titulo) + "</h2><p>" +
      texto(t.objetivo) + "</p></div></header>" +
      '<div class="ayuda-acciones">' + accionesDe(t) +
      (t.guia ? '<button type="button" class="btn" data-guia="' + t.id + '">Iniciar tutorial guiado</button>' : "") + "</div>" +
      seccion("Video", t.video ? videoHTML(t) : "") +
      seccion("Antes de empezar", listaHTML(t.requisitos)) +
      seccion("Paso a paso", '<ol class="ayuda-pasos">' + t.pasos.map((p) => "<li><span>" + texto(p) + "</span></li>").join("") + "</ol>") +
      seccion("Campos", campos) +
      seccion("Botones que vas a usar", (t.botones || []).length
        ? '<div class="ayuda-botones">' + t.botones.map((b) => '<span class="chip">' + texto(b) + "</span>").join("") + "</div>" : "") +
      seccion("Ten en cuenta", listaHTML(t.advertencias), "ayuda-ojo") +
      seccion("Si algo sale mal", errores) +
      seccion("Resultado esperado", "<p>" + texto(t.resultado) + "</p>", "ayuda-bien") +
      (relacionados.length ? seccion("Tutoriales relacionados", tarjetas(relacionados)) : "") + "</article>";
    prepararVideo(main);
  }

  /* ---------- Panel e historial del navegador ---------- */

  function nombrePantalla() {
    const ruta = document.querySelector(".crumb-trail");
    const ultimo = ruta && ruta.lastChild ? ruta.lastChild.textContent : "";
    return ultimo.replace(/▸/g, "").trim();
  }

  function crear() {
    panel = document.createElement("div");
    panel.id = "ayuda-panel";
    panel.className = "ayuda-fondo";
    panel.hidden = true;
    panel.innerHTML =
      '<div class="ayuda-hoja" role="dialog" aria-modal="true" aria-labelledby="ayuda-titulo">' +
      '<div class="ayuda-barra"><button type="button" class="btn btn-ghost" id="ayuda-volver"></button>' +
      '<button type="button" class="btn btn-ghost" id="ayuda-cerrar">Cerrar</button></div>' +
      '<div class="ayuda-main" id="ayuda-main"></div>' +
      '<div class="ayuda-cine" id="ayuda-cine" hidden></div></div>';
    document.body.appendChild(panel);
    panel.querySelector("#ayuda-volver").onclick = atras;
    panel.querySelector("#ayuda-cerrar").onclick = () => cerrar();
    panel.addEventListener("click", alHacerClic);
    panel.addEventListener("keydown", alTeclear);
  }

  function alHacerClic(ev) {
    if (ev.target === panel) {
      cerrar();
      return;
    }
    if (ev.target.id === "ayuda-cine" || ev.target.closest("[data-cine-cerrar]")) {
      cerrarCine();
      return;
    }
    const cine = ev.target.closest("[data-cine]");
    if (cine) {
      abrirCine(cine.getAttribute("data-cine"), cine);
      return;
    }
    const guia = ev.target.closest("[data-guia]");
    if (guia) {
      const t = tutorial(guia.getAttribute("data-guia"));
      if (t && window.AYUDA_GUIA) window.AYUDA_GUIA.iniciar(t);
      return;
    }
    const a = ev.target.closest("a[href]");
    if (!a || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    const href = a.getAttribute("href");
    if (a.hasAttribute("data-ir")) {
      ir(href);
      return;
    }
    if (a.hasAttribute("data-pasos")) {
      /* Los pasos reemplazan al video: «Volver atrás» lleva a la lista. */
      const misma = location.hash === href;
      if (misma) {
        cerrarCine();
        return;
      }
      botonVideo = null;
      history.replaceState({ ayuda: saltos() }, "", location.pathname + location.search + href);
      sincronizar();
      return;
    }
    navegar(href);
  }

  function alTeclear(ev) {
    if (ev.key === "Escape") {
      ev.preventDefault();
      ev.stopPropagation();
      if (cineAbierto) {
        cerrarCine();
        return;
      }
      const q = panel.querySelector("#ayuda-q");
      if (q && document.activeElement === q && q.value) {
        q.value = "";
        consulta = "";
        pintarCuerpo();
      } else {
        cerrar();
      }
      return;
    }
    if (ev.key !== "Tab") return;
    const lista = [...panel.querySelectorAll("a[href], button, input, summary, video")].filter((el) => el.getClientRects().length && !el.closest("[inert]"));
    if (!lista.length) return;
    const primero = lista[0];
    const ultimo = lista[lista.length - 1];
    const activo = document.activeElement;
    if (ev.shiftKey && (activo === primero || !lista.includes(activo))) {
      ev.preventDefault();
      ultimo.focus();
    } else if (!ev.shiftKey && activo === ultimo) {
      ev.preventDefault();
      primero.focus();
    }
  }

  function saltos() {
    return (history.state && history.state.ayuda) || 0;
  }

  function navegar(hash) {
    if (location.hash === hash) return;
    history.pushState({ ayuda: saltos() + 1 }, "", location.pathname + location.search + hash);
    sincronizar();
  }

  /* En la portada vuelve a la pantalla. Dentro de la ayuda, retrocede un paso para ver más instrucciones. */
  function atras() {
    if (location.hash === "#ayuda") {
      cerrar();
      return;
    }
    volviendo = true;
    if (saltos() > 1) {
      history.back();
      return;
    }
    /* Se entró directo a este tutorial: no hay un paso anterior, así que abre la portada. */
    history.replaceState(history.state, "", location.pathname + location.search + "#ayuda");
    sincronizar();
  }

  function rotularVolver(enPortada) {
    const pantalla = nombrePantalla();
    panel.querySelector("#ayuda-volver").textContent =
      !enPortada ? "← Volver atrás" : "← Volver" + (pantalla ? " a «" + pantalla + "»" : "");
  }

  function bloquear(si) {
    document.documentElement.classList.toggle("ayuda-abierta", si);
    if (si) {
      inertes = [...document.body.children].filter((el) => el !== panel && !el.inert && el.tagName !== "SCRIPT");
      inertes.forEach((el) => { el.inert = true; });
    } else {
      inertes.forEach((el) => { el.inert = false; });
      inertes = [];
    }
  }

  function sincronizar() {
    if (!pideAyuda()) {
      if (panel && !panel.hidden) ocultar();
      return;
    }
    if (!panel) crear();
    if (panel.hidden) {
      if (window.AYUDA_GUIA) window.AYUDA_GUIA.salir();
      volverFoco = document.activeElement && document.activeElement !== document.body
        ? document.activeElement
        : document.querySelector(".btn-ayuda");
      panel.hidden = false;
      vista = "";
      bloquear(true);
    }
    let id = location.hash.slice("#ayuda=".length);
    try { id = decodeURIComponent(id); } catch (e) { /* queda como vino y cae en «no disponible» */ }
    if (vista === "v:" + id) {
      volviendo = false;
      ponerCine();
      return;
    }
    const main = panel.querySelector("#ayuda-main");
    if (vista) alturas[vista] = main.scrollTop;
    vista = "v:" + id;
    const altura = volviendo ? alturas[vista] || 0 : 0;
    volviendo = false;
    pausarVideos();
    rotularVolver(!id);
    const modulo = id.indexOf("modulo-") === 0 ? D.categorias.find((c) => c.id === id.slice(7)) : null;
    const t = tutorial(id);
    if (!id) pintarPortada(main);
    else if (modulo) pintarModulo(main, modulo);
    else if (t) pintarTutorial(main, t);
    else pintarNoDisponible(main);
    main.scrollTop = altura;
    main.classList.remove("ayuda-entra");
    void main.offsetWidth;
    main.classList.add("ayuda-entra");
    const foco = panel.querySelector("#ayuda-titulo");
    ponerCine();
    if (foco && !cineAbierto) foco.focus({ preventScroll: true });
  }

  function ocultar() {
    pausarVideos();
    panel.hidden = true;
    vista = "";
    volviendo = false;
    ponerCine();
    bloquear(false);
    if (volverFoco && volverFoco.isConnected) volverFoco.focus({ preventScroll: true });
    const seguir = alCerrar;
    alCerrar = null;
    if (seguir) seguir();
  }

  function cerrar(despues) {
    if (!panel || panel.hidden) {
      if (despues) despues();
      return;
    }
    alCerrar = despues || null;
    const n = saltos();
    if (n) {
      history.go(-n);
      return;
    }
    history.replaceState(history.state, "", location.pathname + location.search);
    sincronizar();
  }

  function mismaPagina(href) {
    return nombrePagina(href) === nombrePagina(location.pathname);
  }

  /* Solo cambia de pantalla: nunca guarda ni envía nada. */
  function salirA(href) {
    if (!puedeAbrirHref(href)) return false;
    if (hayCambiosSinGuardar() &&
      !window.confirm("Si tienes datos sin guardar en esta pantalla, se perderán. ¿Quieres salir?")) return false;
    location.href = href;
    return true;
  }

  function ir(href) {
    if (mismaPagina(href)) cerrar();
    else salirA(href);
  }

  function abrir(id) {
    if (panel && !panel.hidden) return;
    consulta = "";
    navegar("#ayuda" + (id ? "=" + id : ""));
  }

  function arrancar() {
    sincronizar();
    if (!pideAyuda() && window.AYUDA_GUIA) window.AYUDA_GUIA.retomar();
  }

  window.addEventListener("popstate", sincronizar);
  window.addEventListener("hashchange", sincronizar);

  window.AYUDA = { abrir, cerrar, arrancar, buscar, tutorial, tienePermiso, permitido, mismaPagina, salirA, texto };
})();
