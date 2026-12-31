/* Pilas · Entender una lista de alumnos: un archivo de Excel o CSV, o un texto pegado de una nota o WhatsApp.
   Todo se lee en el teléfono: no guarda nada ni lo manda a ningún lado. La app muestra el resultado para revisarlo antes de agregar. */
(function (G) {
'use strict';
const sin = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const LETRA = /[a-záéíóúüñ]/i;
// Celular venezolano escrito de cualquier forma (también sin el 0, como lo deja Excel) o número con + de otro país
const CEL = /(^|\D)(?:(?:\+|00)?58[\s.\-]*)?\(?0?(4(?:12|14|16|22|24|26))\)?[\s.\-\/]*(\d{3})[\s.\-]*(\d{2})[\s.\-]*(\d{2})(?!\d)/;
const FUERA = /(^|\s)(\+\d[\d\s().\-]{7,}\d)(?!\d)/;
// Encabezados de una tabla
const COL = [
  ['estado', /^(activ|estado|estatus|status)/],  ['apellido', /^apellidos?\b/], ['nombre', /nombre|alumn|atleta|jugador|estudiante|participante|representado/],
  ['familia', /^familia/], ['tel', /tel[e]?f|whats|celular|movil|contacto/], ['bs', /\bbs\b|bolivar/],
  ['monto', /mensualidad|monto|tarifa|precio|cuota|pago|valor|usd|\$/], ['otro', /represent|mama|papa|madre|padre|cedula|edad|fecha|nacim|correo|mail|direcc|horario|grupo|categ|nivel|observ|nota|^n[°ºo.]*$|^#$/]];
const TITULO = /^(lista(do)?|total(es)?|alumnos?|nombres?|apellidos?|atletas?|jugadores|grupo|categoria|horarios?|turno|cancha|mensualidad(es)?|pagos?|pendientes?|deudores|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|buen[oa]s|hola|fechas?|descripcion|concepto|telefonos?|observacion(es)?|notas?)\b/;

function numero(t) {
  let s = String(t).replace(/[^\d.,]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\.(?=\d{3})/g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return isFinite(n) ? n : 0;
}
// Saca el teléfono de un texto y devuelve lo que queda
function sacarTel(t) {
  let m = CEL.exec(t);
  if (m) return ['0' + m[2] + m[3] + m[4] + m[5], t.slice(0, m.index) + m[1] + ' | ' + t.slice(m.index + m[0].length)];
  m = FUERA.exec(t);
  if (m) { // un número corto al final es el monto, no parte del teléfono
    const cola = m[2].replace(/\D/g, '').length > 12 ? (/\s\d{1,4}$/.exec(m[2]) || [''])[0] : '', tel = m[2].slice(0, m[2].length - cola.length);
    return ['+' + tel.replace(/\D/g, ''), t.slice(0, m.index) + ' | ' + cola + ' ' + t.slice(m.index + m[0].length)];
  }
  return ['', t];
}
// Lo que trae números pero no es un monto: fechas, horas, edades, cédulas, categorías y montos en bolívares
const limpiar = t => t
  .replace(/\b02\d{2}[\s.\-]*\d{3}[\s.\-]*\d{2}[\s.\-]*\d{2}\b/g, ' | ').replace(/\S+@\S+\.\S+/g, ' ').replace(/\([^)]*\)/g, ' ')
  .replace(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g, ' ').replace(/\b\d{1,2}:\d{2}(\s*[ap]\.?\s*m\.?)?/gi, ' ')
  .replace(/\b\d{1,2}\s*años?(?![a-záéíóúñ])/gi, ' ')
  .replace(/\bbs\.?\s*[\d.,]+|[\d.,]*\d\s*(bs|bol[ií]vares)\b\.?/gi, ' ')
  .replace(/\b(sub|u|cat|categor[ií]a|nivel|grupo|cancha|turno)[\s.\-]*\d+\b/gi, ' ')
  .replace(/\b(v|e|c\.?i\.?)[\s.\-:]*\d{1,2}\.?\d{3}\.?\d{3}\b/gi, ' ').replace(/\d[.,]\d+E\+?\d+/gi, ' ')
  .replace(/(^|[^\d.,])\d{1,2}\.\d{3}\.\d{3}(?![\d.,])/g, '$1 ').replace(/\d{7,}/g, ' ');
const MENOR = /^(de|del|la|las|los|y|da|di|dos)$/;
function nombre(t) {
  let s = String(t || '').replace(/[^A-Za-zÀ-ÖØ-öø-ÿ'’.\- ]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.\-'’]+|[\s\-'’]+$/g, '').replace(/^(alumn[oa]|atleta|nombre)\s+(?=\S)/i, '').trim();
  if ((s.length > 3 && s === s.toUpperCase()) || s === s.toLowerCase()) s = s.toLowerCase().split(' ').map((p, i) => i && MENOR.test(p) ? p : p.replace(/(^|[-'’])(\S)/g, (m, a, b) => a + b.toUpperCase())).join(' ');
  return s.slice(0, 60).trim();
}
const partes = t => t.replace(/(\d),(\d)/g, '$1\u0001$2').split(/[,;|\t]+|\s[-–—]+\s|\s[-–—]+$|:\s|\s\/\s/).map(p => p.replace(/\u0001/g, ',').trim()).filter(Boolean);

// Una línea escrita a mano: "1. Sofía Martínez - 60$ - 0414 123 4567"
function linea(cruda, volteado) {
  let t = cruda.replace(/^\s*\[[^\]]*\d:\d{2}[^\]]*\]\s*[^:]{1,40}:\s*/, '').replace(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}[^-]{0,12}-\s*[^:]{1,40}:\s*/, '');
  let tel; [tel, t] = sacarTel(t);
  t = limpiar(t.replace(/^\s*\d{1,3}\s*(?:[.)\-°º]+(?!\d)|\t)\s*/, '').replace(/^\s*\d{1,3}\s+(?=[A-Za-zÀ-ÿ])/, ''));
  let monto = 0;
  const usd = /(?:\$|\busd\b|\bref\.?)\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(?:\$|usd\b|d[oó]lares\b|ref\b)/i.exec(t);
  if (usd) { monto = numero(usd[1] || usd[2]); t = t.replace(usd[0], ' | '); }
  let ps = partes(t);
  if (!monto) for (let i = ps.length - 1; i >= 0; i--) if (/^\d[\d.,]*$/.test(ps[i])) { monto = numero(ps[i]); break; }
  if (!monto) { const i = ps.findIndex(p => LETRA.test(p)), m = i < 0 ? null : /^(.*[^\d\s])\s+(\d[\d.,]*)$/.exec(ps[i]); if (m) { monto = numero(m[2]); ps[i] = m[1]; } }
  const pal = ps.filter(p => LETRA.test(p)).map(nombre).filter(Boolean);
  return { nombre: volteado && pal.length > 1 ? pal[1] + ' ' + pal[0] : pal[0] || '', monto, tel, familia: '' };
}

// Una tabla copiada de Excel o Google Sheets: viene separada por tabuladores
function tabla(filas) {
  const cel = filas.map(f => f.split('\t').map(c => c.trim().replace(/^"(.*)"$/, '$1').trim())), n = Math.max(...cel.map(f => f.length));
  let rol = null, desde = 0, con = false;
  for (let i = 0; i < Math.min(8, cel.length); i++) {
    const r = cel[i].map(c => { if (!c || /\d{2}/.test(c)) return ''; const x = COL.find(([, re]) => re.test(sin(c))); return x ? x[0] : ''; });
    if (r.some(x => x === 'nombre' || x === 'apellido') && cel[i].filter(Boolean).length > 1) { rol = r; desde = i + 1; con = true; break; }
  }
  const datos = cel.slice(desde), col = k => datos.map(f => f[k] || '').filter(Boolean);
  if (!rol) {
    rol = Array(n).fill(''); let mejorN = 0, mejorM = 0;
    for (let k = 0; k < n; k++) {
      const c = col(k), v = c.map(x => sacarTel(x)[0] ? 't' : LETRA.test(x.replace(/bs|usd|ref/gi, '')) && !/\d/.test(x) ? 'l' : /^[^\da-z]*(usd|ref)?[^\da-z]*\d[\d.,]*\s*(\$|usd|ref)?$/i.test(x) ? 'n' : ''), cu = x => v.filter(y => y === x).length;
      if (cu('t') > c.length / 2) { if (rol.indexOf('tel') < 0) rol[k] = 'tel'; continue; }
      if (cu('l') > c.length / 2) { const lar = c.reduce((s, x) => s + x.split(/\s+/).length, 0) / c.length * new Set(c.map(sin)).size; if (lar > mejorN * 1.3) { rol = rol.map(x => x === 'nombre' ? '' : x); rol[k] = 'nombre'; mejorN = lar; } continue; }
      if (cu('n') > c.length / 2) { const nums = c.map(numero), orden = nums.length > 1 && nums.every((x, i) => !i || x === nums[i - 1] + 1), p = orden ? 0 : (c.some(x => /\$|usd|ref/i.test(x)) ? 1e6 : 0) + Math.max(...nums.filter(x => x <= 10000), 0); if (p > mejorM) { rol = rol.map(x => x === 'monto' ? '' : x); rol[k] = 'monto'; mejorM = p; } }
    }
    if (rol.indexOf('nombre') < 0) return null;
  }
  const uno = x => rol.indexOf(x), kN = uno('nombre'), kA = uno('apellido'), kM = uno('monto'), kT = uno('tel'), kF = uno('familia'), kE = uno('estado');
  const sale = datos.map((f, i) => {
    const v = k => k < 0 ? '' : f[k] || '', base = kN < 0 ? '' : v(kN);
    const crudo = kN >= 0 && kA < 0 && /^[^,\d]+,[^,\d]+$/.test(base) ? base.split(',').reverse().join(' ') : base;
    const nom = nombre((crudo + ' ' + v(kA)).replace(/\([^)]*\)/g, ' '));
    const m = v(kM), tel = kT >= 0 ? sacarTel(v(kT))[0] : f.map(c => sacarTel(c)[0]).find(Boolean) || '';
    return { nombre: nom, monto: /\bbs/i.test(m) ? 0 : numero(m), tel, familia: nombre(v(kF)).replace(/^familia\s+/i, ''), baja: /^(no|false|inactiv|retirad|baja)/.test(sin(v(kE))), cruda: filas[desde + i].replace(/\t+/g, ' ').trim() };
  });
  sale.conTitulos = con; return sale;
}

// Devuelve {alumnos:[{nombre,monto,tel,familia,baja}], fuera:[líneas que no parecen un alumno]}
function leer(texto) {
  let ls = String(texto || '').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\u00a0|\u202f/g, ' ').split('\n').map(l => l.replace(/[*_~]/g, '').replace(/\s+$/, '')).filter(l => l.trim());
  let filas = null;
  if (ls.filter(l => l.trim().indexOf('\t') > 0).length > ls.length / 2) filas = tabla(ls);
  if (!filas) {
    // "Ana Pérez, Luis Gil, Eva Ruiz" en una sola línea son varios; "Pérez, Ana" en todas es apellido y nombre
    if (ls.length === 1 && !/\d/.test(ls[0]) && ls[0].split(/[,;]/).length > 1) ls = ls[0].split(/[,;]|\s+y\s+(?=\S+\s+\S+$)/);
    const conComa = ls.filter(l => /^[^\d,]*[a-záéíóúñ]\s*,\s*[a-záéíóúñ][^,]*/i.test(l)).length;
    filas = ls.map(l => Object.assign(linea(l, conComa > 1 && conComa >= ls.length * 0.8), { cruda: l.trim() }));
  }
  const alumnos = [], fuera = [];
  filas.forEach(f => {
    const ant = alumnos[alumnos.length - 1];
    if (!f.nombre) { // el teléfono o el monto puede venir en la línea de abajo
      if (ant && f.tel && !ant.tel) { ant.tel = f.tel; if (!ant.monto && f.monto) ant.monto = f.monto; }
      else if (ant && f.monto && !ant.monto && !f.tel) ant.monto = f.monto;
      else if (f.cruda) fuera.push(f.cruda);
      return;
    }
    if (TITULO.test(sin(f.nombre)) || f.nombre.split(' ').length > 7) { fuera.push(f.cruda); return; }
    alumnos.push({ nombre: f.nombre, monto: Math.round(f.monto * 100) / 100, tel: f.tel, familia: f.familia, baja: !!f.baja });
  });
  return { alumnos, fuera, conTitulos: !!filas.conTitulos };
}

// ---------- Archivos ----------
const plano = v => v == null || v === false && 'no' || v === true && 'si' || (typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v).replace(/\s+/g, ' ').trim());
const aTexto = filas => Array.from(filas, f => Array.from(f || [], v => v == null ? '' : plano(v)).join('\t')).filter(l => l.trim()).join('\n');
function csv(t) {
  const uno = t.slice(0, 4000), cu = c => uno.split(c).length, sep = [';', '\t', ','].reduce((a, b) => cu(b) > cu(a) ? b : a), filas = [[]]; let c = '', com = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (com) { if (x === '"' && t[i + 1] === '"') { c += x; i++; } else if (x === '"') com = false; else c += x; }
    else if (x === '"' && !c) com = true;
    else if (x === sep) { filas[filas.length - 1].push(c); c = ''; }
    else if (x === '\n') { filas[filas.length - 1].push(c.replace(/\r$/, '')); c = ''; filas.push([]); }
    else c += x;
  }
  filas[filas.length - 1].push(c); return filas;
}
// Devuelve las pestañas con alumnos: [{nombre, alumnos, fuera}]. Errores: VIEJO (.xls o con clave), NO_XLSX, NAVEGADOR, GRANDE
async function leerArchivo(buf, libro) {
  const u = new Uint8Array(buf); if (u.length > 15e6) throw new Error('GRANDE');
  let hojas;
  if (u[0] === 0xD0 && u[1] === 0xCF) throw new Error('VIEJO');
  if (u[0] === 0x50 && u[1] === 0x4B) hojas = await libro(buf);
  else {
    if (u.subarray(0, 2000).indexOf(0) >= 0 || (u[0] === 0x25 && u[1] === 0x50)) throw new Error('NO_XLSX'); // foto o PDF
    let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { t = new TextDecoder('windows-1252').decode(u); }
    hojas = { Lista: csv(t.replace(/^\ufeff/, '')) };
  }
  const l = Object.keys(hojas).map(n => Object.assign({ nombre: n }, leer(aTexto(hojas[n])))).filter(h => h.alumnos.length);
  return l.some(h => h.conTitulos) ? l.filter(h => h.conTitulos) : l; // con una columna «Nombre» en alguna, las demás son gastos o notas
}
G.PilasLista = { leer, leerArchivo };
})(typeof window === 'undefined' ? globalThis : window);
