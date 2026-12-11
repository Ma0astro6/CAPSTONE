/* Genera un archivo Excel (.xlsx) en el navegador, sin bibliotecas externas.
   Uso: descargarExcel("Nombre", [{ nombre: "Hoja", columnas: ["A", "B"], filas: [[1, "x"]] }])
   Los números se guardan como números; todo lo demás, como texto. */
(function () {
  const enc = new TextEncoder();

  function xml(val) {
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  }

  function columna(n) {
    let s = "";
    for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    return s;
  }

  function celda(valor, ref, estilo) {
    const s = estilo ? ' s="' + estilo + '"' : "";
    if (typeof valor === "number" && Number.isFinite(valor)) return '<c r="' + ref + '"' + s + "><v>" + valor + "</v></c>";
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + xml(valor) + "</t></is></c>";
  }

  function hojaXml(h) {
    const filas = [h.columnas].concat(h.filas || []);
    const anchos = h.columnas.map((c, i) => Math.min(60, Math.max(10, ...filas.map((f) => String(f[i] == null ? "" : f[i]).length + 2))));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      "<cols>" + anchos.map((a, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + a + '" customWidth="1"/>').join("") + "</cols>" +
      "<sheetData>" + filas.map((f, r) =>
        '<row r="' + (r + 1) + '">' + h.columnas.map((c, i) => celda(f[i], columna(i) + (r + 1), r === 0 ? 1 : 0)).join("") + "</row>"
      ).join("") + "</sheetData>" +
      (h.filas && h.filas.length ? '<autoFilter ref="A1:' + columna(h.columnas.length - 1) + (h.filas.length + 1) + '"/>' : "") +
      "</worksheet>";
  }

  function nombreHoja(nombre, usados) {
    let base = String(nombre || "Hoja").replace(/[\[\]:*?\/\\]/g, " ").trim().slice(0, 31) || "Hoja";
    let n = base;
    for (let i = 2; usados.has(n.toLowerCase()); i += 1) n = base.slice(0, 28) + " " + i;
    usados.add(n.toLowerCase());
    return n;
  }

  function archivos(hojas) {
    const usados = new Set();
    const nombres = hojas.map((h) => nombreHoja(h.nombre, usados));
    const f = {
      "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        hojas.map((h, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") +
        "</Types>",
      "_rels/.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      "xl/workbook.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        nombres.map((n, i) => '<sheet name="' + xml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>",
      "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        hojas.map((h, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") +
        '<Relationship Id="rId' + (hojas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      "xl/styles.xml": '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF143028"/><bgColor indexed="64"/></patternFill></fill></fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
        "</styleSheet>"
    };
    hojas.forEach((h, i) => { f["xl/worksheets/sheet" + (i + 1) + ".xml"] = hojaXml(h); });
    return f;
  }

  const TABLA = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(b) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < b.length; i += 1) c = TABLA[(c ^ b[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* ZIP sin compresión: suficiente para Excel y sin bibliotecas. */
  function zip(f) {
    const partes = [];
    const central = [];
    let pos = 0;
    Object.keys(f).forEach((nombre) => {
      const n = enc.encode(nombre);
      const datos = enc.encode(f[nombre]);
      const crc = crc32(datos);
      const cab = new DataView(new ArrayBuffer(30));
      cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true);
      cab.setUint32(14, crc, true); cab.setUint32(18, datos.length, true); cab.setUint32(22, datos.length, true);
      cab.setUint16(26, n.length, true);
      partes.push(new Uint8Array(cab.buffer), n, datos);
      const cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
      cen.setUint32(16, crc, true); cen.setUint32(20, datos.length, true); cen.setUint32(24, datos.length, true);
      cen.setUint16(28, n.length, true); cen.setUint32(42, pos, true);
      central.push(new Uint8Array(cen.buffer), n);
      pos += 30 + n.length + datos.length;
    });
    const tam = central.reduce((a, b) => a + b.length, 0);
    const fin = new DataView(new ArrayBuffer(22));
    const cuantos = Object.keys(f).length;
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, cuantos, true); fin.setUint16(10, cuantos, true);
    fin.setUint32(12, tam, true); fin.setUint32(16, pos, true);
    return new Blob(partes.concat(central, [new Uint8Array(fin.buffer)]),
      { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  function crearExcel(hojas) {
    const validas = (hojas || []).filter((h) => h && Array.isArray(h.columnas) && h.columnas.length);
    if (!validas.length) throw new Error("No hay datos para el Excel.");
    return zip(archivos(validas));
  }

  function descargarExcel(nombre, hojas) {
    const blob = crearExcel(hojas);
    const hoy = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const limpio = String(nombre || "informe").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "informe";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = limpio + "_" + hoy.getFullYear() + "-" + pad(hoy.getMonth() + 1) + "-" + pad(hoy.getDate()) + ".xlsx";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  window.crearExcel = crearExcel;
  window.descargarExcelAhora = descargarExcel;
})();
