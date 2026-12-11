/* Mejoras: ideas, plan anual y proyectos, todo desde la base.
   El plan anual son tareas de Mejoras con código gantt:…, así entran solas a la carta Gantt. */
(function () {
  const AREA = { obras: "Obras", jardin: "Jardín", equipos: "Equipos" };
  const ESTADO_IDEA = { idea: "Idea", en_estudio: "En estudio", urgente: "Urgente", valorizada: "Valorizada", descartada: "Descartada" };
  const ESTADO_PLAN = { planificada: "Planificada", en_curso: "En curso", por_cerrar: "Por cerrar", pendiente: "Pendiente", atrasada: "Atrasada", hecha: "Hecho", cancelada: "Cancelada" };
  const ESTADO_PROY = { carpeta: "En carpeta", futuro: "Futuro", aprobado: "Aprobado", ejecutado: "Ejecutado" };
  const PASA_A = ["Valorizar", "Cotizar", "Plan anual obras", "Plan anual jardín", "Remodelación / compra"];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => escHtml(s);
  const opciones = (mapa) => Object.keys(mapa).map((k) => [k, mapa[k]]);
  let datos = { ideas: [], plan: [], proyectos: [] };
  let anio = new Date().getFullYear();

  function db() {
    if (!window.db) throw new Error("No hay conexión a la base.");
    return window.db;
  }

  function dinero(n) {
    const v = Number(n);
    if (!Number.isFinite(v) || v <= 0) return "—";
    return "$ " + Math.round(v).toLocaleString("es-CL");
  }

  function notasDe(t) {
    try { return JSON.parse(t.notas || "{}") || {}; } catch (e) { return {}; }
  }

  function anioDe(iso) {
    return Number(String(iso || "").slice(0, 4)) || 0;
  }

  function fecha(iso) {
    const p = String(iso || "").slice(0, 10).split("-");
    return p.length === 3 ? p[2] + "-" + p[1] + "-" + p[0] : "—";
  }

  async function leer(q) {
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function leerTodo() {
    const [ideas, plan, proyectos] = await Promise.all([
      leer(db().from("idea_mejora").select("id, titulo, area, proponente, estado, pasa_a, notas, fecha, monto_aprox").order("id", { ascending: false })),
      leer(db().from("tarea").select("id, codigo, nombre, fecha_inicio, fecha_fin, estado, costo_estimado, notas")
        .eq("pilar", "ME").like("codigo", "gantt:%").order("fecha_inicio")),
      leer(db().from("proyecto").select("id, idea_id, nombre, costo_materiales, costo_mano_obra, estado, carpeta_jefes, anio, notas").order("id", { ascending: false }))
    ]);
    return { ideas, plan, proyectos };
  }

  function chipIdea(estado) {
    const clase = estado === "urgente" ? " warn" : estado === "valorizada" ? " ok" : "";
    return '<span class="chip' + clase + '">' + esc(ESTADO_IDEA[estado] || estado) + "</span>";
  }

  function totalProyecto(p) {
    return Number(p.costo_materiales || 0) + Number(p.costo_mano_obra || 0);
  }

  function planDelAnio() {
    return datos.plan.filter((t) => anioDe(t.fecha_inicio) === anio || anioDe(t.fecha_fin) === anio);
  }

  function pintar() {
    const ideas = datos.ideas;
    $("kpi-ideas").textContent = String(ideas.filter((i) => i.estado !== "descartada" && !(Number(i.monto_aprox) > 0)).length);
    $("kpi-carpeta").textContent = dinero(datos.proyectos.filter((p) => p.carpeta_jefes).reduce((a, p) => a + totalProyecto(p), 0)) || "—";
    const plan = planDelAnio();
    $("kpi-plan-anio").textContent = String(anio);
    $("kpi-plan").textContent = dinero(plan.filter((t) => t.estado !== "cancelada").reduce((a, t) => a + Number(t.costo_estimado || 0), 0));

    $("tbl-ideas").querySelector("tbody").innerHTML = ideas.map((i) => `
      <tr>
        <td>${esc(i.titulo)}${i.notas ? "<br><small class='muted-mini'>" + esc(i.notas) + "</small>" : ""}</td>
        <td>${esc(AREA[i.area] || i.area)}</td>
        <td>${esc(i.proponente || "—")}</td>
        <td>${chipIdea(i.estado)}</td>
        <td class="num">${dinero(i.monto_aprox)}</td>
        <td>${esc(i.pasa_a || "—")}</td>
        <td class="acciones" data-escribe>
          <button type="button" class="btn-mini" data-idea="${i.id}" data-hacer="editar">Editar</button>
          <button type="button" class="btn-mini" data-idea="${i.id}" data-hacer="plan">Al plan</button>
          <button type="button" class="btn-mini" data-idea="${i.id}" data-hacer="proyecto">A proyecto</button>
        </td>
      </tr>`).join("") || "<tr><td colspan='7'>Aún no hay ideas.</td></tr>";

    const anios = new Set([new Date().getFullYear(), anio]);
    datos.plan.forEach((t) => { if (anioDe(t.fecha_inicio)) anios.add(anioDe(t.fecha_inicio)); });
    $("anio-plan").innerHTML = [...anios].sort((a, b) => a - b).map((n) =>
      `<button type="button" data-anio="${n}" class="${n === anio ? "on" : ""}" aria-pressed="${n === anio}">${n}</button>`).join("");
    $("tbl-plan").querySelector("tbody").innerHTML = plan.map((t) => `
      <tr>
        <td>${esc(t.nombre)}</td>
        <td>${esc(AREA[notasDe(t).area] || "—")}</td>
        <td>${fecha(t.fecha_inicio)}</td>
        <td>${fecha(t.fecha_fin)}</td>
        <td class="num">${dinero(t.costo_estimado)}</td>
        <td><span class="chip${t.estado === "hecha" ? " ok" : t.estado === "atrasada" ? " warn" : ""}">${esc(ESTADO_PLAN[t.estado] || t.estado)}</span></td>
        <td class="acciones" data-escribe><button type="button" class="btn-mini" data-plan="${t.id}">Editar</button></td>
      </tr>`).join("") || `<tr><td colspan="7">En ${anio} no hay tareas en el plan. Pasa una idea al plan o usa «+ Agregar al plan».</td></tr>`;

    $("tbl-proy").querySelector("tbody").innerHTML = datos.proyectos.map((p) => `
      <tr>
        <td>${esc(p.nombre)}${p.notas ? "<br><small class='muted-mini'>" + esc(p.notas) + "</small>" : ""}</td>
        <td class="num">${dinero(p.costo_materiales)}</td>
        <td class="num">${dinero(p.costo_mano_obra)}</td>
        <td class="num money">${dinero(totalProyecto(p))}</td>
        <td><span class="chip">${esc(ESTADO_PROY[p.estado] || p.estado)}</span></td>
        <td>${p.carpeta_jefes ? "Sí" : "No"}</td>
        <td>${p.anio || "—"}</td>
        <td class="acciones" data-escribe><button type="button" class="btn-mini" data-proy="${p.id}">Editar</button></td>
      </tr>`).join("") || "<tr><td colspan='8'>Aún no hay proyectos. Pasa una idea a proyecto o usa «+ Nuevo proyecto».</td></tr>";
  }

  async function recargar() {
    datos = await leerTodo();
    pintar();
  }

  function editarIdea(i) {
    const pasa = PASA_A.includes(i.pasa_a) || !i.pasa_a ? PASA_A : PASA_A.concat([i.pasa_a]);
    formularioModal({
      titulo: "Editar idea",
      campos: [
        { id: "titulo", label: "Idea", requerido: true, valor: i.titulo, ancho: true },
        { id: "area", label: "Área", tipo: "select", valor: i.area, opciones: opciones(AREA) },
        { id: "quien", label: "Quién la propone", requerido: true, valor: i.proponente || "" },
        { id: "estado", label: "Estado", tipo: "select", valor: i.estado, opciones: opciones(ESTADO_IDEA) },
        { id: "pasa", label: "Pasa a", tipo: "select", valor: i.pasa_a || "Valorizar", opciones: pasa.map((p) => [p, p]) },
        { id: "monto", label: "Valor aproximado (CLP)", tipo: "monto", valor: i.monto_aprox || "" },
        { id: "notas", label: "Nota", tipo: "textarea", valor: i.notas || "" }
      ],
      boton: "Guardar cambios",
      alGuardar: async (v) => {
        const up = await db().from("idea_mejora").update({
          titulo: v.titulo.slice(0, 160), area: v.area, proponente: v.quien.slice(0, 120), estado: v.estado,
          pasa_a: v.pasa, monto_aprox: v.monto, notas: v.notas || null
        }).eq("id", i.id).select("id");
        if (up.error) throw new Error(errorBase(up.error));
        if (!up.data || !up.data.length) throw new Error("No tienes permiso para editar ideas.");
        await recargar();
        return ["Idea actualizada", v.titulo + " quedó con los datos nuevos."];
      }
    });
  }

  function camposPlan(t) {
    const n = t ? notasDe(t) : {};
    return [
      { id: "nombre", label: "Tarea", requerido: true, valor: t ? t.nombre : "", ancho: true },
      { id: "area", label: "Área", tipo: "select", valor: n.area || "obras", opciones: opciones(AREA) },
      { id: "costo", label: "Costo estimado (CLP)", tipo: "monto", valor: t ? t.costo_estimado || "" : "" },
      { id: "inicio", label: "Inicio", tipo: "date", requerido: true, valor: t ? t.fecha_inicio || "" : "" },
      { id: "fin", label: "Fin", tipo: "date", requerido: true, valor: t ? t.fecha_fin || "" : "" }
    ];
  }

  /* Pasar al plan crea una tarea de Mejoras: aparece en esta tabla y en la carta Gantt. */
  function agregarAlPlan(idea) {
    const base = idea ? { nombre: idea.titulo, costo_estimado: idea.monto_aprox, notas: JSON.stringify({ area: idea.area }) } : null;
    formularioModal({
      titulo: idea ? "Pasar la idea al plan anual" : "Agregar al plan anual",
      nota: "La tarea queda en el plan anual y en la carta Gantt, con estas fechas.",
      campos: camposPlan(base),
      boton: "Agregar al plan",
      alGuardar: async (v) => {
        if (v.fin < v.inicio) throw new Error("El fin no puede ser anterior al inicio.");
        const ins = await db().from("tarea").insert({
          pilar: "ME", tipo: "plan_anual", codigo: ("gantt:m" + Date.now().toString(36)).slice(0, 20),
          nombre: v.nombre.slice(0, 200), fecha_inicio: v.inicio, fecha_fin: v.fin, estado: "planificada",
          costo_estimado: v.costo, mostrar_gantt: true, notas: JSON.stringify({ area: v.area, idea_id: idea ? idea.id : null })
        });
        if (ins.error) throw new Error(errorBase(ins.error));
        if (idea) {
          const up = await db().from("idea_mejora").update({ pasa_a: "Plan anual " + anioDe(v.inicio) }).eq("id", idea.id);
          if (up.error) throw new Error("La tarea quedó en el plan, pero la idea no se actualizó: " + up.error.message);
        }
        anio = anioDe(v.inicio) || anio;
        await recargar();
        return ["Agregada al plan", v.nombre + " quedó en el plan anual " + anio + " y en la carta Gantt."];
      }
    });
  }

  function editarPlan(t) {
    formularioModal({
      titulo: "Editar tarea del plan",
      campos: camposPlan(t).concat([{ id: "estado", label: "Estado", tipo: "select", valor: t.estado, opciones: opciones(ESTADO_PLAN) }]),
      boton: "Guardar cambios",
      alGuardar: async (v) => {
        if (v.fin < v.inicio) throw new Error("El fin no puede ser anterior al inicio.");
        const n = notasDe(t);
        n.area = v.area;
        const up = await db().from("tarea").update({
          nombre: v.nombre.slice(0, 200), fecha_inicio: v.inicio, fecha_fin: v.fin, estado: v.estado,
          costo_estimado: v.costo, notas: JSON.stringify(n)
        }).eq("id", t.id).select("id");
        if (up.error) throw new Error(errorBase(up.error));
        if (!up.data || !up.data.length) throw new Error("No tienes permiso para editar el plan.");
        await recargar();
        return ["Plan actualizado", v.nombre + " quedó con los datos nuevos."];
      }
    });
  }

  function formProyecto(p, idea) {
    const base = p || (idea ? { nombre: idea.titulo, costo_materiales: idea.monto_aprox, estado: "futuro", anio: new Date().getFullYear() } : { estado: "futuro", anio: new Date().getFullYear() });
    formularioModal({
      titulo: p ? "Editar proyecto" : idea ? "Pasar la idea a proyecto" : "Nuevo proyecto",
      nota: "Carpeta jefes: el proyecto valorizado que se presenta a la gerencia. Suma en «Carpeta valorizada».",
      campos: [
        { id: "nombre", label: "Proyecto", requerido: true, valor: base.nombre || "", ancho: true },
        { id: "materiales", label: "Materiales (CLP)", tipo: "monto", valor: base.costo_materiales || "" },
        { id: "mano", label: "Mano de obra (CLP)", tipo: "monto", valor: base.costo_mano_obra || "" },
        { id: "estado", label: "Estado", tipo: "select", valor: base.estado || "futuro", opciones: opciones(ESTADO_PROY) },
        { id: "carpeta", label: "Carpeta jefes", tipo: "select", valor: base.carpeta_jefes ? "si" : "no", opciones: [["no", "No"], ["si", "Sí"]] },
        { id: "anio", label: "Año", tipo: "number", valor: base.anio || "" },
        { id: "notas", label: "Nota", tipo: "textarea", valor: base.notas || "" }
      ],
      boton: p ? "Guardar cambios" : "Guardar proyecto",
      alGuardar: async (v) => {
        const fila = {
          nombre: v.nombre.slice(0, 160), costo_materiales: v.materiales || 0, costo_mano_obra: v.mano || 0,
          estado: v.estado, carpeta_jefes: v.carpeta === "si", anio: v.anio ? Math.round(v.anio) : null, notas: v.notas || null
        };
        if (p) {
          const up = await db().from("proyecto").update(fila).eq("id", p.id).select("id");
          if (up.error) throw new Error(errorBase(up.error));
          if (!up.data || !up.data.length) throw new Error("No tienes permiso para editar proyectos.");
        } else {
          const ins = await db().from("proyecto").insert(Object.assign({ idea_id: idea ? idea.id : null }, fila));
          if (ins.error) throw new Error(errorBase(ins.error));
          if (idea) {
            const up = await db().from("idea_mejora").update({ pasa_a: "Proyecto" }).eq("id", idea.id);
            if (up.error) throw new Error("El proyecto quedó guardado, pero la idea no se actualizó: " + up.error.message);
          }
        }
        await recargar();
        return [p ? "Proyecto actualizado" : "Proyecto guardado", v.nombre + (p ? " quedó con los datos nuevos." : " quedó en la lista de proyectos.")];
      }
    });
  }

  function descargar() {
    descargarExcel("Mejoras", [
      { nombre: "Ideas", columnas: ["Idea", "Área", "Quién la propone", "Estado", "Valor aprox.", "Pasa a", "Fecha", "Nota"],
        filas: datos.ideas.map((i) => [i.titulo, AREA[i.area] || i.area, i.proponente || "", ESTADO_IDEA[i.estado] || i.estado,
          Number(i.monto_aprox) || "", i.pasa_a || "", fecha(i.fecha), i.notas || ""]) },
      { nombre: "Plan anual", columnas: ["Tarea", "Área", "Inicio", "Fin", "Costo estimado", "Estado"],
        filas: datos.plan.map((t) => [t.nombre, AREA[notasDe(t).area] || "", fecha(t.fecha_inicio), fecha(t.fecha_fin),
          Number(t.costo_estimado) || "", ESTADO_PLAN[t.estado] || t.estado]) },
      { nombre: "Proyectos", columnas: ["Proyecto", "Materiales", "Mano de obra", "Total", "Estado", "Carpeta jefes", "Año", "Nota"],
        filas: datos.proyectos.map((p) => [p.nombre, Number(p.costo_materiales) || 0, Number(p.costo_mano_obra) || 0, totalProyecto(p),
          ESTADO_PROY[p.estado] || p.estado, p.carpeta_jefes ? "Sí" : "No", p.anio || "", p.notas || ""]) }
    ]);
  }

  function enlazar() {
    $("tbl-ideas").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-idea]");
      const i = b && datos.ideas.find((x) => String(x.id) === b.getAttribute("data-idea"));
      if (!i) return;
      const hacer = b.getAttribute("data-hacer");
      if (hacer === "editar") editarIdea(i);
      else if (hacer === "plan") agregarAlPlan(i);
      else formProyecto(null, i);
    });
    $("tbl-plan").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-plan]");
      const t = b && datos.plan.find((x) => String(x.id) === b.getAttribute("data-plan"));
      if (t) editarPlan(t);
    });
    $("tbl-proy").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-proy]");
      const p = b && datos.proyectos.find((x) => String(x.id) === b.getAttribute("data-proy"));
      if (p) formProyecto(p);
    });
    $("anio-plan").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-anio]");
      if (!b) return;
      anio = Number(b.getAttribute("data-anio"));
      pintar();
    });
    $("btn-plan").addEventListener("click", () => agregarAlPlan(null));
    $("btn-proyecto").addEventListener("click", () => formProyecto(null, null));
    $("btn-excel").addEventListener("click", descargar);
  }

  /* Formulario «Nueva idea» del costado. */
  function enlazarNuevaIdea() {
    const msg = $("idea-msg");
    $("i-ok").addEventListener("click", async () => {
      const titulo = $("i-titulo").value.trim();
      const proponente = $("i-quien").value.trim();
      const bruto = $("i-monto").value.trim();
      const monto_aprox = bruto === "" ? null : leerMonto(bruto);
      if (bruto !== "" && !(monto_aprox >= 0)) {
        msg.textContent = "El valor aproximado tiene que ser un número.";
        cuadro("Falta un dato", msg.textContent);
        return;
      }
      if (!titulo || !proponente) {
        msg.textContent = "Faltan la idea o quién la propone.";
        cuadro("Falta un dato", msg.textContent);
        return;
      }
      msg.textContent = "Guardando…";
      const { error } = await db().from("idea_mejora").insert([{
        titulo, area: $("i-area").value, proponente, estado: $("i-estado").value, pasa_a: $("i-pasa").value,
        notas: $("i-nota").value.trim() || null, monto_aprox
      }]);
      if (error) {
        msg.textContent = "Error al guardar: " + error.message;
        cuadro("No se guardó", error.message);
        return;
      }
      ["i-titulo", "i-quien", "i-nota", "i-monto"].forEach((id) => { $(id).value = ""; });
      $("i-area").value = "obras";
      $("i-estado").value = "idea";
      $("i-pasa").value = "Valorizar";
      msg.textContent = "";
      await recargar();
      cuadro("Idea guardada", "Quedó en mejoras: " + titulo + ".");
    });
  }

  async function iniciar() {
    const msg = $("idea-msg");
    enlazar();
    enlazarNuevaIdea();
    if (!window.db) {
      msg.textContent = "No hay conexión a la base.";
      return;
    }
    msg.textContent = "Cargando desde la base…";
    try {
      datos = await leerTodo();
    } catch (err) {
      msg.textContent = "Error al leer: " + err.message;
      return;
    }
    pintar();
    msg.textContent = datos.ideas.length + " ideas en esta lista.";
    if (window.autoActualizar) autoActualizar("mejoras", leerTodo, (d) => { datos = d; pintar(); });
  }

  window.MEJORAS = { iniciar };
})();
