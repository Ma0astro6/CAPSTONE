/* Contenido del Centro de Ayuda. Aquí solo hay textos: el panel está en ayuda.js y las guías en ayuda-guia.js.

   Para agregar un tutorial, suma un objeto a TUTORIALES:
   id            único, sin espacios (es el enlace: #ayuda=id)
   titulo, categoria (id de CATEGORIAS), icono (opcional), descripcion, objetivo
   palabras      términos con los que alguien lo buscaría
   permisos      códigos del menú (mg, equipos, bodega…), "admin" o "todos". Sin permisos no se muestra.
   ruta, accion  pantalla real y texto del botón. accesos: [[texto, ruta]] si hay varias pantallas.
   requisitos, pasos, botones, advertencias, relacionados   listas
   campos        [[nombre, explicación]]       errores  [[qué aparece, cómo se arregla]]
   resultado     qué debería pasar al terminar
   destacado     true si puede salir en Acceso rápido
   video         { orden, titulo, dura }. Usa videos/<id>.mp4 y videos/<id>.jpg. Agrega el ícono de video, con los permisos del tutorial.
   guia          pasos en pantalla: { p: página, sel: selector, t: título, x: texto,
                 hasta: selector que aparece cuando la persona presiona lo marcado,
                 cruza: true si la persona elige la pantalla siguiente,
                 ausente: texto si el elemento no está, permisos: si el paso no es para todos }
   Entre **asteriscos** el texto sale en negrita. */
(function () {
  const CATEGORIAS = [
    { id: "inicio", nombre: "Primeros pasos", icono: "inicio", tono: "sis", descripcion: "Cómo moverte por el sistema y leer lo que viene." },
    { id: "equipos", nombre: "Equipos", icono: "equipo", tono: "man", descripcion: "Máquinas, radiadores y refrigeradores." },
    { id: "predio", nombre: "Predio", icono: "predio", tono: "mej", descripcion: "Fosas y agua, bodegas y jardinería." },
    { id: "habitaciones", nombre: "Habitaciones", icono: "pieza", tono: "rem", descripcion: "Baños, televisores, pilas y puertas." },
    { id: "reactivas", nombre: "Reactivas", icono: "alerta", tono: "rea", descripcion: "Avisos urgentes de recepción o de un huésped." },
    { id: "calendario", nombre: "Calendario", icono: "calendario", tono: "man", descripcion: "Lo que se acerca y los días programados." },
    { id: "prevencion", nombre: "Prevención", icono: "escudo", tono: "oro", descripcion: "Protocolos, capacitaciones y el Plan del año." },
    { id: "archivo", nombre: "Archivo de trabajadores", icono: "persona", tono: "oro", descripcion: "Datos, EPP, ropa, charlas y papeles de cada persona." },
    { id: "mejoras", nombre: "Mejoras", icono: "idea", tono: "mej", descripcion: "Ideas, planes anuales y proyectos." },
    { id: "remodelaciones", nombre: "Remodelaciones", icono: "obra", tono: "rem", descripcion: "Obras por zona, compras, hitos y proveedores." },
    { id: "bodega", nombre: "Bodega de insumos", icono: "caja", tono: "oro", descripcion: "Stock, entradas y conteos." },
    { id: "gantt", nombre: "Carta Gantt", icono: "barras", tono: "mej", descripcion: "Lo que pasa en el año." },
    { id: "admin", nombre: "Administración", icono: "llave", tono: "sis", descripcion: "Cuentas, tipos de usuario y permisos." }
  ];

  const SIN_CONEXION = ["No hay conexión a la base.", "Revisa internet, recarga la pantalla y vuelve a intentarlo. Lo que no se guardó hay que escribirlo otra vez."];
  const EN_LISTA = ["El ítem no aparece en la lista", "Deja el filtro **Tipo *** en **Todos**. Si sigue sin aparecer, avisa al administrador: desde el sistema no se pueden agregar equipos, puntos ni recintos nuevos."];

  /* ---------- Los cuatro formularios Crear ---------- */

  function crear(c) {
    const conTipo = !!c.tipos;
    const pagina = c.ruta;
    return {
      id: c.id,
      video: c.video,
      categoria: c.categoria,
      icono: "mas",
      titulo: c.titulo,
      descripcion: c.descripcion,
      objetivo: c.objetivo,
      palabras: ["crear", "registrar", "guardar", "trabajo", "insumo"].concat(c.palabras),
      permisos: [c.permiso],
      ruta: pagina,
      accion: c.accion,
      destacado: true,
      requisitos: [c.requisito, "Saber quién hizo el trabajo y qué se hizo."],
      pasos: [
        c.entrada,
        conTipo
          ? "En **Tipo ***, elige " + c.tipos + " para acortar la lista. También puedes dejar **Todos**. En **" + c.item + " ***, elige " + c.elige + "."
          : "En **" + c.item + " ***, elige " + c.elige + ".",
        "Revisa los datos que aparecen debajo para confirmar que elegiste bien.",
        "Completa **Fecha ***, **Estado ***, **Tipo de trabajo *** y **Trabajo realizado ***. Escribe también **Quién lo hizo**, **Empresa / proveedor** o ambos.",
        "Si lo necesitas, agrega **Costo (CLP)** y **Próxima visita**.",
        "Si usaste un insumo, elígelo en **Insumo usado** y escribe la **Cantidad**. Se necesitan los dos datos para descontarlo.",
        "Revisa todo y presiona **Guardar mantención**."
      ],
      campos: (conTipo ? [["Tipo *", "Filtra la lista. Puede quedar en **Todos**."]] : []).concat([
        [c.item + " *", "Obligatorio. Es donde queda guardado el historial."],
        ["Fecha *", "Obligatoria. Viene con la fecha de hoy."],
        ["Estado *", "**Por hacerse** (viene marcado) avisa en el calendario el día de la fecha. **Terminada** deja el trabajo hecho."],
        ["Tipo de trabajo *", "Revisión, Limpieza, Reparación, Recambio, Succión / tratamiento, Preventiva u Otro."],
        ["Quién lo hizo", "Puede quedar vacío si escribes la empresa. Escribe el nombre siempre igual para no repetir a la misma persona."],
        ["Empresa / proveedor", "Puede quedar vacío si escribes quién lo hizo. Al escribir, puede aparecer el proveedor de la ficha para elegirlo."],
        ["Trabajo realizado *", "Obligatorio. Qué se hizo, piezas usadas y observaciones."],
        ["Costo (CLP)", "Opcional. Los puntos de miles se agregan solos."],
        ["Próxima visita", "Opcional. Si la fecha es de hoy en adelante, aparece en el calendario."],
        ["Insumo usado y Cantidad", "Opcionales. Si falta uno de los dos, no se descuenta stock."]
      ]),
      botones: ["Guardar mantención"],
      advertencias: [
        "Si el trabajo ya se hizo, cambia **Estado *** a **Terminada** antes de guardar.",
        "La visita no se puede editar ni eliminar después. Revísala antes de guardar.",
        "La visita y el descuento se guardan juntos. Si no alcanza el stock, no se guarda ninguno: corrige la cantidad y vuelve a guardar."
      ],
      errores: [
        [c.falta, "Elige una opción de la lista y vuelve a guardar."],
        ["Faltan la fecha, quién lo hizo o la empresa, o el trabajo realizado.", "Completa esos datos y vuelve a guardar."],
        ["Falta la cantidad del insumo que se usó.", "Escribe la cantidad o elige **No descontar**."],
        conTipo ? EN_LISTA : ["La tarea no aparece en la lista", "Puede crearse en **Plan del año**, con **Crear tarea**."],
        SIN_CONEXION
      ],
      resultado: "Aparece el aviso **Mantención creada**, y la visita queda en el historial sin borrar las anteriores. El aviso también dice si se descontó stock.",
      relacionados: c.relacionados,
      guia: (conTipo ? [{ p: pagina, sel: "#tipo", t: "Acorta la lista", x: "Elige " + c.tipos + ". También puedes dejar Todos." }] : []).concat([
        { p: pagina, sel: "#item", t: "Elige dónde se hizo", x: "Elige " + c.elige + ". Debajo aparecerán sus datos para que los revises." },
        { p: pagina, sel: "#fecha", t: "La fecha", x: "Viene la de hoy. Cámbiala si el trabajo es de otro día." },
        { p: pagina, sel: "#f #estado", t: "El estado", x: "Por hacerse deja un aviso en el calendario. Si ya se hizo, elige Terminada." },
        { p: pagina, sel: "#trabajo", t: "El tipo de trabajo", x: "Elige la opción que mejor describe lo que se hizo." },
        { p: pagina, sel: "#quien", t: "Quién lo hizo", x: "Escribe el nombre de la persona. Si lo hizo una empresa, puedes dejarlo vacío y escribirla en el campo de al lado." },
        { p: pagina, sel: "#detalle", t: "El trabajo", x: "Explica qué se hizo y qué piezas se usaron. Es obligatorio." },
        { p: pagina, sel: "#proxima", t: "La próxima visita", x: "Es opcional. Si la completas, la fecha aparece en el calendario." },
        { p: pagina, sel: "#insumo", t: "El insumo usado", x: "Si usaste uno, elígelo aquí y escribe la Cantidad al lado. Si no, déjalo vacío." },
        { p: pagina, sel: "#f button[type=submit]", t: "Revisa y guarda", x: "Revisa los datos. Cuando estén bien, presiona «Guardar mantención». La guía no guarda por ti, y Terminar solo la cierra." }
      ])
    };
  }

  /* ---------- Buscar e historial ---------- */

  function buscar(c) {
    return {
      id: c.id,
      video: c.video,
      categoria: c.categoria,
      icono: "buscar",
      titulo: c.titulo,
      descripcion: c.descripcion,
      objetivo: c.objetivo,
      lectura: true,
      palabras: ["buscar", "consultar", "ver", "historial", "última", "visitas"].concat(c.palabras),
      permisos: [c.permiso],
      ruta: c.ruta,
      accion: c.accion,
      destacado: !!c.destacado,
      pasos: [
        c.entrada,
        "Escribe en el buscador " + c.escribe + ". La lista se filtra mientras escribes.",
      ].concat(c.tipos ? ["Si quieres ver un solo tipo, elige " + c.tipos + " en la lista que está al lado."] : [])
        .concat(["Presiona **Ver historial** en la fila que buscas.", "Cuando termines, presiona **Cerrar**."]),
      botones: ["Ver historial", "Crear mantención", "Cerrar"],
      advertencias: [
        "**Última** solo considera visitas terminadas. Una visita por hacer está en el historial, pero no cambia esa fecha.",
        "**Sin fecha** significa que no hay una fecha de visita válida para mostrar."
      ],
      errores: [
        [c.vacio, "Prueba con menos palabras" + (c.tipos ? " o elige **Todos**." : ".")],
        SIN_CONEXION
      ],
      resultado: "Se abre una ventana con la fecha, el tipo, quién hizo cada visita y el trabajo realizado.",
      relacionados: c.relacionados,
      guia: c.guia
    };
  }

  /* Altas: ítems nuevos en las listas de equipos, predio, habitaciones y reactivas. */
  function alta(c) {
    return {
      id: c.id, categoria: c.categoria, icono: "mas", titulo: c.titulo, descripcion: c.descripcion,
      objetivo: "Agrega a la lista un ítem que todavía no está, para poder registrarle visitas.",
      palabras: ["nuevo", "agregar", "alta", "crear", "ítem", "lista"].concat(c.palabras),
      permisos: [c.permiso], ruta: c.ruta, accion: c.accion, accesos: c.accesos,
      requisitos: ["Buscarlo primero en la lista: si ya está, no lo agregues otra vez."],
      pasos: [
        c.entrada,
        c.desdeMg ? "Elige qué vas a agregar y presiona **Continuar**. Se abre su lista con la ventana **Agregar** lista para completar." : "Presiona **+ Nuevo**, arriba a la derecha de la lista.",
        "Completa los datos. Es obligatorio **" + c.obligatorio + "**.",
        "Revisa y presiona **Agregar a la lista**."
      ],
      campos: c.campos,
      botones: ["+ Nuevo", "Agregar a la lista"],
      advertencias: ["Un ítem no se puede eliminar desde el sistema. Revisa el nombre y la zona antes de agregarlo.", "No puede haber dos ítems con el mismo nombre en la misma zona."],
      errores: [["Completa los campos marcados con *.", "Escribe al menos " + c.obligatorio + "."], ["Ya hay un ítem con ese nombre en esa zona.", "Búscalo en la lista: probablemente ya existe."], SIN_CONEXION],
      resultado: "Aparece **Ítem agregado** y el ítem queda en la lista. Ya puedes registrarle visitas, aquí o desde **Crear**.",
      relacionados: c.relacionados
    };
  }

  const PASOS_VISITA_LISTA = "En **+ Agregar visita**, elige el **Ítem ***; completa **Fecha ***, **Tipo de trabajo *** y **Trabajo realizado ***; escribe **Quién lo hizo**, **Empresa / proveedor** o ambos; revisa **Estado** y presiona **Guardar visita**.";
  const AVISOS_FICHA = [
    "**Modificar** corrige los datos de la ficha. No registra una visita ni cambia el historial.",
    "En la ventana **Agregar visita**, el estado viene en **Terminada**. Si todavía no se hace, elige **Por hacerse**.",
    "Si la pantalla dice **No se pudo usar la base**, no sigas: los cambios no se guardarán."
  ];
  const ERRORES_FICHA = [
    ["Elige un ítem de la lista.", "Elige el **Ítem *** antes de guardar la visita."],
    ["Faltan fecha, quién o la empresa, o el trabajo realizado.", "Completa esos datos y presiona **Guardar visita** otra vez."],
    ["Esta ficha no está conectada a la base. No se guardó.", "Recarga la pantalla cuando haya conexión y vuelve a hacer el cambio."]
  ];

  const ENTRADA_ARCHIVO = "Desde **Inicio**, entra a **Mantención general**. En **Prevención**, presiona **Archivo** y elige a la persona. Si tu inicio no muestra Mantención general, usa el botón de este tutorial.";
  const ABRIR_ZONA = "En **Remodelaciones**, elige el año y presiona la zona donde está la obra.";
  const ENTRADA_BODEGA = "Entra a **Bodega** desde el inicio o a **Bodega de insumos** desde **Remodelaciones**.";
  const MENU_USUARIOS = "Presiona el menú **≡**, arriba a la derecha, y elige **Usuarios**.";
  const MENU_PERMISOS = "Presiona el menú **≡**, arriba a la derecha, y elige **Permisos**.";

  const TUTORIALES = [
    /* ---------- Primeros pasos ---------- */
    {
      id: "conocer-inicio", lectura: true,
      video: { orden: 1, titulo: "Conoce el sistema", dura: "0:52" }, categoria: "inicio", titulo: "¿Cómo me muevo por el sistema?",
      descripcion: "Conoce el inicio, vuelve a la pantalla anterior y sal de tu cuenta.",
      objetivo: "Aprende qué hay en la pantalla de inicio y cómo entrar, volver y salir.",
      palabras: ["video", "inicio", "menú", "regresar", "volver", "salir", "cerrar sesión", "navegar", "empezar", "pantalla"],
      permisos: ["todos"], ruta: "inicio.html", accion: "Ir al inicio", destacado: true,
      pasos: [
        "En **Inicio**, debajo de **¿Qué quieres ver?**, presiona el recuadro de lo que necesitas. Cada tipo de usuario puede tener recuadros distintos.",
        "Más abajo, revisa **Próximos 7 días**. Si hay algo cerca, también verás **Se acerca**.",
        "Dentro de una pantalla, usa **← Regresar** para volver. También puedes usar los nombres que aparecen al lado.",
        "Presiona **Ayuda** para buscar instrucciones sin salir de la pantalla.",
        "Para salir de tu cuenta, presiona el menú **≡** y elige **Salir**."
      ],
      botones: ["← Regresar", "Ayuda", "≡", "Salir"],
      advertencias: ["Las listas, el stock y el calendario se actualizan solos: no hace falta apretar F5. Los cambios de otras personas pueden tardar cerca de un minuto. Si tienes un cuadro abierto o algo sin guardar, la pantalla puede esperar para no borrarlo.", "**Usuarios** y **Permisos** no muestran solos los cambios de otras personas. Para verlos, recarga la página.", "Guarda lo que estés escribiendo antes de regresar o salir.", "Si el administrador cambia tus permisos, los verás al volver a entrar."],
      errores: [
        ["No veo un módulo", "Puede que tu tipo de usuario no tenga acceso. Pregúntale al administrador."],
        ["Tu sesión venció. Sal y vuelve a entrar.", "La sesión dura hasta 12 horas. Presiona **Salir** y vuelve a entrar. Lo que no se guardó hay que escribirlo otra vez."],
        ["No tienes permiso para hacer esto.", "Tu tipo de usuario no puede hacer ese cambio. Pregúntale al administrador."]
      ],
      resultado: "Puedes entrar a tus pantallas, volver atrás y salir de tu cuenta.",
      relacionados: ["leer-proximos", "consultar-calendario", "crear-equipo"],
      guia: [
        { p: "inicio.html", sel: "main .grid-3", t: "Tus recuadros", x: "Desde aquí entras a las pantallas. Los recuadros cambian según tu tipo de usuario." },
        { p: "inicio.html", sel: ".pizarra", t: "Próximos 7 días", x: "Cada columna es un día. Presiona una tarea para ver el detalle." },
        { p: "inicio.html", sel: ".cierre-toggle", t: "Cierre del día", x: "Aquí se abre la lista de lo que falta marcar. Antes de usarla, lee su tutorial.", permisos: ["gantt"] },
        { p: "inicio.html", sel: ".btn-ayuda", t: "Ayuda", x: "Está en todas las pantallas. Si la abres ahora, esta guía se cierra." },
        { p: "inicio.html", sel: ".menu-barras", t: "El menú", x: "Aquí está Salir. El administrador también ve Usuarios y Permisos." }
      ]
    },
    {
      id: "leer-proximos", lectura: true, categoria: "inicio", icono: "calendario", titulo: "¿Cómo veo lo que viene en los próximos días?",
      descripcion: "Lee «Próximos 7 días» y «Se acerca» en el inicio.",
      objetivo: "Revisa desde el inicio qué toca esta semana y qué está atrasado o cerca.",
      palabras: ["próximos", "semana", "se acerca", "pendiente", "atrasada", "hoy", "mañana", "aviso", "consultar"],
      permisos: ["todos"], ruta: "inicio.html", accion: "Ir al inicio",
      pasos: [
        "Después de entrar a tu cuenta, puede aparecer **Hoy y mañana**. Léelo y presiona **Entendido**.",
        "En **Próximos 7 días**, busca el día. **Libre** significa que no hay nada programado que puedas ver.",
        "Presiona una tarea para ver su lugar, su fecha y sus últimas visitas.",
        "Si aparece **Se acerca**, revisa las tareas atrasadas y las que vienen después de estos 7 días."
      ],
      botones: ["Entendido", "Cerrar"],
      advertencias: [
        "**Se acerca** muestra desde 14 días de atraso hasta 35 días hacia adelante, sin repetir lo de **Próximos 7 días**.",
        "Solo ves tareas de los grupos a los que tienes acceso."
      ],
      resultado: "Sabes qué toca esta semana y puedes abrir el detalle de cada tarea.",
      relacionados: ["consultar-calendario", "cierre-dia", "conocer-inicio"]
    },
    {
      id: "cierre-dia",
      video: { orden: 5, titulo: "Haz el Cierre del día", dura: "0:49" }, categoria: "inicio", icono: "listo", titulo: "¿Cómo marco el Cierre del día?",
      descripcion: "Indica qué se hizo y qué quedó pendiente.",
      objetivo: "Marca las tareas del día y elige cuándo retomar las que no se hicieron.",
      destacado: true,
      palabras: ["video", "cierre", "día", "se hizo", "quedó pendiente", "terminar", "retomar", "postergar"],
      permisos: ["gantt"], ruta: "inicio.html", accion: "Ir al inicio",
      requisitos: ["Confirmar en terreno si el trabajo se hizo."],
      pasos: [
        "En **Inicio**, baja hasta **Cierre del día** y ábrelo.",
        "Revisa el nombre, la fecha y el texto de la tarea.",
        "Si se hizo una visita de mantención, presiona **Se hizo**. Completa la fecha, el responsable y qué se hizo. Después presiona **Guardar visita**.",
        "Si se hizo una capacitación o una barra del plan del hotel, presiona **Se hizo**. Se guarda de inmediato.",
        "Si no se hizo, presiona **Quedó pendiente**, elige una fecha en **Retomar el** y presiona **Dejar pendiente**. La nota es opcional."
      ],
      campos: [
        ["Retomar el", "La nueva fecha. Viene la de mañana."],
        ["Por qué quedó / qué falta", "En las barras del plan y en las capacitaciones, se guarda como nota. En las visitas, es el detalle de la nueva visita por hacer. Si la dejas vacía, se copia el detalle original."],
        ["Fecha en que se hizo", "El día del trabajo. Viene la fecha de hoy y no puede ser posterior."],
        ["Responsable", "Viene el responsable de la visita original, si tiene uno. Si esa visita tiene una empresa, también puedes elegirla. Si eliges a otra persona, la empresa no se copia."],
        ["Qué se hizo", "El trabajo realizado. Queda en el historial."]
      ],
      botones: ["Se hizo", "Guardar visita", "Quedó pendiente", "Dejar pendiente", "Ver ficha"],
      advertencias: [
        "Cada cierre de una visita agrega otra visita al historial. La original no cambia, aunque la tarjeta diga **Próxima visita**.",
        "Registrar una visita en **Crear** no cierra la cita. Si después usas **Se hizo**, se agregará otra visita terminada.",
        "En el historial, **Programada** indica una visita que se agendó. No significa que se haya hecho.",
        "En las capacitaciones y en las barras del plan, **Se hizo** no pide confirmación.",
        "La lista muestra hasta 12 visitas a la vez."
      ],
      errores: [
        ["Completa la fecha, el responsable y qué se hizo.", "Completa los tres campos y presiona **Guardar visita**."],
        ["La fecha del trabajo no puede ser posterior a hoy.", "Elige hoy o un día anterior."],
        ["Esta cita ya estaba cerrada. No se agregó otra visita.", "Revisa la lista actualizada. No hace falta volver a cerrarla."],
        ["La nueva fecha no puede ser anterior al inicio de la capacitación.", "Elige en **Retomar el** una fecha igual o posterior al inicio."],
        ["No hay sesión o la tarea no está en la carta.", "Sal, vuelve a entrar y revisa la tarea otra vez."],
        ["Esa barra todavía no tiene tarea en la base.", "Esa barra no se puede cerrar desde aquí. Avisa al administrador."],
        SIN_CONEXION
      ],
      resultado: "Aparece **Quedó hecho** o **Quedó pendiente**. Lo que se hizo sale de la lista y lo pendiente vuelve en la nueva fecha.",
      relacionados: ["leer-proximos", "leer-gantt"]
    },

    /* ---------- Equipos ---------- */
    crear({
      id: "crear-equipo",
      video: { orden: 2, titulo: "Registra una mantención", dura: "0:52" },
      categoria: "equipos", permiso: "equipos", ruta: "equipos-crear.html", accion: "Registrar una mantención",
      titulo: "¿Cómo registro una mantención de un equipo?",
      descripcion: "Anota un trabajo en una máquina, un radiador o un refrigerador.",
      objetivo: "Guarda en el historial de un equipo un trabajo hecho o por hacer.",
      palabras: ["video", "mantención", "generar", "equipo", "máquina", "caldera", "radiador", "refrigerador"],
      requisito: "El equipo debe estar en la lista.", item: "Equipo", elige: "el equipo", tipos: "Máquinas, Radiadores o Refrigeradores",
      entrada: "Entra a **Mantención general**. En **Equipos**, presiona **Crear**. Si tu inicio tiene **Generar mantención**, también puedes entrar por ahí.",
      falta: "Elige el equipo.", relacionados: ["buscar-equipo", "corregir-equipo", "consultar-calendario"]
    }),
    buscar({
      id: "buscar-equipo",
      video: { orden: 3, titulo: "Busca un equipo y su historial", dura: "0:36" },
      categoria: "equipos", permiso: "equipos", ruta: "equipos-buscar.html", accion: "Buscar un equipo", destacado: true,
      titulo: "¿Cómo busco un equipo y veo su historial?",
      descripcion: "Encuentra un equipo y revisa sus visitas.",
      objetivo: "Encuentra un equipo y revisa qué se le hizo, cuándo y quién lo hizo.",
      palabras: ["video", "equipo", "máquina", "radiador", "refrigerador", "caldera"],
      entrada: "Entra a **Mantención general**. En **Equipos**, presiona **Buscar**.",
      escribe: "el nombre, la ubicación o quién hizo una visita", tipos: "Máquinas, Radiadores o Refrigeradores",
      vacio: "No hay equipos con esa búsqueda.", relacionados: ["crear-equipo", "corregir-equipo"],
      guia: [
        { p: "equipos-buscar.html", sel: "#q", t: "Escribe lo que buscas", x: "Usa el nombre, la ubicación o la persona. La lista cambia mientras escribes." },
        { p: "equipos-buscar.html", sel: "#tipo", t: "Elige un tipo", x: "Puedes dejar Todos o ver solo un tipo de equipo." },
        { p: "equipos-buscar.html", sel: "#cuerpo [data-i]", hasta: "#modal #modal-body", t: "Abre el historial", x: "Presiona «Ver historial». La guía sigue cuando se abra la ventana.", ausente: "No hay equipos en la lista. Cambia la búsqueda o revisa la conexión." },
        { p: "equipos-buscar.html", sel: "#modal #modal-body", t: "Revisa las visitas", x: "Aquí ves la fecha, quién fue y qué se hizo. Cuando termines, presiona «Cerrar»." }
      ]
    }),
    {
      id: "corregir-equipo", categoria: "equipos", icono: "editar", titulo: "¿Cómo corrijo la ficha de un equipo?",
      descripcion: "Cambia el nombre, la ubicación o el proveedor de un equipo.",
      objetivo: "Corrige los datos de un equipo sin cambiar su historial.",
      palabras: ["modificar", "corregir", "editar", "ficha", "equipo", "máquina", "radiador", "refrigerador", "ubicación", "proveedor"],
      permisos: ["equipos"], ruta: "maquinas.html", accion: "Abrir las listas de equipos",
      accesos: [["Abrir Máquinas", "maquinas.html"], ["Abrir Radiadores", "radiadores.html"], ["Abrir Refrigeradores", "refrigeradores.html"]],
      requisitos: ["Entrar desde este tutorial: estas listas no están en el menú."],
      pasos: [
        "Presiona **Abrir Máquinas**, **Abrir Radiadores** o **Abrir Refrigeradores** en este tutorial.",
        "Dentro de la lista, puedes cambiar de tipo con las pestañas de arriba.",
        "Busca el equipo y presiona **Modificar** en su fila.",
        "Cambia solo los datos que necesites.",
        "Revisa y presiona **Guardar cambios de la ficha**."
      ],
      campos: [["Equipo o Zona", "**Equipo** en Máquinas y Refrigeradores; **Zona** en Radiadores."], ["Ubicación", "Dónde está el equipo."], ["Proveedor", "La empresa asociada a la ficha."]],
      botones: ["Modificar", "Guardar cambios de la ficha", "Cerrar"],
      advertencias: [AVISOS_FICHA[0], AVISOS_FICHA[2]], errores: [ERRORES_FICHA[2]],
      resultado: "Aparece **Ficha guardada** y la lista muestra los datos nuevos.",
      relacionados: ["visita-lista-equipo", "buscar-equipo", "crear-equipo"],
      guia: [
        { p: "maquinas.html", sel: "main .tabs", t: "Elige la lista", x: "Esta guía usa Máquinas. En Radiadores y Refrigeradores los pasos son parecidos, pero si cambias de lista ahora, tendrás que volver para seguir." },
        { p: "maquinas.html", sel: "#q", t: "Busca la máquina", x: "Escribe el nombre, la ubicación o el proveedor." },
        { p: "maquinas.html", sel: "#tbl [data-act=edit]", hasta: "#edit-ok", t: "Abre la ficha", x: "Presiona «Modificar» en la fila correcta. La guía sigue cuando se abra la ventana.", ausente: "No hay máquinas en la lista. Cambia la búsqueda o revisa la conexión." },
        { p: "maquinas.html", sel: "#modal [data-ek]", t: "Corrige los datos", x: "Este es el primer campo y los demás están debajo. Cambia solo lo necesario." },
        { p: "maquinas.html", sel: "#edit-ok", t: "Revisa y guarda", x: "Para guardar, presiona «Guardar cambios de la ficha». Si no quieres cambiar nada, presiona «Cerrar». La guía no guarda por ti." }
      ]
    },
    {
      id: "visita-lista-equipo", categoria: "equipos", icono: "mas", titulo: "¿Cómo agrego una visita desde la lista de equipos?",
      descripcion: "Registra una visita sin salir de la lista.",
      objetivo: "Agrega una visita al historial desde Máquinas, Radiadores o Refrigeradores.",
      palabras: ["agregar", "visita", "lista", "equipo", "máquina", "radiador", "refrigerador", "mantención"],
      permisos: ["equipos"], ruta: "maquinas.html", accion: "Abrir las listas de equipos",
      accesos: [["Abrir Máquinas", "maquinas.html"], ["Abrir Radiadores", "radiadores.html"], ["Abrir Refrigeradores", "refrigeradores.html"]],
      requisitos: ["Entrar desde este tutorial: estas listas no están en el menú.", "Saber la fecha, quién hizo el trabajo y qué se hizo."],
      pasos: [
        "Abre la lista que necesitas con uno de los botones de este tutorial.",
        "Presiona **+ Agregar visita** y elige el equipo en **Ítem ***.",
        "Completa **Fecha ***, **Tipo de trabajo *** y **Trabajo realizado ***. Escribe también **Quién lo hizo**, **Empresa / proveedor** o ambos.",
        "Revisa **Estado**. Si lo necesitas, agrega **Costo (CLP)** y **Próxima visita**.",
        "Presiona **Guardar visita**."
      ],
      campos: [["Ítem *", "El equipo que corresponde."], ["Estado", "Viene en **Terminada**. Elige **Por hacerse** si todavía falta hacerlo."], ["Próxima visita", "Opcional. Si es de hoy en adelante, aparece en el calendario."]],
      botones: ["+ Agregar visita", "Guardar visita", "Ver detalle"],
      advertencias: ["Esta ventana no descuenta insumos. Si usaste uno, regístrala mejor con **Crear**, en **Equipos**.", "La visita no se puede editar ni eliminar después.", AVISOS_FICHA[2]],
      errores: ERRORES_FICHA,
      resultado: "Aparece **Visita guardada**. Puedes revisarla con **Ver detalle**.",
      relacionados: ["crear-equipo", "corregir-equipo", "buscar-equipo"]
    },

    /* ---------- Predio ---------- */
    crear({
      id: "crear-predio", categoria: "predio", permiso: "predio", ruta: "predio-crear.html", accion: "Registrar un trabajo",
      titulo: "¿Cómo registro un trabajo del predio?",
      descripcion: "Anota una succión, la revisión de una bodega o una faena.",
      objetivo: "Guarda en el historial de un punto del predio un trabajo hecho o por hacer.",
      palabras: ["mantención", "generar", "predio", "fosa", "grasera", "agua", "succión", "revisión", "jardín", "faena", "riego"],
      requisito: "El punto debe estar en la lista.", item: "Punto", elige: "la fosa, la bodega o la faena", tipos: "Fosas y agua, Bodegas o Jardinería",
      entrada: "Entra a **Mantención general**. En **Predio**, presiona **Crear**. Si tu inicio tiene **Generar trabajo de predio**, también puedes entrar por ahí.",
      falta: "Elige el punto del predio.", relacionados: ["buscar-predio", "corregir-predio", "consultar-calendario"]
    }),
    buscar({
      id: "buscar-predio", categoria: "predio", permiso: "predio", ruta: "predio-buscar.html", accion: "Buscar en el predio",
      titulo: "¿Cómo busco un punto del predio?",
      descripcion: "Encuentra una fosa, una bodega o una faena y revisa su historial.",
      objetivo: "Encuentra un punto del predio y revisa sus visitas.",
      palabras: ["predio", "fosa", "grasera", "agua", "jardín", "faena", "sector", "punto"],
      entrada: "Entra a **Mantención general**. En **Predio**, presiona **Buscar**.",
      escribe: "el punto, el sector o quién hizo una visita", tipos: "Fosas y agua, Bodegas o Jardinería",
      vacio: "No hay puntos con esa búsqueda.", relacionados: ["crear-predio", "corregir-predio"]
    }),
    {
      id: "corregir-predio", categoria: "predio", icono: "editar", titulo: "¿Cómo corrijo una ficha o agrego una visita del predio?",
      descripcion: "Usa las listas de fosas, bodegas y jardinería.",
      objetivo: "Corrige los datos de un punto del predio o agrega una visita a su historial.",
      palabras: ["modificar", "corregir", "editar", "agregar", "visita", "ficha", "predio", "fosa", "jardín", "faena"],
      permisos: ["predio"], ruta: "fosas.html", accion: "Abrir las listas del predio",
      accesos: [["Abrir Fosas y agua", "fosas.html"], ["Abrir Bodegas", "bodegas.html"], ["Abrir Jardinería", "jardin.html"]],
      requisitos: ["Entrar desde este tutorial: estas listas no están en el menú."],
      pasos: [
        "Abre la lista que necesitas con uno de los botones de este tutorial.",
        "Para corregir una ficha, búscala y presiona **Modificar**. Cambia los datos y presiona **Guardar cambios de la ficha**.",
        "Para agregar una visita: " + PASOS_VISITA_LISTA,
        "Presiona **Ver detalle** para revisar la ficha y su historial."
      ],
      campos: [["Fosas y agua", "Se puede corregir **Punto**, **Tipo** y **Ubicación**."], ["Bodegas", "**Código**, **Bodega** y **Ubicación**. Son los recintos que se revisan, no los insumos."], ["Jardinería", "**Sector**, **Prioridad**, **Faena** y **Temporada**."]],
      botones: ["Modificar", "Guardar cambios de la ficha", "+ Agregar visita", "Guardar visita", "Ver detalle"],
      advertencias: AVISOS_FICHA, errores: ERRORES_FICHA,
      resultado: "Aparece **Ficha guardada** o **Visita guardada**, según lo que hiciste.",
      relacionados: ["crear-predio", "buscar-predio"]
    },

    /* ---------- Habitaciones ---------- */
    crear({
      id: "crear-habitacion", categoria: "habitaciones", permiso: "habitaciones", ruta: "habitaciones-crear.html", accion: "Registrar una mantención",
      titulo: "¿Cómo registro una mantención de una habitación?",
      descripcion: "Anota un trabajo en un baño, un televisor, las pilas o una puerta.",
      objetivo: "Guarda en el historial de un recinto un trabajo hecho o por hacer.",
      palabras: ["mantención", "generar", "habitación", "pieza", "baño", "televisor", "pilas", "puerta", "engrasar"],
      requisito: "El recinto debe estar en la lista.", item: "Recinto", elige: "el baño, el televisor, las pilas o la puerta", tipos: "Baños, Televisores, Pilas o Puertas",
      entrada: "Entra a **Mantención general**. En **Habitaciones**, presiona **Crear**. Si tu inicio tiene **Generar mantención de pieza**, también puedes entrar por ahí.",
      falta: "Elige el recinto.", relacionados: ["buscar-habitacion", "corregir-habitacion", "consultar-calendario"]
    }),
    buscar({
      id: "buscar-habitacion", categoria: "habitaciones", permiso: "habitaciones", ruta: "habitaciones-buscar.html", accion: "Buscar un recinto",
      titulo: "¿Cómo busco una habitación y veo su historial?",
      descripcion: "Revisa las visitas de baños, televisores, pilas y puertas.",
      objetivo: "Encuentra un recinto y revisa qué se hizo en él.",
      palabras: ["habitación", "pieza", "baño", "televisor", "pilas", "puerta", "recinto"],
      entrada: "Entra a **Mantención general**. En **Habitaciones**, presiona **Buscar**.",
      escribe: "la habitación, la puerta o quién hizo una visita", tipos: "Baños, Televisores, Pilas o Puertas",
      vacio: "No hay recintos con esa búsqueda.", relacionados: ["crear-habitacion", "corregir-habitacion"]
    }),
    {
      id: "corregir-habitacion", categoria: "habitaciones", icono: "editar", titulo: "¿Cómo corrijo una ficha o agrego una visita de una habitación?",
      descripcion: "Usa las listas de baños, televisores, pilas y puertas.",
      objetivo: "Corrige los datos de un recinto o agrega una visita a su historial.",
      palabras: ["modificar", "corregir", "editar", "agregar", "visita", "ficha", "habitación", "baño", "televisor", "pilas", "puerta", "control"],
      permisos: ["habitaciones"], ruta: "banos.html", accion: "Abrir las listas de habitaciones",
      accesos: [["Abrir Baños", "banos.html"], ["Abrir Televisores", "tvs.html"], ["Abrir Pilas", "pilas.html"], ["Abrir Puertas", "puertas.html"]],
      requisitos: ["Entrar desde este tutorial: estas listas no están en el menú."],
      pasos: [
        "Abre la lista que necesitas con uno de los botones de este tutorial.",
        "Para corregir una ficha, búscala y presiona **Modificar**. Cambia los datos y presiona **Guardar cambios de la ficha**.",
        "Para agregar una visita: " + PASOS_VISITA_LISTA,
        "Presiona **Ver detalle** para revisar la ficha y su historial."
      ],
      campos: [["Baños", "Se puede corregir **Recinto**, **Lavamanos**, **Tina / ducha** y **Porta rollo**."], ["Televisores", "**Zona**, **Marca**, **Pulgadas**, **Control TV** y **Control deco**."], ["Pilas", "**Zona**, **Pila TV** y **Pila deco**."], ["Puertas", "**Puerta** y **Ubicación**."]],
      botones: ["Modificar", "Guardar cambios de la ficha", "+ Agregar visita", "Guardar visita", "Ver detalle"],
      advertencias: AVISOS_FICHA.concat(["En **Pilas**, cualquier visita terminada puede actualizar **Fecha TV**, aunque el cambio sea del deco. **Fecha deco** no cambia. Anota en **Trabajo realizado** qué pilas cambiaste."]),
      errores: ERRORES_FICHA,
      resultado: "Aparece **Ficha guardada** o **Visita guardada**, según lo que hiciste.",
      relacionados: ["crear-habitacion", "buscar-habitacion"]
    },

    /* ---------- Reactivas ---------- */
    {
      id: "visita-reactiva",
      video: { orden: 4, titulo: "Atiende una reactiva y descuenta stock", dura: "0:58" }, categoria: "reactivas", titulo: "¿Cómo registro la atención de una reactiva?",
      descripcion: "Anota la visita y, si usaste un insumo, descuéntalo.",
      objetivo: "Registra la atención de un aviso urgente y descuenta el insumo usado.",
      palabras: ["video", "reactiva", "emergencia", "urgente", "aviso", "recepción", "huésped", "visita", "descontar", "insumo", "recambio", "mantención"],
      permisos: ["reactivas"], ruta: "reactivas.html", accion: "Ir a Reactivas", destacado: true,
      requisitos: ["El recambio y la zona deben estar en la lista.", "Si usaste un insumo, debe haber stock suficiente."],
      pasos: [
        "Entra a **Mantención general** y presiona **Reactivas**.",
        "Revisa el stock que aparece arriba y presiona **+ Agregar visita**.",
        "En **Ítem ***, elige qué se rompió y en qué zona.",
        "Completa **Fecha ***, **Tipo de trabajo *** y **Trabajo realizado ***. Escribe también **Quién lo hizo**, **Empresa / proveedor** o ambos. Si quieres, agrega **Costo (CLP)** y **Próxima visita**.",
        "Revisa **Estado**: viene en **Terminada**.",
        "Si usaste un insumo, elígelo en **Descontar de bodega** y revisa la **Cantidad**.",
        "Presiona **Guardar visita**."
      ],
      campos: [["Ítem *", "Qué se rompió y la zona."], ["Estado", "**Terminada** o **Por hacerse**."], ["Descontar de bodega", "Muestra cuánto hay. Si no usaste nada, deja **No descuenta stock**."], ["Cantidad", "Cuánto usaste. Viene en 1."]],
      botones: ["+ Agregar visita", "Guardar visita", "Modificar", "Ver detalle"],
      advertencias: [
        "Aquí se registran visitas de ítems que ya están en la lista. No se pueden crear avisos nuevos.",
        "**Repuesto anotado** es un texto de la ficha. El stock real es el que aparece arriba.",
        "La visita y el descuento se guardan juntos. Si no alcanza el stock, no se guarda ninguno: corrige la cantidad y vuelve a guardar.",
        "La visita no se puede editar ni eliminar después."
      ],
      errores: ERRORES_FICHA.concat([
        ["No alcanza el insumo. Hay…", "La visita no se guardó. Revisa el conteo o usa una cantidad que esté disponible. Nunca anotes un número distinto al que usaste."],
        ["La cantidad tiene que ser mayor que cero.", "Escribe cuánto usaste o elige **No descuenta stock**."]
      ]),
      resultado: "Aparece **Visita guardada**. Si elegiste un insumo, el stock de arriba baja.",
      relacionados: ["consultar-stock", "reponer-stock", "crear-habitacion"],
      guia: [
        { p: "reactivas.html", sel: "#stock-box", t: "Revisa el stock", x: "Aquí ves cuánto queda de cada insumo." },
        { p: "reactivas.html", sel: "#btn-visita", hasta: "#v-ok", t: "Agrega una visita", x: "Presiona «+ Agregar visita». La guía sigue cuando se abra la ventana." },
        { p: "reactivas.html", sel: "#v-item", t: "Elige el ítem", x: "Elige qué se rompió y en qué zona." },
        { p: "reactivas.html", sel: "#v-fecha", t: "Fecha y tipo", x: "Revisa la fecha. El tipo de trabajo está en el campo siguiente." },
        { p: "reactivas.html", sel: "#v-quien", t: "Quién lo hizo", x: "Escribe el nombre de la persona. Si lo hizo una empresa, puedes dejarlo vacío y escribirla en el campo de al lado." },
        { p: "reactivas.html", sel: "#v-det", t: "El trabajo", x: "Explica qué se hizo. Es obligatorio." },
        { p: "reactivas.html", sel: "#v-estado", t: "El estado", x: "Viene en Terminada. Si todavía falta hacerlo, elige Por hacerse." },
        { p: "reactivas.html", sel: "#v-ins", t: "El insumo", x: "Si usaste uno, elígelo y revisa la Cantidad. Si no, deja «No descuenta stock»." },
        { p: "reactivas.html", sel: "#v-ok", t: "Revisa y guarda", x: "Cuando los datos estén bien, presiona «Guardar visita». La guía no guarda por ti." }
      ]
    },

    /* ---------- Calendario ---------- */
    {
      id: "consultar-calendario", lectura: true, categoria: "calendario", icono: "buscar", titulo: "¿Cómo consulto el calendario?",
      descripcion: "Cambia de mes, filtra y abre el detalle de una tarea.",
      objetivo: "Revisa las mantenciones y tareas programadas de cada mes.",
      palabras: ["calendario", "consultar", "ver", "mes", "fecha", "filtrar", "próxima visita", "pendiente"],
      permisos: ["mg"], ruta: "calendario.html", accion: "Ir al Calendario", destacado: true,
      pasos: [
        "Entra a **Mantención general** y presiona **Calendario**.",
        "Cambia de mes con **←** y **→**. Para volver al mes actual, presiona **Este mes**.",
        "Elige **Todo**, **Equipos**, **Predio**, **Piezas**, **Jardín** o **Prevención**.",
        "Presiona una tarea para ver el detalle."
      ],
      botones: ["←", "→", "Este mes", "Todo", "Equipos", "Predio", "Piezas", "Jardín", "Prevención"],
      advertencias: ["Cada día muestra hasta dos tareas. **+1**, **+2**, etc. indica cuántas más hay. Usa los filtros para encontrarlas.", "El color indica qué tan cerca está la fecha o si está atrasada."],
      errores: [["Este mes no hay mantenciones programadas en este grupo.", "Elige **Todo** o cambia de mes."], SIN_CONEXION],
      resultado: "Ves las tareas del mes y puedes abrir el detalle de las que aparecen.",
      relacionados: ["programar-dia", "leer-proximos"]
    },
    {
      id: "programar-dia", categoria: "calendario", titulo: "¿Cómo programo un día en el calendario?",
      descripcion: "Deja agendada la próxima fecha de un ítem.",
      objetivo: "Agenda un día para un equipo, un punto del predio o una habitación. Esto no registra una mantención.",
      palabras: ["programar", "agendar", "calendario", "día", "fecha", "próxima"],
      permisos: ["mg"], ruta: "calendario.html", accion: "Ir al Calendario",
      pasos: [
        "Entra a **Calendario** y baja hasta **Programar el día**.",
        "En **Equipo o predio**, elige el ítem. La lista también incluye habitaciones.",
        "Elige el **Día** y presiona **Guardar en el calendario**."
      ],
      campos: [["Equipo o predio", "El ítem que quieres agendar."], ["Día", "La fecha. El domingo también se puede elegir."]],
      botones: ["Guardar en el calendario"],
      advertencias: ["Esto no guarda quién hizo el trabajo ni qué se hizo. Para eso, usa **Crear**.", "Cada ítem tiene una sola fecha programada aquí. La nueva reemplaza a la anterior.", "Si eliges una fecha pasada, puede desaparecer del calendario al recargar."],
      errores: [["Elige el equipo y el día.", "Completa los dos campos y vuelve a guardar."], SIN_CONEXION],
      resultado: "Aparece **Quedó en el calendario** con la fecha que elegiste.",
      relacionados: ["consultar-calendario", "crear-equipo", "crear-predio", "crear-habitacion"]
    },

    /* ---------- Prevención ---------- */
    crear({
      id: "crear-prevencion", categoria: "prevencion", permiso: "prevencion", ruta: "prevencion-crear.html", accion: "Registrar un avance",
      titulo: "¿Cómo registro un avance de prevención?",
      descripcion: "Anota un avance de un protocolo o una capacitación.",
      objetivo: "Guarda un avance en el historial de una tarea de prevención. La tarea ya debe existir.",
      palabras: ["avance", "prevención", "protocolo", "capacitación", "riesgos"],
      requisito: "La tarea debe estar en la lista.", item: "Tarea", elige: "el protocolo o la capacitación",
      entrada: "Entra a **Mantención general**. En **Prevención**, presiona **Crear**. Si tu inicio tiene **Registrar avance de prevención**, también puedes entrar por ahí.",
      falta: "Elige la tarea.", relacionados: ["buscar-prevencion", "estado-prevencion", "crear-tarea-prevencion"]
    }),
    buscar({
      id: "buscar-prevencion", categoria: "prevencion", permiso: "prevencion", ruta: "prevencion-buscar.html", accion: "Buscar una tarea",
      titulo: "¿Cómo busco una tarea de prevención?",
      descripcion: "Encuentra un protocolo o una capacitación y revisa sus avances.",
      objetivo: "Encuentra una tarea de prevención y revisa su historial.",
      palabras: ["prevención", "protocolo", "capacitación", "tarea", "responsable", "avance"],
      entrada: "Entra a **Mantención general**. En **Prevención**, presiona **Buscar**. También puede estar en tu inicio como **Buscar tarea de prevención**.",
      escribe: "el nombre de la tarea o quién la tiene a cargo",
      vacio: "No hay tareas con esa búsqueda.", relacionados: ["crear-prevencion", "estado-prevencion", "corregir-prevencion"]
    }),
    {
      id: "corregir-prevencion", categoria: "prevencion", icono: "editar", titulo: "¿Cómo corrijo una tarea de prevención?",
      descripcion: "Corrige el nombre, el responsable o las fechas.",
      objetivo: "Corrige la ficha de un protocolo o una capacitación. También puedes agregar un avance desde la lista.",
      palabras: ["modificar", "corregir", "editar", "tarea", "prevención", "protocolo", "fechas", "responsable", "lista"],
      permisos: ["prevencion"], ruta: "prevencion.html", accion: "Abrir la lista de prevención",
      pasos: [
        "En **Plan del año**, presiona **Ver la lista de tareas**. También puedes usar el botón de este tutorial.",
        "Busca la tarea y presiona **Modificar**.",
        "Cambia los datos que necesites. Escribe las fechas como **DD-MM-AAAA**.",
        "Presiona **Guardar cambios de la ficha**.",
        "Si quieres agregar un avance: " + PASOS_VISITA_LISTA
      ],
      campos: [["Ítem y Tarea", "El código y el nombre de la tarea."], ["Quién", "La persona responsable."], ["Inicio y Fin", "Con el formato DD-MM-AAAA. El fin no puede ser anterior al inicio."], ["Estado", "Es mejor cambiarlo en **Plan del año**, donde se elige de una lista."]],
      botones: ["Modificar", "Guardar cambios de la ficha", "+ Agregar visita", "Guardar visita"],
      advertencias: [
        "Si una fecha no tiene el formato correcto o el fin es anterior al inicio, la ficha puede mostrar una fecha y el Plan del año otra. Después de guardar, revísala en **Plan del año**.",
        "No escribas **Cancelada** en este formulario: el sistema la guardaría como planificada. Cámbiala en **Plan del año**.",
        AVISOS_FICHA[0], AVISOS_FICHA[2]
      ],
      errores: ERRORES_FICHA,
      resultado: "Aparece **Ficha guardada** o **Visita guardada**, según lo que hiciste.",
      relacionados: ["estado-prevencion", "crear-tarea-prevencion", "buscar-prevencion"]
    },
    {
      id: "crear-tarea-prevencion", categoria: "prevencion", icono: "mas", titulo: "¿Cómo creo una tarea en el Plan del año?",
      descripcion: "Agrega un protocolo o una capacitación con sus fechas.",
      objetivo: "Crea una tarea de prevención y agrégala a la carta del año.",
      palabras: ["crear", "tarea", "plan", "año", "prevención", "protocolo", "capacitación", "carta"],
      permisos: ["prevencion"], ruta: "prevencion-plan.html", accion: "Ir al Plan del año", destacado: true,
      requisitos: ["Saber cuándo empieza y cuándo termina."],
      pasos: [
        "Entra a **Mantención general**. En **Prevención**, presiona **Plan del año**. También puede estar en tu inicio.",
        "En la lista de tareas, presiona **Crear tarea**.",
        "Completa **Tarea**, **Inicio** y **Fin**. **Quién** es opcional.",
        "Revisa los datos y presiona **Guardar**."
      ],
      campos: [["Tarea", "El nombre del protocolo o de la capacitación. Es obligatorio."], ["Inicio y Fin", "Las dos fechas son obligatorias. El fin no puede ser anterior al inicio."], ["Quién", "Opcional. La persona responsable."]],
      botones: ["Crear tarea", "Guardar"],
      advertencias: ["La tarea se crea como **Planificada**.", "Desde el sistema no se pueden eliminar tareas, pero puedes cambiar su estado a **Cancelada**."],
      errores: [["La tarea, el inicio y el fin son obligatorios.", "Completa los tres campos."], ["El fin no puede ser anterior al inicio.", "Corrige una de las fechas."], SIN_CONEXION],
      resultado: "Aparece **Tarea creada**, y la tarea queda en la carta y en la lista del año.",
      relacionados: ["estado-prevencion", "crear-prevencion", "corregir-prevencion"],
      guia: [
        { p: "prevencion-plan.html", sel: "#abrir-crear", hasta: "#plan-form", t: "Abre el formulario", x: "Presiona «Crear tarea». La guía sigue cuando aparezca el formulario.", ausente: "Si el formulario ya está abierto, continúa con Siguiente. Si no, revisa la conexión." },
        { p: "prevencion-plan.html", sel: "#nueva-nom", t: "Nombre de la tarea", x: "Escribe el nombre del protocolo o de la capacitación. Es obligatorio." },
        { p: "prevencion-plan.html", sel: "#nueva-ini", t: "Inicio", x: "Elige cuándo empieza." },
        { p: "prevencion-plan.html", sel: "#nueva-fin", t: "Fin", x: "Elige cuándo termina. No puede ser antes del inicio." },
        { p: "prevencion-plan.html", sel: "#nueva-quien", t: "Quién", x: "Puedes escribir quién está a cargo o dejarlo vacío." },
        { p: "prevencion-plan.html", sel: "#plan-form button[type=submit]", t: "Revisa y guarda", x: "Cuando los datos estén bien, presiona «Guardar». La guía no guarda por ti." }
      ]
    },
    {
      id: "estado-prevencion", categoria: "prevencion", icono: "listo", titulo: "¿Cómo cambio el estado de una tarea de prevención?",
      descripcion: "Marca una tarea en curso, hecha, cancelada u otro estado.",
      objetivo: "Actualiza el estado de una tarea desde el Plan del año.",
      palabras: ["estado", "cambiar", "tarea", "prevención", "hecho", "cancelar", "pendiente", "terminar", "plan"],
      permisos: ["prevencion"], ruta: "prevencion-plan.html", accion: "Ir al Plan del año",
      pasos: [
        "Entra a **Plan del año** y elige el año de la tarea.",
        "Busca la tarea en la lista que está debajo de la carta.",
        "Presiona el botón con su estado actual, por ejemplo **Planificada**.",
        "Elige el nuevo estado. Si eliges **Hecho**, confirma con **Sí, se hizo**."
      ],
      campos: [["Estado de la tarea", "Planificada, En curso, Pendiente, Por cerrar, Atrasada, Hecho o Cancelada."]],
      botones: ["Planificada (o el estado actual)", "Sí, se hizo", "Cancelar"],
      advertencias: ["Todos los estados se guardan al presionarlos. Solo **Hecho** pide confirmación.", "Una tarea cancelada sigue apareciendo en la lista."],
      errores: [["La tarea no aparece en ningún año", "Puede que le falte el inicio o el fin. Búscala en **Ver la lista de tareas**. Si la encuentras, revisa sus fechas; si no, avisa al administrador."], SIN_CONEXION],
      resultado: "Aparece **Estado guardado**, y cambian la carta y la lista.",
      relacionados: ["crear-prevencion", "crear-tarea-prevencion", "corregir-prevencion"]
    },

    /* ---------- Archivo ---------- */
    {
      id: "trabajador-datos", categoria: "archivo", titulo: "¿Cómo agrego o actualizo a un trabajador?",
      descripcion: "Crea su ficha o cambia su tipo y su empresa.",
      objetivo: "Agrega a una persona al archivo o actualiza sus datos.",
      palabras: ["trabajador", "agregar", "actualizar", "empresa", "interno", "externo", "archivo", "datos"],
      permisos: ["prevencion"], ruta: "trabajadores.html", accion: "Ir al Archivo",
      requisitos: ["Usar **Buscar persona** para confirmar que no esté en la lista."],
      pasos: [
        "Desde **Inicio**, entra a **Mantención general**. En **Prevención**, presiona **Archivo**.",
        "Para agregar a alguien, presiona **Agregar trabajador**. Completa **Nombre**, **Tipo** y **Empresa**, y presiona **Guardar**.",
        "Para actualizar sus datos, elige a la persona, cambia **Tipo** o **Empresa** y presiona **Guardar datos**."
      ],
      campos: [["Nombre", "Obligatorio al crear la ficha. Después no se puede cambiar desde esta pantalla."], ["Tipo", "Interno o Externo."], ["Empresa", "Opcional. Se elige de la lista de proveedores."], ["Sigue en el hotel", "Indica si la persona está activa. Si lo cambias, presiona **Guardar datos**."]],
      botones: ["Agregar trabajador", "Guardar", "Guardar datos"],
      advertencias: ["Una persona también puede quedar en el archivo cuando se escribe su nombre en **Quién lo hizo**. Búscala antes de crearla."],
      errores: [["El nombre es obligatorio.", "Escribe el nombre antes de guardar."], SIN_CONEXION],
      resultado: "Aparece **Trabajador creado** o **Datos guardados**.",
      relacionados: ["trabajador-baja", "trabajador-epp", "trabajador-charlas", "trabajador-papeles"]
    },
    {
      id: "trabajador-baja", categoria: "archivo", icono: "quitar", titulo: "¿Cómo desvinculo a un trabajador?",
      descripcion: "Desvincula a una persona o vuelve a vincularla.",
      objetivo: "Cambia si una persona sigue en el hotel sin borrar su historial.",
      palabras: ["desvincular", "vincular", "trabajador", "eliminar", "baja", "inactivo", "salió"],
      permisos: ["prevencion"], ruta: "trabajadores.html", accion: "Ir al Archivo",
      pasos: [
        ENTRADA_ARCHIVO,
        "En **Datos**, presiona **Desvincular**.",
        "Lee el mensaje y presiona **Sí, desvincular**.",
        "Si vuelve al hotel, elige su ficha y presiona **Volver a vincular**."
      ],
      botones: ["Desvincular", "Sí, desvincular", "Volver a vincular"],
      advertencias: ["La ficha y las visitas se conservan. El sistema no elimina trabajadores.", "**Volver a vincular** se guarda sin pedir confirmación.", "Esto no elimina su cuenta de acceso. De eso se encarga el administrador."],
      errores: [SIN_CONEXION],
      resultado: "La persona aparece como **inactivo** o vuelve a quedar vinculada.",
      relacionados: ["trabajador-datos", "eliminar-usuario"]
    },
    {
      id: "trabajador-epp", categoria: "archivo", icono: "escudo", titulo: "¿Cómo registro una entrega de EPP o ropa?",
      descripcion: "Anota qué se entregó, cuándo y cuánto.",
      objetivo: "Registra una entrega de EPP o ropa en la ficha de una persona.",
      palabras: ["EPP", "ropa", "entrega", "casco", "guantes", "zapatos", "uniforme", "quitar", "trabajador"],
      permisos: ["prevencion"], ruta: "trabajadores.html", accion: "Ir al Archivo",
      pasos: [
        ENTRADA_ARCHIVO,
        "En **EPP y ropa**, elige **EPP** o **Ropa**.",
        "Completa **Qué se entregó**, la fecha y la cantidad. **Nota** es opcional.",
        "Presiona **Anotar entrega**."
      ],
      campos: [["EPP o Ropa", "El tipo de entrega."], ["Qué se entregó", "Obligatorio."], ["Fecha y cantidad", "Obligatorias. La cantidad debe ser mayor que cero."], ["Nota", "Opcional."]],
      botones: ["Anotar entrega", "Quitar", "Sí, quitar"],
      advertencias: ["No descuenta stock de Bodega ni sube documentos.", "Para quitar una entrega, presiona **Quitar** y luego **Sí, quitar**. Se elimina definitivamente."],
      errores: [["El ítem, la fecha y la cantidad son obligatorios.", "Completa los tres datos y usa una cantidad mayor que cero."], SIN_CONEXION],
      resultado: "Aparece **Entrega anotada**, y la entrega queda en la ficha.",
      relacionados: ["trabajador-papeles", "trabajador-charlas"]
    },
    {
      id: "trabajador-charlas", categoria: "archivo", icono: "listo", titulo: "¿Cómo registro la asistencia a una charla?",
      descripcion: "Anota el tema, la fecha y si la persona asistió.",
      objetivo: "Registra si una persona asistió a una charla.",
      palabras: ["charla", "asistencia", "asistió", "tema", "quitar", "trabajador", "seguridad"],
      permisos: ["prevencion"], ruta: "trabajadores.html", accion: "Ir al Archivo",
      pasos: [ENTRADA_ARCHIVO, "En **Charlas**, escribe el **Tema** y revisa la fecha.", "Presiona **Asistió** o **No asistió**. Se guarda de inmediato."],
      campos: [["Tema", "Obligatorio."], ["Fecha", "Obligatoria. Viene la de hoy."]],
      botones: ["Asistió", "No asistió", "Quitar", "Sí, quitar"],
      advertencias: ["**Asistió** y **No asistió** guardan sin pedir confirmación.", "Para quitar una charla, presiona **Quitar** y luego **Sí, quitar**. Se elimina definitivamente."],
      errores: [["El tema y la fecha son obligatorios.", "Completa los dos datos y elige la asistencia otra vez."], SIN_CONEXION],
      resultado: "Aparece **Charla anotada**, y la asistencia queda en la ficha.",
      relacionados: ["trabajador-epp", "trabajador-papeles"]
    },
    {
      id: "trabajador-papeles", categoria: "archivo", icono: "papel", titulo: "¿Cómo subo, abro o quito un papel?",
      descripcion: "Guarda documentos en la ficha de un trabajador.",
      objetivo: "Sube, abre o quita los documentos de una persona.",
      palabras: ["papel", "documento", "archivo", "subir", "abrir", "adjuntar", "quitar", "contrato", "trabajador"],
      permisos: ["prevencion"], ruta: "trabajadores.html", accion: "Ir al Archivo",
      requisitos: ["Cada archivo debe pesar 8 MB o menos.", "Debe ser PDF, PNG, JPG, JPEG, WEBP, DOC o DOCX."],
      pasos: [
        ENTRADA_ARCHIVO,
        "En **Papeles**, elige uno o más archivos.",
        "Si subes uno solo, puedes ponerle otro nombre.",
        "Presiona **Subir papel**.",
        "Para abrir un papel, presiona su nombre. Se abre en otra pestaña con un enlace que dura 2 minutos.",
        "Para quitarlo, presiona **Quitar** y luego **Sí, quitar**."
      ],
      campos: [["Nombre, si subes uno solo", "Opcional. Si subes varios, cada uno conserva su nombre."], ["Archivo", "Obligatorio. Puedes elegir varios."]],
      botones: ["Subir papel", "Quitar", "Sí, quitar"],
      advertencias: ["Pueden tener datos personales. Los papeles no tienen un enlace público: cada vez que presionas el nombre se crea uno que dura 2 minutos.", "Al quitar un papel, también se borra el archivo. No se puede recuperar desde el sistema."],
      errores: [
        ["Elige un archivo.", "Selecciona al menos un archivo."],
        ["El aviso dice que un archivo pasa de 8 MB", "No se subió ninguno. Reduce el tamaño de ese archivo y vuelve a intentarlo."],
        ["Aparece un error al subir varios archivos", "Algunos pueden haberse guardado. Revisa la lista y sube solo los que falten."]
      ],
      resultado: "Aparece **Papel guardado**, y los papeles anteriores se conservan.",
      relacionados: ["trabajador-datos", "trabajador-epp", "trabajador-charlas"]
    },

    /* ---------- Mejoras ---------- */
    {
      id: "registrar-idea", categoria: "mejoras", titulo: "¿Cómo registro una idea?",
      descripcion: "Agrega una idea de mejora a la lista.",
      objetivo: "Guarda una idea para revisarla más adelante.",
      palabras: ["idea", "registrar", "mejora", "propuesta", "sugerencia", "valor", "nueva", "agregar"],
      permisos: ["me"], ruta: "mejoras.html", accion: "Registrar una idea", destacado: true,
      pasos: [
        "En **Inicio**, entra a **Mejoras**.",
        "En **Nueva idea**, completa **Idea ***, **Área *** y **Quién la propone ***.",
        "Revisa **Estado** y **Pasa a**.",
        "Si quieres, agrega **Valor aproximado (CLP)** y **Nota (opcional)**.",
        "Revisa todo y presiona **Agregar idea**."
      ],
      campos: [["Idea *", "Obligatoria. Escribe una frase corta y clara."], ["Área *", "Obras, Jardín o Equipos."], ["Quién la propone *", "Obligatorio. Una persona o un equipo."], ["Estado", "Idea, En estudio o Urgente."], ["Pasa a", "El próximo paso sugerido. Solo es una referencia."], ["Valor aproximado (CLP)", "Opcional. Los puntos de miles se agregan solos."], ["Nota (opcional)", "Por qué importa o qué falta cotizar."]],
      botones: ["Agregar idea"],
      advertencias: ["**Pasa a** es solo una referencia. Para planificar la idea, usa **Al plan** o **A proyecto** en su fila.", "Puedes corregirla con **Editar**. Las ideas no se eliminan: si ya no sirve, cambia su estado a **Descartada**."],
      errores: [["Faltan la idea o quién la propone.", "Completa los dos campos y vuelve a intentarlo."], ["El valor aproximado tiene que ser un número.", "Escribe solo números o deja el campo vacío."], SIN_CONEXION],
      resultado: "Aparece **Idea guardada**, y la idea queda primera en la lista.",
      relacionados: ["idea-al-plan", "consultar-mejoras"],
      guia: [
        { p: "mejoras.html", sel: "#i-titulo", t: "Escribe la idea", x: "Usa una frase corta y clara. Es obligatoria." },
        { p: "mejoras.html", sel: "#i-area", t: "Elige el área", x: "Puede ser Obras, Jardín o Equipos." },
        { p: "mejoras.html", sel: "#i-quien", t: "Quién la propone", x: "Escribe el nombre de la persona o del equipo. Es obligatorio." },
        { p: "mejoras.html", sel: "#i-estado", t: "El estado", x: "Elige Idea, En estudio o Urgente." },
        { p: "mejoras.html", sel: "#i-pasa", t: "El próximo paso", x: "Es solo una referencia. No mueve la idea a un plan." },
        { p: "mejoras.html", sel: "#i-monto", t: "El valor", x: "Es opcional. Más abajo también puedes escribir una nota." },
        { p: "mejoras.html", sel: "#i-ok", t: "Revisa y guarda", x: "Cuando los datos estén bien, presiona «Agregar idea». La guía no guarda por ti." }
      ]
    },
    {
      id: "consultar-mejoras", lectura: true, categoria: "mejoras", icono: "buscar", titulo: "¿Cómo consulto las ideas y los planes?",
      descripcion: "Revisa las ideas, los planes anuales y los proyectos.",
      objetivo: "Encuentra la información que muestra la pantalla Mejoras.",
      palabras: ["consultar", "ver", "idea", "mejora", "plan anual", "proyecto", "valorizado", "carpeta"],
      permisos: ["me"], ruta: "mejoras.html", accion: "Ir a Mejoras",
      pasos: ["En **Inicio**, entra a **Mejoras**.", "Arriba están los totales: **Carpeta valorizada**, **Plan anual** del año elegido e **Ideas sin valorizar**.", "Revisa las ideas en **Por hacer (ideas)**.", "En **Plan anual**, elige el año con los botones. Más abajo están los **Proyectos valorizados**.", "Para llevarte todo a Excel, presiona **Descargar Excel**."],
      campos: [["Carpeta valorizada", "Suma de los proyectos marcados como «Carpeta jefes»."], ["Plan anual", "Suma del costo estimado de las tareas del plan de ese año, sin las canceladas."], ["Ideas sin valorizar", "Ideas sin valor aproximado, sin contar las descartadas."]],
      botones: ["Descargar Excel"],
      advertencias: ["Los totales se calculan con los datos guardados: cambian al editar una idea, el plan o un proyecto."],
      errores: [["Error al leer", "Revisa la conexión y recarga la pantalla."]],
      resultado: "Ves las ideas, el plan del año y los proyectos, con sus totales.",
      relacionados: ["registrar-idea", "idea-al-plan", "plan-anual", "proyectos"]
    },

    /* ---------- Remodelaciones ---------- */
    {
      id: "leer-mapa", lectura: true, categoria: "remodelaciones", icono: "buscar", titulo: "¿Cómo leo el mapa de Remodelaciones?",
      descripcion: "Elige el año, reconoce los colores y busca una zona.",
      objetivo: "Revisa qué zonas tuvieron obras en cada año y cuáles siguen abiertas.",
      palabras: ["mapa", "zona", "colores", "año", "obra", "remodelación", "consultar", "habitación", "gasto", "piso"],
      permisos: ["re"], ruta: "remodelaciones.html", accion: "Ir a Remodelaciones",
      pasos: [
        "En **Inicio**, entra a **Remodelaciones** y elige el año.",
        "Revisa **Obras del año**, **Abiertas** y **Gasto con IVA**.",
        "Busca una zona por su nombre o número, por ejemplo **107** o **Sol**.",
        "Presiona la zona para abrirla.",
        "Para ver el recorrido de esta pantalla, presiona **Instrucciones**."
      ],
      campos: [["Naranja", "Tiene una obra abierta."], ["Verde claro", "La obra de ese año está cerrada."], ["Verde oscuro", "No tiene obra ese año."]],
      botones: ["Instrucciones"],
      advertencias: ["El año corresponde al **inicio** de la obra."],
      errores: [["Sin coincidencias.", "Borra el texto o prueba con el número de la zona."], SIN_CONEXION],
      resultado: "Sabes qué zonas tienen obras y puedes abrir la que necesites.",
      relacionados: ["abrir-obra", "obra-compras", "obra-estado"]
    },
    {
      id: "abrir-obra", categoria: "remodelaciones", icono: "mas", titulo: "¿Cómo abro una obra?",
      descripcion: "Crea una obra en una zona que no tenga una ese año.",
      objetivo: "Crea una obra para registrar sus compras, sus hitos y su estado.",
      palabras: ["abrir", "crear", "obra", "remodelación", "renovación", "pintura", "reparación", "zona", "presupuesto"],
      permisos: ["re"], ruta: "remodelaciones.html", accion: "Ir a Remodelaciones", destacado: true,
      requisitos: ["La zona no debe tener una obra en el año elegido."],
      pasos: [
        "En **Remodelaciones**, elige el año y presiona una zona sin obra.",
        "En **Abrir obra**, revisa **Nombre** y elige el **Tipo**.",
        "Revisa **Inicio**: debe tener una fecha del año elegido. **No lo dejes vacío.**",
        "Si quieres, completa **Fin planificado**, **Presupuesto (opcional)** y **Descripción**.",
        "Presiona el botón **Abrir obra**."
      ],
      campos: [["Nombre", "Obligatorio. El sistema propone uno."], ["Tipo", "Remodelación, Renovación, Pintura o Reparación."], ["Inicio", "Una fecha del año elegido. El sistema permite dejarla vacía, pero la obra no aparecería en ningún año."], ["Fin planificado", "Opcional. No puede ser anterior al inicio."], ["Presupuesto (opcional)", "Monto en pesos."], ["Descripción", "Opcional. Qué se va a hacer."]],
      botones: ["Abrir obra"],
      advertencias: ["Si la zona ya tiene una obra ese año, se abre esa obra, aunque esté cerrada. No se puede crear otra para el mismo año.", "La obra comienza **En curso**. Después solo se pueden cambiar la descripción y el estado."],
      errores: [["Falta el nombre de la obra.", "Escribe un nombre."], ["El inicio tiene que caer en el año elegido", "Cambia la fecha o vuelve al mapa y elige otro año."], ["El fin planificado queda antes del inicio.", "Corrige una de las fechas."], SIN_CONEXION],
      resultado: "Aparece **Obra abierta**, y se abre la ficha de la obra.",
      relacionados: ["obra-compras", "obra-hitos", "obra-estado"],
      guia: [
        { p: "remodelaciones.html", sel: "#anio-re", t: "Elige el año", x: "Elige el año en que empieza la obra." },
        { p: "remodelaciones.html", sel: "#tableros", cruza: true, t: "Elige una zona sin obra", x: "Presiona una zona verde oscuro. La guía sigue cuando se abra.", ausente: "El mapa todavía no carga. Revisa la conexión." },
        { p: "zona.html", sel: "#obra-nombre", t: "Nombre de la obra", x: "Revisa el nombre propuesto. Puedes cambiarlo.", ausente: "Puede que esta zona ya tenga una obra ese año. Presiona Atrás y elige otra." },
        { p: "zona.html", sel: "#obra-tipo", t: "Tipo", x: "Elige qué tipo de obra es." },
        { p: "zona.html", sel: "#obra-inicio", t: "Inicio", x: "Debe ser una fecha del año elegido. No lo dejes vacío, o la obra no aparecerá en el mapa." },
        { p: "zona.html", sel: "#obra-fin", t: "Fin planificado", x: "Es opcional. No puede ser antes del inicio. Al lado puedes agregar el presupuesto." },
        { p: "zona.html", sel: "#obra-notas", t: "Descripción", x: "Puedes escribir qué se va a hacer." },
        { p: "zona.html", sel: "#btn-abrir", t: "Revisa y guarda", x: "Cuando los datos estén bien, presiona «Abrir obra». La guía no la crea por ti." }
      ]
    },
    {
      id: "obra-compras", categoria: "remodelaciones", icono: "compra", titulo: "¿Cómo agrego una compra o cambio su estado?",
      descripcion: "Registra una compra de la obra y actualiza su avance.",
      objetivo: "Registra las compras de una obra. El IVA y el total se calculan solos.",
      palabras: ["compra", "agregar", "estado", "IVA", "neto", "cotizado", "pedido", "anular", "eliminar", "gasto", "proveedor"],
      permisos: ["re"], ruta: "remodelaciones.html", accion: "Ir a Remodelaciones",
      requisitos: ["La zona debe tener una obra en el año elegido."],
      pasos: [
        ABRIR_ZONA,
        "Baja hasta **Nueva compra** y completa **Ítem**, **Cantidad**, **Neto unitario** y **Estado**.",
        "Elige un **Proveedor** o escribe otro en **O uno nuevo**.",
        "Revisa los datos y presiona **Agregar compra**.",
        "Para cambiar el estado de una compra, elige otro en la tabla **Compras de esta obra**. Se guarda de inmediato."
      ],
      campos: [["Ítem", "Obligatorio. Qué se compra."], ["Proveedor / O uno nuevo", "Completa uno de los dos. Si completas ambos, se usa el nuevo."], ["Cantidad", "Debe ser mayor que cero."], ["Neto unitario", "Obligatorio. Es el precio sin IVA de cada unidad."], ["Estado", "Cotizado, Pedido, Comprado, Recibido o En stock. En la tabla también está Anulado."]],
      botones: ["Agregar compra"],
      advertencias: ["No escribas el precio con IVA. El sistema suma el 19%.", "**Anulado** pide confirmación y **no se puede revertir**. Las compras no se pueden editar, salvo su estado, ni eliminar.", "El estado **Recibido** o **En stock** no suma insumos a Bodega. Si van a Bodega, regístralos allí con **Reponer**."],
      errores: [["Falta el ítem.", "Escribe qué se compra."], ["Elige un proveedor o escribe uno nuevo.", "Completa uno de los dos campos."], ["Revisa cantidad y neto unitario.", "Usa una cantidad mayor que cero y escribe el neto."], SIN_CONEXION],
      resultado: "Aparece **Compra guardada** o **Estado actualizado**.",
      relacionados: ["proveedores", "reponer-stock", "obra-estado"]
    },
    {
      id: "obra-hitos", categoria: "remodelaciones", icono: "barras", titulo: "¿Cómo agrego o corrijo un hito?",
      descripcion: "Agrega una etapa con su inicio y su fin.",
      objetivo: "Agrega un hito a la obra para que aparezca en la Carta Gantt.",
      palabras: ["hito", "etapa", "agregar", "obra", "fecha", "gantt", "carta", "editar", "corregir"],
      permisos: ["re"], ruta: "remodelaciones.html", accion: "Ir a Remodelaciones",
      requisitos: ["La zona debe tener una obra en el año elegido."],
      pasos: [ABRIR_ZONA, "Baja hasta **Nuevo hito** y completa **Nombre**, **Estado**, **Inicio** y **Fin**.", "Revisa las fechas y presiona **Agregar hito**.", "Para corregir un hito, presiona **Editar** en su fila, cambia lo necesario y presiona **Guardar cambios**."],
      campos: [["Nombre", "Obligatorio. Por ejemplo, Pintura."], ["Estado", "Planificado, En curso, Por cerrar o Hecho."], ["Inicio y Fin", "Obligatorios. El fin no puede ser anterior al inicio."]],
      botones: ["Agregar hito", "Editar", "Guardar cambios"],
      advertencias: ["Los hitos no se eliminan. Si uno ya no aplica, corrige sus fechas o su estado con **Editar**."],
      errores: [["El hito necesita nombre, inicio y fin.", "Completa los tres datos."], ["El fin del hito queda antes del inicio.", "Corrige una de las fechas."], SIN_CONEXION],
      resultado: "Aparece **Hito guardado**, y el hito queda en la lista de la obra. Quien tenga acceso también lo verá en la pantalla Carta Gantt.",
      relacionados: ["leer-gantt", "obra-estado"]
    },
    {
      id: "obra-estado", categoria: "remodelaciones", icono: "editar", titulo: "¿Cómo actualizo o cierro una obra?",
      descripcion: "Cambia la descripción o el estado de una obra.",
      objetivo: "Actualiza la descripción y el estado de la obra, o ciérrala.",
      palabras: ["cerrar", "obra", "estado", "descripción", "modificar", "actualizar", "terminar"],
      permisos: ["re"], ruta: "remodelaciones.html", accion: "Ir a Remodelaciones",
      requisitos: ["La zona debe tener una obra en el año elegido."],
      pasos: [
        ABRIR_ZONA,
        "Si cambias **Descripción**, presiona **Guardar descripción** antes de cambiar el estado.",
        "En **Estado**, elige el nuevo estado. Se guarda de inmediato, sin confirmación.",
        "Cuando la obra termine, elige **Cerrada**."
      ],
      campos: [["Descripción", "Qué se está haciendo. Se guarda con su botón."], ["Estado", "Planificada, En curso, Por cerrar o Cerrada. Se guarda al elegirlo."]],
      botones: ["Guardar descripción"],
      advertencias: ["Al elegir **Cerrada**, la fecha de hoy queda como fin real. Puedes cambiar el estado después, pero esa fecha no se borra.", "Cambiar el estado recarga la ficha. Guarda primero la descripción."],
      errores: [["Aparece Abrir obra", "La zona no tiene una obra en ese año. Vuelve al mapa y revisa el año."], SIN_CONEXION],
      resultado: "Aparece **Descripción guardada** u **Obra actualizada**.",
      relacionados: ["obra-compras", "obra-hitos", "leer-mapa"]
    },
    {
      id: "proveedores", categoria: "remodelaciones", icono: "persona", titulo: "¿Cómo busco, agrego o corrijo un proveedor?",
      descripcion: "Consulta la lista o agrega un proveedor nuevo.",
      objetivo: "Encuentra los datos de un proveedor o agrégalo para usarlo en las compras.",
      palabras: ["proveedor", "buscar", "agregar", "contacto", "rubro", "empresa", "consultar", "editar", "corregir", "teléfono"],
      permisos: ["proveedores"], ruta: "proveedores.html", accion: "Ir a Proveedores",
      pasos: [
        "En **Remodelaciones**, entra a **Proveedores**.",
        "Escribe en **Nombre o rubro** para buscar. Revisa la lista antes de agregar uno nuevo.",
        "Para agregarlo, completa al menos **Nombre** en **Nuevo proveedor**.",
        "Revisa los datos y presiona **Guardar proveedor**.",
        "Para corregir uno, presiona **Editar** en su fila y luego **Guardar cambios**."
      ],
      campos: [["Nombre", "Obligatorio."], ["Rubro", "Opcional. Por ejemplo, Pinturas."], ["Contacto", "Opcional. Una persona, un teléfono o un correo."], ["Lo que se compra", "Opcional."], ["Plazo típico", "Opcional. Por ejemplo, Mismo día."]],
      botones: ["Guardar proveedor", "Editar", "Guardar cambios"],
      advertencias: ["Los proveedores no se eliminan desde el sistema. Al cambiar el nombre, las compras anteriores muestran el nombre nuevo."],
      errores: [["Falta el nombre.", "Escribe el nombre del proveedor."], ["El aviso dice que el nombre está duplicado", "Borra el filtro y busca ese proveedor en la lista. Si no aparece, avisa al administrador."], ["Sin proveedores con ese filtro.", "Borra el texto o prueba con otra palabra."]],
      resultado: "Encuentras el proveedor o aparece **Proveedor guardado**.",
      relacionados: ["obra-compras"]
    },

    /* ---------- Bodega ---------- */
    {
      id: "consultar-stock", lectura: true, categoria: "bodega", icono: "buscar", titulo: "¿Cómo reviso el stock?",
      descripcion: "Busca un insumo y revisa cuánto queda.",
      objetivo: "Revisa cuánto queda de cada insumo y cuáles hay que comprar.",
      palabras: ["stock", "bodega", "insumo", "consultar", "buscar", "mínimo", "comprar", "inventario", "pilas"],
      permisos: ["bodega"], ruta: "bodega-insumos.html", accion: "Ir a Bodega",
      pasos: [ENTRADA_BODEGA, "Escribe el nombre o el uso en **Buscar insumo**.", "Revisa **Stock**, **Mínimo** y **Estado**.", "Si hay más páginas, usa **Siguiente** y **Anterior**."],
      campos: [["OK", "Hay más que el mínimo."], ["En mínimo", "Quedan unidades, pero son iguales o menores que el mínimo."], ["Comprar", "No queda stock."]],
      botones: ["Anterior", "Siguiente"],
      advertencias: ["El stock se calcula con las entradas menos las salidas."],
      errores: [["Ningún insumo coincide con la búsqueda.", "Borra el texto o prueba con otra palabra."], SIN_CONEXION],
      resultado: "Sabes cuánto queda y qué insumos hay que comprar.",
      relacionados: ["reponer-stock", "corregir-stock", "crear-insumo"]
    },
    {
      id: "reponer-stock", categoria: "bodega", icono: "mas", titulo: "¿Cómo repongo un insumo?",
      descripcion: "Suma al stock los insumos que llegaron.",
      objetivo: "Registra una entrada para aumentar el stock de un insumo.",
      palabras: ["reponer", "entrada", "stock", "bodega", "insumo", "sumar", "llegó", "factura", "pilas"],
      permisos: ["bodega"], ruta: "bodega-insumos.html", accion: "Ir a Bodega", destacado: true,
      requisitos: ["Haber contado lo que llegó.", "El insumo debe estar en la lista."],
      pasos: [ENTRADA_BODEGA, "Presiona **Reponer**.", "Elige el **Insumo *** y escribe la **Cantidad *** que llegó.", "Si quieres, agrega una **Nota**, por ejemplo, el número de factura.", "Revisa los datos y presiona **Registrar entrada**."],
      campos: [["Insumo *", "Obligatorio. Revisa la selección: puede venir uno marcado."], ["Cantidad *", "Lo que llegó, no el total. Debe ser mayor que cero."], ["Nota", "Opcional."]],
      botones: ["Reponer", "Registrar entrada"],
      advertencias: ["La cantidad se **suma** al stock. Para escribir el total que contaste, usa **Corregir**.", "Las entradas no se pueden editar ni eliminar. Si te equivocas, usa **Corregir** para dejar el stock correcto."],
      errores: [["La cantidad tiene que ser mayor que cero.", "Escribe cuántas unidades llegaron."], ["Elige un insumo.", "Selecciónalo en la lista."], SIN_CONEXION],
      resultado: "Aparece **Entrada añadida**, y el stock aumenta.",
      relacionados: ["corregir-stock", "consultar-stock", "crear-insumo"],
      guia: [
        { p: "bodega-insumos.html", sel: "#abrir-reponer", hasta: "#ok", t: "Abre Reponer", x: "Presiona «Reponer». La guía sigue cuando se abra la ventana." },
        { p: "bodega-insumos.html", sel: "#ins", t: "Elige el insumo", x: "Revisa la selección: puede venir otro marcado.", ausente: "La ventana Reponer está cerrada. Presiona Atrás para abrirla. Si ya guardaste, puedes salir de la guía." },
        { p: "bodega-insumos.html", sel: "#cant", t: "La cantidad", x: "Escribe cuántas unidades llegaron, no el total de la bodega." },
        { p: "bodega-insumos.html", sel: "#nota", t: "La nota", x: "Es opcional. Puedes escribir el número de factura." },
        { p: "bodega-insumos.html", sel: "#ok", t: "Revisa y guarda", x: "Cuando los datos estén bien, presiona «Registrar entrada». La guía no guarda por ti." }
      ]
    },
    {
      id: "corregir-stock", categoria: "bodega", icono: "editar", titulo: "¿Cómo corrijo el stock después de contar?",
      descripcion: "Ajusta el stock a la cantidad que contaste.",
      objetivo: "Deja en el sistema la misma cantidad que hay en la bodega.",
      palabras: ["corregir", "conteo", "stock", "bodega", "insumo", "ajustar", "modificar", "diferencia"],
      permisos: ["bodega"], ruta: "bodega-insumos.html", accion: "Ir a Bodega",
      requisitos: ["Haber contado todas las unidades que hay."],
      pasos: [ENTRADA_BODEGA, "Presiona **Corregir** y elige el **Insumo**.", "En **Quedó en**, escribe el total que contaste. **No lo dejes vacío.**", "Revisa el insumo y el número, y presiona **Guardar conteo**."],
      campos: [["Insumo", "El que contaste."], ["Quedó en", "El total. **Si queda vacío, se toma como cero.**"], ["Mínimo", "Solo se muestra. Se cambia con **Editar** en la lista."]],
      botones: ["Corregir", "Guardar conteo"],
      advertencias: ["El sistema calcula la diferencia y agrega un movimiento. No borra los anteriores.", "Si solo quieres sumar lo que llegó, usa **Reponer**."],
      errores: [["El stock no puede quedar negativo.", "Escribe cero o un número mayor."], SIN_CONEXION],
      resultado: "Aparece **Stock corregido** con la cantidad que escribiste.",
      relacionados: ["reponer-stock", "consultar-stock"]
    },
    {
      id: "crear-insumo", categoria: "bodega", icono: "mas", titulo: "¿Cómo agrego un insumo nuevo?",
      descripcion: "Agrega un insumo que no está en la lista.",
      objetivo: "Agrega un insumo con su stock inicial y su mínimo.",
      palabras: ["insumo", "nuevo", "agregar", "crear", "bodega", "stock inicial", "mínimo"],
      permisos: ["bodega"], ruta: "bodega-insumos.html", accion: "Ir a Bodega",
      requisitos: ["Buscar el insumo para confirmar que no esté en la lista."],
      pasos: [ENTRADA_BODEGA, "Presiona **Insumo nuevo**.", "Completa **Nombre ***. Si quieres, agrega **Uso**.", "Revisa **Stock inicial** y **Mínimo**. Los dos vienen en cero.", "Presiona **Agregar insumo**."],
      campos: [["Nombre *", "Obligatorio."], ["Uso", "Opcional. Para qué se usa."], ["Stock inicial", "Cuántas unidades hay ahora."], ["Mínimo", "Con esta cantidad o menos, se muestra **En mínimo**. Si te equivocas, corrígelo con **Editar**."]],
      botones: ["Insumo nuevo", "Agregar insumo"],
      advertencias: ["Los insumos no se pueden eliminar. Su nombre, uso, unidad y mínimo se corrigen con **Editar**.", "No agregues ropa de cama ni amenities. Esta bodega es solo para insumos de obras y mantención."],
      errores: [["Falta el nombre del insumo.", "Escribe un nombre."], ["Aparece un error al agregarlo", "Recarga la pantalla y búscalo antes de intentarlo otra vez. Si ya está, revisa su stock."]],
      resultado: "Aparece **Insumo creado**, y el insumo queda en la lista.",
      relacionados: ["editar-insumo", "reponer-stock", "corregir-stock"]
    },

    /* ---------- Carta Gantt ---------- */
    {
      id: "leer-gantt", lectura: true, categoria: "gantt", titulo: "¿Cómo leo la Carta Gantt?",
      descripcion: "Revisa los trabajos del año y abre su detalle.",
      objetivo: "Revisa cuándo empieza y termina cada trabajo del año.",
      palabras: ["gantt", "carta", "año", "barras", "consultar", "ver", "trabajos", "fechas", "cronograma"],
      permisos: ["gantt"], ruta: "gantt.html", accion: "Ir a la Carta Gantt",
      pasos: [
        "Puedes verla al final de **Inicio** o abrir su pantalla desde este tutorial.",
        "Abre **Mantención general**, **Mejoras** o **Remodelaciones**.",
        "En **Mantención general**, abre también uno de sus grupos, por ejemplo **Equipos**.",
        "La barra muestra cuánto dura el trabajo. La línea **Hoy** marca el día actual.",
        "Presiona un trabajo para ver el detalle."
      ],
      botones: ["Mantención general", "Mejoras", "Remodelaciones", "Cerrar"],
      advertencias: ["Desde aquí no se pueden mover ni editar las barras. Las del plan de Mejoras se corrigen en **Mejoras**, y los hitos, en su obra.", "La carta reúne el plan del hotel y de Mejoras, que están en la base, y las visitas guardadas. Los hitos de las obras se cargan en la pantalla **Carta Gantt**.", "Muestra todas las visitas abiertas de este año y hasta 20 terminadas recientes."],
      errores: [["Nada en este grupo.", "Ese grupo no tiene trabajos para mostrar. Abre otro."]],
      resultado: "Sabes cuándo se hace cada trabajo y puedes abrir su detalle.",
      relacionados: ["cierre-dia", "consultar-calendario", "obra-hitos"]
    },

    /* ---------- Administración ---------- */
    {
      id: "crear-usuario", categoria: "admin", icono: "persona", titulo: "¿Cómo creo un usuario?",
      descripcion: "Crea una cuenta y elige su tipo de usuario.",
      objetivo: "Crea una cuenta para que una persona pueda entrar al sistema.",
      palabras: ["usuario", "crear", "cuenta", "acceso", "contraseña", "clave", "correo", "nuevo"],
      permisos: ["admin"], ruta: "usuarios.html", accion: "Ir a Usuarios", destacado: true,
      requisitos: ["El tipo de usuario debe existir.", "El correo y el nombre de usuario no deben estar en uso."],
      pasos: [MENU_USUARIOS, "Presiona **+ Nuevo usuario**.", "Completa **Nombre**, **Nombre de usuario**, **Correo** y **Contraseña**.", "Elige el **Tipo de usuario**. De él dependen sus permisos.", "Revisa los datos y presiona **Guardar usuario**."],
      campos: [["Nombre", "El nombre de la persona."], ["Nombre de usuario", "Sirve para entrar. También se puede usar el correo."], ["Correo", "No puede estar en otra cuenta."], ["Contraseña", "Debe tener al menos 6 caracteres."], ["Tipo de usuario", "Define qué pantallas verá."]],
      botones: ["+ Nuevo usuario", "Guardar usuario", "Cancelar"],
      advertencias: ["Cada persona debe tener su propia cuenta. Entrégale la contraseña en privado.", "El tipo **Administrador** da acceso a Usuarios y Permisos."],
      errores: [["Faltan nombre, usuario, correo o contraseña.", "Completa los cuatro datos."], ["La contraseña necesita al menos 6 caracteres", "Usa una contraseña más larga."], ["Ese correo o usuario ya existe", "Busca la cuenta en la lista o usa otros datos."]],
      resultado: "Aparece **Usuario creado**, y la persona puede entrar con su cuenta.",
      relacionados: ["crear-tipo", "permisos", "editar-usuario"],
      guia: [
        { p: "usuarios.html", sel: "#btn-mostrar-form", hasta: "#btn-guardar-usuario", t: "Abre el formulario", x: "Presiona «+ Nuevo usuario». La guía sigue cuando se abra la ventana." },
        { p: "usuarios.html", sel: "#u-nombre", t: "Nombre", x: "Escribe el nombre y el apellido." },
        { p: "usuarios.html", sel: "#u-login", t: "Nombre de usuario", x: "La persona lo usará para entrar. No puede estar en otra cuenta." },
        { p: "usuarios.html", sel: "#u-correo", t: "Correo", x: "Escribe un correo que no esté en otra cuenta." },
        { p: "usuarios.html", sel: "#u-clave", t: "Contraseña", x: "Escríbela tú. Debe tener al menos 6 caracteres. La guía no la lee ni la guarda." },
        { p: "usuarios.html", sel: "#u-rol", t: "Tipo de usuario", x: "De él depende qué pantallas verá la persona." },
        { p: "usuarios.html", sel: "#btn-guardar-usuario", t: "Revisa y guarda", x: "Cuando los datos estén bien, presiona «Guardar usuario». La guía no crea la cuenta por ti." }
      ]
    },
    {
      id: "editar-usuario", categoria: "admin", icono: "editar", titulo: "¿Cómo edito un usuario o cambio su contraseña?",
      descripcion: "Cambia los datos, el tipo o la contraseña de una cuenta.",
      objetivo: "Actualiza los datos de una cuenta.",
      palabras: ["usuario", "editar", "modificar", "contraseña", "clave", "cuenta", "tipo", "correo"],
      permisos: ["admin"], ruta: "usuarios.html", accion: "Ir a Usuarios",
      pasos: [MENU_USUARIOS, "Busca a la persona y presiona **Editar**.", "Cambia los datos que necesites.", "Escribe algo en **Nueva contraseña (opcional)** solo si quieres cambiarla.", "Presiona **Guardar cambios**."],
      campos: [["Nombre, Nombre de usuario y Correo", "Obligatorios."], ["Nueva contraseña (opcional)", "Si queda vacía, se mantiene la actual. Si la cambias, debe tener al menos 6 caracteres."], ["Tipo de usuario", "Al cambiarlo, también cambian los permisos de la persona."]],
      botones: ["Editar", "Guardar cambios", "Cancelar"],
      advertencias: ["Si cambias el tipo, la persona debe salir y volver a entrar para usar los permisos nuevos.", "No cambies tu propio tipo si eres la única persona que administra el sistema. Podrías perder el acceso."],
      errores: [["Faltan nombre, usuario o correo.", "Completa los tres datos."], ["La contraseña nueva necesita al menos 6 caracteres", "Usa una más larga o deja el campo vacío."], ["Ese correo o usuario ya existe", "Usa otros datos."]],
      resultado: "Aparece **Usuario actualizado**.",
      relacionados: ["crear-usuario", "permisos", "eliminar-usuario"]
    },
    {
      id: "eliminar-usuario", categoria: "admin", icono: "quitar", titulo: "¿Cómo elimino un usuario?",
      descripcion: "Elimina una cuenta que ya no se usa.",
      objetivo: "Elimina una cuenta para que ya no pueda entrar al sistema.",
      palabras: ["usuario", "eliminar", "borrar", "quitar", "cuenta", "acceso"],
      permisos: ["admin"], ruta: "usuarios.html", accion: "Ir a Usuarios",
      requisitos: ["Confirmar que es la cuenta correcta y que ya no se necesita."],
      pasos: [MENU_USUARIOS, "Busca la cuenta y revisa su nombre, usuario y correo.", "Presiona **Eliminar**.", "Lee el nombre en la pregunta del navegador. Acepta solo si es la cuenta correcta; si no, cancela."],
      botones: ["Eliminar"],
      advertencias: ["No se puede deshacer.", "No puedes eliminar tu propia cuenta ni la última cuenta de administrador.", "Si la cuenta tiene visitas, compras u otros registros asociados, no se podrá eliminar."],
      errores: [
        ["No puedes eliminar la cuenta con la que entraste.", "Debe hacerlo otro administrador."],
        ["Tiene que quedar al menos un administrador", "Primero debe haber otro administrador activo."],
        ["Este usuario tiene visitas o compras. No se puede eliminar.", "La cuenta debe conservarse por su historial. Para bloquear el acceso, puedes cambiar su contraseña en **Editar**. Esto no cierra una sesión que ya esté abierta."]
      ],
      resultado: "Aparece **Usuario eliminado**. Esa cuenta ya no sirve para volver a entrar.",
      relacionados: ["editar-usuario", "trabajador-baja"]
    },
    {
      id: "crear-tipo", categoria: "admin", icono: "mas", titulo: "¿Cómo creo un tipo de usuario?",
      descripcion: "Crea un tipo para asignar permisos a un grupo.",
      objetivo: "Crea un tipo de usuario y luego elige qué puede abrir.",
      palabras: ["tipo", "rol", "perfil", "crear", "usuario", "nuevo", "grupo"],
      permisos: ["admin"], ruta: "usuarios.html", accion: "Ir a Usuarios",
      pasos: [MENU_USUARIOS, "Presiona **+ Nuevo tipo**.", "Escribe el **Nombre del tipo** y presiona **Crear tipo**.", "Crea o edita un usuario y asígnale ese tipo.", "Después, revisa sus accesos en **Permisos**."],
      campos: [["Nombre del tipo", "Obligatorio. Por ejemplo, Jefe de turno."]],
      botones: ["+ Nuevo tipo", "Crear tipo"],
      advertencias: ["**Un tipo nuevo puede abrir todos los módulos.** Al asignarlo a una cuenta, esa persona podrá entrar con esos accesos hasta que cambies los permisos.", "Para verlo en las pestañas Módulos y Pantallas, debe tener al menos un usuario.", "Los tipos no se pueden editar ni eliminar desde el sistema."],
      errores: [["Falta el nombre del tipo.", "Escribe un nombre."], ["El nombre necesita letras o números", "Agrega al menos una letra o un número."], ["Ese tipo de usuario ya existe", "Usa el tipo que ya existe o escribe otro nombre."]],
      resultado: "Aparece **Tipo creado**, y ya puedes asignarlo a una cuenta.",
      relacionados: ["permisos", "crear-usuario"]
    },
    {
      id: "permisos", categoria: "admin", icono: "llave", titulo: "¿Cómo cambio los permisos?",
      descripcion: "Elige los módulos y las pantallas de cada tipo de usuario.",
      objetivo: "Define qué puede abrir cada tipo de usuario.",
      palabras: ["permiso", "acceso", "módulo", "pantalla", "bloquear", "habilitar", "tipo", "rol"],
      permisos: ["admin"], ruta: "vista-usuario.html", accion: "Ir a Permisos", destacado: true,
      requisitos: ["El tipo debe tener al menos un usuario para aparecer en la tabla."],
      pasos: [
        MENU_PERMISOS,
        "En **Módulos**, marca las secciones que podrá abrir.",
        "En **Pantallas**, elige **Mantención general** o **Remodelaciones** y marca sus pantallas.",
        "En **Módulos**, la columna **Puede guardar** decide si ese tipo registra datos. Sin marcar, solo consulta.",
        "Para guardar los cambios de ese tipo, presiona **Guardar** en la fila. **Guardar cambios** guarda todos los tipos que aparecen en la tabla.",
        "Pide a las personas de ese tipo que salgan y vuelvan a entrar."
      ],
      campos: [["Filtrar por nombre, usuario o tipo", "Acorta la tabla. **Guardar cambios** solo guarda los tipos que se ven."], ["Casillas", "Marcada permite abrir; sin marcar, bloquea. Se aplica a todo el tipo."], ["Puede guardar", "Sin marcar, ese tipo ve la información, pero no puede registrar, cambiar ni quitar nada: la base lo rechaza."]],
      botones: ["Módulos", "Pantallas", "Guardar", "Guardar cambios"],
      advertencias: [
        "**El cambio afecta a todas las personas del mismo tipo**, no solo a la persona de la fila. También puede cambiar tus propios accesos.",
        "Al desmarcar un módulo, también se desmarcan sus pantallas, excepto **Prevención**. Al marcar una pantalla, se marca su módulo, salvo con **Prevención**.",
        "Si bloqueas una pantalla, también se quitan del inicio los recuadros que ya no se pueden abrir."
      ],
      errores: [["El tipo no aparece en la tabla", "Asígnalo primero a un usuario."], ["La persona no ve el cambio", "Comprueba que se guardó y pídele que salga y vuelva a entrar."], ["Ningún usuario coincide.", "Borra el filtro o prueba con otra palabra."]],
      resultado: "Aparece **Permisos guardados**. Los cambios se ven al volver a entrar.",
      relacionados: ["recuadros-inicio", "crear-tipo", "editar-usuario"],
      guia: [
        { p: "vista-usuario.html", sel: ".perm-tabs", t: "Las pestañas", x: "Módulos permite o bloquea secciones. Pantallas sirve para ajustar las de Mantención general y Remodelaciones. Para esta guía, deja abierta Módulos o Pantallas." },
        { p: "vista-usuario.html", sel: "#perm-q", t: "Busca el tipo", x: "Puedes filtrar por nombre, usuario o tipo.", ausente: "Abre la pestaña Módulos o Pantallas para ver la tabla." },
        { p: "vista-usuario.html", sel: "#perm-root input[data-op]", t: "Las casillas", x: "Esta es la primera. Cada cambio afecta a todas las personas de ese tipo.", ausente: "Abre Módulos o Pantallas y revisa que el filtro muestre usuarios." },
        { p: "vista-usuario.html", sel: "#perm-root [data-save]", t: "Revisa y guarda", x: "Si hiciste cambios y están bien, presiona «Guardar» en la fila de ese tipo. Si no, no guardes. La guía no cambia permisos por ti.", ausente: "Abre Módulos o Pantallas y revisa que el filtro muestre usuarios." }
      ]
    },
    {
      id: "recuadros-inicio", categoria: "admin", icono: "inicio", titulo: "¿Cómo elijo los recuadros del inicio?",
      descripcion: "Elige los accesos del inicio de cada tipo de usuario.",
      objetivo: "Cambia los recuadros del inicio según lo que necesita cada tipo.",
      palabras: ["inicio", "recuadro", "barra", "botón", "acceso", "tipo", "cambiar", "personalizar"],
      permisos: ["admin"], ruta: "vista-usuario.html", accion: "Ir a Permisos",
      requisitos: ["Guardar primero los permisos de los módulos y las pantallas."],
      pasos: [
        MENU_PERMISOS,
        "Presiona la pestaña **Inicio** y busca el tipo de usuario.",
        "Elige los accesos en **Recuadro 1**, **Recuadro 2**, **Recuadro 3** y **Barra de abajo**. Si no quieres usar uno, deja **— vacío —**.",
        "Presiona **Guardar** en la tarjeta de ese tipo.",
        "Si quieres restaurar el inicio original, presiona **Dejar el inicio de siempre**. Se guarda de inmediato."
      ],
      campos: [["Recuadros 1 a 3", "Los accesos principales."], ["Barra de abajo", "El acceso ancho debajo de los recuadros."]],
      botones: ["Inicio", "Guardar", "Dejar el inicio de siempre"],
      advertencias: ["Guarda antes de cambiar de pestaña, o perderás lo que elegiste.", "Solo aparecen opciones que ese tipo puede abrir. Elegir un recuadro no da permisos.", "Si dejas los cuatro vacíos, se usa el inicio de siempre."],
      errores: [["Una opción no aparece", "Revisa que su módulo y su pantalla estén permitidos."], ["La persona no ve el cambio", "Pídele que salga y vuelva a entrar."]],
      resultado: "Aparece **Inicio guardado**. El cambio se ve al volver a entrar.",
      relacionados: ["permisos", "conocer-inicio"]
    },
    alta({
      id: "alta-equipo", categoria: "equipos", permiso: "equipos", ruta: "equipos-buscar.html?nuevo=1", accion: "Agregar un equipo",
      accesos: [["Abrir Máquinas", "maquinas.html"], ["Abrir Radiadores", "radiadores.html"], ["Abrir Refrigeradores", "refrigeradores.html"]],
      titulo: "¿Cómo agrego un equipo nuevo?", descripcion: "Suma una máquina, un radiador o un refrigerador a la lista.",
      palabras: ["equipo", "máquina", "radiador", "refrigerador", "caldera"],
      desdeMg: true, entrada: "Entra a **Mantención general**. En **Equipos**, presiona **+ Nuevo**. También está en **Buscar**, junto a **Crear mantención**.",
      obligatorio: "Equipo (en Radiadores, Zona)",
      campos: [["Equipo o Zona *", "El nombre del equipo. En Radiadores, la zona."], ["Ubicación", "Dónde está."], ["Proveedor", "La empresa que lo mantiene."]],
      relacionados: ["crear-equipo", "corregir-equipo", "buscar-equipo"]
    }),
    alta({
      id: "alta-predio", categoria: "predio", permiso: "predio", ruta: "predio-buscar.html?nuevo=1", accion: "Agregar un punto",
      accesos: [["Abrir Fosas y agua", "fosas.html"], ["Abrir Bodegas", "bodegas.html"], ["Abrir Jardinería", "jardin.html"]],
      titulo: "¿Cómo agrego un punto del predio nuevo?", descripcion: "Suma una fosa, una bodega o una faena de jardín.",
      palabras: ["predio", "fosa", "grasera", "bodega", "jardín", "faena"],
      desdeMg: true, entrada: "Entra a **Mantención general**. En **Predio**, presiona **+ Nuevo**. También está en **Buscar**, junto a **Crear mantención**.",
      obligatorio: "Punto, Bodega o Faena, según la lista",
      campos: [["Fosas y agua", "Punto *, Tipo y Ubicación."], ["Bodegas", "Código, Bodega * y Ubicación."], ["Jardinería", "Sector, Prioridad, Faena * y Temporada."]],
      relacionados: ["crear-predio", "corregir-predio", "buscar-predio"]
    }),
    alta({
      id: "alta-habitacion", categoria: "habitaciones", permiso: "habitaciones", ruta: "habitaciones-buscar.html?nuevo=1", accion: "Agregar un recinto",
      accesos: [["Abrir Baños", "banos.html"], ["Abrir Televisores", "tvs.html"], ["Abrir Pilas", "pilas.html"], ["Abrir Puertas", "puertas.html"]],
      titulo: "¿Cómo agrego un baño, televisor, pilas o puerta?", descripcion: "Suma un recinto nuevo a la lista de habitaciones.",
      palabras: ["habitación", "pieza", "baño", "televisor", "pilas", "puerta", "recinto"],
      desdeMg: true, entrada: "Entra a **Mantención general**. En **Habitaciones**, presiona **+ Nuevo**. También está en **Buscar**, junto a **Crear mantención**.",
      obligatorio: "Recinto, Zona o Puerta, según la lista",
      campos: [["Baños", "Recinto *, Lavamanos, Tina / ducha y Porta rollo."], ["Televisores", "Zona *, Marca, Pulgadas y controles."], ["Pilas", "Zona *, Pila TV y Pila deco."], ["Puertas", "Puerta * y Ubicación."]],
      relacionados: ["crear-habitacion", "corregir-habitacion", "buscar-habitacion"]
    }),
    alta({
      id: "alta-reactiva", categoria: "reactivas", permiso: "reactivas", ruta: "reactivas.html", accion: "Ir a Reactivas",
      titulo: "¿Cómo agrego una reactiva nueva?", descripcion: "Suma un aviso nuevo, por ejemplo algo que se rompió en una habitación.",
      palabras: ["reactiva", "aviso", "emergencia", "urgente", "roto", "recepción", "huésped"],
      entrada: "Entra a **Mantención general** y presiona **Reactivas**.",
      obligatorio: "Qué se rompió",
      campos: [["Qué se rompió *", "Por ejemplo, Tapa de baño."], ["Zona", "Dónde, por ejemplo Habitación 107."], ["Repuesto anotado", "Texto libre. No cambia el stock."], ["Costo", "Opcional."]],
      relacionados: ["visita-reactiva", "consultar-stock"]
    }),
    {
      id: "idea-al-plan", categoria: "mejoras", icono: "editar", titulo: "¿Cómo paso una idea al plan o a un proyecto?",
      descripcion: "Corrige una idea o llévala al plan anual o a un proyecto.",
      objetivo: "Convierte una idea aprobada en una tarea del plan anual o en un proyecto valorizado.",
      palabras: ["idea", "plan", "proyecto", "pasar", "aprobar", "editar", "corregir", "valorizar", "gantt"],
      permisos: ["me"], ruta: "mejoras.html", accion: "Ir a Mejoras",
      pasos: [
        "En **Inicio**, entra a **Mejoras** y busca la idea en **Por hacer (ideas)**.",
        "Para corregirla, presiona **Editar**, cambia lo necesario y presiona **Guardar cambios**.",
        "Para planificarla, presiona **Al plan**. Revisa **Tarea**, **Área** y **Costo estimado (CLP)**, elige **Inicio** y **Fin**, y presiona **Agregar al plan**.",
        "Para valorizarla como proyecto, presiona **A proyecto**. Completa los costos, el estado y si va a la **Carpeta jefes**, y presiona **Guardar proyecto**."
      ],
      campos: [["Inicio y Fin", "Obligatorias. Definen el año del plan y la barra de la carta Gantt."], ["Costo estimado (CLP)", "Viene con el valor aproximado de la idea. Suma en «Plan anual»."], ["Carpeta jefes", "Sí si el proyecto se presenta a la gerencia. Suma en «Carpeta valorizada»."]],
      botones: ["Editar", "Al plan", "A proyecto", "Agregar al plan", "Guardar proyecto"],
      advertencias: ["La idea no se borra: queda en la lista y su «Pasa a» cambia a «Plan anual» o «Proyecto».", "Puedes pasar la misma idea más de una vez. Revisa el plan antes para no repetirla."],
      errores: [["El fin no puede ser anterior al inicio.", "Corrige una de las fechas."], ["No tienes permiso para hacer esto.", "Tu tipo de usuario necesita Mejoras."], SIN_CONEXION],
      resultado: "Aparece **Agregada al plan** o **Proyecto guardado**. La tarea aparece en **Plan anual** y en la carta Gantt.",
      relacionados: ["plan-anual", "proyectos", "registrar-idea"]
    },
    {
      id: "plan-anual", categoria: "mejoras", icono: "barras", titulo: "¿Cómo reviso y corrijo el plan anual?",
      descripcion: "Agrega tareas al plan del año y corrige sus fechas, costo o estado.",
      objetivo: "Mantén al día el plan anual de Mejoras, que también se ve en la carta Gantt.",
      palabras: ["plan", "anual", "año", "tarea", "costo", "estado", "editar", "agregar", "gantt", "mejoras"],
      permisos: ["me"], ruta: "mejoras.html", accion: "Ir a Mejoras",
      pasos: [
        "En **Mejoras**, baja hasta **Plan anual** y elige el año con los botones.",
        "Para sumar una tarea que no viene de una idea, presiona **+ Agregar al plan**.",
        "Para corregir una, presiona **Editar** en su fila. Puedes cambiar el nombre, el área, el costo, las fechas y el estado.",
        "Presiona **Guardar cambios**."
      ],
      campos: [["Estado", "Planificada, En curso, Por cerrar, Pendiente, Atrasada, Hecho o Cancelada."], ["Costo estimado (CLP)", "Suma en el total «Plan anual» y en Presupuesto, como comprometido."]],
      botones: ["+ Agregar al plan", "Editar", "Guardar cambios"],
      advertencias: ["Una tarea **Cancelada** sigue en esta tabla, pero sale de la carta Gantt y de los totales.", "Quien tenga Carta Gantt también puede marcar estas tareas en el **Cierre del día**."],
      errores: [["El fin no puede ser anterior al inicio.", "Corrige una de las fechas."], SIN_CONEXION],
      resultado: "Aparece **Plan actualizado** o **Agregada al plan**, y la carta Gantt muestra la tarea con sus datos nuevos.",
      relacionados: ["idea-al-plan", "leer-gantt", "presupuesto"]
    },
    {
      id: "proyectos", categoria: "mejoras", icono: "compra", titulo: "¿Cómo registro un proyecto valorizado?",
      descripcion: "Agrega o corrige proyectos con sus costos.",
      objetivo: "Lleva la lista de proyectos valorizados y lo que va a la carpeta de la gerencia.",
      palabras: ["proyecto", "valorizado", "carpeta", "jefes", "materiales", "mano de obra", "costo", "nuevo", "editar"],
      permisos: ["me"], ruta: "mejoras.html", accion: "Ir a Mejoras",
      pasos: [
        "En **Mejoras**, baja hasta **Proyectos valorizados**.",
        "Para uno nuevo, presiona **+ Nuevo proyecto**. Para corregir uno, presiona **Editar** en su fila.",
        "Completa **Proyecto**, **Materiales (CLP)**, **Mano de obra (CLP)**, **Estado**, **Carpeta jefes** y **Año**.",
        "Presiona **Guardar proyecto** o **Guardar cambios**."
      ],
      campos: [["Proyecto", "Obligatorio."], ["Materiales y Mano de obra", "El total es la suma de los dos."], ["Estado", "En carpeta, Futuro, Aprobado o Ejecutado."], ["Carpeta jefes", "Sí suma el total en «Carpeta valorizada»."]],
      botones: ["+ Nuevo proyecto", "Editar", "Guardar proyecto", "Guardar cambios"],
      advertencias: ["Los proyectos no se eliminan: si se descarta, cambia su estado o quítalo de la carpeta."],
      errores: [["Completa los campos marcados con *.", "Escribe el nombre del proyecto."], SIN_CONEXION],
      resultado: "Aparece **Proyecto guardado** o **Proyecto actualizado**, y el total de la carpeta se recalcula.",
      relacionados: ["idea-al-plan", "consultar-mejoras"]
    },
    {
      id: "presupuesto", categoria: "remodelaciones", icono: "compra", titulo: "¿Cómo registro el presupuesto del año?",
      descripcion: "Escribe el presupuesto de cada área y compáralo con lo gastado.",
      objetivo: "Compara el presupuesto de cada área con lo gastado o comprometido en el año.",
      palabras: ["presupuesto", "gastado", "saldo", "año", "monto", "plata", "dinero", "gasto"],
      permisos: ["re"], ruta: "presupuesto.html", accion: "Ir a Presupuesto",
      pasos: [
        "En **Remodelaciones**, presiona **Presupuesto**, en «Apoyo de obra».",
        "Elige el año con los botones.",
        "Presiona **Editar** en la fila del área, escribe el monto y presiona **Guardar presupuesto**.",
        "Revisa **Gastado o comprometido**, **Saldo** y **Usado**. Para llevarlo a Excel, presiona **Descargar Excel**."
      ],
      campos: [["Mantención general", "Suma el costo anotado en las visitas del año. Si una visita no tiene costo, no suma."], ["Mejoras", "Suma el costo estimado del plan anual: es lo comprometido, no lo pagado."], ["Remodelaciones", "Suma las compras de las obras con IVA, por fecha de compra. Las anuladas no suman."], ["Usado", "Verde bajo 80 %, sin color entre 80 y 100 %, y naranjo sobre 100 %."]],
      botones: ["Editar", "Guardar presupuesto", "Descargar Excel"],
      advertencias: ["El presupuesto se guarda por año y por área: cambiarlo no afecta los otros años."],
      errores: [["Sin definir", "Esa área todavía no tiene presupuesto ese año. Presiona Editar."], SIN_CONEXION],
      resultado: "Aparece **Presupuesto guardado** y la tabla muestra el saldo.",
      relacionados: ["obra-compras", "plan-anual", "informes"]
    },
    {
      id: "editar-insumo", categoria: "bodega", icono: "editar", titulo: "¿Cómo corrijo los datos de un insumo?",
      descripcion: "Cambia el nombre, el uso, la unidad o el mínimo.",
      objetivo: "Corrige los datos de un insumo sin tocar su stock.",
      palabras: ["insumo", "editar", "corregir", "mínimo", "nombre", "unidad", "bodega"],
      permisos: ["bodega"], ruta: "bodega-insumos.html", accion: "Ir a Bodega",
      pasos: [ENTRADA_BODEGA, "Busca el insumo y presiona **Editar** en su fila.", "Cambia **Nombre**, **Uso**, **Unidad** o **Mínimo**.", "Presiona **Guardar cambios**."],
      campos: [["Mínimo", "Con esta cantidad o menos, el insumo aparece **En mínimo**."]],
      botones: ["Editar", "Guardar cambios"],
      advertencias: ["Aquí no cambia el stock: para eso usa **Reponer** o **Corregir**."],
      errores: [["Ya existe un insumo con ese nombre.", "Usa otro nombre o revisa el que ya existe."], ["El mínimo no puede ser negativo.", "Escribe cero o un número mayor."], SIN_CONEXION],
      resultado: "Aparece **Insumo actualizado**.",
      relacionados: ["crear-insumo", "corregir-stock", "consultar-stock"]
    },
    {
      id: "informes", lectura: true, categoria: "inicio", icono: "barras", titulo: "¿Cómo saco un informe en Excel o PDF?",
      descripcion: "Descarga la información en Excel o imprímela.",
      objetivo: "Lleva la información del sistema a Excel o a papel, sin copiarla a mano.",
      palabras: ["informe", "reporte", "excel", "pdf", "imprimir", "descargar", "exportar", "planilla", "historial"],
      permisos: ["todos"], ruta: "informes.html", accion: "Ir a Informes", destacado: true,
      pasos: [
        "Presiona el menú **≡**, arriba a la derecha, y elige **Informes**.",
        "Si el informe usa fechas, elige **Desde** y **Hasta**.",
        "Presiona **Descargar Excel** para bajar el archivo.",
        "O presiona **Ver para imprimir**. En la ventana de impresión, elige la impresora o **Guardar como PDF**."
      ],
      campos: [["Historial de visitas", "Visitas entre las fechas, de los grupos que puedes ver."], ["Stock de bodega", "Cuánto queda y qué comprar."], ["Compras de obras", "Con neto, IVA y total."], ["Mejoras y Prevención", "Ideas, plan y proyectos; tareas, EPP y charlas."]],
      botones: ["Descargar Excel", "Ver para imprimir"],
      advertencias: ["Solo aparecen los informes de los módulos que puedes abrir.", "Las listas de equipos, predio y habitaciones, Mejoras y Presupuesto también tienen **Descargar Excel**: baja lo que se ve en pantalla."],
      errores: [["Revisa las fechas", "Elige Desde y Hasta, y que Hasta no sea anterior."], ["No se descargó", "Revisa la conexión y vuelve a presionar el botón."]],
      resultado: "Se descarga un archivo .xlsx con la fecha de hoy en el nombre, o se abre la ventana de impresión.",
      relacionados: ["buscar-equipo", "consultar-stock", "presupuesto"]
    }
  ];

  const PREGUNTAS = [
    { pregunta: "¿Por qué no veo un módulo o un tutorial?", permisos: ["todos"], respuesta: "Solo aparecen los de las pantallas que puede abrir tu tipo de usuario. Si necesitas otro acceso, pídeselo al administrador.", tutoriales: ["conocer-inicio", "permisos"] },
    { pregunta: "¿Pierdo lo que estoy escribiendo si abro la ayuda?", permisos: ["todos"], respuesta: "No. La ayuda se abre encima de la pantalla y tus datos siguen ahí. Si luego presionas un botón que te lleva a otra pantalla y hay cambios, el sistema te avisa. Recargar o salir por otros medios puede borrar lo que no guardaste.", tutoriales: ["conocer-inicio"] },
    { pregunta: "¿Cómo veo los videos?", permisos: ["todos"], respuesta: "Presiona el ícono redondo con una cámara que aparece en algunas instrucciones. Ahí también puedes ver los pasos o hacer el recorrido, si está disponible. Los videos no tienen sonido: muestran el cursor y las instrucciones escritas. Puedes pausarlos, volver atrás o verlos en pantalla completa. Los datos son de ejemplo y nada de lo que ves se guarda en tu cuenta.", tutoriales: ["conocer-inicio"] },
    { pregunta: "¿El tutorial guiado guarda datos por mí?", permisos: ["todos"], respuesta: "No. Solo te muestra dónde hacer cada paso. Tú completas los datos y decides si quieres guardar. Puedes salir con **Salir** o con la tecla Esc.", tutoriales: ["conocer-inicio"] },
    { pregunta: "¿Cuál es la diferencia entre «Por hacerse» y «Terminada»?", permisos: ["mg"], respuesta: "**Por hacerse** aparece en el calendario el día de la fecha. **Terminada** indica que el trabajo ya se hizo; si agregas una próxima visita, esa fecha aparece en el calendario.", tutoriales: ["crear-equipo", "crear-predio", "crear-habitacion", "consultar-calendario"] },
    { pregunta: "Guardé la visita, pero el stock no cambió. ¿Qué hago?", permisos: ["mg"], respuesta: "No guardes la visita otra vez, porque quedaría repetida. Alguien con acceso a Bodega debe contar el insumo y usar **Corregir**.", tutoriales: ["corregir-stock"] },
    { pregunta: "¿Puedo corregir una visita que ya guardé?", permisos: ["todos"], respuesta: "No hay una opción para editarla o eliminarla. **Modificar** solo cambia la ficha. No crees una visita repetida para corregir otra: consulta al administrador.", tutoriales: ["corregir-equipo", "corregir-predio", "corregir-habitacion"] },
    { pregunta: "¿Cuándo uso «Reponer» y cuándo «Corregir»?", permisos: ["bodega"], respuesta: "**Reponer** suma lo que llegó. **Corregir** deja el stock en el total que contaste.", tutoriales: ["reponer-stock", "corregir-stock"] },
    { pregunta: "¿Cómo escribo un monto?", permisos: ["todos"], respuesta: "Escribe los números y el sistema agregará los puntos de miles. No uses decimales: escribe **18000**, no **18000,00**." },
    { pregunta: "¿Qué significa «Tu tipo de usuario solo puede consultar»?", permisos: ["todos"], respuesta: "Tu tipo de usuario puede ver la información, pero no registrar, cambiar ni quitar datos. Si necesitas hacerlo, pídele al administrador que marque **Puede guardar** en Permisos.", tutoriales: ["permisos"] },
    { pregunta: "¿Cómo saco un Excel o un informe para imprimir?", permisos: ["todos"], respuesta: "Abre el menú **≡** y elige **Informes**. También hay un botón **Descargar Excel** en las listas, en Mejoras y en Presupuesto.", tutoriales: ["informes"] },
    { pregunta: "Olvidé mi contraseña. ¿Qué hago?", permisos: ["todos"], respuesta: "El sistema no tiene recuperación automática. Pídele al administrador que la cambie.", tutoriales: ["editar-usuario"] },
    { pregunta: "Cambié los permisos, pero la persona no ve el cambio. ¿Por qué?", permisos: ["admin"], respuesta: "Los permisos se cargan al entrar. La persona debe salir y volver a entrar.", tutoriales: ["permisos"] }
  ];

  /* Lo que el sistema no hace, o hace solo en parte. claves son nombres de SINONIMOS. */
  const LIMITES = [
    {
      claves: ["borrar"], permisos: ["todos"], titulo: "¿Qué se puede eliminar?",
      lineas: [
        { permisos: ["todos"], texto: "No hay una opción general para eliminar. Las visitas no se pueden eliminar desde el sistema." },
        { permisos: ["prevencion"], texto: "En **Archivo**, puedes quitar entregas, charlas y papeles. A un trabajador se le **desvincula**, sin borrar su historial." },
        { permisos: ["prevencion"], texto: "Una tarea de prevención no se elimina, pero puedes dejarla como **Cancelada**." },
        { permisos: ["re"], texto: "Una compra no se elimina, pero puedes **anularla**. No se puede revertir. Las obras y los hitos tampoco se eliminan." },
        { permisos: ["me"], texto: "Las ideas, las tareas del plan y los proyectos no se eliminan: cambia su estado (Descartada, Cancelada)." },
        { permisos: ["bodega"], texto: "Los insumos y los movimientos de stock no se pueden eliminar. El total se ajusta con **Corregir**." },
        { permisos: ["proveedores"], texto: "Los proveedores no se pueden eliminar." },
        { permisos: ["admin"], texto: "Puedes eliminar una cuenta si no es la tuya, no es la última de administrador y no tiene registros asociados. Los tipos de usuario no se eliminan." }
      ],
      tutoriales: ["trabajador-epp", "trabajador-charlas", "trabajador-papeles", "trabajador-baja", "estado-prevencion", "obra-compras", "corregir-stock", "eliminar-usuario"]
    },
    {
      claves: ["editar"], permisos: ["todos"], titulo: "¿Qué se puede modificar?",
      lineas: [
        { permisos: ["todos"], texto: "Depende de la pantalla. No hay una opción general para editar las visitas guardadas." },
        { permisos: ["equipos"], texto: "Puedes corregir las fichas de los equipos y agregar equipos nuevos con **+ Nuevo**." },
        { permisos: ["predio"], texto: "Puedes corregir las fichas del predio." },
        { permisos: ["habitaciones"], texto: "Puedes corregir las fichas de las habitaciones." },
        { permisos: ["reactivas"], texto: "En **Reactivas**, **Modificar** corrige la ficha, pero no sus visitas." },
        { permisos: ["prevencion"], texto: "Puedes corregir las tareas de prevención y algunos datos de los trabajadores." },
        { permisos: ["re"], texto: "En una obra, puedes cambiar la descripción y el estado. En una compra, solo el estado. Los hitos se corrigen con **Editar**, y el presupuesto, en **Presupuesto**." },
        { permisos: ["me"], texto: "Puedes editar ideas, tareas del plan anual y proyectos." },
        { permisos: ["bodega"], texto: "Puedes corregir el stock y, con **Editar**, el nombre, el uso, la unidad y el mínimo de un insumo." },
        { permisos: ["proveedores"], texto: "Puedes corregir los datos de un proveedor con **Editar**." },
        { permisos: ["admin"], texto: "Puedes editar usuarios, permisos y recuadros del inicio." },
        { permisos: ["gantt"], texto: "En el **Cierre del día**, cerrar una visita agrega otra al historial y no edita la original. En las capacitaciones y en las barras del plan, se guarda el cierre y cambia su estado. Si quedan pendientes, también cambia su fecha." }
      ],
      tutoriales: ["corregir-equipo", "corregir-predio", "corregir-habitacion", "corregir-prevencion", "idea-al-plan", "plan-anual", "obra-hitos", "editar-insumo", "editar-usuario"]
    }
  ];

  /* Cada grupo reúne palabras que significan lo mismo para el buscador. */
  const SINONIMOS = {
    crear: ["crear", "crea", "creo", "registrar", "registra", "anotar", "anota", "anoto", "agregar", "agrega", "agrego", "añadir", "ingresar", "ingreso", "generar", "genero", "nuevo", "nueva"],
    editar: ["editar", "edita", "edito", "modificar", "modifica", "modifico", "corregir", "corrige", "corrijo", "cambiar", "cambia", "cambio", "actualizar", "actualiza", "actualizo"],
    consultar: ["consultar", "consulta", "consulto", "ver", "veo", "buscar", "busca", "busco", "revisar", "revisa", "reviso", "encontrar", "encuentra", "mirar", "leer", "leo"],
    borrar: ["borrar", "borra", "borro", "eliminar", "elimina", "elimino", "quitar", "quita", "quito", "sacar", "suprimir"],
    informe: ["informe", "informes", "reporte", "reportes", "exportar", "imprimir", "descargar", "excel", "pdf", "planilla", "planillas", "estadística", "estadísticas"],
    mantencion: ["mantención", "mantenciones", "mantenimiento", "mantenimientos", "arreglo", "arreglos", "arreglar", "reparar", "reparación", "reparaciones"],
    habitacion: ["habitación", "habitaciones", "pieza", "piezas", "cuarto", "cuartos", "dormitorio", "recinto", "recintos"],
    bano: ["baño", "baños", "wc", "ducha", "lavamanos"],
    tele: ["televisor", "televisores", "tv", "tele", "televisión"],
    maquina: ["máquina", "máquinas", "caldera", "calderas"],
    refrigerador: ["refrigerador", "refrigeradores", "nevera", "heladera"],
    jardin: ["jardín", "jardinería", "jardines", "poda", "riego", "pasto"],
    stock: ["stock", "insumo", "insumos", "bodega", "bodegas", "inventario", "repuesto", "repuestos", "material", "materiales"],
    urgente: ["reactiva", "reactivas", "urgente", "urgencia", "emergencia", "emergencias", "avería", "falla", "roto", "rompió"],
    calendario: ["calendario", "agenda", "agendar", "programar", "programo"],
    gantt: ["gantt", "cronograma"],
    prevencion: ["prevención", "prevencionista", "riesgo", "riesgos"],
    trabajador: ["trabajador", "trabajadores", "empleado", "empleados", "personal"],
    epp: ["epp", "casco", "cascos", "guante", "guantes", "zapato", "zapatos", "uniforme"],
    papel: ["papel", "papeles", "documento", "documentos", "contrato", "adjuntar", "adjunto"],
    idea: ["idea", "ideas", "sugerencia", "sugerencias", "propuesta", "propuestas"],
    obra: ["obra", "obras", "remodelación", "remodelaciones", "renovación"],
    compra: ["compra", "compras", "comprar", "compro", "factura", "gasto", "gastos"],
    proveedor: ["proveedor", "proveedores", "empresa", "empresas", "contratista"],
    usuario: ["usuario", "usuarios", "cuenta", "cuentas"],
    clave: ["clave", "claves", "contraseña", "contraseñas", "password"],
    permiso: ["permiso", "permisos", "rol", "roles", "perfil", "perfiles"],
    cerrar: ["cerrar", "cierro", "cierre", "terminar", "termino", "finalizar", "finalizo"]
  };

  /* Estas acciones pesan menos que el tema: «crear idea» busca, sobre todo, «idea». */
  const VERBOS = ["crear", "editar", "consultar", "borrar"];

  const VACIAS = ["a", "al", "algo", "como", "con", "cuando", "dato", "datos", "de", "del", "desde", "donde", "el", "en", "es", "esta", "este", "hacer", "hago", "hay", "informacion", "la", "las", "lo", "los", "me", "mi", "necesito", "o", "para", "por", "puede", "puedo", "que", "quiero", "realizar", "realizo", "registro", "registros", "se", "si", "sistema", "su", "un", "una", "uno", "y"];

  window.AYUDA_DATOS = {
    categorias: CATEGORIAS,
    tutoriales: TUTORIALES,
    preguntas: PREGUNTAS,
    limites: LIMITES,
    sinonimos: SINONIMOS,
    verbos: VERBOS,
    vacias: VACIAS
  };
})();
