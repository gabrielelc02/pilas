/* Pilas · Traer datos desde el Excel de la app madre (Control de Pagos, Ingresos, Precios especiales y Gastos).
   Todo se lee dentro del teléfono: el archivo no se sube a ningún lado. */
(function (G) {
'use strict';

// ---------- Leer el .xlsx (es un zip con XML adentro) ----------
async function inflar(datos) {
  if (typeof DecompressionStream === 'undefined') throw new Error('NAVEGADOR');
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

async function abrirZip(buf, quiero) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), td = new TextDecoder();
  let fin = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('NO_XLSX');
  const n = dv.getUint16(fin + 10, true);
  let p = dv.getUint32(fin + 16, true);
  const out = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('NO_XLSX');
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true),
      ln = dv.getUint16(p + 28, true), lx = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true),
      off = dv.getUint32(p + 42, true), nombre = td.decode(u8.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + lx + lc;
    if (!quiero(nombre)) continue;
    const ini = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), crudo = u8.subarray(ini, ini + tam);
    if (metodo === 0) out[nombre] = crudo;
    else if (metodo === 8) out[nombre] = await inflar(crudo);
    else throw new Error('NO_XLSX');
  }
  return out;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const desc = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()]);
function textoDe(xml) {
  let s = '';
  xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (m, t) => { s += t; return m; });
  return desc(s);
}
const attr = (a, n) => { const m = a.match(new RegExp('\\b' + n + '="([^"]*)"')); return m ? m[1] : null; };
function colNum(ref) { let c = 0; for (const ch of ref.replace(/\d+/g, '')) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; }

function leerHoja(xml, comp) {
  const filas = [];
  xml.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (m, a, cuerpo) => {
    const ref = attr(a, 'r'); if (!ref || cuerpo === undefined) return m;
    const t = attr(a, 't'), v = (cuerpo.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
    let val = null;
    if (t === 's') val = v != null ? comp[+v] : null;
    else if (t === 'inlineStr') val = textoDe(cuerpo);
    else if (t === 'str') val = v != null ? desc(v) : null;
    else if (t === 'b') val = v === '1';
    else if (t === 'e') val = null;
    else if (v != null && v !== '') val = parseFloat(v);
    const f = parseInt(ref.replace(/[A-Z]+/g, ''), 10) - 1, c = colNum(ref);
    (filas[f] || (filas[f] = []))[c] = val;
    return m;
  });
  return filas;
}

async function leerLibro(buf) {
  const td = new TextDecoder();
  const z = await abrirZip(buf, n => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  if (!z['xl/workbook.xml']) throw new Error('NO_XLSX');
  const comp = [];
  if (z['xl/sharedStrings.xml']) td.decode(z['xl/sharedStrings.xml']).replace(/<si>([\s\S]*?)<\/si>|<si\/>/g, (m, x) => { comp.push(x ? textoDe(x) : ''); return m; });
  const rels = {};
  td.decode(z['xl/_rels/workbook.xml.rels'] || new Uint8Array()).replace(/<Relationship\b([^>]*)\/?>/g, (m, a) => { rels[attr(a, 'Id')] = attr(a, 'Target'); return m; });
  const hojas = {};
  td.decode(z['xl/workbook.xml']).replace(/<sheet\b([^>]*)\/?>/g, (m, a) => {
    const nombre = desc(attr(a, 'name') || ''), destino = rels[attr(a, 'r:id')] || '';
    const ruta = destino.startsWith('/') ? destino.slice(1) : 'xl/' + destino.replace(/^\.\//, '');
    if (z[ruta]) hojas[nombre] = leerHoja(td.decode(z[ruta]), comp);
    return m;
  });
  return hojas;
}

// ---------- Utilidades ----------
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const limpio = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const pad = n => (n < 10 ? '0' : '') + n;
const r2 = v => Math.round(v * 100) / 100;
const MESES = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11, jan: 0, apr: 3, aug: 7, dec: 11 };
function deSerie(n) { const d = new Date(Math.round((Math.floor(n) - 25569) * 86400000)); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; }
function fechaISO(v) {
  if (typeof v === 'number' && v > 1000) { const f = deSerie(v); return f.y + '-' + pad(f.m + 1) + '-' + pad(f.d); }
  const s = limpio(v); let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[1] + '-' + m[2] + '-' + m[3] : '';
}
function mesYM(v) {
  if (typeof v === 'number' && v > 1000) { const f = deSerie(v); return f.y + '-' + pad(f.m + 1); }
  const s = norm(v); if (!s) return '';
  let m = s.match(/([a-z]{3,})\.?\s*(?:de\s+)?(\d{4})/);
  if (m && MESES[m[1].slice(0, 3)] !== undefined) return m[2] + '-' + pad(MESES[m[1].slice(0, 3)] + 1);
  m = s.match(/^(\d{1,2})[/.-](\d{4})$/); if (m) return m[2] + '-' + pad(+m[1]);
  m = s.match(/^(\d{4})-(\d{2})/); if (m) return m[1] + '-' + m[2];
  const f = fechaISO(v); return f ? f.slice(0, 7) : '';
}
function monto(v) {
  if (typeof v === 'number') return r2(v);
  let s = String(v || '').replace(/\s/g, '').replace(/^bs\.?/i, '').replace(/[$€]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s); return isNaN(n) ? 0 : r2(n);
}
const hallarHoja = (hojas, ...nombres) => { const k = Object.keys(hojas).find(h => nombres.indexOf(norm(h)) >= 0); return k ? { nombre: k, filas: hojas[k] } : null; };
function encabezados(filas, requisito) {
  for (let r = 0; r < Math.min(filas.length, 15); r++) {
    const f = filas[r] || [], h = f.map(norm);
    if (h.indexOf(requisito) >= 0) {
      const col = (...pref) => { for (const p of pref) { const i = h.findIndex(x => x && x.startsWith(p)); if (i >= 0) return i; } return -1; };
      return { fila: r, col, h };
    }
  }
  return null;
}
const celda = (f, c) => (c >= 0 && f) ? f[c] : null;
const enLista = (v, lista) => { const n = norm(v); return lista.find(x => norm(x) === n) || null; };
const titulo = s => s.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());

// ---------- Del Excel de la app madre a los datos de Pilas ----------
function convertir(hojas, opt) {
  const METODOS = opt.metodos, CONCEPTOS = opt.conceptos, CAT = opt.categorias;
  const hCtrl = hallarHoja(hojas, 'control de pagos'), hIng = hallarHoja(hojas, 'ingresos');
  if (!hCtrl || !hIng) throw new Error('SIN_PESTANAS');
  const usadas = [hCtrl.nombre, hIng.nombre];

  // Alumnos
  const ec = encabezados(hCtrl.filas, 'alumno');
  if (!ec) throw new Error('SIN_PESTANAS');
  const cN = ec.col('alumno'), cT = ec.col('tarifa'), cA = ec.col('activo'), cTi = ec.col('tipo'), cAl = ec.col('alta'),
    cW = ec.col('whatsapp', 'telefono', 'celular'), cF = ec.col('familia');
  let anio = 0;
  for (let r = 0; r < ec.fila; r++) { const f = hCtrl.filas[r] || []; if (/^ano\b/.test(norm(f[0])) && typeof f[1] === 'number' && f[1] > 2000 && f[1] < 2100) anio = f[1]; }
  const titulo1 = limpio(((hCtrl.filas[0] || [])[0]) || '').split(/\s+[·|-]\s+/)[0];
  const alumnos = [], por = {}, repetidos = [];
  let notaFinal = '';
  for (let r = ec.fila + 1; r < hCtrl.filas.length; r++) {
    const f = hCtrl.filas[r] || [], nombre = limpio(celda(f, cN));
    if (!nombre) break;
    if (/^(deudores|total|grupo)\b|→/.test(norm(nombre))) break;
    if (por[norm(nombre)]) { repetidos.push(nombre); continue; }
    const a = {
      nombre, tarifa: monto(celda(f, cT)), activo: norm(celda(f, cA)) !== 'no',
      tipo: /^suelt/.test(norm(celda(f, cTi))) ? 'Suelta' : 'Mensual', alta: mesYM(celda(f, cAl)),
      whatsapp: (() => { const w = celda(f, cW); return w == null ? '' : (typeof w === 'number' ? String(Math.round(w)) : limpio(w)); })(),
      familia: limpio(celda(f, cF))
    };
    alumnos.push(a); por[norm(nombre)] = a;
  }
  for (let r = ec.fila + 1; r < hCtrl.filas.length; r++) { const t = limpio(((hCtrl.filas[r] || [])[0]) || ''); if (/^grupo\b/i.test(norm(t))) { notaFinal = titulo(t.split(/\s+[·|(]/)[0]); break; } }

  // Ingresos: pagos, "no vino" (Pausa) y prorrateos
  const ei = encabezados(hIng.filas, 'alumno');
  if (!ei) throw new Error('SIN_PESTANAS');
  const iF = ei.col('fecha'), iA = ei.col('alumno'), iC = ei.col('concepto'), iM = ei.col('metodo'), iMo = ei.col('monto (usd)', 'monto usd', 'monto ($', 'monto'),
    iMes = ei.col('mes'), iN = ei.col('nota'), iBs = ei.h.findIndex(x => /monto.*bs|bs$/.test(x)), iTa = ei.col('tasa');
  const tasaEuro = iTa >= 0 && /€|eur/.test(String((hIng.filas[ei.fila] || [])[iTa]));
  const filasIng = [];
  for (let r = ei.fila + 1; r < hIng.filas.length; r++) {
    const f = hIng.filas[r]; if (!f) continue;
    const alumno = limpio(celda(f, iA)), concepto = limpio(celda(f, iC)), mo = monto(celda(f, iMo));
    if (!alumno && !concepto && !mo) continue;
    const fecha = fechaISO(celda(f, iF)), ym = mesYM(celda(f, iMes)) || (fecha ? fecha.slice(0, 7) : '');
    filasIng.push({ fecha, ym, alumno, concepto, mo, metodo: limpio(celda(f, iM)), nota: limpio(celda(f, iN)), bs: monto(celda(f, iBs)), tasa: monto(celda(f, iTa)) });
  }
  if (!anio) {
    const c = {}; filasIng.forEach(x => { if (x.ym) c[x.ym.slice(0, 4)] = (c[x.ym.slice(0, 4)] || 0) + 1; });
    anio = +(Object.keys(c).sort((a, b) => c[b] - c[a])[0] || opt.anioHoy);
  }
  const Y = String(anio);
  const canon = n => (por[norm(n)] || {}).nombre || n;
  const ingresos = [], marcas = {}, precios = {}, huerfanos = {}, raros = {};
  let otrosAnios = 0, sinMonto = 0, pausas = 0, prorrateos = 0;
  filasIng.forEach(x => {
    if (!x.ym || x.ym.slice(0, 4) !== Y) { otrosAnios++; return; }
    const al = canon(x.alumno), k = al + '|' + x.ym, c = norm(x.concepto);
    if (c === 'pausa') { marcas[k] = 'Pausa'; pausas++; if (!(x.mo > 0)) return; }
    if (c === 'prorrateo') { if (marcas[k] !== 'Pausa') marcas[k] = 'Prorrateo'; prorrateos++; if (!(x.mo > 0)) return; }
    if (!(x.mo > 0)) { sinMonto++; return; }
    let concepto = c === 'prorrateo' ? 'Mensualidad' : enLista(x.concepto, CONCEPTOS), nota = x.nota;
    if (!concepto) { concepto = 'Otro ingreso'; if (x.concepto) { raros[x.concepto] = (raros[x.concepto] || 0) + 1; nota = x.concepto + (nota ? ' · ' + nota : ''); } }
    if (x.alumno && !por[norm(x.alumno)]) { const h = huerfanos[x.alumno] || (huerfanos[x.alumno] = { nombre: x.alumno, monto: 0, n: 0 }); h.monto = r2(h.monto + x.mo); h.n++; }
    ingresos.push({ fecha: x.fecha || x.ym + '-01', alumno: al, concepto, metodo: enLista(x.metodo, METODOS) || x.metodo, monto: x.mo, ym: x.ym,
      nota, bs: x.bs > 0 ? x.bs : '', tasa: x.bs > 0 && x.tasa > 0 ? x.tasa : '', por: 'Excel' });
  });
  ingresos.sort((a, b) => a.fecha.localeCompare(b.fecha));

  // Precios especiales
  const hPre = hallarHoja(hojas, 'precios especiales', 'precios_especiales');
  let nPrecios = 0;
  if (hPre) {
    usadas.push(hPre.nombre);
    const ep = encabezados(hPre.filas, 'alumno');
    if (ep) {
      const pA = ep.col('alumno'), pM = ep.col('mes'), pP = ep.col('precio'), pMo = ep.col('motivo');
      for (let r = ep.fila + 1; r < hPre.filas.length; r++) {
        const f = hPre.filas[r]; if (!f) continue;
        const al = limpio(celda(f, pA)), ym = mesYM(celda(f, pM)), pr = monto(celda(f, pP));
        if (!al || !ym || ym.slice(0, 4) !== Y || !(pr > 0)) continue;
        const k = canon(al) + '|' + ym;
        if (marcas[k] === 'Pausa') continue;
        precios[k] = { precio: pr, motivo: limpio(celda(f, pMo)) }; nPrecios++;
      }
    }
  }

  // Gastos
  const hGas = hallarHoja(hojas, 'gastos'), gastos = [];
  if (hGas) {
    usadas.push(hGas.nombre);
    const eg = encabezados(hGas.filas, 'fecha');
    if (eg) {
      const gF = eg.col('fecha'), gC = eg.col('categoria'), gD = eg.col('descripcion'), gM = eg.col('metodo'), gMo = eg.col('monto'), gN = eg.col('nota');
      for (let r = eg.fila + 1; r < hGas.filas.length; r++) {
        const f = hGas.filas[r]; if (!f) continue;
        const fecha = fechaISO(celda(f, gF)), mo = monto(celda(f, gMo));
        if (!fecha || !(mo > 0)) continue;
        if (fecha.slice(0, 4) !== Y) { otrosAnios++; continue; }
        const cat = limpio(celda(f, gC));
        gastos.push({ fecha, categoria: enLista(cat, CAT) || cat || 'Otro', descripcion: limpio(celda(f, gD)), metodo: enLista(celda(f, gM), METODOS) || limpio(celda(f, gM)), monto: mo, nota: limpio(celda(f, gN)) });
      }
      gastos.sort((a, b) => a.fecha.localeCompare(b.fecha));
    }
  }

  const activos = alumnos.filter(a => a.activo);
  const resumen = {
    anio, academia: titulo1 ? titulo(titulo1) : '',
    alumnos: alumnos.length, activos: activos.length,
    mensualidades: ingresos.filter(x => x.concepto === 'Mensualidad').length,
    otros: ingresos.filter(x => x.concepto !== 'Mensualidad').length,
    totalIngresos: r2(ingresos.reduce((s, x) => s + x.monto, 0)),
    pausas, prorrateos, precios: nPrecios, gastos: gastos.length, totalGastos: r2(gastos.reduce((s, x) => s + x.monto, 0)),
    sinWa: activos.filter(a => !a.whatsapp).length,
    sinAlta: activos.filter(a => !a.alta).map(a => a.nombre),
    sinTarifa: activos.filter(a => a.alta && !(a.tarifa > 0)).map(a => a.nombre),
    huerfanos: Object.values(huerfanos), repetidos, raros, otrosAnios, sinMonto,
    quedan: Object.keys(hojas).filter(h => usadas.indexOf(h) < 0).concat(notaFinal ? [notaFinal] : []),
    tasaEuro
  };
  return { anio, alumnos, ingresos, marcas, precios, gastos, resumen };
}

async function importarExcel(buf, opt) {
  let hojas;
  try { hojas = await leerLibro(buf); }
  catch (e) { throw new Error(e.message === 'NAVEGADOR' ? 'NAVEGADOR' : 'NO_XLSX'); }
  return convertir(hojas, opt);
}

G.PilasImportar = { importarExcel, leerLibro, convertir };
})(typeof window !== 'undefined' ? window : globalThis);
