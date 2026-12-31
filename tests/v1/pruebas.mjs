// Pruebas automáticas de Pilas v1 contra el servidor de pruebas (pilas-pruebas en Supabase).
// Abre la app en Chrome con tres cuentas de prueba (dueño, ayudante e intruso), toca los botones
// como lo haría una persona y revisa que lo que queda en el servidor y en cada teléfono sea lo mismo.
//
// Uso:  PILAS_PRUEBA_CLAVE=... node tests/v1/pruebas.mjs [nombre-de-prueba ...]
// La clave de las cuentas de prueba NO va en el repositorio.
// Solo toca la academia "Pruebas automáticas": nunca academias reales.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CLAVE = process.env.PILAS_PRUEBA_CLAVE;
if (!CLAVE) { console.error('Falta PILAS_PRUEBA_CLAVE'); process.exit(2); }
const DUENO = 'prueba-dueno@pilas.test', AYUDANTE = 'prueba-ayudante@pilas.test', INTRUSO = 'prueba-intruso@pilas.test';
const ACADEMIA = process.env.PILAS_ACADEMIA || 'Pruebas automáticas'; // otra academia: para no chocar con una corrida en marcha
const SB_URL = 'https://tuezazruhcixtoopdlve.supabase.co', SB_KEY = 'sb_publishable_tpEmdp1imYdUz_2goMnFyw_Wkj3U7-f';
const MONOS = +(process.env.PILAS_MONOS || 500);
const SOLO = process.argv.slice(2);

// ---------- Servidor local de la página ----------
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css' };
function servir() {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/pilas\//, '/');
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(RAIZ, path.normalize(p));
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => ok(s));
  });
}

// ---------- Ayudas ----------
const esperar = ms => new Promise(r => setTimeout(r, ms));
const resultados = [];
let actual = null;
function revisar(cond, que, detalle) {
  resultados.push({ prueba: actual, ok: !!cond, que, detalle: cond ? '' : detalle });
  console.log((cond ? '  ✓ ' : '  ✗ ') + que + (cond || detalle === undefined ? '' : '  → ' + JSON.stringify(detalle).slice(0, 400)));
}
async function hasta(fn, ms = 20000, cada = 300) {
  const fin = Date.now() + ms; let v;
  while (Date.now() < fin) { try { v = await fn(); if (v) return v; } catch (e) { } await esperar(cada); }
  return v;
}

let browser, base, proxy;
const clientes = [];
async function nuevoContexto() {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 400, height: 820 }, serviceWorkers: 'allow' });
  // Sin salidas a WhatsApp ni a otras páginas: solo la app, el servidor y la tasa BCV
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1' || u.hostname.endsWith('supabase.co') || u.hostname === 've.dolarapi.com') return r.continue();
    return r.abort();
  });
  return ctx;
}
// Un "teléfono": abre la app, entra con la cuenta de prueba y elige la academia de pruebas
async function telefono(email, nombre) {
  const ctx = await nuevoContexto();
  const page = await ctx.newPage();
  const t = { ctx, page, email, nombre, errores: [] };
  page.on('pageerror', e => t.errores.push(String(e && e.message || e)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  page.on('popup', p => p.close().catch(() => { }));
  await page.goto(base + '/v1/');
  await page.waitForFunction(() => typeof sb !== 'undefined');
  const r = await page.evaluate(async ([email, clave, acad]) => {
    const { error } = await sb.auth.signInWithPassword({ email, password: clave });
    if (error) return { error: error.message };
    const { data, error: e2 } = await sb.rpc('entrar');
    if (e2) return { error: e2.message };
    return { academias: data };
  }, [email, CLAVE, ACADEMIA]);
  if (r.error) throw new Error(email + ': ' + r.error);
  t.academias = r.academias;
  clientes.push(t);
  return t;
}
async function entrarAcademia(t) {
  const a = t.academias.find(x => x.nombre === ACADEMIA);
  if (!a) throw new Error(t.email + ' no está en ' + ACADEMIA);
  await Promise.all([t.page.waitForNavigation(), t.page.evaluate(a => usarAcademia(a), a)]);
  await t.page.waitForFunction(() => typeof conectado === 'function' && conectado(), null, { timeout: 30000 });
  await sincronizar(t);
}
// Sube y trae hasta que no quede nada pendiente
async function sincronizar(t, ms = 25000) {
  return hasta(async () => {
    const e = await t.page.evaluate(async () => {
      if (document.querySelector('.sheet.on')) cerrar();
      if (tab === 'reg') ir('ini');
      if (!shCorriendo) await shSync(true);
      return { listo: !shCorriendo && conectado() && shEst.pend === 0 && !shEst.error, err: shEst.error };
    });
    return e.listo;
  }, ms, 500);
}
async function estado(t) { return t.page.evaluate(() => ({ pend: shEst.pend, error: shEst.error, conectado: conectado() })); }
// Foto ordenada de lo que tiene un teléfono (sin ids locales)
async function foto(t) {
  return t.page.evaluate(() => {
    const ord = (a, k) => a.slice().sort((x, y) => String(x[k]).localeCompare(String(y[k])));
    const o = k => Object.keys(k).sort().map(x => [x, k[x]]);
    return JSON.stringify({
      alumnos: ord(S.alumnos.map(a => ({ sid: a.sid, nombre: a.nombre, tarifa: +a.tarifa, activo: a.activo !== false, tipo: a.tipo, alta: a.alta || '', whatsapp: a.whatsapp || '', familia: a.familia || '' })), 'sid'),
      ingresos: ord(S.ingresos.map(r => ({ sid: r.sid, fecha: r.fecha, alumno: r.alumno, concepto: r.concepto, metodo: r.metodo || '', monto: +r.monto, ym: r.ym || '' })), 'sid'),
      gastos: ord(S.gastos.map(g => ({ sid: g.sid, fecha: g.fecha, categoria: g.categoria, monto: +g.monto, descripcion: g.descripcion || '' })), 'sid'),
      marcas: o(S.marcas), precios: o(S.precios).map(([k, v]) => [k, +v.precio, v.motivo || '']),
      ajustes: (() => { const a = Object.assign({}, S.ajustes); delete a.usuario; return Object.keys(a).sort().map(k => [k, a[k]]); })()
    });
  });
}
// Lo que dice el servidor, leído directo de las tablas con la cuenta del dueño
async function servidor(t) {
  return t.page.evaluate(async () => {
    const A = nbAcad.id, q = async tb => { const { data, error } = await sb.from(tb).select('*').eq('academia_id', A); if (error) throw error; return data; };
    const [al, pa, ga, ma, pr] = await Promise.all(['alumnos', 'pagos', 'gastos', 'marcas', 'precios_especiales'].map(q));
    return { alumnos: al, pagos: pa, gastos: ga, marcas: ma, precios: pr };
  });
}
// Teléfono nuevo de la misma persona: sirve para ver lo que hay en el servidor con los ojos de la app
async function fotoFresca(email) {
  const t = await telefono(email);
  await entrarAcademia(t);
  const f = await foto(t);
  await cerrarTel(t);
  return f;
}
async function cerrarTel(t) { revisarErrores(t); await t.ctx.close().catch(() => { }); clientes.splice(clientes.indexOf(t), 1); }
function revisarErrores(t) { if (t.errores.length) revisar(false, 'sin errores de la página en ' + t.email, t.errores.slice(0, 5)); t.errores = []; }
async function toca(t, sel) { const el = t.page.locator(sel).filter({ visible: true }).first(); await el.click({ timeout: 8000 }); }
async function vaciarTodo(t) {
  await t.page.evaluate(() => { const aj = S.ajustes, b = base(); b.ajustes = aj; b.anio = ANIO; b.acad = nbAcad.id; S = b; permitirMasivo(); guardar(); refrescar(); });
  return sincronizar(t);
}
// Carga rápida de datos (no por la interfaz)
async function sembrar(t, nAl, nPa, extra = {}) {
  await t.page.evaluate(([nAl, nPa, extra]) => {
    const ym = m => ANIO + '-' + String(m + 1).padStart(2, '0');
    for (let i = 0; i < nAl; i++) S.alumnos.push({ nombre: (extra.prefijo || 'Alumno') + ' ' + i, tarifa: 40 + (i % 5) * 10, activo: i % 13 !== 0, tipo: 'Mensual', alta: ym(i % (MES_HOY + 1)), whatsapp: i % 3 ? '0414' + String(1000000 + i) : '', familia: i % 4 === 0 ? 'Familia ' + (i % 20) : '' });
    for (let j = 0; j < nPa; j++) { const a = S.alumnos[j % S.alumnos.length], m = j % (MES_HOY + 1); S.ingresos.push({ id: ++S.seq, fecha: ym(m) + '-' + String(1 + j % 27).padStart(2, '0'), alumno: a.nombre, concepto: j % 9 === 0 ? 'Clase particular' : 'Mensualidad', metodo: ['Zelle', 'Efectivo USD', 'Pago móvil'][j % 3], monto: a.tarifa, ym: ym(m), nota: '', bs: '', tasa: '', por: 'Prueba' }); }
    if (extra.marcas) S.alumnos.slice(0, extra.marcas).forEach((a, i) => S.marcas[a.nombre + '|' + ym(i % (MES_HOY + 1))] = i % 2 ? 'Pausa' : 'Prorrateo');
    if (extra.precios) S.alumnos.slice(0, extra.precios).forEach((a, i) => S.precios[a.nombre + '|' + ym(MES_HOY)] = { precio: 25 + i, motivo: 'Beca' });
    if (extra.gastos) for (let g = 0; g < extra.gastos; g++) S.gastos.push({ id: ++S.seq, fecha: ym(g % (MES_HOY + 1)) + '-05', categoria: 'Otro', descripcion: 'Gasto ' + g, metodo: 'Zelle', monto: 10 + g, nota: '' });
    permitirMasivo(); guardar(); refrescar();
  }, [nAl, nPa, extra]);
}

// ---------- Preparación ----------
let D, A; // teléfonos del dueño y del ayudante
async function preparar() {
  const d = await telefono(DUENO);
  let a = d.academias.find(x => x.nombre === ACADEMIA);
  if (!a) {
    const id = await d.page.evaluate(async n => { const { data, error } = await sb.rpc('crear_academia', { p_nombre: n, p_emoji: '🧪' }); if (error) throw error; return data; }, ACADEMIA);
    a = { academia_id: id, nombre: ACADEMIA, rol: 'dueno' };
    d.academias.push(a);
  }
  // El ayudante queda invitado (o ya está adentro)
  await d.page.evaluate(async ([id, em]) => { await sb.from('invitaciones').upsert({ academia_id: id, email: em, rol: 'ayudante' }, { onConflict: 'academia_id,email' }); }, [a.academia_id, AYUDANTE]);
  await entrarAcademia(d);
  await vaciarTodo(d);
  await d.page.evaluate(() => { S.ajustes.academia = nbAcad.nombre; S.ajustes.datosPago = 'Zelle: pruebas@pilas.test'; S.ajustes.descuentoPct = 0; S.ajustes.descuentoMetodos = []; S.ajustes.tasaFuente = 'dolar'; S.ajustes.emoji = '🧪'; guardar(); }); // los toques al azar dejan ajustes cambiados
  await sincronizar(d);
  const h = await telefono(AYUDANTE);
  if (!h.academias.some(x => x.nombre === ACADEMIA)) h.academias = await h.page.evaluate(async id => { await sb.rpc('responder_invitacion', { p_academia: id, p_acepta: true }); return (await sb.rpc('entrar')).data; }, a.academia_id);
  const ah = h.academias.find(x => x.nombre === ACADEMIA);
  if (!ah || ah.rol !== 'ayudante') throw new Error('El ayudante no quedó en la academia: ' + JSON.stringify(h.academias));
  await entrarAcademia(h);
  D = d; A = h;
}

// ---------- Pruebas ----------
const PRUEBAS = {};

PRUEBAS.seguridad = async () => {
  const acad = await D.page.evaluate(() => nbAcad.id);
  await D.page.evaluate(async () => { S.alumnos.push({ nombre: 'Secreto', tarifa: 50, activo: true, tipo: 'Mensual', alta: '', whatsapp: '04141234567', familia: 'Secreta' }); guardar(); });
  await sincronizar(D);
  const i = await telefono(INTRUSO);
  revisar(!i.academias.some(x => x.academia_id === acad), 'el intruso no ve la academia al entrar');
  const r = await i.page.evaluate(async A => {
    const out = {};
    for (const t of ['alumnos', 'pagos', 'gastos', 'marcas', 'precios_especiales', 'familias', 'comprobantes', 'invitaciones', 'miembros']) {
      const { data, error } = await sb.from(t).select('*').eq('academia_id', A); out['leer_' + t] = error ? 'error' : data.length;
    }
    const ac = await sb.from('academias').select('*').eq('id', A); out.leer_academia = ac.error ? 'error' : ac.data.length;
    const ins = await sb.from('alumnos').insert({ academia_id: A, nombre: 'Colado', tarifa: 1 }); out.insertar = ins.error ? 'error' : 'entró';
    const pag = await sb.from('pagos').insert({ academia_id: A, fecha: '2026-01-01', concepto: 'Mensualidad', monto_usd: 1, alumno_nombre: 'x' }); out.insertar_pago = pag.error ? 'error' : 'entró';
    const up = await sb.from('academias').update({ nombre: 'Hackeada' }).eq('id', A).select(); out.cambiar_academia = up.error ? 'error' : up.data.length;
    const upa = await sb.from('alumnos').update({ tarifa: 0 }).eq('academia_id', A).select(); out.cambiar_alumnos = upa.error ? 'error' : upa.data.length;
    const del = await sb.from('alumnos').delete().eq('academia_id', A).select(); out.borrar = del.error ? 'error' : del.data.length;
    const inv = await sb.from('invitaciones').insert({ academia_id: A, email: 'prueba-intruso@pilas.test', rol: 'dueno' }); out.autoinvitarse = inv.error ? 'error' : 'entró';
    const mi = await sb.from('miembros').insert({ academia_id: A, usuario_id: (await sb.auth.getUser()).data.user.id, rol: 'dueno' }); out.meterse = mi.error ? 'error' : 'entró';
    const eq = await sb.rpc('equipo', { p_academia: A }); out.equipo = eq.error ? 'error' : (eq.data || []).length;
    const st = await sb.storage.from('comprobantes').list(A); out.archivos = st.error ? 'error' : (st.data || []).length;
    const sube = await sb.storage.from('comprobantes').upload(A + '/x.png', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })); out.subir_archivo = sube.error ? 'error' : 'entró';
    return out;
  }, acad);
  for (const [k, v] of Object.entries(r)) revisar(v === 'error' || v === 0, 'intruso: ' + k + ' bloqueado', v);
  // Sin sesión (solo la llave pública)
  const anon = await i.page.evaluate(async ([url, key, A]) => {
    const out = {};
    for (const t of ['alumnos', 'pagos', 'academias', 'familias', 'miembros', 'invitaciones']) {
      const r = await fetch(url + '/rest/v1/' + t + '?select=*', { headers: { apikey: key } });
      const j = await r.json().catch(() => null); out[t] = r.ok ? (Array.isArray(j) ? j.length : 'raro') : 'error';
    }
    const r = await fetch(url + '/rest/v1/rpc/entrar', { method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: '{}' }); out.rpc_entrar = r.ok ? 'entró' : 'error';
    return out;
  }, [SB_URL, SB_KEY, acad]);
  for (const [k, v] of Object.entries(anon)) revisar(v === 'error' || v === 0, 'sin sesión: ' + k + ' bloqueado', v);
  await cerrarTel(i);
  // El ayudante no maneja el equipo ni los ajustes
  const h = await A.page.evaluate(async A => {
    const out = {};
    const inv = await sb.from('invitaciones').insert({ academia_id: A, email: 'otro@pilas.test', rol: 'dueno' }); out.invitar = inv.error ? 'error' : 'entró';
    const up = await sb.from('academias').update({ nombre: 'Cambiada por ayudante' }).eq('id', A).select(); out.ajustes = up.error ? 'error' : up.data.length;
    const mi = await sb.from('miembros').update({ rol: 'dueno' }).eq('academia_id', A).select(); out.subirse_a_dueno = mi.error ? 'error' : mi.data.length;
    const bm = await sb.from('miembros').delete().eq('academia_id', A).select(); out.sacar_dueno = bm.error ? 'error' : bm.data.length;
    return out;
  }, acad);
  for (const [k, v] of Object.entries(h)) revisar(v === 'error' || v === 0, 'ayudante: ' + k + ' bloqueado', v);
  const nombre = await D.page.evaluate(async A => (await sb.from('academias').select('nombre').eq('id', A).single()).data.nombre, acad);
  revisar(nombre === ACADEMIA, 'la academia sigue con su nombre', nombre);
  await D.page.evaluate(() => { S.alumnos = S.alumnos.filter(a => a.nombre !== 'Secreto'); guardar(); });
  await sincronizar(D);
};

// Entrar con correo y contraseña por las pantallas, como una persona
PRUEBAS.entrar = async () => {
  const ctx = await nuevoContexto(), page = await ctx.newPage();
  const t = { ctx, page, email: 'entrar', errores: [] }; clientes.push(t);
  page.on('pageerror', e => t.errores.push(String(e && e.message || e)));
  await page.goto(base + '/v1/');
  await page.waitForSelector('#lgPass', { state: 'visible' });
  const toastTxt = () => page.locator('#toastTxt').innerText();
  // Contraseña equivocada
  await page.fill('#lgEmail', DUENO); await page.fill('#lgPass', 'equivocada123');
  await page.locator('[data-act="lg-entrar"]').click();
  revisar(await hasta(async () => /incorrectos/.test(await toastTxt()), 10000), 'con la contraseña equivocada no entra y lo dice');
  // Registrarse con un correo que ya tiene cuenta
  await page.locator('[data-act="lg-paso"][data-v="registro"]').click();
  await page.fill('#lgEmail', DUENO); await page.fill('#lgPass', 'corta');
  await page.locator('[data-act="lg-registrar"]').click();
  revisar(await hasta(async () => /al menos 8/.test(await toastTxt()), 5000), 'pide una contraseña de al menos 8');
  // Contraseña fácil o robada: el servidor la rechaza (respuesta simulada: el de pruebas no tiene ese bloqueo)
  const facil = { status: 422, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ code: 'weak_password', error_code: 'weak_password', msg: 'Password is known to be weak and easy to guess, please choose a different one.', weak_password: { reasons: ['pwned'] } }) };
  await page.route(/\/auth\/v1\/signup/, r => r.request().method() === 'POST' ? r.fulfill(facil) : r.fallback());
  await page.fill('#lgPass', 'password123');
  await page.locator('[data-act="lg-registrar"]').click();
  revisar(await hasta(async () => /entre las robadas/.test(await toastTxt()), 8000), 'al registrarse, avisa si la contraseña es fácil o robada', await toastTxt());
  await page.unroute(/\/auth\/v1\/signup/);
  revisar(await page.evaluate(async () => {
    const antes = sb.auth.updateUser, paso = lg.paso;
    sb.auth.updateUser = async () => ({ data: {}, error: { code: 'weak_password', message: 'Password is known to be weak and easy to guess, please choose a different one.' } });
    lg.paso = 'nueva'; pintarLogin(); $('lgPass').value = 'password123';
    await lgNueva(); const t = $('toastTxt').textContent;
    sb.auth.updateUser = antes; lg.paso = paso; pintarLogin(); return /entre las robadas/.test(t);
  }), 'al cambiar la contraseña, lo dice igual (no «es tu contraseña de antes»)');
  // Olvidé mi contraseña: la pantalla abre con el correo puesto (no se manda para no gastar correos)
  await page.locator('[data-act="lg-paso"][data-v="correo"]').click();
  await page.locator('[data-act="lg-paso"][data-v="olvide"]').click();
  revisar(await page.inputValue('#lgEmail') === DUENO && await page.locator('[data-act="lg-olvide"]').isVisible(), 'Olvidé mi contraseña abre con el correo puesto');
  await page.locator('[data-act="lg-paso"][data-v="correo"]').click();
  // Entrar bien, con Enter
  await page.fill('#lgEmail', DUENO); await page.fill('#lgPass', CLAVE);
  await page.locator('[data-act="lg-ver"]').click();
  revisar(await page.getAttribute('#lgPass', 'type') === 'text', 'el ojo muestra la contraseña');
  await page.press('#lgPass', 'Enter');
  const paso = await hasta(() => page.evaluate(() => typeof conectado === 'function' && conectado() ? 'dentro' : (document.querySelector('#login.on [data-act="lg-elegir"]') ? 'elegir' : null)), 20000);
  if (paso === 'elegir') { await page.locator('[data-act="lg-elegir"]', { hasText: ACADEMIA }).click(); }
  revisar(await hasta(() => page.evaluate(n => typeof conectado === 'function' && conectado() && nbAcad.nombre === n, ACADEMIA), 25000), 'con correo y contraseña entra a su academia');
  await cerrarTel(t);
};

PRUEBAS.interfaz = async () => {
  // El dueño agrega dos alumnos con el formulario
  for (const [n, t, wa, fam] of [['Ana Pérez', '60', '0414 111 2233', ''], ['Beto Pérez', '55', '', 'Ana Pérez']]) {
    await D.page.evaluate(() => { cerrar(); ir('alu'); });
    await toca(D, '[data-act="nuevo"]');
    await D.page.fill('#nvNom', n); await D.page.fill('#nvTar', t); await D.page.fill('#nvWa', wa);
    // La familia se elige tocando a los hermanos en la lista; el nombre se pone solo
    if (fam) { await toca(D, '[data-act="fe-abrir"]'); await D.page.fill('#feBus', 'ana per'); await D.page.locator('[data-fe="' + fam + '"]').check(); }
    await toca(D, '[data-act="crear-alumno"]');
  }
  revisar(await sincronizar(D), 'los alumnos nuevos se suben');
  const fams = () => D.page.evaluate(() => S.alumnos.map(a => a.nombre + ':' + (a.familia || '')).sort().join(','));
  revisar(await fams() === 'Ana Pérez:Pérez,Beto Pérez:Pérez', 'elegir a un hermano en la lista los junta en la misma familia', await fams());
  // Desde Editar se saca a un hermano, y se vuelve a meter
  const familiaDesdeEditar = async si => {
    await D.page.evaluate(() => { cerrar(); abrirEditar('Ana Pérez'); });
    await toca(D, '[data-act="fe-abrir"]'); await D.page.locator('[data-fe="Beto Pérez"]').setChecked(si);
    await toca(D, '[data-act="guardar-alu"]');
  };
  await familiaDesdeEditar(false);
  revisar(await fams() === 'Ana Pérez:,Beto Pérez:', 'desmarcar al hermano los separa', await fams());
  await familiaDesdeEditar(true);
  revisar(await fams() === 'Ana Pérez:Pérez,Beto Pérez:Pérez', 'marcarlo otra vez los junta', await fams());
  // Otra familia con el mismo nombre no se mezcla
  const otra = await D.page.evaluate(() => {
    cerrar(); const antes = JSON.stringify(S.alumnos);
    S.alumnos.push({ nombre: 'Caro Pérez', tarifa: 50, activo: true, tipo: 'Mensual', alta: '', whatsapp: '', familia: '' }, { nombre: 'Dani Pérez', tarifa: 50, activo: true, tipo: 'Mensual', alta: '', whatsapp: '', familia: '' });
    abrirEditar('Caro Pérez'); feAbrir(); feMarcar('Dani Pérez', true); const auto = $('eaFam').value;
    $('eaFam').value = 'Pérez'; const choca = feLeer();
    feMarcar('Dani Pérez', false); feMarcar('Beto Pérez', true); const trae = [...fe.sel].sort().join(',');
    cerrar(); S.alumnos = JSON.parse(antes); return { auto, choca, trae };
  });
  revisar(otra.auto === 'Pérez Caro' && otra.choca === null, 'dos familias con el mismo apellido no se mezclan', otra);
  revisar(otra.trae === 'Ana Pérez,Beto Pérez', 'elegir a uno con familia trae a sus hermanos', otra);
  await sincronizar(D);
  await sincronizar(A);
  const na = await A.page.evaluate(() => S.alumnos.map(a => a.nombre).sort().join(','));
  revisar(na === 'Ana Pérez,Beto Pérez', 'el ayudante ve los alumnos del dueño', na);
  // El ayudante cobra a Beto por la pantalla de Cobros
  await A.page.evaluate(() => { cerrar(); mesSel = MES_HOY; pintarSeg(); pintarPend(); ir('cob'); });
  await toca(A, '[data-act="cobrar"][data-n="Beto Pérez"]');
  await toca(A, '[data-act="metodo"][data-v="Zelle"]');
  await toca(A, '[data-act="confirmar"]');
  await toca(A, '[data-act="guardar-pago"]');
  await A.page.waitForSelector('[data-act="deshacer-pago"]', { state: 'visible' });
  await toca(A, '.sheet.on [data-act="cerrar"]');
  revisar(await sincronizar(A), 'el cobro del ayudante se sube');
  // El dueño lo ve sin tocar nada (tiempo real)
  const visto = await hasta(() => D.page.evaluate(() => S.ingresos.some(r => r.alumno === 'Beto Pérez' && r.monto === 55 && r.concepto === 'Mensualidad')), 15000);
  revisar(visto, 'el dueño ve el cobro solo, en tiempo real');
  // Cobrar otra vez lo mismo: avisa del pago repetido y "No guardar" no guarda
  await A.page.evaluate(() => { cerrar(); ir('cob'); });
  await A.page.evaluate(() => cobrar('Beto Pérez', [MES_HOY]));
  await toca(A, '[data-act="metodo"][data-v="Zelle"]');
  await toca(A, '[data-act="confirmar"]');
  await toca(A, '[data-act="guardar-pago"]');
  const dup = await A.page.locator('[data-act="no-guardar-dup"]').isVisible();
  revisar(dup, 'avisa del pago repetido');
  if (dup) await toca(A, '[data-act="no-guardar-dup"]');
  // Al cobrar a Beto se cobró también a su hermana Ana (misma familia)
  revisar(await D.page.evaluate(() => S.ingresos.some(r => r.alumno === 'Ana Pérez' && r.monto === 60)), 'el cobro de la familia incluye a la hermana');
  // El dueño cobra a Ana otra vez: avisa, guarda igual y deshace
  await D.page.evaluate(() => cobrar('Ana Pérez', [MES_HOY]));
  await toca(D, '[data-act="metodo"][data-v="Efectivo USD"]');
  await toca(D, '[data-act="confirmar"]');
  await toca(D, '[data-act="guardar-pago"]');
  await toca(D, '[data-act="guardar-igual"]');
  await toca(D, '[data-act="deshacer-pago"]');
  // Gasto por el formulario
  await D.page.evaluate(() => { cerrar(); ir('fin'); });
  await toca(D, '[data-act="gasto"]');
  const cat = await D.page.locator('[data-act="gcat"]').first().getAttribute('data-v');
  await toca(D, '[data-act="gcat"]');
  await toca(D, '[data-act="gmet"][data-v="Zelle"]');
  await D.page.fill('#gDesc', 'Pelotas'); await D.page.fill('#gMonto', '35');
  await toca(D, '[data-act="guardar-gasto"]');
  await toca(D, '.sheet.on [data-act="cerrar"]');
  // No vino (pausa) y precio especial
  await D.page.evaluate(() => { noVino('Ana Pérez', MES_HOY); });
  await D.page.evaluate(() => { S.precios['Beto Pérez|' + ymDe(MES_HOY)] = { precio: 30, motivo: 'Beca' }; guardar(); });
  revisar(await sincronizar(D), 'todo lo del dueño se sube');
  const s = await servidor(D);
  const mes = await D.page.evaluate(() => ymDe(MES_HOY) + '-01');
  const pb = s.pagos.find(p => p.alumno_nombre === 'Beto Pérez');
  revisar(s.pagos.length === 2 && pb && +pb.monto_usd === 55 && pb.mes_que_cubre === mes && pb.alumno_id && pb.metodo === 'Zelle', 'en el servidor quedan los 2 pagos de la familia, con su alumno y su mes (el deshecho no)', s.pagos);
  revisar(s.gastos.length === 1 && +s.gastos[0].monto_usd === 35 && s.gastos[0].categoria === cat && s.gastos[0].descripcion === 'Pelotas', 'el gasto queda en el servidor', s.gastos);
  revisar(s.marcas.length === 1 && s.marcas[0].mes === mes, 'el "no vino" queda en el servidor', s.marcas);
  revisar(s.precios.length === 1 && +s.precios[0].monto === 30 && s.precios[0].motivo === 'Beca', 'el precio especial queda en el servidor', s.precios);
  const ana = s.alumnos.find(a => a.nombre === 'Ana Pérez');
  revisar(ana && ana.whatsapp === '0414 111 2233' && ana.familia === 'Pérez' && +ana.tarifa === 60, 'Ana queda con su WhatsApp, familia y mensualidad', ana);
  const fids0 = [...new Set(s.alumnos.filter(a => a.familia === 'Pérez').map(a => a.familia_id).filter(Boolean))];
  const fam = await D.page.evaluate(async ids => (await sb.from('familias').select('nombre,token').in('id', ids)).data, fids0);
  // la familia guarda cómo se escribió la primera vez
  const fp = fam.filter(f => f.nombre.toLowerCase() === 'pérez'), fids = s.alumnos.filter(a => a.familia === 'Pérez').map(a => a.familia_id);
  revisar(fp.length === 1 && /^[0-9a-f]{64}$/.test(fp[0].token || '') && fids.length === 2 && fids[0] && fids[0] === fids[1], 'los hermanos quedan en una sola familia con su link', { fam: fp, fids });
  const pm = await D.page.evaluate(async () => (await sb.from('pagado_mes').select('*').eq('academia_id', nbAcad.id)).data);
  revisar(pm.length === 2 && pm.reduce((t, r) => t + +r.pagado, 0) === 115, 'lo cobrado del mes suma las mensualidades', pm);
  // Editar a Ana desde su ficha: nombre y mensualidad
  await D.page.evaluate(() => { cerrar(); abrirEditar('Ana Pérez'); });
  await D.page.fill('#eaNom', 'Ana María Pérez'); await D.page.fill('#eaTar', '65');
  await toca(D, '[data-act="guardar-alu"]');
  revisar(await sincronizar(D), 'el cambio de nombre se sube');
  await sincronizar(A);
  const fa = await foto(A), fd = await foto(D);
  revisar(fa === fd, 'dueño y ayudante quedan iguales', [fa.length, fd.length]);
  const marcaA = await A.page.evaluate(() => S.marcas['Ana María Pérez|' + ymDe(MES_HOY)]);
  revisar(marcaA === 'Pausa', 'el "no vino" sigue a Ana con su nombre nuevo', marcaA);
  // Desactivar a Beto desde el teléfono del ayudante
  await A.page.evaluate(() => cambiarActivo('Beto Pérez'));
  await sincronizar(A); await sincronizar(D);
  revisar(await D.page.evaluate(() => S.alumnos.find(a => a.nombre === 'Beto Pérez').activo === false), 'el dueño ve a Beto inactivo');
  revisar(await fotoFresca(DUENO) === await foto(D), 'un teléfono nuevo del dueño trae exactamente lo mismo');
};

PRUEBAS.ajustes = async () => {
  await D.page.evaluate(() => { abrirAjustes(); });
  await D.page.evaluate(() => { S.ajustes.datosPago = 'Pago móvil 0414 000 0000'; S.ajustes.descuentoPct = 10; guardar(); });
  await sincronizar(D); await sincronizar(A);
  const aj = await A.page.evaluate(() => [S.ajustes.datosPago, S.ajustes.descuentoPct]);
  revisar(aj[0] === 'Pago móvil 0414 000 0000' && aj[1] === 10, 'el ayudante recibe los ajustes del dueño', aj);
  // Si el ayudante cambia ajustes, no se suben ni traban la cola
  await A.page.evaluate(() => { S.ajustes.datosPago = 'Cambiado por el ayudante'; guardar(); S.alumnos.push({ nombre: 'Carla', tarifa: 40, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' }); guardar(); });
  revisar(await sincronizar(A), 'los cambios de ajustes del ayudante no traban lo demás');
  const srv = await D.page.evaluate(async () => (await sb.from('academias').select('ajustes').eq('id', nbAcad.id).single()).data.ajustes.datosPago);
  revisar(srv === 'Pago móvil 0414 000 0000', 'el servidor conserva los ajustes del dueño', srv);
  await sincronizar(D);
  revisar(await D.page.evaluate(() => S.alumnos.some(a => a.nombre === 'Carla')), 'el alumno que agregó el ayudante sí llegó');
  // Las pantallas de Ajustes y Equipo abren en los dos roles
  for (const t of [D, A]) {
    await t.page.evaluate(() => { cerrar(); abrirAjustes(); });
    const txt = await t.page.locator('.sheet.on').innerText();
    revisar(/Tu cuenta/.test(txt) && txt.includes(t.email), 'Ajustes muestra la cuenta de ' + t.email);
    await t.page.evaluate(() => { abrirEquipo(); });
    const eq = await hasta(async () => { const x = await t.page.locator('#eqLista').innerText(); return /@/.test(x) ? x : null; }, 10000);
    revisar(eq && eq.includes(DUENO) && eq.includes(AYUDANTE), 'Equipo lista a los dos en ' + t.email, eq);
    const puedeInvitar = await t.page.locator('[data-act="eq-invitar"]').count();
    revisar(t === D ? puedeInvitar === 1 : puedeInvitar === 0, (t === D ? 'el dueño' : 'el ayudante') + (t === D ? ' puede' : ' no puede') + ' invitar');
    await t.page.evaluate(() => cerrar());
  }
};

PRUEBAS.sinInternet = async () => {
  await sincronizar(A);
  await A.ctx.setOffline(true);
  await A.page.waitForFunction(() => navigator.onLine === false && !shCorriendo, null, { timeout: 10000 }).catch(() => { });
  await A.page.evaluate(() => { S.alumnos.push({ nombre: 'Daniela Offline', tarifa: 45, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' }); guardar(); refrescar(); });
  await A.page.evaluate(() => cobrar('Daniela Offline', [MES_HOY]));
  await toca(A, '[data-act="metodo"][data-v="Efectivo USD"]');
  await toca(A, '[data-act="confirmar"]');
  await toca(A, '[data-act="guardar-pago"]');
  await A.page.evaluate(() => cerrar());
  await esperar(2500);
  const e1 = await estado(A);
  revisar(e1.pend >= 2 && e1.error === 'SIN_RED', 'sin internet los cambios esperan', e1);
  await A.page.reload();
  await A.page.waitForFunction(() => typeof S !== 'undefined' && S.alumnos.some(a => a.nombre === 'Daniela Offline'), null, { timeout: 15000 }).catch(() => { });
  const sigue = await A.page.evaluate(() => S.ingresos.some(r => r.alumno === 'Daniela Offline')).catch(() => false);
  revisar(sigue, 'lo anotado sin internet sobrevive a cerrar y abrir la app');
  await A.ctx.setOffline(false);
  revisar(await sincronizar(A), 'al volver el internet se sube solo');
  await sincronizar(D);
  revisar(await D.page.evaluate(() => S.ingresos.some(r => r.alumno === 'Daniela Offline' && r.monto === 45)), 'el dueño recibe lo anotado sin internet');
};

// Con internet lento, lo que se anota mientras se está subiendo otra cosa no se puede perder
PRUEBAS.internetLento = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(() => { ['Lento Uno', 'Lento Dos'].forEach(n => S.alumnos.push({ nombre: n, tarifa: 50, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' })); guardar(); });
  await sincronizar(D);
  await D.ctx.route('**/rest/v1/pagos*', async r => { if (r.request().method() === 'POST') await esperar(2500); await r.continue(); });
  const paga = n => D.page.evaluate(n => { S.ingresos.push({ id: ++S.seq, fecha: HOY, alumno: n, concepto: 'Mensualidad', metodo: 'Zelle', monto: 50, ym: ymDe(MES_HOY), nota: '', bs: '', tasa: '', por: 'Prueba' }); guardar(); }, n);
  const sube = D.page.waitForRequest(r => /\/rest\/v1\/pagos/.test(r.url()) && r.method() === 'POST');
  await paga('Lento Uno'); await sube;
  // Con ese pago todavía subiendo: otro pago, un "no vino", un WhatsApp nuevo, y deshacer el primero
  await paga('Lento Dos');
  await D.page.evaluate(() => { S.marcas['Lento Uno|' + ymDe(MES_HOY)] = 'Pausa'; S.alumnos.find(a => a.nombre === 'Lento Dos').whatsapp = '04145556677'; S.ingresos = S.ingresos.filter(r => r.alumno !== 'Lento Uno'); guardar(); });
  await esperar(4000); await sincronizar(D, 40000);
  await D.ctx.unroute('**/rest/v1/pagos*');
  const s = await servidor(D), v = [s.pagos.map(p => p.alumno_nombre).join(), s.marcas.length, s.alumnos.find(a => a.nombre === 'Lento Dos').whatsapp];
  revisar(v[0] === 'Lento Dos' && v[1] === 1 && v[2] === '04145556677', 'con internet lento, lo que se anota o se deshace mientras sube otra cosa no se pierde', v);
};

PRUEBAS.conflictos = async () => {
  await D.page.evaluate(() => { ['Eva', 'Fabio', 'Gabo'].forEach(n => S.alumnos.push({ nombre: n, tarifa: 50, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' })); guardar(); });
  await sincronizar(D); await sincronizar(A);
  await D.ctx.setOffline(true); await A.ctx.setOffline(true);
  // Cambios distintos en los dos teléfonos a la vez
  await D.page.evaluate(() => { S.alumnos.find(a => a.nombre === 'Eva').tarifa = 70; S.alumnos.find(a => a.nombre === 'Gabo').tarifa = 61; guardar(); });
  await A.page.evaluate(() => { S.alumnos.find(a => a.nombre === 'Fabio').whatsapp = '04241112233'; S.alumnos.find(a => a.nombre === 'Gabo').tarifa = 62; guardar();
    S.ingresos.push({ id: ++S.seq, fecha: ANIO + '-' + String(MES_HOY + 1).padStart(2, '0') + '-02', alumno: 'Eva', concepto: 'Mensualidad', metodo: 'Zelle', monto: 50, ym: ymDe(MES_HOY), nota: '', bs: '', tasa: '', por: 'Ayudante' }); guardar(); });
  await D.ctx.setOffline(false); await sincronizar(D);
  await A.ctx.setOffline(false); await sincronizar(A);
  await sincronizar(D); await sincronizar(A);
  const fd = await foto(D), fa = await foto(A);
  revisar(fd === fa, 'después de anotar los dos sin internet, quedan iguales');
  const v = await D.page.evaluate(() => ['Eva', 'Fabio', 'Gabo'].map(n => { const a = S.alumnos.find(x => x.nombre === n); return [a.tarifa, a.whatsapp]; }));
  revisar(v[0][0] === 70 && v[1][1] === '04241112233', 'se conservan los cambios de cada uno en alumnos distintos', v);
  revisar(v[2][0] === 62, 'en el mismo alumno gana el último que se conectó', v[2]);
  revisar(await D.page.evaluate(() => S.ingresos.some(r => r.alumno === 'Eva' && r.por === 'Ayudante')), 'el pago del ayudante no se pierde');

  // Los dos renombran o cobran mientras el otro cambia el nombre
  await A.ctx.setOffline(true);
  await D.page.evaluate(() => { S.alumnos.find(a => a.nombre === 'Fabio').nombre = 'Fabio Ruiz'; S.ingresos.forEach(r => { if (r.alumno === 'Fabio') r.alumno = 'Fabio Ruiz'; }); guardar(); });
  await sincronizar(D);
  await A.page.evaluate(() => { S.ingresos.push({ id: ++S.seq, fecha: ANIO + '-' + String(MES_HOY + 1).padStart(2, '0') + '-03', alumno: 'Fabio', concepto: 'Mensualidad', metodo: 'Zelle', monto: 50, ym: ymDe(MES_HOY), nota: '', bs: '', tasa: '', por: 'Ayudante' }); guardar(); });
  await A.ctx.setOffline(false); await sincronizar(A); await sincronizar(D);
  const pf = await D.page.evaluate(() => S.ingresos.filter(r => r.alumno === 'Fabio Ruiz').length);
  revisar(pf === 1, 'el pago anotado con el nombre viejo queda en el alumno renombrado', pf);
  revisar(await foto(D) === await foto(A), 'siguen iguales después del cambio de nombre');

  // El dueño borra todo mientras el ayudante cobra sin internet
  await A.ctx.setOffline(true);
  await vaciarTodo(D);
  await A.page.evaluate(() => { S.ingresos.push({ id: ++S.seq, fecha: ANIO + '-' + String(MES_HOY + 1).padStart(2, '0') + '-04', alumno: 'Eva', concepto: 'Mensualidad', metodo: 'Zelle', monto: 50, ym: ymDe(MES_HOY), nota: '', bs: '', tasa: '', por: 'Ayudante' }); S.marcas['Gabo|' + ymDe(MES_HOY)] = 'Pausa'; guardar(); });
  await A.ctx.setOffline(false);
  const ok = await sincronizar(A, 30000);
  const e = await estado(A);
  revisar(ok, 'el ayudante no queda trabado si el alumno ya no existe en el servidor', e);
  await sincronizar(D);
  const pa = await D.page.evaluate(() => S.ingresos.filter(r => r.alumno === 'Eva').length);
  revisar(pa === 1, 'el cobro hecho sin internet no se pierde aunque el alumno se haya borrado', pa);
  revisar(await foto(D) === await foto(A), 'después del borrado, dueño y ayudante quedan iguales');
};

PRUEBAS.borrados = async () => {
  await vaciarTodo(D); await sincronizar(A);
  await sembrar(D, 20, 0);
  await sincronizar(D); await sincronizar(A);
  await A.page.evaluate(() => { S.alumnos = S.alumnos.slice(0, 2); guardar(); });
  await esperar(2500);
  const e = await estado(A);
  revisar(e.error === 'MUCHOS', 'borrar muchos de golpe se frena', e);
  const srv = await servidor(D);
  revisar(srv.alumnos.length === 20, 'el servidor no borró nada', srv.alumnos.length);
  await A.page.evaluate(() => { abrirAjustes(); });
  await A.page.evaluate(() => { cerrar(); S.gastos.push({ id: ++S.seq, fecha: HOY, categoria: 'Otro', descripcion: 'después de borrar', metodo: 'Zelle', monto: 7, nota: '' }); guardarLocal(); abrirAjustes(); });
  await toca(A, '.sheet [data-act="nb-recuperar"]');
  await sincronizar(A);
  revisar(await A.page.evaluate(() => S.alumnos.length) === 20, 'al recuperar vuelven los 20 alumnos');
  revisar((await servidor(D)).gastos.some(g => g.descripcion === 'después de borrar'), 'y lo que se anotó después no se pierde'); await sincronizar(D);
};

// Un monto absurdo no entra. Y si uno ya entró (versión vieja), no frena a los demás: se dice cuál es y se corrige solo ese.
PRUEBAS.rechazos = async () => {
  // shSync vuelve enseguida si ya hay una subida en marcha: se espera a que esa termine antes y después
  const subirYa = () => A.page.evaluate(async () => { const libre = async () => { while (shCorriendo) await new Promise(r => setTimeout(r, 50)); }; await libre(); await shSync(true); await libre(); });
  await vaciarTodo(D); await sembrar(D, 4, 4); await sincronizar(D); await sincronizar(A);
  const a = A.page, aviso = () => a.locator('#toastTxt').textContent(), ini = () => a.locator('#v-ini').innerText();
  await a.evaluate(() => { cerrar(); ir('ini'); }); await toca(A, '#v-ini [data-act="gasto"]');
  await a.evaluate(() => { gasto.categoria = 'Otro'; gasto.metodo = 'Zelle'; gasto.fecha = HOY; $('gMonto').value = '0414 555 1234'; guardarGasto(); });
  revisar(/demasiado/.test(await aviso()) && await a.evaluate(() => S.gastos.length) === 0, 'un teléfono en el monto del gasto no se guarda');
  await a.evaluate(() => { cerrar(); abrirNuevo(); $('nvNom').value = 'Tope Uno'; $('nvTar').value = '57000'; crearAlumno(); });
  revisar(/demasiado/.test(await aviso()) && await a.evaluate(() => S.alumnos.length) === 4, 'una mensualidad en bolívares tampoco');
  await a.evaluate(() => { cerrar(); elegirAlumno('Alumno 1', [MES_HOY]); reg.metodo = 'Zelle'; reg.montos[MES_HOY] = 4145551234; confirmarPago(); });
  revisar(/demasiado/.test(await aviso()) && !await a.locator('[data-act="guardar-pago"]').isVisible(), 'un pago enorme no llega a confirmarse');
  await a.evaluate(() => { cerrar(); ocultarToast(); reg = nuevoReg(); ir('ini'); });
  // Lo que haya quedado anotado con la versión vieja
  const pago = (al, monto) => a.evaluate(([al, monto]) => { S.ingresos.push({ id: ++S.seq, fecha: HOY, alumno: al, concepto: 'Clase particular', metodo: 'Zelle', monto, ym: ymDe(MES_HOY), nota: 'rech', bs: '', tasa: '', por: 'Ayudante' }); guardarLocal(); }, [al, monto]);
  await pago('Alumno 1', 4145551234); await pago('Alumno 2', 40); await pago('Alumno 3', 55);
  await a.evaluate(() => { S.gastos.push({ id: ++S.seq, fecha: HOY, categoria: 'Otro', descripcion: 'bueno', metodo: 'Zelle', monto: 9, nota: '' }); S.alumnos.push({ nombre: 'Nueva Absurda', tarifa: 4145551234, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' }); guardarLocal(); });
  await pago('Nueva Absurda', 33);
  await subirYa();
  let v = await servidor(D), e = await estado(A);
  revisar(v.pagos.filter(p => p.nota === 'rech').map(p => +p.monto_usd).sort().join() === '40,55' && v.gastos.length === 1, 'los pagos y el gasto buenos suben aunque haya uno malo', v.pagos.filter(p => p.nota === 'rech').map(p => p.monto_usd));
  revisar(e.error === 'RECHAZO' && e.pend === 3, 'lo rechazado sigue pendiente en el teléfono', e);
  revisar(/No se pudieron guardar 2 cambios/.test(await ini()) && /4\.145\.551\.234/.test(await ini()), 'Inicio dice cuál no se guardó');
  // Mientras tanto sigue recibiendo lo de los demás, y aguanta cerrar y abrir
  await D.page.evaluate(() => { S.gastos.push({ id: ++S.seq, fecha: HOY, categoria: 'Otro', descripcion: 'del dueño', metodo: 'Zelle', monto: 8, nota: '' }); guardar(); }); await sincronizar(D);
  await subirYa(); await a.reload(); await a.waitForFunction(() => typeof conectado === 'function' && conectado() && !shCorriendo && shEst.error === 'RECHAZO', null, { timeout: 20000 });
  revisar(await a.evaluate(() => S.gastos.some(g => g.descripcion === 'del dueño') && S.ingresos.some(r => r.monto === 4145551234) && S.ingresos.some(r => r.alumno === 'Nueva Absurda' && r.monto === 33)), 'recibe lo de los demás sin perder lo suyo');
  // Corregir el pago
  await toca(A, '#v-ini [data-act="rech"]');
  const c = () => a.locator('.sheet .card').filter({ hasText: 'Pago de' });
  await c().locator('input').fill('0414 555 1234'); await c().locator('[data-act="rech-ok"]').click(); revisar(/demasiado/.test(await aviso()), 'al corregir, el tope también vale');
  await c().locator('input').fill('45'); await c().locator('[data-act="rech-ok"]').click();
  await hasta(async () => (await estado(A)).pend === 2, 10000); v = await servidor(D);
  revisar(v.pagos.some(p => +p.monto_usd === 45), 'al corregir el monto, sube');
  // Quitar solo la alumna mala: su pago bueno no se pierde
  await hasta(() => a.locator('.sheet.on [data-act="rech-no"]').isVisible(), 5000); await toca(A, '.sheet [data-act="rech-no"]');
  revisar(await sincronizar(A), 'al quitar el cambio malo no queda nada pendiente', await estado(A)); v = await servidor(D);
  revisar(v.pagos.some(p => +p.monto_usd === 33 && p.alumno_nombre === 'Nueva Absurda') && !v.alumnos.some(x => x.nombre === 'Nueva Absurda'), 'el pago bueno de esa alumna queda con su nombre');
  // Un cambio malo a algo que ya estaba: al quitarlo vuelve lo de antes, aunque se haya cambiado también el nombre
  const antes = await a.evaluate(() => S.alumnos.find(x => x.nombre === 'Alumno 1').tarifa);
  await a.evaluate(() => { renombrarEn(S, 'Alumno 1', 'Alumno Uno'); S.alumnos.find(x => x.nombre === 'Alumno Uno').tarifa = 4145551234; S.precios['Alumno 2|' + ymDe(MES_HOY)] = { precio: 4145551234, motivo: '' }; guardarLocal(); }); await pago('Alumno Uno', 21);
  await subirYa(); await subirYa(); e = await estado(A);
  revisar(e.pend === 2 && (await servidor(D)).pagos.some(p => +p.monto_usd === 21), 'el pago de un alumno que ya existía no espera', e);
  for (let k = 0; k < 2; k++) { await a.evaluate(() => { if (!document.querySelector('.sheet.on')) abrirRech(); }); await toca(A, '.sheet [data-act="rech-no"]'); await hasta(async () => (await estado(A)).pend === 1 - k, 8000); }
  await sincronizar(A); await sincronizar(D);
  revisar(await a.evaluate(t => S.alumnos.some(x => x.nombre === 'Alumno 1' && x.tarifa === t) && !Object.keys(S.precios).length, antes), 'vuelve la mensualidad de antes');
  revisar(await foto(D) === await foto(A) && await fotoFresca(DUENO) === await foto(A), 'todos terminan iguales');
};

PRUEBAS.carga = async () => {
  await vaciarTodo(D);
  const t0 = Date.now();
  await sembrar(D, 120, 600, { marcas: 40, precios: 15, gastos: 30 });
  const ok = await sincronizar(D, 90000);
  const seg = (Date.now() - t0) / 1000;
  revisar(ok, 'sube 120 alumnos y 600 pagos (' + seg.toFixed(1) + ' s)');
  const s = await servidor(D);
  revisar(s.alumnos.length === 120 && s.pagos.length === 600 && s.marcas.length === 40 && s.precios.length === 15 && s.gastos.length === 30, 'el servidor tiene exactamente lo mismo', { al: s.alumnos.length, pa: s.pagos.length, ma: s.marcas.length, pr: s.precios.length, ga: s.gastos.length });
  const t1 = Date.now();
  await sincronizar(A, 60000);
  revisar(await foto(A) === await foto(D), 'el ayudante trae todo igual (' + ((Date.now() - t1) / 1000).toFixed(1) + ' s)');
  const t2 = Date.now();
  revisar(await fotoFresca(AYUDANTE) === await foto(D), 'un teléfono nuevo trae todo desde cero (' + ((Date.now() - t2) / 1000).toFixed(1) + ' s)');
  // Abrir pantallas con muchos datos no rompe
  for (const v of ['ini', 'cob', 'alu', 'fin']) await D.page.evaluate(v => { cerrar(); ir(v); refrescar(); }, v);
  revisarErrores(D);
};

// El link de la familia (sin cuenta) y la bandeja "Por confirmar" del equipo
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
async function linkDe(t, n) {
  await t.page.evaluate(n => { cerrar(); abrirLinkFamilia(n); }, n);
  await t.page.waitForSelector('#lkUrl', { state: 'visible', timeout: 15000 });
  const u = await t.page.inputValue('#lkUrl');
  await t.page.evaluate(() => cerrar());
  return u;
}
async function familia(url) {
  const ctx = await nuevoContexto(), page = await ctx.newPage();
  const f = { ctx, page, email: 'familia', errores: [] };
  page.on('pageerror', e => f.errores.push(String(e && e.message || e)));
  page.on('popup', p => p.close().catch(() => { }));
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('#repIn .rep-head:not(.esq)') || /no sirve|no pudimos|no tiene/i.test(document.querySelector('#repIn').innerText), null, { timeout: 20000 });
  clientes.push(f);
  return f;
}
async function familiaReporta(f, monto, conFoto, ref) {
  await f.page.locator('[data-act="rep-tab"][data-rt="enviar"]').first().click();
  if (conFoto) await f.page.setInputFiles('#repFile', { name: 'captura.png', mimeType: 'image/png', buffer: PNG });
  await f.page.waitForTimeout(400);
  await f.page.fill('#repMonto', String(monto));
  await f.page.locator('[data-act="rep-metodo"][data-v="Zelle"]').click();
  if (ref) await f.page.fill('#repRef', ref);
  await f.page.locator('[data-act="rep-enviar"]').click();
  return hasta(() => f.page.locator('#repIn').innerText().then(t => /Recibido/.test(t)), 15000);
}
PRUEBAS.familia = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(async () => { await sb.from('comprobantes').delete().eq('academia_id', nbAcad.id); });
  await D.page.evaluate(() => { const ym = ymDe(MES_HOY);
    S.alumnos.push({ nombre: 'Ana Pérez', tarifa: 60, activo: true, tipo: 'Mensual', alta: ym, whatsapp: '04141112233', familia: 'Pérez' }, { nombre: 'Beto Pérez', tarifa: 55, activo: true, tipo: 'Mensual', alta: ym, whatsapp: '', familia: 'pérez' }, { nombre: 'Sola Ruiz', tarifa: 40, activo: true, tipo: 'Mensual', alta: ym, whatsapp: '', familia: '' });
    guardar(); refrescar(); });
  await sincronizar(D); await sincronizar(A);
  const url = await linkDe(D, 'Ana Pérez'), urlB = await linkDe(A, 'Beto Pérez'), urlS = await linkDe(D, 'Sola Ruiz');
  revisar(/#f=[0-9a-f]{64}$/.test(url), 'cada familia tiene su link', url);
  revisar(url === urlB, 'los hermanos comparten el link (aunque la familia esté escrita distinto)', [url, urlB]);
  revisar(urlS !== url, 'el alumno sin familia tiene su propio link');
  // El mensaje de cobro por WhatsApp lleva el link
  await D.page.evaluate(() => { cerrar(); recordar('Sola Ruiz', true); });
  revisar((await D.page.inputValue('#waTxt')).includes(urlS), 'el cobro por WhatsApp lleva el link de la familia');
  await D.page.evaluate(() => cerrar());
  // La familia abre su link: sin cuenta, solo lo suyo
  const f = await familia(url);
  const txt = await f.page.locator('#repIn').innerText();
  revisar(/Ana Pérez/.test(txt) && /Beto Pérez/.test(txt) && !/Sola Ruiz/.test(txt), 'la familia ve a sus dos hijos y a nadie más', txt.slice(0, 300));
  revisar(/115/.test(txt), 'la familia ve el total que debe ($115)', txt.slice(0, 300));
  const dirF = process.env.PILAS_FOTOS || '/tmp/pilas-pruebas'; fs.mkdirSync(dirF, { recursive: true });
  await f.page.waitForTimeout(900); await f.page.screenshot({ path: path.join(dirF, 'link-familia.png') });
  const malo = await familia(url.replace(/#f=.*/, '#f=' + 'a'.repeat(64)));
  revisar(/no sirve/i.test(await malo.page.locator('#repIn').innerText()), 'un link inventado no abre nada');
  // Lo que alguien sin cuenta NO puede hacer aunque tenga un link
  const tok = url.split('#f=')[1], tokS = urlS.split('#f=')[1];
  const r = await malo.page.evaluate(async ([tok, tokS]) => {
    const out = {};
    const up = await sb.storage.from('comprobantes').upload('f/' + 'b'.repeat(64) + '/x.jpg', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })); out.subir_a_link_inventado = up.error ? 'error' : 'entró';
    const up2 = await sb.storage.from('comprobantes').upload('otra/x.jpg', new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })); out.subir_fuera_de_su_carpeta = up2.error ? 'error' : 'entró';
    const ls = await sb.storage.from('comprobantes').list('f/' + tok); out.ver_fotos = ls.error ? 'error' : (ls.data || []).length;
    const rp = await sb.rpc('familia_reportar', { p_token: tok, p_monto: 10, p_moneda: 'USD', p_monto_usd: 10, p_metodo: 'Zelle', p_ref: '', p_foto: null }); out.reportar_sin_comprobante = rp.error ? 'error' : 'entró';
    const rp2 = await sb.rpc('familia_reportar', { p_token: tok, p_monto: 10, p_moneda: 'USD', p_monto_usd: 10, p_metodo: 'Zelle', p_ref: '', p_foto: 'f/' + tokS + '/x.jpg' }); out.usar_foto_de_otra_familia = rp2.error ? 'error' : 'entró';
    const c = await sb.from('comprobantes').select('*'); out.leer_comprobantes = c.error ? 'error' : c.data.length;
    const fa = await sb.from('familias').select('*'); out.leer_familias = fa.error ? 'error' : fa.data.length;
    return out;
  }, [tok, tokS]);
  for (const [k, v] of Object.entries(r)) revisar(v === 'error' || v === 0, 'sin cuenta: ' + k + ' bloqueado', v);
  await cerrarTel(malo);
  // "Ya pagué" con la captura
  revisar(await familiaReporta(f, 115, true), 'la familia envía su comprobante con la captura');
  revisar(/por confirmar/i.test(await f.page.locator('#repIn').innerText()), 'la familia ve su pago "por confirmar"');
  await D.page.evaluate(() => { cerrar(); ir('cob'); });
  // Les llega solo a los dos del equipo, con la foto
  for (const [t, q] of [[D, 'dueño'], [A, 'ayudante']]) {
    const ok = await hasta(() => t.page.evaluate(() => { const r = pendientes(); return r.length === 1 && r[0].montoUsd === 115 && /^https:/.test(r[0].img || '') && document.querySelector('#bandeja [data-act="rep-aprobar"]') ? true : false; }), 20000);
    revisar(ok, 'al ' + q + ' le llega a la bandeja "Por confirmar", con la foto');
  }
  const urlFoto = await D.page.evaluate(() => pendientes()[0].img);
  const st = await D.page.evaluate(async u => (await fetch(u)).status, urlFoto);
  revisar(st === 200, 'el equipo puede abrir la foto', st);
  // El dueño deja de escuchar (como si estuviera viendo la bandeja vieja) y el ayudante aprueba primero
  await D.page.evaluate(() => { sb.removeAllChannels(); nbCanal = { unsubscribe() { } }; });
  const idD = await D.page.evaluate(() => pendientes()[0].id);
  await A.page.evaluate(() => { cerrar(); ir('ini'); });
  await toca(A, '[data-act="ir-bandeja"]');
  await toca(A, '#bandeja [data-act="rep-aprobar"]');
  await toca(A, '[data-act="rep-ok"]');
  await A.page.waitForSelector('[data-act="deshacer-pago"]', { state: 'visible', timeout: 10000 });
  await toca(A, '.sheet.on [data-act="cerrar"]');
  revisar(await sincronizar(A), 'la aprobación del ayudante se sube');
  await D.page.evaluate(id => { cerrar(); return aprobarReporte(id); }, idD);
  await D.page.waitForTimeout(1500);
  await sincronizar(D);
  const s = await servidor(D);
  const pf = s.pagos.filter(p => p.por === 'Link de la familia');
  revisar(pf.length === 2 && pf.reduce((t, p) => t + +p.monto_usd, 0) === 115, 'el pago queda anotado una sola vez aunque los dos aprueben', pf.map(p => [p.alumno_nombre, p.monto_usd]));
  const comp = await D.page.evaluate(async () => (await sb.from('comprobantes').select('estado,revisado_por,foto').eq('academia_id', nbAcad.id)).data);
  const uidA = await A.page.evaluate(() => nbUid);
  revisar(comp.length === 1 && comp[0].estado === 'aprobado' && comp[0].revisado_por === uidA, 'el comprobante queda aprobado por quien lo revisó', comp);
  // La familia ya aparece al día
  await f.page.reload(); await f.page.waitForSelector('#repIn .rep-head:not(.esq)');
  revisar(/al día/i.test(await f.page.locator('#repIn').innerText()), 'al recargar, la familia ve que está al día');
  await cerrarTel(f);
  // Otro comprobante sin foto (solo referencia), y el dueño lo rechaza
  const fs2 = await familia(urlS);
  revisar(await familiaReporta(fs2, 40, false, '123456'), 'se puede enviar solo con la referencia');
  await D.page.evaluate(() => { nbCanal = null; nbEscuchar(); });
  await sincronizar(D);
  const idR = await hasta(() => D.page.evaluate(() => { const r = pendientes()[0]; return r && r.ref === '123456' ? r.id : 0; }), 15000);
  await D.page.evaluate(id => { cerrar(); abrirRechazo(id); }, idR);
  await toca(D, '[data-act="rep-motivo"][data-v="No llegó al banco"]');
  await toca(D, '[data-act="rep-no"]');
  await D.page.waitForSelector('#waTxt', { state: 'visible' });
  await sincronizar(D);
  await fs2.page.reload(); await fs2.page.waitForSelector('#repIn .rep-head:not(.esq)');
  const tr = await fs2.page.locator('#repIn').innerText();
  revisar(/No pudimos confirmar/.test(tr) && /No llegó al banco/.test(tr), 'la familia ve que se rechazó y por qué', tr.slice(0, 300));
  await sincronizar(A);
  revisar(await A.page.evaluate(() => pendientes().length) === 0, 'la bandeja del ayudante queda vacía');
  // No se puede llenar la bandeja de basura
  const lim = await fs2.page.evaluate(async tok => { let ultimo = null; for (let i = 0; i < 7; i++) { const r = await sb.rpc('familia_reportar', { p_token: tok, p_monto: 1, p_moneda: 'USD', p_monto_usd: 1, p_metodo: 'Zelle', p_ref: 'x' + i, p_foto: null }); ultimo = r.error ? r.error.message : 'ok'; } return ultimo; }, tokS);
  revisar(/MUCHOS_REPORTES/.test(lim), 'una familia no puede mandar comprobantes sin parar', lim);
  await cerrarTel(fs2);
  await D.page.evaluate(async () => { await sb.from('comprobantes').delete().eq('academia_id', nbAcad.id); });
  await sincronizar(D); await sincronizar(A);
  revisar(await foto(D) === await foto(A), 'dueño y ayudante quedan iguales');
};

// Año nuevo: lo que quedó debiendo en diciembre sigue apareciendo en enero, y se puede cobrar
async function telefonoEnFecha(email, fecha, url) {
  const ctx = await nuevoContexto();
  await ctx.addInitScript(f => { try { localStorage.setItem('pilas-prueba-hoy', f); } catch (e) { } }, fecha);
  const page = await ctx.newPage();
  const t = { ctx, page, email, errores: [] };
  page.on('pageerror', e => t.errores.push(String(e && e.message || e)));
  page.on('popup', p => p.close().catch(() => { }));
  clientes.push(t);
  if (url) { await page.goto(url); return t; }
  await page.goto(base + '/v1/');
  await page.waitForFunction(() => typeof sb !== 'undefined');
  const r = await page.evaluate(async ([email, clave]) => { const { error } = await sb.auth.signInWithPassword({ email, password: clave }); if (error) return { error: error.message }; return { academias: (await sb.rpc('entrar')).data }; }, [email, CLAVE]);
  if (r.error) throw new Error(r.error);
  t.academias = r.academias;
  await entrarAcademia(t);
  return t;
}
PRUEBAS.anioNuevo = async () => {
  const anio = await D.page.evaluate(() => ANIO), mesHoy = await D.page.evaluate(() => MES_HOY);
  if (mesHoy !== 11) { console.log('    (se simula el paso de diciembre a enero desde ' + anio + ')'); }
  const A0 = mesHoy === 11 ? anio : anio - 1; // el año que se cierra
  const ym = m => A0 + '-' + String(m).padStart(2, '0');
  await vaciarTodo(D);
  await D.page.evaluate(([y10, y11, y12]) => {
    S.alumnos.push({ nombre: 'Ana Año', tarifa: 50, activo: true, tipo: 'Mensual', alta: y10, whatsapp: '04141112233', familia: 'Año' }, { nombre: 'Beto Año', tarifa: 40, activo: true, tipo: 'Mensual', alta: y11, whatsapp: '', familia: 'Año' });
    const p = (al, ymm, monto) => S.ingresos.push({ id: ++S.seq, fecha: ymm + '-05', alumno: al, concepto: 'Mensualidad', metodo: 'Zelle', monto, ym: ymm, nota: '', bs: '', tasa: '', por: 'Prueba' });
    p('Ana Año', y10, 50); p('Ana Año', y11, 50); p('Beto Año', y11, 40); p('Beto Año', y12, 15);
    permitirMasivo(); guardar(); refrescar();
  }, [ym(10), ym(11), ym(12)]);
  revisar(await sincronizar(D), 'los datos de diciembre se suben');
  const enero = (A0 + 1) + '-01-10';
  const J = await telefonoEnFecha(DUENO, enero);
  const v = await J.page.evaluate(() => ({ anio: ANIO, m0: M0, ana: deudaAnio(buscar('Ana Año')), beto: deudaAnio(buscar('Beto Año')), dicAna: estado(buscar('Ana Año'), -1).e }));
  revisar(v.anio === A0 + 1 && v.m0 <= -3, 'en enero la app abre el año nuevo y recuerda el año pasado', v);
  revisar(v.ana === 100 && v.dicAna === 'debe', 'en enero, Ana debe diciembre y enero ($100)', v);
  revisar(v.beto === 65, 'Beto debe lo que le faltó de diciembre más enero ($25 + $40)', v);
  // El link de la familia en enero
  const url = await linkDe(J, 'Ana Año');
  const F = await telefonoEnFecha('familia', enero, url);
  await F.page.waitForFunction(() => document.querySelector('#repIn .rep-head:not(.esq)'), null, { timeout: 20000 });
  const tf = await F.page.locator('#repIn').innerText();
  revisar(/Ana Año · Diciembre/.test(tf) && /Beto Año · Diciembre/.test(tf) && /\$165/.test(tf), 'la familia ve en enero lo de diciembre y enero ($50 + $25 + $50 + $40)', tf.slice(0, 300));
  await cerrarTel(F);
  // Cobros: el botón de diciembre y "todo lo pendiente"
  await J.page.evaluate(() => { cerrar(); mesSel = MES_HOY; pintarSeg(); pintarPend(); ir('cob'); });
  const seg = await J.page.locator('#segMes').innerText();
  revisar(/Diciembre/.test(seg) && /Todo lo pendiente/.test(seg), 'Cobros ofrece diciembre y todo lo pendiente', seg);
  await J.page.locator('#segMes [data-act="seg"]', { hasText: 'Todo lo pendiente' }).click();
  const lista = await J.page.locator('#listaPend').innerText();
  revisar(/Ana Año/.test(lista) && /Dic/.test(lista), 'la lista de todo lo pendiente incluye diciembre', lista.slice(0, 200));
  // Cobrar diciembre desde la fila (trae diciembre y enero marcados)
  await J.page.locator('#listaPend [data-act="cobrar"][data-n="Ana Año"]').first().click();
  const marcados = await J.page.evaluate(() => reg.meses.slice().sort((a, b) => a - b));
  revisar(JSON.stringify(marcados) === '[-1,0]', 'al cobrar se marcan diciembre y enero', marcados);
  await J.page.locator('[data-act="mes"][data-m="0"]').click(); // solo diciembre
  await J.page.locator('[data-act="metodo"][data-v="Zelle"]').click();
  await J.page.locator('[data-act="confirmar"]').click();
  await J.page.locator('[data-act="guardar-pago"]').click();
  await J.page.waitForSelector('[data-act="recibo"]', { state: 'visible' });
  await J.page.locator('[data-act="recibo"]').click();
  const recibo = await J.page.inputValue('#waTxt');
  revisar(recibo.includes('Diciembre ' + A0), 'el recibo dice Diciembre ' + A0, recibo.slice(0, 200));
  await J.page.evaluate(() => cerrar());
  revisar(await sincronizar(J), 'el cobro de diciembre hecho en enero se sube');
  const s = await servidor(D);
  const pd = s.pagos.filter(p => p.alumno_nombre === 'Ana Año' && p.mes_que_cubre === ym(12) + '-01');
  revisar(pd.length === 1 && +pd[0].monto_usd === 50, 'en el servidor queda como pago de diciembre de ' + A0, s.pagos.map(p => [p.alumno_nombre, p.mes_que_cubre]));
  revisar(await J.page.evaluate(() => deudaAnio(buscar('Ana Año'))) === 50, 'a Ana solo le queda enero');
  revisar(await J.page.evaluate(() => deudaAnio(buscar('Beto Año'))) === 40, 'al cobrar a la familia, a Beto también se le saldó diciembre');
  // "No vino" en diciembre desde la ficha
  await J.page.evaluate(() => { cerrar(); verAlumno('Beto Año'); });
  await J.page.selectOption('#mkMes', '-1');
  await J.page.locator('[data-act="marcar"][data-tipo="Pausa"]').click();
  revisar(await J.page.evaluate(() => S.marcas['Beto Año|' + ymDe(-1)] === 'Pausa'), 'se puede marcar "no vino" en diciembre desde enero');
  await J.page.evaluate(() => { delete S.marcas['Beto Año|' + ymDe(-1)]; guardar(); });
  await sincronizar(J);
  // El estado de cuenta incluye diciembre
  await J.page.evaluate(() => { cerrar(); enviarEstado('Beto Año'); });
  const est = await J.page.inputValue('#waTxt');
  revisar(new RegExp('Diciembre ' + A0).test(est) && /pendiente/.test(est), 'el estado de cuenta muestra lo pendiente de diciembre', est.slice(0, 300));
  // Finanzas en enero: se puede ver el resumen del año pasado y sus meses
  await J.page.evaluate(() => { cerrar(); resSel = MES_HOY; pintarResumen(); ir('fin'); });
  await J.page.locator('[data-act="res-anio"][data-v="' + A0 + '"]').click();
  const ra = await J.page.locator('#resAnio').innerText();
  { const dir = process.env.PILAS_FOTOS || '/tmp/pilas-pruebas'; fs.mkdirSync(dir, { recursive: true }); await J.page.locator('#resAnio').scrollIntoViewIfNeeded(); await J.page.waitForTimeout(300); await J.page.locator('#resAnio').screenshot({ path: path.join(dir, 'resumen-anio.png') }); }
  revisar(new RegExp('Resumen ' + A0).test(ra) && /155/.test(ra), 'Finanzas muestra el resumen de ' + A0 + ' (entró $155)', ra.slice(0, 300));
  await J.page.locator('#resAnio [data-act="res"]').first().click();
  const mesVisto = await J.page.evaluate(() => resSel);
  revisar(mesVisto < 0, 'desde el resumen se abre un mes de ' + A0, mesVisto);
  revisar(!(await J.page.locator('#resMeses button').first().isDisabled()) || mesVisto === -12, 'se puede ir hacia atrás por los meses de ' + A0);
  // Un teléfono que tenía guardado diciembre no pierde nada al abrir en enero
  await D.page.evaluate(f => localStorage.setItem('pilas-prueba-hoy', f), enero);
  await D.ctx.setOffline(true);
  await D.page.reload();
  const off = await D.page.evaluate(() => ({ anio: ANIO, n: S.alumnos.length }));
  revisar(off.anio === A0 + 1 && off.n === 2, 'sin internet, el 1 de enero el teléfono conserva sus datos', off);
  await D.ctx.setOffline(false);
  await D.page.evaluate(() => localStorage.removeItem('pilas-prueba-hoy'));
  await D.page.reload(); await D.page.waitForFunction(() => typeof conectado === 'function' && conectado());
  await sincronizar(D);
  await cerrarTel(J);
};

// Recorre la ficha del alumno, ajustes, tasa, aviso y reporte con los botones, en los dos roles
PRUEBAS.recorrido = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(() => { S.alumnos.push({ nombre: 'Hugo', tarifa: 50, activo: true, tipo: 'Mensual', alta: ymDe(Math.max(0, MES_HOY - 2)), whatsapp: '04141234567', familia: '' }, { nombre: 'Irene', tarifa: 40, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' }); guardar(); refrescar(); });
  await sincronizar(D); await sincronizar(A);
  for (const [t, quien, al] of [[D, 'dueño', 'Hugo'], [A, 'ayudante', 'Irene']]) {
    const ver = async () => { await t.page.evaluate(n => { cerrar(); filtroAlu = 'act'; pintarAlumnos(); ir('alu'); }, al); await toca(t, '[data-act="ver"][data-n="' + al + '"]'); };
    await ver();
    // No vino en el mes actual, y quitar la marca
    await toca(t, '[data-act="marcar"][data-tipo="Pausa"]');
    await ver(); await toca(t, '[data-act="marcar"][data-tipo=""]');
    // Precio especial del mes anterior
    await ver();
    const mAnt = await t.page.evaluate(() => Math.max(0, MES_HOY - 1));
    await t.page.selectOption('#mkMes', String(mAnt));
    await toca(t, '[data-act="precio"]');
    await t.page.fill('#peMonto', '35'); await t.page.fill('#peMotivo', 'Vino 2 semanas');
    await toca(t, '[data-act="guardar-precio"]');
    // Editar mensualidad y WhatsApp
    await ver(); await toca(t, '.sheet.on [data-act="editar-alu"]');
    await t.page.fill('#eaTar', '52'); await t.page.fill('#eaWa', '0424 765 4321');
    await toca(t, '[data-act="guardar-alu"]');
    // Ajustes: su nombre para "cargado por"
    await t.page.evaluate(() => { cerrar(); abrirAjustes(); });
    await t.page.waitForTimeout(500); // al abrir, Ajustes pone el cursor en su primer campo
    if (quien === 'dueño') await t.page.fill('#ajUsu', 'Gabriele');
    await toca(t, '[data-act="guardar-ajustes"]');
    // Estado de cuenta (abre el mensaje para WhatsApp)
    await ver(); await toca(t, '[data-act="estado"]');
    revisar(await t.page.locator('#waTxt').count() > 0, quien + ': el estado de cuenta arma el mensaje');
    // Cobrar desde la ficha, en bolívares con tasa escrita a mano
    await t.page.evaluate(() => { cerrar(); editarTasa(); });
    await t.page.fill('#tasaMan', '250,5'); await toca(t, '[data-act="guardar-tasa"]');
    await ver(); await toca(t, '[data-act="cobrar-ficha"]');
    await toca(t, '[data-act="metodo"][data-v="Pago móvil"]');
    await toca(t, '[data-act="confirmar"]'); await toca(t, '[data-act="guardar-pago"]');
    if (await t.page.locator('[data-act="guardar-igual"]').isVisible()) await toca(t, '[data-act="guardar-igual"]');
    await toca(t, '[data-act="recibo"]');
    revisar(/Recibo de pago/.test(await t.page.locator('#waTxt').inputValue().catch(() => '')), quien + ': arma el recibo por WhatsApp');
    await t.page.waitForSelector('.recibo img', { timeout: 8000 }).catch(() => {});
    revisar(await t.page.locator('.recibo img').count() === 1, quien + ': el recibo sale también como imagen');
    revisar(/N° \d{6}-[0-9A-F]{5}/.test(await t.page.locator('#waTxt').inputValue().catch(() => '')), quien + ': el recibo lleva su número único');
    // Buscar sin acentos encuentra igual, en las tres pantallas
    revisar(await t.page.evaluate(() => { const a = { nombre: 'Sebastián Muñoz', familia: 'Gutiérrez' };
      return coincide(a, sinAc('SEBASTIAN')) && coincide(a, sinAc('gutierrez')) && !coincide(a, sinAc('pedro')); }), quien + ': buscar sin acentos encuentra al alumno');
    // Aviso a todos y reporte del mes
    await t.page.evaluate(() => { cerrar(); ir('cob'); abrirAviso(); });
    revisar(await t.page.locator('#waTxt').count() > 0 || await t.page.locator('.sheet.on').count() > 0, quien + ': el aviso abre');
    await t.page.evaluate(() => { cerrar(); verReporte(); });
    revisar(await t.page.locator('.sheet.on').count() > 0, quien + ': el reporte abre');
    await t.page.evaluate(() => { cerrar(); abrirAjustes(); });
    await toca(t, '[data-act="sh-sync"]');
    await t.page.evaluate(() => cerrar());
    revisar(await sincronizar(t), quien + ': todo lo hecho en la ficha se sube');
  }
  await sincronizar(D); await sincronizar(A);
  const s = await servidor(D);
  const hugo = s.alumnos.find(a => a.nombre === 'Hugo'), irene = s.alumnos.find(a => a.nombre === 'Irene');
  revisar(+hugo.tarifa === 52 && +irene.tarifa === 52 && hugo.whatsapp === '0424 765 4321', 'los cambios de mensualidad y WhatsApp llegan al servidor', [hugo, irene]);
  const esp = s.precios.filter(p => p.motivo === 'Vino 2 semanas'), ant = s.precios.filter(p => p.motivo === 'Mensualidad anterior');
  revisar(esp.length === 2 && esp.every(p => +p.monto === 35), 'los precios especiales llegan', s.precios);
  revisar(ant.length === (await D.page.evaluate(() => MES_HOY >= 2 ? 1 : 0)) && ant.every(p => +p.monto === 50) && s.precios.length === esp.length + ant.length, 'los meses de antes conservan la mensualidad que tenían', s.precios);
  revisar(s.marcas.length === 0, 'las marcas quitadas no quedan', s.marcas);
  const pm = s.pagos.filter(p => p.metodo === 'Pago móvil');
  revisar(pm.length === 2 && pm.every(p => +p.tasa === 250.5 && +p.monto_bs > 0), 'los pagos en bolívares guardan la tasa y el monto en Bs', pm.map(p => [p.monto_usd, p.monto_bs, p.tasa]));
  const por = s.pagos.map(p => p.por).sort();
  revisar(JSON.stringify(por) === JSON.stringify(['Gabriele', 'prueba-ayudante']), 'cada pago dice quién lo cargó (su nombre o, si no lo puso, su correo)', por);
  const usu = await Promise.all([D, A].map(t => t.page.evaluate(() => S.ajustes.usuario)));
  revisar(usu[0] === 'Gabriele' && usu[1] === '', 'el nombre de cada persona queda solo en su teléfono', usu);
  revisar(await foto(D) === await foto(A), 'dueño y ayudante quedan iguales');
};

// Lo que encontró la revisión completa del 23 dic 2026
PRUEBAS.revision = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(async () => { await sb.from('comprobantes').delete().eq('academia_id', nbAcad.id); });
  const enero = '2027-01-10', J = await telefonoEnFecha(DUENO, enero);
  await J.page.evaluate(() => {
    S.ajustes.descuentoPct = 10; S.ajustes.descuentoMetodos = ['Zelle'];
    const al = (nombre, tarifa, alta, familia) => S.alumnos.push({ nombre, tarifa, activo: true, tipo: 'Mensual', alta: ymDe(alta), whatsapp: '', familia });
    al('Sube Precio', 60, -4, ''); al('Desc Uno', 60, 0, ''); al('<img src=x onerror=window.MALO=1>', 60, 0, '"><script>window.MALO=1</script>');
    for (let m = -4; m <= -1; m++) S.ingresos.push({ id: ++S.seq, fecha: ymDe(m) + '-05', alumno: 'Sube Precio', concepto: 'Mensualidad', metodo: 'Binance', monto: m === -4 ? 20 : 60, ym: ymDe(m), nota: '<img src=x onerror=window.MALO=1>', bs: '', tasa: '', por: '<img src=x onerror=window.MALO=1>' });
    guardar(); refrescar();
  });
  revisar(await sincronizar(J), 'los datos de la revisión se suben');
  // Subir la mensualidad no crea deudas en los meses ya pagados
  await J.page.evaluate(() => { cerrar(); abrirEditar('Sube Precio'); });
  await J.page.fill('#eaTar', '70');
  revisar(await J.page.locator('#eaDesde').isVisible(), 'al cambiar la mensualidad pregunta desde qué mes');
  await toca(J, '[data-act="guardar-alu"]');
  const sp = await J.page.evaluate(() => [deudaAnio(buscar('Sube Precio')), estado(buscar('Sube Precio'), -1).e, estado(buscar('Sube Precio'), -1).esp, estado(buscar('Sube Precio'), 0).tar]);
  revisar(sp[0] === 110 && sp[1] === 'ok' && sp[2] === false && sp[3] === 70, 'los meses pagados siguen pagados y enero queda en $70 (debe $40 de septiembre + $70)', sp);
  // Septiembre se puede cobrar en enero desde la ficha, aunque hayan pasado más de 3 meses
  await J.page.evaluate(() => { cerrar(); verAlumno('Sube Precio'); });
  revisar(await J.page.locator('#mkMes option[value="-4"]').count() === 1, 'se puede ajustar un mes viejo desde la ficha');
  await toca(J, '[data-act="cobrar-ficha"]');
  revisar(JSON.stringify(await J.page.evaluate(() => reg.meses)) === '[-4]' && await J.page.locator('[data-act="mes"][data-m="-4"]').isVisible(), 'Registrar empieza por la deuda más vieja');
  await J.page.evaluate(() => { reg = nuevoReg(); ir('ini'); verReporte(); });
  revisar(/Diciembre 2026/.test(await J.page.locator('.sheet.on').innerText()), 'en enero, la lista de quién debe incluye diciembre');
  await J.page.evaluate(() => cerrar());
  // Nada escrito por alguien se ejecuta como código
  for (const v of ['ini', 'cob', 'alu', 'fin']) await J.page.evaluate(v => { ir(v); refrescar(); }, v);
  await J.page.evaluate(() => { verAlumno('<img src=x onerror=window.MALO=1>'); }); await J.page.waitForTimeout(300);
  await J.page.evaluate(() => { cerrar(); verAlumno('Sube Precio'); }); await J.page.waitForTimeout(300);
  revisar(!(await J.page.evaluate(() => window.MALO)), 'un nombre con código no se ejecuta');
  // La familia paga justo lo que dice el descuento: queda saldada
  await sincronizar(J);
  const url = await linkDe(J, 'Desc Uno'), F = await telefonoEnFecha('familia', enero, url);
  await F.page.waitForSelector('#repIn .rep-head:not(.esq)');
  revisar(/\$54/.test(await F.page.locator('#repIn').innerText()), 'la familia ve el precio con descuento ($54)');
  revisar(await familiaReporta(F, 54, false, '778899'), 'la familia manda los $54');
  await F.page.reload(); await F.page.waitForSelector('#repIn .rep-head:not(.esq)');
  const tx = await F.page.locator('#repIn').innerText();
  revisar(!/Detalle[\s\S]*Te falta\s*\$6/.test(tx), 'no le dice que le faltan $6', tx.slice(0, 300));
  await cerrarTel(F);
  // El dueño le pone familia antes de aprobar: el comprobante y el link no se pierden
  await J.page.evaluate(() => { cerrar(); S.alumnos.find(a => a.nombre === 'Desc Uno').familia = 'Familia ' + Date.now(); guardar(); });
  await sincronizar(J);
  revisar(await linkDe(J, 'Desc Uno') === url, 'al ponerle familia a un alumno, su link sigue siendo el mismo');
  const idC = await hasta(() => J.page.evaluate(() => (pendientes()[0] || {}).id), 15000);
  revisar(!!idC, 'el comprobante sigue en la bandeja después de cambiar la familia');
  await J.page.evaluate(id => { cerrar(); abrirAprobar(id); }, idC);
  await toca(J, '[data-act="rep-ok"]');
  await J.page.waitForSelector('[data-act="deshacer-pago"]', { state: 'visible' });
  revisar(await J.page.evaluate(() => estado(buscar('Desc Uno'), 0).debe) === 0, 'al aprobar los $54 el mes queda saldado');
  // Deshacer lo devuelve a la bandeja, y "Ajustar" también lo anota una sola vez
  await toca(J, '[data-act="deshacer-pago"]'); await sincronizar(J);
  revisar(await J.page.evaluate(() => [pendientes().length, estado(buscar('Desc Uno'), 0).debe].join()) === '1,60', 'deshacer lo devuelve a la bandeja');
  await J.page.evaluate(id => ajustarReporte(id), await J.page.evaluate(() => pendientes()[0].id));
  await toca(J, '[data-act="confirmar"]'); await toca(J, '[data-act="guardar-pago"]');
  await J.page.waitForSelector('[data-act="deshacer-pago"]', { state: 'visible', timeout: 10000 });
  await sincronizar(J);
  const cs = await J.page.evaluate(async () => (await sb.from('comprobantes').select('estado').eq('academia_id', nbAcad.id)).data.map(x => x.estado).join());
  revisar(cs === 'aprobado' && await J.page.evaluate(() => S.ingresos.filter(r => r.alumno === 'Desc Uno').length) === 1, 'ajustar y guardar deja el comprobante aprobado y un solo pago', cs);
  // Sin tasa del BCV no se inventa una
  const tasa = await J.page.evaluate(() => { const b = BCV; BCV = {}; const m = S.tasaManual; S.tasaManual = null; const t = tasaActual(); BCV = b; S.tasaManual = m; return t; });
  revisar(tasa === null, 'sin la tasa del BCV la app no inventa una', tasa);
  revisar(await J.page.evaluate(() => { const b = BCV; BCV = { dolar: { valor: 948.9664 } }; const r = [numTasa('948.966'), numTasa('1.015,76'), numTasa('948,97')]; BCV = b; return r.join(); }) === '948.966,1015.76,948.97', 'la tasa se entiende con punto o con coma');
  // Si se daña la copia del teléfono, no se borra nada en el servidor
  const n0 = (await servidor(J)).alumnos.length;
  await J.page.evaluate(() => localStorage.setItem(KEY, 'dañado')); await J.page.reload();
  await J.page.waitForFunction(() => typeof conectado === 'function' && conectado() && S.alumnos.length > 0, null, { timeout: 20000 }).catch(() => { });
  await sincronizar(J);
  revisar((await servidor(J)).alumnos.length === n0 && await J.page.evaluate(() => S.alumnos.length) === n0, 'si se daña la copia del teléfono, el servidor no pierde nada', n0);
  // La app que se queda abierta pasa sola al día siguiente
  await Promise.all([J.page.waitForNavigation({ timeout: 15000 }).catch(() => { }), J.page.evaluate(() => { localStorage.setItem('pilas-prueba-hoy', '2027-02-01'); revisarDia(); })]);
  await J.page.waitForFunction(() => typeof MES_HOY !== 'undefined');
  // (la prueba vuelve a poner el 10 de enero al abrir: basta con que haya recargado)
  revisar(await J.page.evaluate(() => performance.getEntriesByType('navigation')[0].type) === 'reload', 'si cambia el día con la app abierta, se actualiza sola');
  // Un ayudante no ve ajustes que no puede guardar
  await A.page.evaluate(() => { cerrar(); abrirAjustes(); });
  revisar(await A.page.locator('#ajPago').count() === 0 && await A.page.locator('#ajUsu').count() === 1, 'el ayudante solo ve su nombre en Ajustes');
  await A.page.evaluate(() => cerrar());
  // Desde otra academia no se puede apuntar a un alumno de esta
  const alu = (await servidor(J)).alumnos[0], i = await telefono(INTRUSO);
  let mias = i.academias.find(x => x.rol === 'dueno');
  if (!mias) mias = { academia_id: await i.page.evaluate(async () => (await sb.rpc('crear_academia', { p_nombre: 'Intruso (pruebas)' })).data) };
  {
    const x = await i.page.evaluate(async ([ac, al]) => { const o = {};
      o.pago = (await sb.from('pagos').insert({ academia_id: ac, alumno_id: al, alumno_nombre: 'x', fecha: '2027-01-01', concepto: 'Mensualidad', mes_que_cubre: '2027-01-01', monto_usd: 60 })).error?.message;
      o.marca = (await sb.from('marcas').insert({ academia_id: ac, alumno_id: al, mes: '2027-01-01', tipo: 'Pausa' })).error?.message; return o; }, [mias.academia_id, alu.id]);
    revisar(x.pago === 'OTRA_ACADEMIA' && x.marca === 'OTRA_ACADEMIA', 'otra academia no puede anotarle pagos ni marcas a un alumno de esta', x);
  }
  await cerrarTel(i);
  await J.page.evaluate(() => { S.ajustes.descuentoPct = 0; S.ajustes.descuentoMetodos = []; guardar(); });
  await sincronizar(J); await cerrarTel(J);
  await D.page.evaluate(async () => { await sb.from('comprobantes').delete().eq('academia_id', nbAcad.id); });
  await sincronizar(D); await sincronizar(A);
};

// Toques al azar en los dos teléfonos a la vez, como un niño con el teléfono
const NO_TOCAR = /^(nb-salir|nb-salir-ya|nb-entrar|lg-|vaciar|confirm-vaciar|importar|confirm-importar|restaurar|confirm-restaurar|respaldo|lista-archivo|excel|instalar|instalar-ya|como-excel)/;
async function mono(t, n, semilla) {
  let x = semilla; const azar = k => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x % k; };
  const vistos = {};
  for (let i = 0; i < n; i++) {
    try {
      // A veces escribe algo en un campo visible (menos el nombre de la academia: las pruebas la buscan por su nombre)
      if (azar(4) === 0) {
        const ins = t.page.locator('.sheet.on input:visible:not(#ajAcad), .sheet.on select:visible, main input:visible:not(#ajAcad)');
        const c = await ins.count();
        if (c) {
          const el = ins.nth(azar(c)), tipo = await el.evaluate(e => e.tagName === 'SELECT' ? 'select' : e.type);
          if (tipo === 'select') { const ops = await el.locator('option').evaluateAll(o => o.map(z => z.value)); if (ops.length) await el.selectOption(ops[azar(ops.length)], { timeout: 1000 }); }
          else if (tipo === 'date') await el.fill('2026-' + String(1 + azar(12)).padStart(2, '0') + '-1' + azar(9), { timeout: 1000 });
          else if (tipo !== 'file' && tipo !== 'checkbox') await el.fill(['12', '45,5', 'María José', '', '0414 555 1234', '9999', 'Ñandú 🎾'][azar(7)], { timeout: 1000 });
        }
      }
      const acts = await t.page.evaluate(() => (document.querySelectorAll('[data-mono]').forEach(e => delete e.dataset.mono), [...document.querySelectorAll('[data-act],[data-tab],#sello')].filter(e => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.pointerEvents === 'none') return false; const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return top && (top === e || e.contains(top)); }).map((e, i) => { e.dataset.mono = i; return e.dataset.act || (e.dataset.tab ? 'tab:' + e.dataset.tab : 'sello'); })));
      const ok = acts.map((a, i) => [a, i]).filter(([a]) => !NO_TOCAR.test(a));
      if (!ok.length) { await t.page.evaluate(() => { cerrar(); ir('ini'); }); continue; }
      // Prefiere los botones que ha tocado menos, para recorrer toda la app
      const peso = ok.map(([a]) => 1 / (1 + (vistos[a] || 0)) ** 2), total = peso.reduce((x, y) => x + y, 0);
      let r = azar(1e6) / 1e6 * total, k = 0; while (k < ok.length - 1 && (r -= peso[k]) > 0) k++;
      const [act, idx] = ok[k];
      vistos[act] = (vistos[act] || 0) + 1;
      await t.page.locator('[data-mono="' + idx + '"]').click({ timeout: 1500 });
      if (azar(10) === 0) await t.page.evaluate(() => { const s = document.querySelector('.sheet.on'); if (s) cerrar(); });
    } catch (e) { if (/Target closed|has been closed/.test(String(e))) throw e; if (process.env.PILAS_DEBUG) console.log('    mono:', String(e).split('\n')[0].slice(0, 160)); }
  }
  return vistos;
}
// Pegar la lista completa: lo que se entiende, lo que se avisa y lo que queda guardado
PRUEBAS.lista = async () => {
  await vaciarTodo(D); await sincronizar(A); const p = D.page;
  const leer = t => p.evaluate(t => { const r = PilasLista.leer(t); return { l: r.alumnos.map(a => [a.nombre, a.monto, a.tel, a.familia].join('|')), fuera: r.fuera.length }; }, t);
  const es = async (t, l, fuera, q) => { const r = await leer(t); revisar(r.l.join('\n') === l.join('\n') && r.fuera === fuera, 'lista: ' + q, r); };
  await es('N°\tNombre\tApellido\tEdad\tMensualidad\tTeléfono\n1\tSOFÍA\tMARTÍNEZ\t9\t$60,00\t4141234567\n2\tDIEGO\tDE LA ROSA\t11\t50\t0424-765.43.21\n\t\tTOTAL\t\t110\t', ['Sofía Martínez|60|04141234567|', 'Diego de la Rosa|50|04247654321|'], 1, 'tabla de Excel con encabezados');
  await es('1\tAna Gil\t12\t60\t0414 123 4567\n2\tLuis Paz\t10\t50\t0424 7654321', ['Ana Gil|60|04141234567|', 'Luis Paz|50|04247654321|'], 0, 'tabla sin encabezados, con número y edad');
  await es('Nombre\tFamilia\tMonto Bs\tMonto $\nAna Gil\tGil\t57000\t60', ['Ana Gil|60||Gil'], 0, 'toma los dólares y no los bolívares');
  await es('[30/12/26, 8:01:22 p. m.] Orlando: Lista de alumnos\n1. Sofía Martínez 60$ 0414 123 4567\n2) Diego Rojas - 50 - +58 424 765 43 21\n*Valeria Pérez* 45,5\n• José O\'Brien: $1.200\n- Andrés Gil 🎾\nTotal 215', ['Sofía Martínez|60|04141234567|', 'Diego Rojas|50|04247654321|', 'Valeria Pérez|45.5||', "José O'Brien|1200||", 'Andrés Gil|0||'], 2, 'mensaje de WhatsApp');
  await es('Ana Gil Sub 12 60\nLuis Paz 9 años 50\nEva Ruiz V-12.345.678 40\nIván Mar Bs 57.000\nPía Sol +34 612 345 678 70', ['Ana Gil|60||', 'Luis Paz|50||', 'Eva Ruiz|40||', 'Iván Mar|0||', 'Pía Sol|70|+34612345678|'], 0, 'categoría, edad, cédula y bolívares no son el monto');
  await es('Sofía Martínez, Diego Rojas y Ana Pérez', ['Sofía Martínez|0||', 'Diego Rojas|0||', 'Ana Pérez|0||'], 0, 'todos en una línea');
  await es('Martínez, Sofía\nRojas, Diego', ['Sofía Martínez|0||', 'Diego Rojas|0||'], 0, 'apellido y nombre');
  await es('Sofía Martínez\n0414-1234567\n60\nDiego Rojas\n50', ['Sofía Martínez|60|04141234567|', 'Diego Rojas|50||'], 0, 'los datos en la línea de abajo');
  // De verdad, tocando
  await p.evaluate(() => { S.alumnos.push({ nombre: 'Sofia Martinez', tarifa: 60, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: '' }); guardar(); cerrar(); refrescar(); ir('alu'); });
  await toca(D, '[data-act="nuevo"]'); await toca(D, '.sheet [data-act="lista"]');
  await p.locator('#liTxt').fill('Sofía Martínez 60\nAna Pérez Gil 60 0414 555 1234\nLuis Pérez Gil 50 04145551234\nDiego Rojas\nDiego Rojas 40\nIván Paz 57000\nEva <b>Ruiz</b> 45\nMartes y jueves');
  await p.evaluate(() => { cerrar(); abrirLista(); }); // lo pegado no se pierde al cerrar
  await toca(D, '[data-act="lista-ver"]'); const hoja = () => p.locator('.sheet').innerText();
  let h = await hoja();
  revisar(/Agregar 5 alumnos/.test(h) && /Sofía Martínez \(ya está en pilas\), Diego Rojas \(repetido en la lista\)/i.test(h) && /Martes y jueves/.test(h), 'dice cuántos van, cuáles no y qué no entendió', h);
  revisar(/Ana Pérez Gil y Luis Pérez Gil/.test(h) && /va en dólares/.test(h), 'reconoce hermanos por el WhatsApp y avisa del monto en bolívares');
  await toca(D, '[data-act="lista-ok"]'); revisar(await p.evaluate(() => S.alumnos.length) === 1 && /Faltan 2 mensualidades/.test(await p.locator('#toastTxt').textContent()), 'sin mensualidad no agrega a nadie');
  await p.locator('[data-lim]').nth(2).fill('55'); await p.locator('[data-li]').nth(3).uncheck(); await toca(D, '[data-act="lista-ok"]');
  await sincronizar(D); await sincronizar(A); const v = await servidor(D), de = n => v.alumnos.find(a => a.nombre === n) || {};
  revisar(v.alumnos.length === 5 && +de('Diego Rojas').tarifa === 55 && !de('Iván Paz').id && de('Ana Pérez Gil').familia_id && de('Ana Pérez Gil').familia_id === de('Luis Pérez Gil').familia_id, 'quedan guardados con su mensualidad y los hermanos juntos', v.alumnos.map(a => [a.nombre, a.tarifa, a.familia]));
  revisar(await foto(D) === await foto(A), 'el ayudante ve la misma lista');
  const t0 = Date.now(); await p.evaluate(() => { pegada.txt = Array.from({ length: 300 }, (_, i) => 'Alumno Largo ' + 'ABCDEFGHIJ'[i % 10] + 'abcdefghij'[(i / 10 | 0) % 10] + 'klmnopqrst'[(i / 100 | 0) % 10] + ' 50').join('\n'); abrirLista(); }); await toca(D, '[data-act="lista-ver"]'); await toca(D, '[data-act="lista-ok"]');
  revisar(await sincronizar(D) && (await servidor(D)).alumnos.length === 305, '300 alumnos de una vez', Date.now() - t0);
  // El archivo: dos pestañas de alumnos, una de gastos, títulos arriba y uno retirado
  await vaciarTodo(D); await p.evaluate(() => { cerrar(); ir('alu'); }); await toca(D, '[data-act="lista"]');
  const subir = async f => { const [c] = await Promise.all([p.waitForEvent('filechooser'), toca(D, '[data-act="lista-archivo"]')]); await c.setFiles(f); };
  await subir({ name: 'foto.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from([137, 80, 78, 71, 0, 0, 0]) });
  revisar(await hasta(async () => /no es un Excel/.test(await p.locator('#toastTxt').textContent()), 5000), 'una foto no es un Excel');
  await subir({ name: 'viejo.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from([0xD0, 0xCF, 0x11, 0xE0]) });
  revisar(await hasta(async () => /formato viejo/.test(await p.locator('#toastTxt').textContent()), 5000), 'un Excel viejo dice cómo guardarlo');
  await subir({ name: 'lista.csv', mimeType: 'text/csv', buffer: Buffer.from('Nombre;Mensualidad;Teléfono\r\n"Peña, Sofía";60,50;0414-1234567\r\nIván Núñez;50;\r\n', 'latin1') });
  await hasta(() => p.locator('#liOk').isVisible(), 5000); h = await hoja();
  revisar(/Sofía Peña/.test(h) && /Iván Núñez/.test(h) && await p.locator('[data-lim]').first().inputValue() === '60,5', 'un CSV de Excel, con sus acentos', h);
  await toca(D, '[data-act="lista-volver"]');
  await p.evaluate(() => { const d = new DataTransfer(); d.items.add(new File(['Nombre,Mensualidad\nEva Mar,40'], 'l.csv')); document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: d })); });
  revisar(await hasta(async () => /Eva Mar/.test(await hoja()), 5000), 'se puede arrastrar el archivo');
  await toca(D, '[data-act="lista-volver"]'); await subir(path.join(RAIZ, 'tests/v1/lista-ejemplo.xlsx')); await hasta(() => p.locator('#liHoja').isVisible(), 5000); h = await hoja();
  revisar(/Agregar 3 alumnos/.test(h) && /Inactivo en tu lista/.test(h) && !/Gastos/.test(h), 'el Excel: el retirado sale sin marca y los gastos no cuentan', h);
  await p.locator('#liHoja').selectOption('-1'); await p.locator('#liTar').fill('55'); h = await hoja();
  revisar(/Agregar 4 alumnos/.test(h) && /Sofía Martínez \(repetido/i.test(h), 'con todas las pestañas no repite a nadie', h);
  await p.locator('#liMes').selectOption({ index: 2 }); await toca(D, '[data-act="lista-ok"]'); await sincronizar(D); const x = (await servidor(D)).alumnos, dx = n => x.find(a => a.nombre === n) || {};
  revisar(x.length === 4 && +dx('Ana Gil').tarifa === 55 && +dx('Diego Rojas').tarifa === 50 && dx('Diego Rojas').whatsapp === '04247654321' && dx('Luis Peña').alta > new Date().toISOString().slice(0, 10), 'quedan guardados con lo que traía el Excel', x.map(a => [a.nombre, a.tarifa, a.whatsapp, a.alta]));
};

PRUEBAS.monos = async () => {
  await vaciarTodo(D);
  await sembrar(D, 25, 60, { marcas: 5, precios: 3, gastos: 4 });
  await sincronizar(D); await sincronizar(A);
  const [vd, va] = await Promise.all([mono(D, MONOS, 7), mono(A, MONOS, 99)]);
  const todos = new Set([...Object.keys(vd), ...Object.keys(va)]);
  const html = fs.readFileSync(path.join(RAIZ, 'v1/index.html'), 'utf8');
  const existen = [...new Set([...html.matchAll(/case '([a-z0-9-]+)'/g)].map(m => m[1]))].filter(a => !NO_TOCAR.test(a));
  const faltan = existen.filter(a => !todos.has(a));
  console.log('    toques al azar, botones distintos: dueño ' + Object.keys(vd).length + ', ayudante ' + Object.keys(va).length + '; de los ' + existen.length + ' de la app no salieron al azar (las pruebas de arriba cubren los importantes): ' + faltan.join(' '));
  for (const t of [D, A]) await t.page.evaluate(() => { cerrar(); ir('ini'); });
  const ok1 = await sincronizar(D, 40000), ok2 = await sincronizar(A, 40000);
  await sincronizar(D);
  revisar(ok1 && ok2, 'después de los toques al azar todo se sube', [await estado(D), await estado(A)]);
  const fd = await foto(D), fa = await foto(A);
  revisar(fd === fa, 'dueño y ayudante terminan iguales');
  revisar(await fotoFresca(DUENO) === fd, 'el servidor tiene lo mismo que los teléfonos');
  revisarErrores(D); revisarErrores(A);
};

PRUEBAS.logo = async () => {
  await vaciarTodo(D); await sembrar(D, 2, 0); await sincronizar(D); await sincronizar(A);
  const png = await D.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 500; const g = c.getContext('2d'); g.fillStyle = '#146e50'; g.fillRect(300, 100, 300, 300); return c.toDataURL('image/png').split(',')[1]; });
  await D.page.evaluate(() => abrirAjustes());
  await D.page.setInputFiles('#ajLogo', { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  revisar(await hasta(() => D.page.evaluate(() => logoOk(AJ().logo))), 'el dueño sube el logo de la academia');
  await D.page.fill('#ajLugar', 'San Antonio');
  await D.page.locator('[data-act="guardar-ajustes"]').click(); await sincronizar(D); await sincronizar(A);
  revisar(await A.page.evaluate(() => !!document.querySelector('#academyLine .ac-logo')), 'el ayudante ve el logo');
  revisar(await A.page.evaluate(() => logoOk(AJ().logoRec) && AJ().lugar === 'San Antonio'), 'el ayudante recibe el logo del recibo y dónde queda la academia');
  revisar(await A.page.evaluate(async () => { await cargarLetras(); return document.fonts.check("600 20px 'Recibo Cifra'") && document.fonts.check('600 20px Recibo'); }), 'las letras del recibo cargan');
  await A.page.evaluate(() => abrirAjustes());
  revisar(await A.page.locator('#ajLogo').count() === 0, 'el ayudante no puede cambiar el logo');
  await A.page.evaluate(() => cerrar());
  const enLink = await D.page.evaluate(async () => { const { data, error } = await sb.rpc('familia_ver', { p_token: Object.values(S.tokens)[0] }); return !error && logoOk(data.academia.ajustes.logo); });
  revisar(enLink, 'el link de la familia trae el logo');
  await D.page.evaluate(() => ponerLogo('')); await sincronizar(D); await sincronizar(A);
  revisar(await A.page.evaluate(() => !AJ().logo && !AJ().logoRec && !document.querySelector('#academyLine .ac-logo')), 'al quitarlo desaparece en todos');
};

// Las preguntas de bienvenida: se recorren completas, sin crear academias de más en el servidor
PRUEBAS.bienvenida = async () => {
  const i = await telefono(INTRUSO), p = i.page;
  const abrir = () => p.evaluate(e => {
    window.__crear = []; window.__resp = []; window.__ajustes = [];
    if (!window.__rpc) { window.__rpc = sb.rpc.bind(sb); window.__from = sb.from.bind(sb); }
    sb.rpc = (f, a) => { if (f === 'crear_academia') { __crear.push(a); return Promise.resolve({ data: '00000000-0000-4000-8000-000000000001', error: null }); } if (f === 'guardar_bienvenida') __resp.push(a); return __rpc(f, f === 'guardar_bienvenida' ? { ...a, p_academia: null } : a); };
    sb.from = t => t === 'academias' ? { update: d => ({ eq: async () => { __ajustes.push(d); return {}; } }) } : __from(t);
    usarAcademia = a => { window.__entro = a; }; salirCuenta = () => { window.__salio = true; };
    lg.email = e; lg.academias = []; mostrarLogin('crear'); abrirBienvenida();
  }, INTRUSO);
  const titulo = () => p.locator('#bienvenida h1').innerText();
  const paso = async re => revisar(await hasta(async () => re.test(await titulo()), 5000, 60), 'bienvenida: sale ' + re.source, await titulo());
  const sig = async () => { await esperar(250); await p.locator('#bienvenida #sig').click(); };
  await p.evaluate(e => sessionStorage.removeItem(K_SRV + '-bienvenida-' + e), INTRUSO);
  await abrir(); await paso(/Epaa/); await sig();
  await paso(/administras/); await p.locator('#bienvenida [data-k=tenis]').click(); await hasta(async () => /tenis/.test(await p.locator('#bienvenida #sig').innerText())); await sig();
  await paso(/llama/); revisar(await p.locator('#bienvenida #sig').isDisabled(), 'sin nombre no se puede seguir');
  revisar(!await p.locator('#bienvenida #salta').isVisible(), 'el nombre no se puede saltar');
  await p.locator('#bienvenida #nom').fill('Academia <b>Ñandú</b>'); await sig();
  await paso(/alumnos/); await p.locator('#bienvenida #gente').focus(); await p.keyboard.press('PageUp'); await sig();
  await paso(/cuentas/);
  // Si el teléfono recarga la página a mitad de camino, sigue donde iba
  await p.reload(); await p.waitForFunction(() => typeof sb !== 'undefined' && window.PilasBienvenida); await abrir(); await paso(/cuentas/);
  await p.locator('#bienvenida [data-k=cuaderno]').click(); await sig();
  for (const v of [2, 2, 0, 1, 0]) { await esperar(700); await p.locator('#bienvenida #tres [data-v="' + v + '"]').click(); }
  await paso(/cansa/); await p.locator('#bienvenida [data-k=capture]').click(); await sig();
  await paso(/horas/); await p.locator('#bienvenida #aro').focus(); await p.keyboard.press('PageUp'); await sig();
  await paso(/pagan/); await p.locator('#bienvenida [data-k=Zelle]').click(); await p.locator('#bienvenida [data-k="Otra forma"]').click(); await sig();
  await paso(/15 días|15.días/); revisar(await p.locator('#bienvenida .claro b b').count() === 0 && /<b>Ñandú/.test(await p.locator('#bienvenida .claro').innerText()), 'el nombre se muestra como texto, no como código');
  await sig(); await hasta(() => p.evaluate(() => /0001$/.test(window.__entro?.academia_id || '')));
  const r = await p.evaluate(() => ({ c: __crear, a: __ajustes, e: window.__entro, u: __resp.at(-1) }));
  revisar(r.c.length === 1 && r.c[0].p_nombre === 'Academia <b>Ñandú</b>' && r.c[0].p_emoji === '🎾' && r.e && r.e.rol === 'dueno', 'crea una sola academia, con su nombre y lo que enseña', r.c);
  revisar(JSON.stringify(r.a[0]?.ajustes.metodos) === '["Zelle"]', 'guarda las formas de pago', r.a);
  revisar(r.u.p_academia && r.u.p_respuestas.cuantos === 10 && r.u.p_respuestas.horas === 10 && r.u.p_respuestas.cansa === 'capture', 'manda las respuestas con la academia', r.u);
  // Condominio: camino corto, sin crear academia
  await abrir(); await paso(/Epaa/); await sig(); await paso(/administras/); await p.locator('#bienvenida #acondo').click();
  await hasta(async () => /condominio/.test(await p.locator('#bienvenida #sig').innerText())); revisar(await p.locator('#bienvenida #avc').isVisible(), 'al condominio se le avisa desde el principio'); await sig();
  await paso(/edificio/); await p.locator('#bienvenida #salta').click(); await paso(/apartamentos/); await p.locator('#bienvenida #salta').click(); await paso(/quincena/); await p.locator('#bienvenida #salta').click();
  await paso(/todavía no es/); await sig(); await paso(/Anotado/);
  revisar(await p.evaluate(() => !__crear.length && __resp.at(-1).p_respuestas.avisar === true), 'el condominio queda anotado y no crea academia');
  await p.locator('#bienvenida #salir').click(); revisar(await p.evaluate(() => window.__salio === true), 'se puede salir de la cuenta');
  // Seguridad
  const s = await p.evaluate(async ac => { const o = {}; o.leer = (await __from('bienvenidas').select('*')).error ? 'error' : 'leyó'; o.escribir = (await __from('bienvenidas').insert({ respuestas: {} })).error ? 'error' : 'entró';
    o.ajena = (await __rpc('guardar_bienvenida', { p_respuestas: { que: 'x' }, p_academia: ac })).error?.message; o.enorme = (await __rpc('guardar_bienvenida', { p_respuestas: { que: 'x'.repeat(9000) } })).error?.message; o.real = (await __rpc('guardar_bienvenida', { p_respuestas: { que: 'tenis' } })).error?.message || 'bien'; return o; }, await D.page.evaluate(() => nbAcad.id));
  revisar(s.leer === 'error' && s.escribir === 'error', 'nadie lee ni escribe las respuestas directo en la tabla', s);
  revisar(s.ajena === 'NO' && s.enorme === 'RESPUESTAS' && s.real === 'bien', 'solo se guardan respuestas propias y de tamaño normal', s);
  await cerrarTel(i);
  const orden = await D.page.evaluate(() => { const a = S.ajustes.metodos; S.ajustes.metodos = ['Binance']; const o = metodosOrd(); S.ajustes.metodos = a; return o; });
  revisar(orden[0] === 'Binance' && orden.length === 4, 'las formas de pago elegidas salen primero y no se pierde ninguna', orden);
};

// "Borrar todos los datos de la academia" no deja nada: ni familias, ni comprobantes, ni sus fotos
PRUEBAS.borrarTodo = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(() => { S.alumnos.push({ nombre: 'Borra Todo', tarifa: 60, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: 'Borra' }); guardar(); refrescar(); });
  await sincronizar(D);
  const url = await linkDe(D, 'Borra Todo'), tok = url.split('#f=')[1];
  const f = await familia(url);
  revisar(await familiaReporta(f, 60, true, 'BT-1'), 'la familia manda un comprobante con foto');
  // Una foto suelta: subió, pero el reporte no llegó a guardarse
  const suelta = await f.page.evaluate(async t => { const { error } = await sb.storage.from('comprobantes').upload('f/' + t + '/suelta.png', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })); return error ? error.message : ''; }, tok);
  revisar(suelta === '', 'queda una foto suelta de prueba', suelta);
  const fotos = t => t.page.evaluate(async t => { const { data, error } = await sb.storage.from('comprobantes').list('f/' + t); return error ? 'error' : data.length; }, tok);
  revisar(await fotos(D) === 2, 'el dueño ve las dos fotos', await fotos(D));
  await A.page.evaluate(async t => { const c = sb.storage.from('comprobantes'), { data } = await c.list('f/' + t); await c.remove((data || []).map(x => 'f/' + t + '/' + x.name).concat('f/' + t + '/suelta.png')); }, tok);
  revisar(await fotos(D) === 2, 'el ayudante no puede borrar las fotos', await fotos(D));
  await sincronizar(D);
  await D.page.evaluate(() => abrirAjustes()); await toca(D, '[data-act="vaciar"]');
  const boton = D.page.locator('[data-act="confirm-vaciar"]');
  revisar(await boton.isDisabled(), 'sin escribir el nombre no se puede borrar');
  await D.page.fill('#vaNom', 'otra cosa'); revisar(await boton.isDisabled(), 'con otro nombre tampoco');
  await D.page.fill('#vaNom', ACADEMIA.toUpperCase()); revisar(await boton.isEnabled(), 'con el nombre sí, aunque vaya en mayúsculas');
  await D.page.waitForFunction(() => !shCorriendo); // mientras guarda, el botón pide esperar
  await Promise.all([D.page.waitForNavigation({ timeout: 60000 }), boton.click()]);
  await D.page.waitForFunction(() => typeof conectado === 'function' && conectado(), null, { timeout: 30000 });
  await sincronizar(D);
  const q = await D.page.evaluate(async () => { const o = {}; for (const t of ['alumnos', 'pagos', 'gastos', 'marcas', 'precios_especiales', 'familias', 'comprobantes']) { const { data, error } = await sb.from(t).select('academia_id').eq('academia_id', nbAcad.id); o[t] = error ? 'error' : data.length; } return o; });
  revisar(Object.values(q).every(n => n === 0), 'no queda nada en el servidor', q);
  const abre = await D.page.evaluate(async r => { const { data } = await sb.storage.from('comprobantes').createSignedUrls(r, 60); return (data || []).filter(x => x.signedUrl).length; }, ['f/' + tok + '/suelta.png']);
  revisar(abre === 0, 'las fotos ya no se pueden abrir', abre);
  revisar(await D.page.evaluate(() => !!S.ajustes.academia), 'los ajustes se mantienen');
  await cerrarTel(f);
  await sincronizar(A);
};

// Lo que da la sensación de app bien hecha: letras propias, gestos, avisos que no tapan, teclado
PRUEBAS.acabado = async () => {
  const p = A.page;
  await p.evaluate(() => { cerrar(); ocultarToast(); });
  const letras = await p.evaluate(async () => { await document.fonts.ready; return [document.fonts.check('600 16px "DM Sans"'), document.fonts.check('800 16px Manrope'), performance.getEntriesByType('resource').filter(r => /fonts\.g/.test(r.name)).length]; });
  revisar(letras[0] && letras[1] && !letras[2], 'las letras salen de Pilas y no de Google', letras);
  await toca(A, 'nav.tabs [data-tab="alu"]');
  revisar(await p.evaluate(() => document.body.dataset.vista === 'alu' && !document.body.closest('[data-tab]')), 'la sección se marca sin robarse los toques');
  await toca(A, '[data-act="nuevo"]'); await p.waitForTimeout(450);
  revisar(await p.evaluate(() => { toast('Prueba', 'OK', ocultarToast, 3000); return new Promise(ok => setTimeout(() => { const r = $('toast').getBoundingClientRect(); ocultarToast(); ok(innerWidth >= 1024 || r.top < 40); }, 400)); }), 'con una hoja abierta, el aviso sale arriba y no tapa los botones');
  // Arrastrar la hoja hacia abajo la cierra; un tirón corto no
  const tirar = dy => p.evaluate(dy => { const y = sheet.getBoundingClientRect().top + 20, el = sheet.querySelector('.grab'); const ev = (t, v) => { const o = new Touch({ identifier: 1, target: el, clientX: 150, clientY: v }); el.dispatchEvent(new TouchEvent(t, { bubbles: true, cancelable: true, touches: t === 'touchend' ? [] : [o], changedTouches: [o] })); }; return new Promise(async ok => { ev('touchstart', y); for (let i = 1; i <= 6; i++) { ev('touchmove', y + dy * i / 6); await new Promise(r => setTimeout(r, 40)); } ev('touchend', y + dy); setTimeout(() => ok(sheet.classList.contains('on')), 450); }); }, dy);
  revisar(await tirar(30), 'un tirón corto no cierra la hoja');
  revisar(!(await tirar(320)), 'arrastrar la hoja hacia abajo la cierra');
};

// El ojo de la barra abre de una vez a todos los que deben, con los meses atrasados
PRUEBAS.quienDebe = async () => {
  await vaciarTodo(D); await sembrar(D, 4, 0); await sincronizar(D); await sincronizar(A);
  for (const t of [D, A]) {
    await t.page.evaluate(() => { cerrar(); ocultarToast(); ir('fin'); });
    const esp = await t.page.evaluate(() => { const l = D.alumnos.filter(a => a.activo && deudaAnio(a) > 0); return [l.length, money(r2(l.reduce((s, a) => s + deudaAnio(a), 0)))]; });
    revisar(esp[0] > 0 && +await t.page.locator('#ojo .ojo-c').innerText() === esp[0], 'el ojo dice cuántos deben', esp);
    await toca(t, '#ojo');
    revisar(await t.page.evaluate(() => document.querySelector('#qdMeses .on').dataset.m === String(MES_HOY)), 'abre en el mes actual');
    await toca(t, '#qdBtn'); await toca(t, '#qdMeses [data-m="99"]');
    const v = await t.page.evaluate(() => [document.querySelectorAll('.qd .falta-f').length, document.querySelector('.qd-hero .hv-big').textContent.replace(/,00$/, '')]);
    revisar(v[0] === esp[0] && v[1] === esp[1].replace(/,00$/, ''), 'la lista trae a todos y el total cuadra', [v, esp]);
    await toca(t, '.qd [data-act="wa-ojo"]');
    revisar(/pendiente/.test(await t.page.locator('#waTxt').inputValue()), 'desde la lista se cobra por WhatsApp');
    await toca(t, '.sheet [data-act="quien-debe"]');
    revisar(await t.page.locator('.qd-hero').isVisible(), 'y se vuelve a la lista');
    // Cada mes: cantidad, total y mensaje solo de ese mes
    for (const m of await t.page.locator('#qdPanel button').evaluateAll(b => b.map(x => +x.dataset.m).filter(x => x !== 99))) {
      await toca(t, '#qdBtn'); await toca(t, '#qdMeses [data-m="' + m + '"]');
      const w = await t.page.evaluate(m => { const l = D.alumnos.filter(a => a.activo && estado(a, m).debe > 0), h = document.querySelector('.qd-hero .hv-big'); return [document.querySelectorAll('.qd .falta-f').length, l.length, h ? h.textContent.replace(/,00$/, '') : '$0', money(r2(l.reduce((s, a) => s + estado(a, m).debe, 0))).replace(/,00$/, '')]; }, m);
      revisar(w[0] === w[1] && w[2] === w[3], 'al elegir un mes salen solo los que deben ese mes', [m, w]);
      if (!w[0]) continue;
      await toca(t, '.qd [data-act="wa-ojo"]');
      const x = await t.page.evaluate(m => { const ms = [...document.querySelector('#waTxt').value.matchAll(/^• .* – (\S+): /gm)].map(z => z[1]); return [ms.length, ms.every(z => z === MESL[m])]; }, m);
      revisar(x[0] > 0 && x[1], 'y el mensaje cobra solo ese mes', [m, x]);
      await toca(t, '.sheet [data-act="quien-debe"]');
      revisar(await t.page.evaluate(m => document.querySelector('#qdMeses .on').dataset.m === String(m), m), 'al volver sigue en el mes elegido');
    }
    await t.page.evaluate(() => cerrar());
  }
};

// Lo que trababa a un dueño nuevo (recorrido del 30 dic 2026): no repetir la contraseña, corregir el correo,
// cargar varios alumnos seguidos, decir dónde le pagan y encontrar lo que falta en un gasto
PRUEBAS.duenoNuevo = async () => {
  const ctx = await nuevoContexto(), q = await ctx.newPage();
  await q.goto(base + '/v1/#registro'); await q.waitForSelector('#lgPass', { state: 'visible' });
  revisar(await q.locator('[data-act="lg-registrar"]').isVisible(), 'el link «Regístrate» de la página abre directo Crear cuenta');
  await q.goto('about:blank');
  await ctx.route('**/auth/v1/signup*', r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"code":500,"msg":"x"}' }));
  await q.goto(base + '/v1/'); await q.waitForSelector('#lgPass', { state: 'visible' });
  await q.locator('[data-act="lg-paso"][data-v="registro"]').click();
  await q.fill('#lgEmail', 'nuevo@pilas.test'); await q.fill('#lgPass', 'academia123'); await q.locator('[data-act="lg-registrar"]').click();
  revisar(await hasta(async () => /fall/i.test(await q.locator('#toastTxt').innerText()) && await q.inputValue('#lgPass') === 'academia123', 15000), 'si crear la cuenta falla, la contraseña escrita se queda');
  await ctx.unroute('**/auth/v1/signup*');
  await ctx.route('**/auth/v1/signup*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: '00000000-0000-4000-8000-000000000009', email: 'nuevo@pilas.test', identities: [{ id: 'x' }] }) }));
  await q.locator('[data-act="lg-registrar"]').click(); await q.locator('h1', { hasText: 'Confirma tu correo' }).waitFor({ timeout: 15000 });
  revisar(!await q.locator('#toast.on').count(), 'el aviso de error no sigue en la pantalla que viene');
  await q.locator('#loginCaja [data-v="registro"]').click();
  revisar(await q.inputValue('#lgEmail') === 'nuevo@pilas.test', 'se puede volver a corregir el correo');
  await ctx.close();

  await vaciarTodo(D);
  const p = D.page, alumnos = () => p.evaluate(() => S.alumnos.map(a => a.nombre + ':' + a.tarifa + ':' + a.alta));
  await p.evaluate(() => { cerrar(); ir('alu'); abrirNuevo(); });
  const sig = await p.locator('#nvMes option').last().getAttribute('value');
  await p.fill('#nvNom', 'Seguido Uno'); await p.fill('#nvTar', '32,5'); await p.selectOption('#nvMes', sig); await toca(D, '[data-act="crear-otro"]');
  revisar(await p.inputValue('#nvNom') === '' && await p.inputValue('#nvTar') === '32,5' && await p.inputValue('#nvMes') === sig, 'al seguir con otro quedan la mensualidad y el mes');
  await p.fill('#nvNom', 'Seguido Dos'); await toca(D, '[data-act="crear-alumno"]'); await toca(D, '#toastBtn');
  await p.fill('#nvNom', 'Seguido Tres'); await toca(D, '[data-act="crear-alumno"]');
  const l = await alumnos();
  revisar(l.length === 3 && l.every(x => x.endsWith(':32.5:' + sig)), 'los tres alumnos quedan guardados', l);
  revisar(await p.evaluate(() => S.alumnos.every(a => estado(buscar(a.nombre), MES_HOY).debe === 0)), 'quien empieza el mes que viene no debe este');

  const pago = await p.evaluate(() => { const v = S.ajustes.datosPago; S.ajustes.datosPago = ''; S.alumnos[0].alta = ymDe(MES_HOY); guardar(); refrescar(); ir('ini'); return v; });
  revisar(await p.locator('.aviso-ini[data-act="datos-pago"]').isVisible(), 'Inicio recuerda decir dónde te pagan');
  await p.evaluate(() => recordar('Seguido Uno', true)); await toca(D, '#sheetBody [data-act="datos-pago"]');
  await toca(D, '[data-act="dp-ver"][data-v="Pago móvil"]'); await p.selectOption('#dp_banco', 'Banesco (0134)'); await p.fill('#dp_tel', '0414 123'); await p.fill('#dp_ced', '12.345.678'); await toca(D, '[data-act="dp-guardar"]');
  revisar(/11 números/.test(await p.locator('#toastTxt').textContent()) && await p.locator('#dp_tel').isVisible(), 'un teléfono incompleto no se guarda');
  await p.fill('#dp_tel', '+58 414-123.45.67'); await toca(D, '[data-act="dp-guardar"]');
  await toca(D, '[data-act="dp-ver"][data-v="Zelle"]'); await p.fill('#dp_cta', 'ana@correo.com'); await p.fill('#dp_nom', 'Ana Gil'); await toca(D, '[data-act="dp-guardar"]');
  await toca(D, '[data-act="dp-ver"][data-v="Otra forma"]'); await p.fill('#dp_otra', 'Efectivo en la cancha'); await toca(D, '[data-act="dp-guardar"]'); await toca(D, '[data-act="dp-listo"]');
  revisar((await p.inputValue('#waTxt')).includes('*Datos para pagar:*\nPago móvil\nBanco: Banesco (0134)\nTeléfono: 04141234567\nCédula: V-12345678\n\nZelle\nCorreo: ana@correo.com\nA nombre de: Ana Gil\n\nEfectivo en la cancha'), 'al terminar vuelve al cobro, ya con los datos', await p.inputValue('#waTxt'));
  const lp = await p.evaluate(() => { const v = t => { const x = leerPagos(t); return JSON.stringify([x.pagos, x.otra]); }, igual = t => textoPagos(leerPagos(t)) === t;
    return [igual(S.ajustes.datosPago), v('Pago móvil: Banesco, 0414-1234567, V-12.345.678\nZelle: ana@correo.com, Ana Gil\nBinance: 123456789'),
      ['Pago móvil prueba 0414', 'Zelle: ana@correo.com, Banco Chase', 'Zelle de mi mamá: ana@correo.com', 'Banesco 0134\n0414 1234567\n12345678', 'Pago móvil\nBanco: Banesco (0134)\nTeléfono: 04141234567\nCédula: V-12345678\nPreguntar por Ana', 'Zelle: a@b.com\nZelle: c@d.com'].map(v)]; });
  revisar(lp[0] && lp[1] === '[{"Pago móvil":{"banco":"Banesco (0134)","tel":"04141234567","ced":"V-12345678"},"Zelle":{"cta":"ana@correo.com","nom":"Ana Gil"},"Binance":{"cta":"123456789"}},""]', 'reconoce los datos que ya estaban escritos a mano', lp[1]);
  revisar(lp[2].slice(0, 5).every(x => x.startsWith('[{},"')) && JSON.parse(lp[2][4])[1].endsWith('Preguntar por Ana') && lp[2][5] === '[{"Zelle":{"cta":"a@b.com"}},"Zelle: c@d.com"]', 'lo que no entiende queda tal cual en «Otra forma»', lp[2]);
  await p.evaluate(() => { cerrar(); abrirAjustes(); }); await p.fill('#ajPct', '7'); await toca(D, '#ajPago'); await toca(D, '[data-act="dp-ver"][data-v="Zelle"]'); await toca(D, '[data-act="dp-quitar"]'); await toca(D, '[data-act="dp-listo"]');
  revisar(await p.inputValue('#ajPct') === '7' && /Pago móvil, Otra forma/.test(await p.locator('#ajPago').textContent()), 'desde Ajustes se quita una forma y no se pierde lo que se estaba cambiando');
  await toca(D, '[data-act="guardar-ajustes"]'); await sincronizar(D);
  revisar(await p.evaluate(async () => { const a = (await sb.from('academias').select('ajustes').eq('id', nbAcad.id).single()).data.ajustes; return a.descuentoPct === 7 && /Banesco/.test(a.datosPago) && !/Zelle/.test(a.datosPago); }), 'los datos para pagar quedan en el servidor');
  await p.evaluate(() => { S.ajustes.descuentoPct = 0; });
  await p.evaluate(v => { cerrar(); S.ajustes.datosPago = v; guardar(); refrescar(); }, pago);

  await p.evaluate(() => { abrirGasto(); $('gMonto').value = '20'; sheet.scrollTop = 9999; }); await esperar(400);
  await p.locator('[data-act="guardar-gasto"]').click();
  revisar(await hasta(() => p.evaluate(() => { const r = $('sheetBody').querySelector('[data-act="gcat"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 3000), 'si falta la categoría del gasto, la pantalla sube hasta ella');
  await p.evaluate(() => cerrar());
  revisar(!await p.locator('#toast.on.err').count(), 'al cerrar la hoja se va el aviso de error');
  await sincronizar(D);
};

// Medio mes: lo que pagó era lo que le tocaba y no queda debiendo
PRUEBAS.noDebeMas = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(() => { const ym = ymDe(MES_HOY); ['Medio Uno', 'Medio Dos', 'Medio Tres'].forEach(nombre => S.alumnos.push({ nombre, tarifa: 60, activo: true, tipo: 'Mensual', alta: ym, whatsapp: '', familia: '' }));
    ['Medio Uno', 'Medio Dos'].forEach(alumno => S.ingresos.push({ id: ++S.seq, fecha: HOY, alumno, concepto: 'Mensualidad', metodo: 'Zelle', monto: 30, ym, nota: '', bs: '', tasa: '', por: 'Prueba' })); guardar(); refrescar(); });
  await sincronizar(D); await sincronizar(A);
  const p = D.page, est = (t, n) => t.page.evaluate(n => { const s = estado(buscar(n), MES_HOY); return [s.e, s.debe]; }, n), es = (a, e, d) => a[0] === e && a[1] === d;
  revisar(es(await est(D, 'Medio Uno'), 'par', 30), 'pagó la mitad: debe $30');
  await p.evaluate(() => { ir('alu'); verAlumno('Medio Uno'); });
  await toca(D, '.sheet [data-act="no-debe"]');
  revisar(es(await est(D, 'Medio Uno'), 'ok', 0) && /Al día/.test(await p.locator('.sheet').innerText()), 'desde la ficha, "No debe más" lo deja al día');
  await toca(D, '#toastBtn');
  revisar(es(await est(D, 'Medio Uno'), 'par', 30) && /Debe/.test(await p.locator('.sheet').innerText()), 'y se puede deshacer');
  await toca(D, '.sheet [data-act="no-debe"]');
  await p.evaluate(() => { cobrar('Medio Dos', [MES_HOY]); });
  await toca(D, '#v-reg [data-act="no-debe"]');
  revisar(es(await est(D, 'Medio Dos'), 'ok', 0), 'también desde Registrar pago');
  await p.evaluate(() => { cobrar('Medio Tres', [MES_HOY]); });
  revisar(!await p.locator('#v-reg [data-esp]').isVisible(), 'con el monto completo no sale la casilla');
  await p.locator('#v-reg [data-mto]').fill('30');
  revisar(/queda debiendo \$30/.test(await p.locator('#v-reg .pe').innerText()), 'al pagar menos avisa cuánto queda debiendo');
  await p.locator('#v-reg [data-esp]').check();
  revisar(/queda pagado/.test(await p.locator('#v-reg .pe').innerText()), 'y al marcarla dice que queda pagado');
  await toca(D, '[data-act="metodo"]'); await toca(D, '[data-act="confirmar"]');
  await hasta(() => p.locator('[data-act="guardar-pago"]').isVisible().catch(() => false), 1500); if (await p.locator('[data-act="guardar-pago"]').isVisible().catch(() => false)) await toca(D, '[data-act="guardar-pago"]');
  revisar(es(await est(D, 'Medio Tres'), 'ok', 0), 'el pago de medio mes queda completo', await est(D, 'Medio Tres'));
  await p.evaluate(() => cerrar());
  revisar(await p.evaluate(() => MES_HOY >= 11 || estado(buscar('Medio Tres'), MES_HOY + 1).tar === 60), 'el mes siguiente sigue con su mensualidad');
  await sincronizar(D); await sincronizar(A);
  revisar(es(await est(A, 'Medio Uno'), 'ok', 0) && es(await est(A, 'Medio Tres'), 'ok', 0), 'el ayudante lo ve igual');
};

// Los avisos de fallas se interceptan aquí: se revisa qué sale del teléfono sin llenar el servidor de avisos de mentira
PRUEBAS.fallas = async () => {
  const sw = fs.readFileSync(path.join(RAIZ, 'v1/sw.js'), 'utf8').match(/pilas-v1-(\d+)/)[1], js = fs.readFileSync(path.join(RAIZ, 'v1/fallas.js'), 'utf8'), html = fs.readFileSync(path.join(RAIZ, 'v1/index.html'), 'utf8');
  revisar(js.includes('VERSION=' + sw + ';'), 'fallas.js y sw.js tienen el mismo número de versión', sw);
  revisar([...js.matchAll(/sb_publishable_[\w-]+|https:\/\/\w+\.supabase\.co/g)].every(m => html.includes(m[0])), 'fallas.js avisa a los mismos servidores que usa la app');
  const p = D.page, av = []; let responde = 204;
  await D.ctx.route('**/rpc/reportar_falla', r => { av.push(r.request().postDataJSON().p); return r.fulfill({ status: responde, body: '' }); });
  const limpiar = () => p.evaluate(() => { localStorage.removeItem(K_SRV + '-fallas'); localStorage.removeItem(K_SRV + '-fallas-hoy'); });
  await limpiar();
  await p.evaluate(() => { S.alumnos.push({ nombre: 'Zoraida Ñáñez', tarifa: 77, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '04141234567', familia: 'Ñáñez' }); guardar(); filtroAlu = 'act'; $('busLista').value = ''; cerrar(); refrescar(); ir('cob'); });
  // Un error que trae el nombre del alumno en el mensaje, como los hace el navegador
  await p.evaluate(() => { window.__v = verAlumno; verAlumno = () => { const o = {}; o.marcas['Zoraida Ñáñez|2026-12'].tipo; }; });
  await p.evaluate(() => { ir('alu'); });
  await toca(D, '#listaAlu [data-n="Zoraida Ñáñez"]');
  await hasta(() => av.length === 1, 5000);
  revisar(av.length === 1 && av[0].tipo === 'codigo' && av[0].codigo === 'DATO_VACIO' && av[0].pantalla === 'alumnos', 'un botón que se rompe manda un aviso con la pantalla', av);
  revisar(await p.evaluate(() => /Nos llega un aviso/.test($('toastTxt').textContent)), 'y a la persona se le dice');
  await toca(D, '#listaAlu [data-n="Zoraida Ñáñez"]'); await esperar(600);
  revisar(av.length === 1, 'la misma falla no se repite el mismo día', av.length);
  await p.evaluate(() => { verAlumno = window.__v; });
  D.errores = []; // estos errores son a propósito
  // Mensajes de todo tipo, con datos adentro
  await p.evaluate(() => {
    const d = 'Zoraida Ñáñez 04141234567 zoraida@correo.com $77';
    falla('guardar', { code: '23505', message: 'duplicate key (nombre)=(' + d + ')', details: d, hint: d });
    falla('excel', new Error(d)); falla('entrar', { code: d, message: d, status: 500 }); falla('borrar', d);
    falla('familia', Object.assign(new TypeError(d), { stack: 'TypeError: ' + d + '\n at x (' + location.origin + '/v1/#f=' + 'a'.repeat(64) + ':12:5)' }));
  });
  await hasta(() => av.length === 6, 5000);
  revisar(av.length === 6 && !/zoraida|ñáñez|0414|correo|\b77\b|aaaa/i.test(JSON.stringify(av)), 'ningún aviso lleva nombres, teléfonos, correos, montos ni links', av);
  revisar(av[1].codigo === '23505' && av[3].codigo === 'HTTP_500' && av[5].donde === 'index.html:12:5', 'pero sí el código y la línea', av);
  // Lo que no es una falla de Pilas
  await p.evaluate(() => { falla('guardar', new TypeError('Failed to fetch')); falla('entrar', new TypeError('Load failed')); setTimeout(() => { throw Object.assign(new Error('x'), { stack: 'Error: x\n at chrome-extension://abc/a.js:1:1' }); }, 0); });
  await esperar(500); D.errores = [];
  revisar(av.length === 6, 'sin internet o por una extensión del navegador no se avisa', av.slice(6));
  // Si el servidor no responde, el aviso espera guardado
  responde = 503; await p.evaluate(() => falla('excel', { code: '57014' })); await hasta(() => av.length === 7, 4000); await esperar(300);
  revisar(await p.evaluate(() => JSON.parse(localStorage.getItem(K_SRV + '-fallas')).length) === 1, 'si no se pudo mandar, queda guardado');
  responde = 204; await p.evaluate(() => falla('excel', { code: '57015' })); await hasta(() => p.evaluate(() => JSON.parse(localStorage.getItem(K_SRV + '-fallas')).length === 0), 5000);
  revisar(av.length === 9, 'y sale en el próximo intento', av.length);
  await limpiar(); await D.ctx.unroute('**/rpc/reportar_falla');
  if (process.env.PILAS_SIN_MIGRACION) return;
  const s = await p.evaluate(async () => { const f = { tipo: 'codigo', codigo: 'JSON', donde: 'index.html:1:1', pantalla: 'inicio', version: 1, equipo: 'Otro', navegador: 'Otro' }, m = async x => (await sb.rpc('reportar_falla', { p: x })).error?.message || 'bien';
    return { real: await m(f), nombre: await m({ ...f, codigo: 'Zoraida Ñáñez' }), donde: await m({ ...f, donde: 'Zoraida debe' }), leer: (await sb.from('fallas').select('*')).error ? 'error' : 'leyó' }; });
  revisar(s.real === 'bien' && s.nombre === 'FALLA' && s.donde === 'FALLA' && s.leer === 'error', 'el servidor rechaza textos libres y nadie puede leer los avisos', s);
};

// La casilla está apagada mientras los textos sean un borrador: aquí se enciende solo en el teléfono de prueba
PRUEBAS.terminos = async () => {
  const p0 = D.page;
  revisar(await p0.evaluate(() => TERM === null || !!TERMINOS), 'sin textos aprobados, no se le pide nada a nadie');
  const ctx = await nuevoContexto(), p = await ctx.newPage(), t = { ctx, page: p, email: INTRUSO, errores: [] }; clientes.push(t); p.on('pageerror', e => t.errores.push(String(e.message)));
  let filas = [], pedidos = [], altas = 0, cae = false;
  await ctx.route('**/rest/v1/terminos_aceptados*', r => cae ? r.fulfill({ status: 500, body: '{}' }) : r.fulfill({ json: filas }));
  await ctx.route('**/rpc/aceptar_terminos', r => { pedidos.push(r.request().postDataJSON().p_version); filas = [{ version: 'prueba' }]; return r.fulfill({ status: 204, body: '' }); });
  await ctx.route('**/rpc/reportar_falla', r => r.fulfill({ status: 204, body: '' }));
  await ctx.route('**/auth/v1/signup*', r => { altas++; return r.fulfill({ json: { id: '00000000-0000-4000-8000-000000000009', email: INTRUSO, identities: [{ id: 'x' }] } }); });
  await ctx.addInitScript(() => localStorage.setItem('pilas-prueba-terminos', JSON.stringify({ version: 'prueba', terminos: '#t', privacidad: '#p' })));
  await p.goto(base + '/v1/'); await p.waitForFunction(() => typeof sb !== 'undefined');
  await toca(t, '[data-v="registro"]'); await p.locator('#lgEmail').fill(INTRUSO); await p.locator('#lgPass').fill('una-clave-larga');
  revisar(!await p.locator('#lgTerm').isChecked(), 'la casilla sale sin marcar');
  await toca(t, '[data-act="lg-registrar"]'); await esperar(300);
  revisar(altas === 0 && /marca la casilla/.test(await p.locator('#toastTxt').innerText()), 'sin marcarla no se crea la cuenta');
  await p.locator('#lgTerm').check(); if (!await p.locator('#lgPass').inputValue()) await p.locator('#lgPass').fill('una-clave-larga');
  await toca(t, '[data-act="lg-registrar"]'); await hasta(() => altas === 1, 5000);
  revisar(altas === 1 && await hasta(async () => /Confirma/.test(await p.locator('#login h1').innerText()), 5000), 'marcada, la cuenta se crea');
  // Al entrar por primera vez en ese teléfono queda anotado, sin preguntar otra vez
  const entra = () => p.evaluate(async ([e, c]) => { salirCuenta = () => { }; abrirBienvenida = () => { window.__bien = 1; }; lg.email = e; await sb.auth.signInWithPassword({ email: e, password: c }); await lgAcademias(); return lg.paso; }, [INTRUSO, CLAVE]);
  let paso = await entra();
  revisar(paso !== 'terminos' && pedidos.join() === 'prueba', 'al entrar queda anotada la versión que aceptó', { paso, pedidos });
  // Quien ya tenía cuenta
  filas = []; pedidos = []; await p.evaluate(() => localStorage.removeItem(K_TERM)); paso = await entra();
  revisar(paso === 'terminos' && await p.locator('#lgTerm').isVisible(), 'a quien ya tenía cuenta se le piden al entrar', paso);
  await toca(t, '[data-act="lg-terminos"]'); await esperar(200); revisar(!pedidos.length, 'sin marcar no sigue');
  await p.locator('#lgTerm').check(); await toca(t, '[data-act="lg-terminos"]');
  revisar(await hasta(() => p.evaluate(() => lg.paso !== 'terminos' && !lg.ocupado), 8000) && pedidos.length === 1, 'al aceptar, sigue a su academia', pedidos);
  // Si el servidor falla, nadie se queda afuera
  cae = true; await p.evaluate(() => localStorage.removeItem(K_TERM)); paso = await entra();
  revisar(paso !== 'terminos', 'si el servidor falla, deja pasar y pregunta la próxima vez', paso);
  await cerrarTel(t);
  if (process.env.PILAS_SIN_MIGRACION) return;
  const s = await p0.evaluate(async () => ({ bien: (await sb.rpc('aceptar_terminos', { p_version: 'prueba' })).error?.message || 'bien', directo: (await sb.from('terminos_aceptados').insert({ usuario_id: nbUid, version: 'x' })).error ? 'error' : 'entró', mio: (await sb.from('terminos_aceptados').select('*')).data.length }));
  const otro = await A.page.evaluate(async yo => (await sb.from('terminos_aceptados').select('*').eq('usuario_id', yo)).data.length, await p0.evaluate(() => nbUid));
  revisar(s.bien === 'bien' && s.directo === 'error' && s.mio >= 1 && otro === 0, 'el servidor pone la fecha y cada quien ve solo lo suyo', { s, otro });
};

// Fin de la prueba gratis, «solo ver» y Excel. El plan se simula en el teléfono; el bloqueo del servidor se prueba con SQL.
PRUEBAS.cobro = async () => {
  await vaciarTodo(D); await sembrar(D, 6, 8, { marcas: 2, precios: 2 }); await sincronizar(D); await sincronizar(A);
  const real = await D.page.evaluate(async () => { const { data, error } = await sb.rpc('mi_plan', { p_academia: nbAcad.id }); return error ? error.code : data.estado; });
  if (real === 'PGRST202') console.log('  (el servidor todavía no tiene mi_plan: se revisa solo la app)');
  else {
    const m = await D.page.evaluate(async () => { const r = async p => { const x = await p; return x.error ? 'error' : (x.data || []).length; };
      return [await r(sb.from('suscripciones').select('*')), await r(sb.from('suscripciones').update({ exenta: true }).eq('academia_id', nbAcad.id).select()), await r(sb.rpc('mi_plan', { p_academia: '00000000-0000-0000-0000-000000000000' }))]; });
    revisar(m.every(x => x === 'error'), 'el dueño no puede tocar su plan ni ver uno ajeno', m);
  }
  const poner = async (t, pl) => { await t.page.unroute('**/rpc/mi_plan').catch(() => { }); await t.page.route('**/rpc/mi_plan', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(pl) })); await t.page.evaluate(async () => { cerrar(); ocultarToast(); ir('ini'); await leerPlan(); pintarInicio(); }); };
  const F = { precio: 15, cubierta: '2027-02-28', limite: '2027-03-15' }, ini = t => t.page.locator('#v-ini').innerText(), pag = D.page;
  await poner(D, { ...F, estado: 'prueba' });
  await pag.evaluate(() => abrirAjustes());
  revisar(/Gratis hasta el 28 de febrero/.test(await pag.locator('.sheet').innerText()), 'Ajustes dice hasta cuándo es gratis');
  await poner(D, { ...F, estado: 'por_pagar' }); await poner(A, { ...F, estado: 'por_pagar' });
  revisar(/Falta tu pago de Pilas de marzo/.test(await ini(D)) && /15 de marzo/.test(await ini(D)), 'el dueño ve qué falta y hasta cuándo');
  revisar(!/pago de Pilas/.test(await ini(A)), 'el ayudante no ve la deuda de la academia');
  await toca(D, '#v-ini [data-tab="reg"]'); revisar(await pag.evaluate(() => tab === 'reg'), 'por pagar, todavía se anota');
  for (const t of [D, A]) {
    await poner(t, { ...F, estado: 'solo_ver' });
    revisar(/solo ver/.test(await ini(t)), 'sale el aviso de «solo ver»');
    const antes = await foto(t);
    for (const s of ['#v-ini [data-tab="reg"]', '#v-ini [data-act="gasto"]']) { await toca(t, s); revisar(/solo ver/i.test(await t.page.locator('.sheet.on').innerText()) && await t.page.evaluate(() => tab === 'ini'), 'no deja anotar: ' + s); await t.page.evaluate(() => cerrar()); }
    await t.page.evaluate(() => { ir('alu'); verAlumno(D.alumnos[1].nombre); });
    revisar(await t.page.locator('.f-hero').isVisible(), 'la ficha se sigue viendo');
    await toca(t, '.sheet [data-act="editar-alu"]'); revisar(/solo ver/i.test(await t.page.locator('.sheet.on').innerText()), 'y no se puede editar');
    await t.page.evaluate(() => { cerrar(); ir('ini'); });
    revisar(await foto(t) === antes, 'nada cambió');
  }
  await toca(A, '#v-ini [data-act="plan"]'); revisar(!/\$/.test(await A.page.locator('.sheet.on').innerText()), 'al ayudante no le habla de plata');
  // Lo que quedó sin subir no se pierde: sube al volver a la normalidad
  await pag.evaluate(() => { S.gastos.push({ id: ++S.seq, fecha: HOY, categoria: 'Otro', descripcion: 'antes del corte', metodo: 'Zelle', monto: 7, nota: '' }); guardarLocal(); return shSync(true); });
  await hasta(async () => (await estado(D)).error === 'SOLO_VER', 8000); const e = await estado(D); revisar(e.error === 'SOLO_VER' && e.pend === 1, 'lo pendiente espera en el teléfono', e);
  await poner(D, { ...F, cubierta: '2027-03-31', limite: '2027-04-15', estado: 'al_dia' }); await sincronizar(D);
  revisar((await servidor(D)).gastos.some(g => g.descripcion === 'antes del corte'), 'al pagar, sube solo');
  // Excel
  await pag.evaluate(() => { S.alumnos[0].nombre = '=Ñandú & <Cía> "1"'; S.ingresos.forEach(r => { if (r.alumno === 'Alumno 0') r.alumno = S.alumnos[0].nombre; }); guardar(); refrescar(); }); await sincronizar(D);
  await pag.evaluate(() => { cerrar(); ocultarToast(); abrirAjustes(); });
  const [bajada] = await Promise.all([pag.waitForEvent('download', { timeout: 15000 }), toca(D, '.sheet [data-act="excel"]')]);
  const arch = path.join(process.env.PILAS_FOTOS || '/tmp', 'pilas-prueba.xlsx'); await bajada.saveAs(arch);
  const b = fs.readFileSync(arch).toString('utf8');
  revisar(/\.xlsx$/.test(bajada.suggestedFilename()) && ['Alumnos', 'Pagos', 'Gastos', 'Meses especiales', 'Comprobantes'].every(h => b.includes(`name="${h}"`)), 'baja un Excel con sus cinco hojas', bajada.suggestedFilename());
  revisar(b.includes('=Ñandú &amp; &lt;Cía&gt; &quot;1&quot;') && !b.includes('<f>'), 'los nombres raros van como texto, nunca como fórmula');
  revisar(await A.page.evaluate(() => { abrirAjustes(); const s = !document.querySelector('.sheet [data-act="excel"]'); cerrar(); return s; }), 'el ayudante no lo puede bajar');
  for (const t of [D, A]) { await t.page.unroute('**/rpc/mi_plan').catch(() => { }); await t.page.evaluate(() => { cerrar(); ocultarToast(); return leerPlan(); }); }
};

PRUEBAS.limpiar = async () => {
  await vaciarTodo(D); await sincronizar(A);
  const s = await servidor(D);
  revisar(!s.alumnos.length && !s.pagos.length && !s.gastos.length, 'la academia de pruebas queda vacía');
};

// Los ataques que sí pasaban en la revisión de seguridad del 30 dic 2026. Necesita la migración "revision_de_seguridad".
PRUEBAS.ataques = async () => {
  await vaciarTodo(D);
  await D.page.evaluate(() => { S.alumnos.push({ nombre: 'Blanco Uno', tarifa: 50, activo: true, tipo: 'Mensual', alta: ymDe(MES_HOY), whatsapp: '', familia: 'Blanco' }); guardar(); });
  await sincronizar(D); await sincronizar(A);
  const url = await linkDe(D, 'Blanco Uno'), tok = url.split('#f=')[1], f = await familia(url), i = await telefono(INTRUSO);
  let mia = i.academias.find(x => x.nombre === 'Intruso (pruebas)');
  if (!mia) mia = { academia_id: await i.page.evaluate(async () => (await sb.rpc('crear_academia', { p_nombre: 'Intruso (pruebas)' })).data) };
  const X = mia.academia_id;
  // Fotos: tope por link, y una academia no abre las de otra
  const subidas = await f.page.evaluate(async t => { const rutas = []; for (let k = 0; k < 23; k++) { const p = 'f/' + t + '/' + uuid() + '.png', { error } = await sb.storage.from('comprobantes').upload(p, new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })); if (!error) rutas.push(p); } return rutas; }, tok);
  revisar(subidas.length === 20, 'con un link se suben máximo 20 fotos al día', subidas.length);
  const robo = await i.page.evaluate(async ([X, foto]) => {
    const al = (await sb.from('alumnos').insert({ academia_id: X, nombre: 'Señuelo', tarifa: 1 }).select()).data[0];
    const c = await sb.from('comprobantes').insert({ academia_id: X, familia_id: al.familia_id, monto: 1, moneda: 'USD', foto });
    const s = await sb.storage.from('comprobantes').createSignedUrl(foto, 60);
    await sb.from('alumnos').delete().eq('id', al.id); await sb.from('familias').delete().eq('id', al.familia_id);
    return { creo: !c.error, abrio: !s.error };
  }, [X, subidas[0]]);
  revisar(!robo.creo && !robo.abrio, 'nadie abre la foto de otra academia con un comprobante inventado', robo);
  // Invitación: abrir la app no mete a nadie; hay que aceptar
  const inv = async () => i.page.evaluate(async ([X, em]) => (await sb.from('invitaciones').upsert({ academia_id: X, email: em, rol: 'dueno' }, { onConflict: 'academia_id,email' })).error, [X, AYUDANTE]);
  await inv();
  const sin = await A.page.evaluate(async X => ({ dentro: (await sb.rpc('entrar')).data.some(x => x.academia_id === X), avisa: (await sb.rpc('mis_invitaciones')).data }), X);
  revisar(!sin.dentro && sin.avisa.some(x => x.academia_id === X && x.invita === INTRUSO), 'una invitación no mete a nadie sin permiso y dice quién invita', sin);
  const p = await telefono(AYUDANTE);
  await p.page.evaluate(() => { mostrarLogin('correo'); return lgAcademias(); });
  revisar(/Te invitaron a Intruso/.test(await p.page.locator('#loginCaja').innerText()), 'al entrar pregunta si acepta la invitación');
  await toca(p, '[data-act="lg-rechazar"]');
  revisar(await hasta(() => p.page.evaluate(() => lg.paso === 'elegir'), 10000), 'si dice que no, sigue a sus academias');
  await inv();
  await p.page.evaluate(() => lgAcademias()); await toca(p, '[data-act="lg-aceptar"]');
  revisar(await hasta(() => p.page.evaluate(X => lg.paso === 'elegir' && lg.academias.some(a => a.academia_id === X), X), 10000), 'si acepta, queda en la academia');
  await i.page.evaluate(async ([X, u]) => { await sb.from('miembros').delete().eq('academia_id', X).eq('usuario_id', u); }, [X, await A.page.evaluate(() => nbUid)]);
  await cerrarTel(p);
  // Un dueño malo no puede colar código en los ajustes
  const colado = await D.page.evaluate(() => { const o = ajSeguro({ academia: { a: 1 }, descuentoPct: '"><img src=x onerror=alert(1)>', tasaPropia: 'x', descuentoMetodos: [{}, 'Zelle'], metodos: 'x', tasaFuente: '<b>', otro: 7 }); return JSON.stringify(o); });
  revisar(colado === JSON.stringify({ academia: '', descuentoPct: 0, tasaPropia: 0, descuentoMetodos: ['Zelle'], metodos: [], tasaFuente: 'dolar', otro: 7 }), 'los ajustes que llegan del servidor quedan limpios', colado);
  // Pagos con la cuenta en dólares inflada
  const inf = await f.page.evaluate(async t => { const a = { p_token: t, p_metodo: 'Pago móvil', p_foto: null }; const u = await sb.rpc('familia_reportar', { ...a, p_monto: 1, p_moneda: 'USD', p_monto_usd: 50, p_ref: 'infla-usd' }), b = await sb.rpc('familia_reportar', { ...a, p_monto: 10, p_moneda: 'VES', p_monto_usd: 50, p_ref: 'infla-bs' }); return [u.error, b.error]; }, tok);
  await D.page.evaluate(() => { S.tasaManual = { valor: 100, fecha: HOY, fuente: AJ().tasaFuente }; derivar(); });
  await sincronizar(D);
  const v = await D.page.evaluate(() => { const g = x => pendientes().find(r => r.ref === x), u = g('infla-usd'), b = g('infla-bs'); if (!u || !b) return null; abrirAprobar(b.id); const t = $('sheetBody').innerText; cerrar(); return { usd: usdRep(u), monto: u.montoUsd, bs: usdRep(b), aviso: /La cuenta no coincide/.test(t) }; });
  revisar(v && v.usd === 1 && v.monto === 1 && v.bs === 0.1 && v.aviso, 'un pago vale lo que se pagó, no lo que la familia escriba, y avisa', [inf, v]);
  // Ayudante: no firma por otro, no toca montos ni links
  const h = await A.page.evaluate(async ([A, otro]) => {
    const pg = (await sb.from('pagos').insert({ academia_id: A, concepto: 'Otro ingreso', monto_usd: 1, anotado_por: otro }).select()).data[0];
    const o = { firma: pg.anotado_por === nbUid }; await sb.from('pagos').delete().eq('id', pg.id);
    o.monto = !!(await sb.from('comprobantes').update({ monto: 999 }).eq('academia_id', A)).error;
    o.token = !!(await sb.from('familias').update({ token: 'x' }).eq('academia_id', A)).error;
    o.link = !!(await sb.rpc('cambiar_link_familia', { p_familia: S.alumnos[0].fid })).error;
    const fa = await sb.from('familias').delete().eq('academia_id', A).select(); o.borra = !!fa.error || !fa.data.length; return o;
  }, [await D.page.evaluate(() => nbAcad.id), await D.page.evaluate(() => nbUid)]);
  for (const [k, x] of Object.entries(h)) revisar(x, 'ayudante: ' + ({ firma: 'el pago queda a su nombre aunque diga otro', monto: 'no cambia el monto de un comprobante', token: 'no escribe el link de una familia', link: 'no cambia el link', borra: 'no borra familias' })[k]);
  // El dueño cambia el link: el viejo muere, el nuevo abre y las fotos no se pierden
  await D.page.evaluate(() => abrirLinkFamilia('Blanco Uno'));
  await toca(D, '[data-act="lk-cambiar"]'); await toca(D, '[data-act="lk-cambiar-ya"]');
  const nuevo = await hasta(() => D.page.evaluate(t => { const i = document.getElementById('lkUrl'); return i && !i.value.includes(t) ? i.value : ''; }, tok), 10000);
  const est = await f.page.evaluate(async ([a, b]) => { const x = async t => (await sb.rpc('familia_ver', { p_token: t })).error ? 'muerto' : 'abre'; return [await x(a), await x(b)]; }, [tok, String(nuevo).split('#f=')[1] || '']);
  revisar(est[0] === 'muerto' && est[1] === 'abre', 'al cambiar el link, el viejo no abre y el nuevo sí', est);
  const quedan = await D.page.evaluate(async t => { cerrar(); const c = sb.storage.from('comprobantes'), n = ((await c.list('f/' + t)).data || []).length; await borrarFotosAcademia(); return [n, ((await c.list('f/' + t)).data || []).length]; }, tok);
  revisar(quedan[0] === 20 && quedan[1] === 0, 'el dueño sigue viendo las fotos del link viejo y las puede borrar', quedan);
  await cerrarTel(f); await cerrarTel(i);
  await D.page.evaluate(async () => { S.tasaManual = null; await sb.from('comprobantes').delete().eq('academia_id', nbAcad.id); });
  await vaciarTodo(D); await sincronizar(A);
};

// ---------- Correr ----------
const ORDEN = ['entrar', 'seguridad', 'interfaz', 'ajustes', 'familia', 'anioNuevo', 'revision', 'recorrido', 'sinInternet', 'internetLento', 'conflictos', 'borrados', 'rechazos', 'carga', 'monos', 'logo', 'acabado', 'quienDebe', 'noDebeMas', 'cobro', 'duenoNuevo', 'lista', 'bienvenida', 'ataques', 'fallas', 'terminos', 'borrarTodo', 'limpiar'];
(async () => {
  const srv = await servir();
  base = 'http://127.0.0.1:' + srv.address().port;
  proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  browser = await chromium.launch(Object.assign({}, proxy ? { proxy: { server: proxy, bypass: '127.0.0.1,localhost' } } : {}, process.env.PILAS_CHROME ? { executablePath: process.env.PILAS_CHROME } : {}));
  const t0 = Date.now();
  try {
    actual = 'preparar'; console.log('· preparar');
    await preparar();
    for (const n of ORDEN) {
      if (SOLO.length && !SOLO.includes(n) && n !== 'limpiar') continue;
      actual = n; console.log('· ' + n);
      try { await PRUEBAS[n](); } catch (e) {
        revisar(false, 'la prueba terminó sin romperse', String(e && e.stack || e).split('\n').slice(0, 3).join(' | '));
        // Fotos de las pantallas para ver qué pasó
        const dir = process.env.PILAS_FOTOS || '/tmp/pilas-pruebas';
        fs.mkdirSync(dir, { recursive: true });
        for (const t of clientes) await t.page.screenshot({ path: path.join(dir, n + '-' + t.email.split('@')[0] + '.png') }).catch(() => { });
      }
      for (const t of clientes) { revisarErrores(t); await t.ctx.setOffline(false).catch(() => { }); }
    }
  } catch (e) { revisar(false, 'preparación', String(e && e.message || e)); }
  await browser.close(); srv.close();
  const mal = resultados.filter(r => !r.ok);
  console.log('\n' + (resultados.length - mal.length) + ' de ' + resultados.length + ' revisiones bien (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s).');
  if (mal.length) { console.log('Fallaron:'); mal.forEach(r => console.log(' - [' + r.prueba + '] ' + r.que)); }
  process.exit(mal.length ? 1 : 0);
})();
