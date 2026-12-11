/* Datos de ejemplo para las pruebas. Ningún dato es real: nombres y montos son ficticios. */
window.__SEMILLA__ = function () {
  const hoy = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const dias = (n) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return iso(d); };
  const anio = hoy.getFullYear();
  const cl = (s) => s.split("-").reverse().join("-");

  const zona = [
    { id: 1, codigo: "101", nombre: "Habitación 101", tipo: "habitacion", piso: 1, activa: true },
    { id: 2, codigo: "102", nombre: "Habitación 102", tipo: "habitacion", piso: 1, activa: true },
    { id: 3, codigo: "201", nombre: "Habitación 201", tipo: "habitacion", piso: 2, activa: true },
    { id: 4, codigo: "sol", nombre: "Cabaña Sol", tipo: "cabana", piso: null, activa: true },
    { id: 5, codigo: "sala", nombre: "Sala de Caldera", tipo: "recinto", piso: null, activa: true }
  ];
  const cats = ["maquina:Máquinas:Equipos", "radiador:Radiadores:Equipos", "refrigerador:Refrigeradores:Equipos", "fosa:Fosas:Predio",
    "bodega:Bodegas:Predio", "puerta:Puertas:Habitaciones", "bano:Baños:Habitaciones", "tv:Televisores:Habitaciones",
    "pila:Pilas:Habitaciones", "reactiva:Reactivas:Urgencias"];
  const categoria_activo = cats.map((c, i) => { const [codigo, nombre, grupo] = c.split(":"); return { id: i + 1, codigo, nombre, grupo, orden: i + 1 }; });
  const catId = (c) => categoria_activo.find((x) => x.codigo === c).id;
  const tipo_trabajo = ["Revisión", "Limpieza", "Reparación", "Recambio", "Succión / tratamiento", "Preventiva", "Otro"].map((n, i) => ({ id: i + 1, nombre: n }));
  const proveedor = [
    { id: 1, nombre: "Empresa 1", rubro: "Mantención", contacto: "Contacto 1", telefono: null, que_se_compra: "Servicio", plazo_tipico: "Semana", activo: true },
    { id: 2, nombre: "Ferretería Ejemplo", rubro: "Ferretería", contacto: null, telefono: null, que_se_compra: "Repuestos", plazo_tipico: "Mismo día", activo: true }
  ];
  const trabajador = [
    { id: 1, nombre: "Técnico 1", tipo: "interno", proveedor_id: null, activo: true },
    { id: 2, nombre: "Técnico 2", tipo: "externo", proveedor_id: 1, activo: true }
  ];
  const fichas = {
    maquinas: [["maquina", { equipo: "CALDERA EJEMPLO", ubicacion: "Sala de Caldera", proveedor: "Empresa 1" }, 5],
      ["maquina", { equipo: "BOMBA EJEMPLO", ubicacion: "Sala de Caldera", proveedor: "Empresa 1" }, 5]],
    radiadores: [["radiador", { zona: "Pasillo 1", ubicacion: "Piso 1", proveedor: "Empresa 1" }, 1]],
    refrigeradores: [["refrigerador", { equipo: "REFRI COCINA", ubicacion: "Cocina", proveedor: "" }, 5]],
    fosas: [["fosa", { punto: "Fosa 1", tipo: "Fosa", ubicacion: "Norte" }, 5]],
    bodegas: [["bodega", { cod: "B-01", nombre: "Bodega 1", ubicacion: "Sur" }, 5]],
    puertas: [["puerta", { puerta: "Puerta acceso", ubicacion: "Hotel" }, 5]],
    banos: [["bano", { recinto: "101", lavamanos: "OK", tina: "OK", porta_rollo: "OK" }, 1]],
    tvs: [["tv", { zona: "101", marca: "Marca", pulgadas: "32", control_tv: "Sí", control_deco: "Sí" }, 1]],
    pilas: [["pila", { zona: "101", tv: "AAA", deco: "AA" }, 1]],
    reactivas: [["reactiva", { que: "Tapa de baño", zona: "Habitación 101", stock: "Sí — 2 tapas" }, 1]]
  };
  const activo = [];
  Object.keys(fichas).forEach((f) => fichas[f].forEach(([cat, notas, z], i) => {
    activo.push({ id: activo.length + 1, categoria_id: catId(cat), codigo: "mg:" + f + ":" + i, nombre: notas.equipo || notas.punto || notas.nombre || notas.puerta || notas.que || ("Ítem " + f + " " + i),
      subtipo: null, zona_id: z, ubicacion_det: notas.ubicacion || null, proveedor_id: notas.proveedor ? 1 : null, activo: true,
      proxima_programada: activo.length === 0 ? dias(3) : null, notas: JSON.stringify(notas) });
  }));
  const tarea = [
    { id: 1, pilar: "MG", tipo: "faena_jardin", codigo: "mg:jardin:0", nombre: "Poda de ejemplo", zona_id: 4, estado: "planificada", notas: JSON.stringify({ sector: "Norte", prioridad: "Alta", faena: "Poda de ejemplo", temporada: "Primavera / verano" }) },
    { id: 2, pilar: "MG", tipo: "prevencion", codigo: "mg:prevencion:0", nombre: "Capacitación de ejemplo", fecha_inicio: anio + "-01-10", fecha_fin: dias(-1), estado: "planificada", mostrar_gantt: true,
      notas: JSON.stringify({ id: "1.1", tarea: "Capacitación de ejemplo", quien: "Técnico 1", inicio: "10-01-" + anio, fin: cl(dias(-1)), estado: "Planificada" }) },
    { id: 3, pilar: "ME", tipo: "recurrente", codigo: "gantt:reja", nombre: "Pintar reja (ejemplo)", fecha_inicio: dias(-6), fecha_fin: dias(-2), estado: "atrasada", mostrar_gantt: true, costo_estimado: 180000 },
    { id: 4, pilar: "ME", tipo: "plan_anual", codigo: "gantt:techos", nombre: "Techos (ejemplo)", fecha_inicio: dias(5), fecha_fin: dias(20), estado: "en_curso", mostrar_gantt: true, costo_estimado: 420000, notas: JSON.stringify({ area: "obras" }) },
    { id: 5, pilar: "MG", tipo: "recurrente", codigo: "gantt:caldera", nombre: "Caldera visita externa (ejemplo)", fecha_inicio: dias(9), fecha_fin: dias(9), estado: "planificada", mostrar_gantt: true },
    { id: 6, pilar: "RE", tipo: "recurrente", codigo: "gantt:h102", nombre: "Hab. 102 pintura (ejemplo)", zona_id: 2, fecha_inicio: dias(-3), fecha_fin: dias(1), estado: "por_cerrar", mostrar_gantt: true },
    { id: 7, pilar: "RE", tipo: "hito_obra", nombre: "Hito de ejemplo", zona_id: 2, obra_id: 1, fecha_inicio: dias(-3), fecha_fin: dias(2), estado: "en_curso", mostrar_gantt: true }
  ];
  const visita = [
    { id: 1, fecha: dias(-20), estado: "terminada", activo_id: 1, tipo_trabajo_id: 1, trabajador_id: 1, proveedor_id: null, detalle: "Revisión de ejemplo", costo: 25000, proxima_fecha: dias(40), creado_en: dias(-20) },
    { id: 2, fecha: dias(-1), estado: "por_hacer", activo_id: 2, tipo_trabajo_id: 1, trabajador_id: 2, proveedor_id: 1, detalle: "Programada de ejemplo", costo: null, proxima_fecha: null, creado_en: dias(-5) }
  ];
  return {
    usuario: [{ id: 1, nombre: "Usuario de ejemplo", login: "ejemplo", correo: "ejemplo@ejemplo.test", rol: "admin", activo: true }],
    rol: [{ codigo: "admin", nombre: "Administrador" }, { codigo: "invitado", nombre: "Invitado" }, { codigo: "mantencion", nombre: "Mantención" }],
    permiso_menu: [], inicio_boton: [],
    zona, categoria_activo, tipo_trabajo, proveedor, trabajador, activo, tarea, visita,
    activo_tv: [{ id: 1, activo_id: activo.find((a) => a.codigo === "mg:tvs:0").id, marca: "Marca", pulgadas: "32" }],
    cierre_tarea: [], componente: [], aviso: [],
    insumo: [{ id: 1, nombre: "Tapas WC", uso: "Reactiva baños", unidad: "un", stock_minimo: 2, activo: true },
      { id: 2, nombre: "Pilas AAA", uso: "Controles", unidad: "un", stock_minimo: 8, activo: true }],
    movimiento_insumo: [{ id: 1, insumo_id: 1, tipo: "entrada", cantidad: 10 }, { id: 2, insumo_id: 2, tipo: "entrada", cantidad: 12 }],
    obra: [{ id: 1, zona_id: 2, nombre: "Obra 102 (ejemplo)", tipo: "pintura", estado: "en_curso", fecha_inicio: anio + "-02-01", fecha_fin_plan: null, presupuesto: 300000, notas: "" }],
    compra: [{ id: 1, obra_id: 1, proveedor_id: 2, item: "Pintura", cantidad: 2, neto_unitario: 10000, iva_pct: 19, estado: "comprado", fecha: dias(-10) }],
    v_compra: [{ id: 1, obra_id: 1, item: "Pintura", proveedor: "Ferretería Ejemplo", estado: "comprado", fecha: dias(-10), cantidad: 2, neto_unitario: 10000, neto: 20000, iva: 3800, total: 23800 }],
    idea_mejora: [{ id: 1, titulo: "Idea de ejemplo", area: "obras", proponente: "Técnico 1", estado: "idea", pasa_a: "Valorizar", notas: null, fecha: dias(-30), monto_aprox: 150000 },
      { id: 2, titulo: "Otra idea", area: "jardin", proponente: "Técnico 2", estado: "en_estudio", pasa_a: "Cotizar", notas: null, fecha: dias(-15), monto_aprox: null }],
    proyecto: [{ id: 1, idea_id: null, nombre: "Proyecto de ejemplo", costo_materiales: 500000, costo_mano_obra: 300000, estado: "carpeta", carpeta_jefes: true, anio, notas: null }],
    presupuesto_anual: [{ id: 1, anio, pilar: "RE", monto: 1000000 }],
    entrega: [{ id: 1, trabajador_id: 1, clase: "epp", item: "Casco", fecha: dias(-40), cantidad: 1, nota: null }],
    charla: [{ id: 1, trabajador_id: 1, fecha: dias(-35), tema: "Seguridad", asistio: true }],
    archivo_trabajador: [{ id: 1, trabajador_id: 1, nombre: "Contrato de ejemplo.pdf", ruta: "1/contrato.pdf", creado_en: dias(-30) }]
  };
};
