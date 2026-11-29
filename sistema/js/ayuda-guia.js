/* Recorridos guiados: resaltan y explican. Nunca presionan, escriben ni guardan por la persona.
   Los pasos de cada recorrido están en ayuda-datos.js (propiedad guia). */
(function () {
  const ESPERA = 8000;
  const LATIDO = 300;

  let actual = null;
  let pasos = [];
  let n = 0;
  let foco = null;
  let tarjeta = null;
  let reloj = null;
  let desde = 0;
  let mostrado = null;
  let hastaAntes = null;
  let fueraDePagina = false;

  function guardar() {
    const ses = getSesion();
    sessionStorage.setItem("GUIA", JSON.stringify({ id: actual.id, paso: n, usuario: ses && ses.id }));
  }

  function preparar(t) {
    actual = t;
    pasos = t.guia.filter((p) => !p.permisos || p.permisos.every(window.AYUDA.tienePermiso));
  }

  function visible(el) {
    return !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
  }

  function buscarEl(sel) {
    return [...document.querySelectorAll(sel)].find(visible) || null;
  }

  function otroRecorrido() {
    return document.querySelector(".tour-card:not(.ayuda-guia)");
  }

  /* ---------- Inicio, continuación y salida ---------- */

  function iniciar(t) {
    if (!t || !t.guia || !window.AYUDA.permitido(t)) return;
    if (otroRecorrido()) {
      window.AYUDA.cerrar(() => cuadro("No se inició la guía", "Cierra primero el recorrido de Instrucciones."));
      return;
    }
    const primera = t.guia[0].p;
    if (!window.AYUDA.mismaPagina(primera)) {
      const ses = getSesion();
      const previa = sessionStorage.getItem("GUIA");
      sessionStorage.setItem("GUIA", JSON.stringify({ id: t.id, paso: 0, usuario: ses && ses.id }));
      if (!window.AYUDA.salirA(primera)) {
        if (previa) sessionStorage.setItem("GUIA", previa);
        else sessionStorage.removeItem("GUIA");
      }
      return;
    }
    window.AYUDA.cerrar(() => {
      preparar(t);
      n = 0;
      mostrar(true);
    });
  }

  function retomar() {
    if (tarjeta) return;
    let g = null;
    try { g = JSON.parse(sessionStorage.getItem("GUIA") || "null"); } catch (e) { g = null; }
    const ses = getSesion();
    const t = g && ses && g.usuario === ses.id ? window.AYUDA.tutorial(g.id) : null;
    if (!t || !t.guia) {
      sessionStorage.removeItem("GUIA");
      return;
    }
    preparar(t);
    n = Math.min(Math.max(Number(g.paso) || 0, 0), pasos.length - 1);
    const aqui = (i) => pasos[i] && window.AYUDA.mismaPagina(pasos[i].p);
    if (!aqui(n)) {
      if (pasos[n].cruza && aqui(n + 1)) n += 1;
      else {
        /* La persona volvió con Regresar o Atrás: se retoma en el paso que eligió la pantalla. */
        const cruce = pasos.findIndex((p) => p.cruza);
        if (cruce >= 0 && cruce < n && aqui(cruce)) n = cruce;
      }
    }
    mostrar(true);
  }

  function salir() {
    sessionStorage.removeItem("GUIA");
    if (reloj) clearInterval(reloj);
    reloj = null;
    window.removeEventListener("scroll", ubicar, true);
    window.removeEventListener("resize", ubicar);
    document.removeEventListener("keydown", alTeclear);
    if (foco) foco.remove();
    if (tarjeta) tarjeta.remove();
    foco = null;
    tarjeta = null;
    actual = null;
    mostrado = null;
  }

  function alTeclear(ev) {
    if (ev.key === "Escape" && tarjeta) salir();
  }

  function irA(i) {
    if (i < 0) return;
    if (i >= pasos.length) {
      salir();
      return;
    }
    const antes = n;
    n = i;
    if (window.AYUDA.mismaPagina(pasos[n].p)) {
      mostrar(false);
      return;
    }
    guardar();
    if (!window.AYUDA.salirA(pasos[n].p)) {
      n = antes;
      guardar();
    }
  }

  /* Vuelve a la pantalla del recorrido. La zona depende de lo que eligió la persona. */
  function volverAGuia() {
    const cruce = pasos.findIndex((p) => p.cruza);
    irA(cruce >= 0 && cruce < n ? cruce : n);
  }

  /* ---------- Tarjeta y foco ---------- */

  function crear() {
    tarjeta = document.createElement("section");
    tarjeta.className = "tour-card ayuda-guia";
    tarjeta.setAttribute("role", "dialog");
    tarjeta.setAttribute("aria-label", "Tutorial guiado");
    tarjeta.innerHTML =
      '<div class="ayuda-guia-num"><span data-g="tutorial"></span><span data-g="num"></span></div>' +
      '<div class="ayuda-guia-avance" role="progressbar" aria-label="Avance del tutorial" aria-valuemin="1"><i></i></div>' +
      '<div aria-live="polite"><h3 tabindex="-1"></h3><p data-g="texto"></p>' +
      '<p class="ayuda-guia-nota" data-g="nota" hidden></p></div>' +
      '<button type="button" class="ayuda-guia-marcado" data-g="marcado">Ir al elemento marcado</button>' +
      '<div class="tour-acciones"><button type="button" class="btn btn-ghost" data-g="salir">Salir</button>' +
      '<button type="button" class="btn btn-ghost" data-g="atras">Atrás</button>' +
      '<button type="button" class="btn" data-g="seguir">Siguiente</button></div>';
    document.body.appendChild(tarjeta);
    parte("salir").onclick = salir;
    parte("atras").onclick = () => irA(n - 1);
    parte("seguir").onclick = () => (fueraDePagina ? volverAGuia() : irA(n + 1));
    parte("marcado").onclick = () => {
      if (!visible(mostrado)) return;
      const enfocable = "a[href], button, input, select, textarea";
      const destino = mostrado.matches(enfocable) ? mostrado : mostrado.querySelector(enfocable);
      if (destino) destino.focus({ preventScroll: true });
    };
    window.addEventListener("scroll", ubicar, true);
    window.addEventListener("resize", ubicar);
    document.addEventListener("keydown", alTeclear);
    reloj = setInterval(latido, LATIDO);
  }

  function parte(nombre) {
    return tarjeta.querySelector('[data-g="' + nombre + '"]');
  }

  function poner(el, texto) {
    if (el.textContent !== texto) el.textContent = texto;
  }

  function mostrar(conFoco) {
    const paso = pasos[n];
    guardar();
    if (!tarjeta) crear();
    desde = Date.now();
    mostrado = null;
    hastaAntes = null;
    fueraDePagina = !window.AYUDA.mismaPagina(paso.p);
    poner(parte("tutorial"), actual.titulo);
    poner(parte("num"), "Paso " + (n + 1) + " de " + pasos.length);
    const avance = tarjeta.querySelector(".ayuda-guia-avance");
    avance.setAttribute("aria-valuemax", String(pasos.length));
    avance.setAttribute("aria-valuenow", String(n + 1));
    avance.firstElementChild.style.width = ((n + 1) / pasos.length) * 100 + "%";
    poner(tarjeta.querySelector("h3"), fueraDePagina ? "Estás en otra pantalla" : paso.t);
    poner(parte("texto"), fueraDePagina ? "Esta guía sigue en otra pantalla. Puedes volver o salir." : paso.x);
    parte("atras").disabled = fueraDePagina || n === 0;
    latido();
    if (conFoco) tarjeta.querySelector("h3").focus({ preventScroll: true });
  }

  function nota(texto) {
    const p = parte("nota");
    poner(p, texto || "");
    p.hidden = !texto;
  }

  /* Revisa la pantalla: no la cambia. */
  function latido() {
    if (!tarjeta) return;
    if (otroRecorrido()) {
      salir();
      return;
    }
    const seguir = parte("seguir");
    const paso = pasos[n];
    if (fueraDePagina) {
      poner(seguir, "Volver a la guía");
      seguir.disabled = false;
      parte("marcado").hidden = true;
      nota("");
      quitarFoco();
      return;
    }
    const el = buscarEl(paso.sel);
    const vencido = Date.now() - desde > ESPERA;
    if (el) desde = Date.now();
    if (el && el !== mostrado) {
      mostrado = el;
      const alto = el.getBoundingClientRect().height > window.innerHeight * 0.5;
      el.scrollIntoView({ block: alto ? "start" : "center", inline: "nearest" });
    } else if (!el) {
      mostrado = null;
    }

    let listo = true;
    if (paso.hasta) {
      listo = !!buscarEl(paso.hasta);
      if (listo && hastaAntes === false) {
        irA(n + 1);
        return;
      }
      hastaAntes = listo;
    }
    const ultimo = n === pasos.length - 1;
    const espera = paso.cruza || (paso.hasta && !listo);
    poner(seguir, ultimo ? "Terminar" : (espera && el ? "Esperando tu acción" : "Siguiente"));
    /* Si hay que elegir la pantalla siguiente, no se puede saltar. Lo demás se destraba si no aparece. */
    seguir.disabled = !!(paso.cruza || (espera && (el || !vencido)));
    parte("marcado").hidden = !el;

    if (!el) {
      quitarFoco();
      nota(vencido
        ? (paso.ausente || "No encontramos este elemento. Puede que la ventana esté cerrada, que ya hayas guardado o que la pantalla no haya cargado. Puedes usar Atrás, seguir o salir.")
        : "Buscando este elemento…");
      return;
    }
    ubicar();
    nota(tapado(el) ? "Hay una ventana abierta encima. Ciérrala para usar este elemento." : "");
  }

  function quitarFoco() {
    if (foco) foco.remove();
    foco = null;
  }

  function tapado(el) {
    const modal = [...document.querySelectorAll(".modal-bg")].filter(visible).pop();
    return !!(modal && !modal.contains(el));
  }

  function ubicar() {
    if (!tarjeta || !visible(mostrado)) return;
    const r = mostrado.getBoundingClientRect();
    if (!foco) {
      foco = document.createElement("div");
      foco.className = "tour-foco ayuda-guia-foco";
      document.body.appendChild(foco);
    }
    foco.style.top = r.top - 6 + "px";
    foco.style.left = r.left - 6 + "px";
    foco.style.width = r.width + 12 + "px";
    foco.style.height = r.height + 12 + "px";
    const alto = tarjeta.offsetHeight + 40;
    const abajo = window.innerHeight - r.bottom;
    tarjeta.classList.toggle("arriba", abajo < alto && r.top > abajo);
  }

  window.AYUDA_GUIA = { iniciar, retomar, salir };
})();
