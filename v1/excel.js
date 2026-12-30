/* Pilas · Descargar los datos de la academia en un Excel (.xlsx).
   Se arma dentro del teléfono: un .xlsx es un zip con XML adentro. Nada sale a otro servicio. */
(function (G) {
'use strict';
const te = new TextEncoder();

// ---------- Zip sin comprimir ----------
const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc(u) { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = TABLA[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(archivos) {
  const partes = [], indice = []; let pos = 0;
  archivos.forEach(([nombre, texto]) => {
    const n = te.encode(nombre), d = te.encode(texto), c = crc(d);
    const comun = v => { v.setUint16(0, 20, true); v.setUint16(2, 0x0800, true); v.setUint16(4, 0, true); v.setUint16(6, 0, true); v.setUint16(8, 0x21, true); v.setUint32(10, c, true); v.setUint32(14, d.length, true); v.setUint32(18, d.length, true); v.setUint16(22, n.length, true); };
    const l = new Uint8Array(30), lv = new DataView(l.buffer); lv.setUint32(0, 0x04034b50, true); comun(new DataView(l.buffer, 4));
    const i = new Uint8Array(46), iv = new DataView(i.buffer); iv.setUint32(0, 0x02014b50, true); iv.setUint16(4, 20, true); comun(new DataView(i.buffer, 6)); iv.setUint32(42, pos, true);
    partes.push(l, n, d); indice.push(i, n); pos += 30 + n.length + d.length;
  });
  const tam = indice.reduce((t, x) => t + x.length, 0), f = new Uint8Array(22), fv = new DataView(f.buffer);
  fv.setUint32(0, 0x06054b50, true); fv.setUint16(8, archivos.length, true); fv.setUint16(10, archivos.length, true); fv.setUint32(12, tam, true); fv.setUint32(16, pos, true);
  return new Blob([...partes, ...indice, f], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ---------- Hojas ----------
// Los textos van como texto: aunque empiecen con «=», Excel no los toma como fórmula
const esc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const letra = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
const dias = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 864e5) : null; };
const ESTILO = { t: 0, usd: 2, bs: 3, f: 4, m: 5 };
function celda(v, tipo, ref) {
  if (v === '' || v == null) return '';
  let n = null;
  if (tipo === 'f') n = dias(v); else if (tipo === 'm') n = dias(String(v).slice(0, 7) + '-01'); else if (tipo !== 't') n = isFinite(+v) ? +v : null;
  return n === null ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>` : `<c r="${ref}" s="${ESTILO[tipo]}"><v>${n}</v></c>`;
}
// hoja: {nombre, cols:[[título, tipo, ancho]], filas:[[...]]}
function hojaXml(h) {
  const fin = letra(h.cols.length - 1) + (h.filas.length + 1);
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' +
    h.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[2]}" customWidth="1"/>`).join('') + '</cols><sheetData><row r="1" ht="22" customHeight="1">' +
    h.cols.map((c, i) => `<c r="${letra(i)}1" s="1" t="inlineStr"><is><t>${esc(c[0])}</t></is></c>`).join('') + '</row>' +
    h.filas.map((f, r) => `<row r="${r + 2}">` + f.map((v, i) => celda(v, h.cols[i][1], letra(i) + (r + 2))).join('') + '</row>').join('') +
    `</sheetData><autoFilter ref="A1:${fin}"/></worksheet>`;
}
const ESTILOS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="&quot;Bs &quot;#,##0.00"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/><numFmt numFmtId="167" formatCode="mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F1B3D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  [164, 165, 166, 167].map(n => `<xf numFmtId="${n}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
function crear(hojas) {
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/', M = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  return zip([
    ['[Content_Types].xml', cab + `<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}styles+xml"/>` + hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${M}worksheet+xml"/>`).join('') + '</Types>'],
    ['_rels/.rels', cab + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', cab + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>` + hojas.map((h, i) => `<sheet name="${esc(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', cab + `<Relationships xmlns="${P}relationships">` + hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${hojas.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', ESTILOS],
    ...hojas.map((h, i) => [`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h)])
  ]);
}
G.PilasExcel = { crear };
})(window);
