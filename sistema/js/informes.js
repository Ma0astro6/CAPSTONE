/* Informes: cada uno se descarga en Excel o se abre para imprimir (y guardar como PDF).
   Solo aparecen los informes de los módulos que el usuario puede abrir. */
(function () {
  const $ = (id) => document.getElementById(id);
  const GRUPO_PERMISO = { Equipos: "equipos", Predio: "predio", Habitaciones: "habitaciones", Urgencias: "reactivas", Jardín: "predio", Prevención: "prevencion" };
  const ESTADO_TAREA = { planificada: "Planificada", en_curso: "En curso", por_cerrar: "Por cerrar", pendiente: "Pendiente", atrasada: "Atrasada", hecha: "Hecho", cancelada: "Cancelada" };

  function puede(op) {
    if (op === "todos") return true;
    if (!opcionVisible(op)) return false;
    const padre = PADRE_MENU[op];
    return !padre || opcionVisible(padre);
  }

  function fecha(iso) {
    const p = String(iso || "").slice(0, 10).split("-");
    return p.length === 3 ? p[2] + "-" + p[1] + "-" + p[0] : "";
  }

  function num(v) {
    const n = Number(v);
    return v == null || v === "" || !Number.isFinite(n) ? "" : n;
  }

  /* La API entrega hasta 1.000 filas por consulta: se piden por partes. */
  async function todas(armar) {
    const out = [];
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await armar().range(desde, desde + 999);
      if (error) throw new Error(error.message);
      out.push(...(data || []));
      if (!data || data.length < 1000) return out;
    }
  }

  function rango() {
    return { desde: $("inf-desde").value, hasta: $("inf-hasta").value };
  }

  const INFORMES = [
    {
      id: "visitas",
      titulo: "Historial de visitas",
      texto: "Todas las visitas entre las fechas elegidas: equipos, predio, habitaciones, reactivas y prevención.",
      permiso: "mg",
      fechas: true,
      async datos() {
        const { desde, hasta } = rango();
        const filas = await todas(() => db.from("visita")
          .select("fecha, estado, detalle, costo, proxima_fecha, tipo_trabajo(nombre), trabajador(nombre), proveedor(nombre), " +
            "activo(nombre, ubicacion_det, zona(nombre), categoria_activo(grupo, nombre)), tarea(nombre, tipo, zona(nombre))")
          .gte("fecha", desde).lte("fecha", hasta).order("fecha"));
        const lista = filas.map((v) => {
          const a = v.activo;
          const t = v.tarea;
          const grupo = a ? (a.categoria_activo && a.categoria_activo.grupo) || "" : t ? (t.tipo === "prevencion" ? "Prevención" : "Jardín") : "";
          return {
            grupo,
            fila: [fecha(v.fecha), grupo, (a && a.categoria_activo && a.categoria_activo.nombre) || (t ? (t.tipo === "prevencion" ? "Tarea" : "Faena") : ""),
              (a && a.nombre) || (t && t.nombre) || "", (a && ((a.zona && a.zona.nombre) || a.ubicacion_det)) || (t && t.zona && t.zona.nombre) || "",
              (v.tipo_trabajo && v.tipo_trabajo.nombre) || "", (v.trabajador && v.trabajador.nombre) || "", (v.proveedor && v.proveedor.nombre) || "",
              v.detalle || "", num(v.costo), v.estado === "por_hacer" ? "Por hacerse" : "Terminada", fecha(v.proxima_fecha)]
          };
        }).filter((x) => !GRUPO_PERMISO[x.grupo] || puede(GRUPO_PERMISO[x.grupo]));
        return [{
          nombre: "Visitas",
          columnas: ["Fecha", "Grupo", "Tipo", "Ítem", "Lugar", "Tipo de trabajo", "Quién", "Empresa", "Trabajo realizado", "Costo", "Estado", "Próxima visita"],
          filas: lista.map((x) => x.fila)
        }];
      }
    },
    {
      id: "stock",
      titulo: "Stock de bodega",
      texto: "Cuánto queda de cada insumo, su mínimo y si hay que comprar.",
      permiso: "bodega",
      async datos() {
        const items = await window.cargarStock();
        return [{
          nombre: "Stock",
          columnas: ["Insumo", "Uso", "Stock", "Unidad", "Mínimo", "Estado"],
          filas: items.map((it) => [it.nombre, it.uso || "", num(it.stock), it.unidad, num(it.minimo), it.estado])
        }];
      }
    },
    {
      id: "compras",
      titulo: "Compras de obras",
      texto: "Compras de Remodelaciones entre las fechas elegidas, con neto, IVA y total. Las anuladas no aparecen.",
      permiso: "re",
      fechas: true,
      async datos() {
        const { desde, hasta } = rango();
        const [compras, obras] = await Promise.all([
          todas(() => db.from("v_compra").select("fecha, obra_id, item, proveedor, estado, cantidad, neto, iva, total")
            .gte("fecha", desde).lte("fecha", hasta).order("fecha")),
          todas(() => db.from("obra").select("id, nombre, zona(nombre)"))
        ]);
        const obra = Object.fromEntries(obras.map((o) => [o.id, o]));
        return [{
          nombre: "Compras",
          columnas: ["Fecha", "Obra", "Zona", "Ítem", "Proveedor", "Estado", "Cantidad", "Neto", "IVA", "Total"],
          filas: compras.map((c) => {
            const o = obra[c.obra_id] || {};
            return [fecha(c.fecha), o.nombre || "", (o.zona && o.zona.nombre) || "", c.item, c.proveedor || "", c.estado,
              num(c.cantidad), num(c.neto), num(c.iva), num(c.total)];
          })
        }];
      }
    },
    {
      id: "mejoras",
      titulo: "Mejoras",
      texto: "Ideas, plan anual y proyectos valorizados.",
      permiso: "me",
      async datos() {
        const [ideas, plan, proyectos] = await Promise.all([
          todas(() => db.from("idea_mejora").select("titulo, area, proponente, estado, pasa_a, monto_aprox, fecha").order("id")),
          todas(() => db.from("tarea").select("nombre, fecha_inicio, fecha_fin, estado, costo_estimado").eq("pilar", "ME").like("codigo", "gantt:%").order("fecha_inicio")),
          todas(() => db.from("proyecto").select("nombre, costo_materiales, costo_mano_obra, estado, carpeta_jefes, anio").order("id"))
        ]);
        return [
          { nombre: "Ideas", columnas: ["Idea", "Área", "Quién la propone", "Estado", "Valor aprox.", "Pasa a", "Fecha"],
            filas: ideas.map((i) => [i.titulo, i.area, i.proponente || "", i.estado, num(i.monto_aprox), i.pasa_a || "", fecha(i.fecha)]) },
          { nombre: "Plan anual", columnas: ["Tarea", "Inicio", "Fin", "Costo estimado", "Estado"],
            filas: plan.map((t) => [t.nombre, fecha(t.fecha_inicio), fecha(t.fecha_fin), num(t.costo_estimado), ESTADO_TAREA[t.estado] || t.estado]) },
          { nombre: "Proyectos", columnas: ["Proyecto", "Materiales", "Mano de obra", "Total", "Estado", "Carpeta jefes", "Año"],
            filas: proyectos.map((p) => [p.nombre, num(p.costo_materiales), num(p.costo_mano_obra),
              Number(p.costo_materiales || 0) + Number(p.costo_mano_obra || 0), p.estado, p.carpeta_jefes ? "Sí" : "No", p.anio || ""]) }
        ];
      }
    },
    {
      id: "prevencion",
      titulo: "Prevención",
      texto: "Tareas de prevención y, por trabajador, entregas de EPP y ropa y asistencia a charlas.",
      permiso: "prevencion",
      async datos() {
        const [tareas, entregas, charlas] = await Promise.all([
          todas(() => db.from("tarea").select("nombre, fecha_inicio, fecha_fin, estado").eq("tipo", "prevencion").order("fecha_inicio")),
          todas(() => db.from("entrega").select("fecha, clase, item, cantidad, nota, trabajador(nombre)").order("fecha")),
          todas(() => db.from("charla").select("fecha, tema, asistio, trabajador(nombre)").order("fecha"))
        ]);
        return [
          { nombre: "Tareas", columnas: ["Tarea", "Inicio", "Fin", "Estado"],
            filas: tareas.map((t) => [t.nombre, fecha(t.fecha_inicio), fecha(t.fecha_fin), ESTADO_TAREA[t.estado] || t.estado]) },
          { nombre: "EPP y ropa", columnas: ["Fecha", "Trabajador", "Clase", "Qué se entregó", "Cantidad", "Nota"],
            filas: entregas.map((e) => [fecha(e.fecha), (e.trabajador && e.trabajador.nombre) || "", e.clase === "ropa" ? "Ropa" : "EPP", e.item, num(e.cantidad), e.nota || ""]) },
          { nombre: "Charlas", columnas: ["Fecha", "Trabajador", "Tema", "Asistió"],
            filas: charlas.map((c) => [fecha(c.fecha), (c.trabajador && c.trabajador.nombre) || "", c.tema, c.asistio ? "Sí" : "No"]) }
        ];
      }
    }
  ];

  function tablaHTML(h) {
    return "<h3>" + escHtml(h.nombre) + " <small class='muted-mini'>(" + h.filas.length + ")</small></h3>" +
      '<div class="table-scroll"><table class="data"><thead><tr>' + h.columnas.map((c) => "<th>" + escHtml(c) + "</th>").join("") +
      "</tr></thead><tbody>" + (h.filas.length
        ? h.filas.map((f) => "<tr>" + f.map((v) => '<td class="' + (typeof v === "number" ? "num" : "") + '">' +
            escHtml(typeof v === "number" ? v.toLocaleString("es-CL") : v) + "</td>").join("") + "</tr>").join("")
        : '<tr><td colspan="' + h.columnas.length + '">Sin datos.</td></tr>') + "</tbody></table></div>";
  }

  async function ejecutar(inf, modo, boton) {
    if (inf.fechas) {
      const { desde, hasta } = rango();
      if (!desde || !hasta || hasta < desde) {
        cuadro("Revisa las fechas", "Elige «Desde» y «Hasta», y que «Hasta» no sea anterior.");
        return;
      }
    }
    boton.disabled = true;
    const texto = boton.textContent;
    boton.textContent = "Preparando…";
    try {
      const hojas = await inf.datos();
      const sufijo = inf.fechas ? " " + rango().desde + " a " + rango().hasta : "";
      if (modo === "excel") {
        await descargarExcel(inf.titulo + sufijo, hojas);
      } else {
        $("vista").innerHTML = '<header class="vista-cabeza"><h2>' + escHtml(inf.titulo) + "</h2><p>" +
          escHtml((sufijo ? "Del " + fecha(rango().desde) + " al " + fecha(rango().hasta) + " · " : "") +
          "Generado el " + new Date().toLocaleDateString("es-CL")) + "</p></header>" + hojas.map(tablaHTML).join("");
        $("vista").hidden = false;
        $("vista").scrollIntoView({ block: "start" });
        setTimeout(() => window.print(), 100);
      }
    } catch (err) {
      cuadro("No se pudo preparar el informe", err.message || "La base no respondió.");
    } finally {
      boton.disabled = false;
      boton.textContent = texto;
    }
  }

  function iniciar() {
    const hoy = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    $("inf-desde").value = hoy.getFullYear() + "-01-01";
    $("inf-hasta").value = hoy.getFullYear() + "-" + pad(hoy.getMonth() + 1) + "-" + pad(hoy.getDate());
    const visibles = INFORMES.filter((i) => puede(i.permiso));
    $("inf-lista").innerHTML = visibles.map((i) =>
      '<section class="panel informe" data-inf="' + i.id + '"><h3>' + escHtml(i.titulo) + "</h3><p>" + escHtml(i.texto) +
      (i.fechas ? " Usa las fechas de arriba." : "") + '</p><div class="informe-botones">' +
      '<button type="button" class="btn btn-green" data-modo="excel">Descargar Excel</button>' +
      '<button type="button" class="btn btn-ghost" data-modo="imprimir">Ver para imprimir</button></div></section>').join("") ||
      '<p class="note">Tu tipo de usuario no tiene informes disponibles.</p>';
    $("inf-fechas").hidden = !visibles.some((i) => i.fechas);
    $("inf-lista").addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-modo]");
      const caja = b && b.closest("[data-inf]");
      if (!caja) return;
      ejecutar(INFORMES.find((i) => i.id === caja.getAttribute("data-inf")), b.getAttribute("data-modo"), b);
    });
  }

  window.INFORMES = { iniciar };
})();
