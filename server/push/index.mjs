// Ferrox Hornero — avisos push (Firebase Cloud Messaging)
// POST {chatId}        → mensaje del chat: avisa a los otros (con el nombre de la cotización si es un chat interno)
// POST {aviso}         → algo nuevo en el calendario: avisa a los otros que lo tienen activado
// POST /cron           → lo llama Cloud Scheduler cada 15 min: manda los recordatorios del calendario
import { http } from '@google-cloud/functions-framework';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { OAuth2Client } from 'google-auth-library';
initializeApp();
const SOCIOS = ['agustin@ferrox.app', 'maximiliano@ferrox.app', 'simon@ferrox.app'];
const ADMIN0 = 'admin@ferrox.app';
const NUDGE_FROM = Date.UTC(2026, 11, 19, 3); // solo cotizaciones nuevas
const ROLES = ['admin', 'produccion', 'ventas', 'compras', 'despacho', 'tecnico', 'jefe_servicio'];
const PERM_KEYS = ['cot_ver', 'cot_crear', 'cot_srv', 'cot_costos', 'rem_ver', 'rem_crear', 'cli_ver', 'prod_ver', 'prod_editar', 'prod_crear', 'cal_ver', 'srv_ver', 'srv_todos', 'srv_asignar', 'srv_llamar', 'mapa', 'planos', 'stock_ver', 'precios_ver', 'costos_ver', 'precios_editar', 'prod_alta', 'chapas', 'compras_ver', 'compras_cargar', 'ventas_ver', 'ventas_cargar', 'chat', 'media', 'registro', 'ajustes'];
const PROD_DEF = ['prod_ver', 'prod_editar', 'planos', 'chapas', 'chat', 'media'];
// Rol del usuario: socio (los 3), admin o produccion (colección roles, la maneja el admin)
async function rolOf(email) {
  const e = String(email || '').toLowerCase();
  if (SOCIOS.includes(e)) return 'socio';
  const s = await db.collection('roles').doc(e).get();
  if (s.exists && s.data().activo !== false && (ROLES.includes(s.data().rol) || s.data().rol === 'socio')) return s.data().rol;
  return e === ADMIN0 ? 'admin' : '';
}
const SCHED_SA = '232884303158-compute@developer.gserviceaccount.com';
const db = getFirestore();

const TIPOS = { limite: 'Fecha límite', entrega: 'Entrega', proveedor: 'Pedido de proveedor', servicio: 'Servicio técnico', otro: 'Agenda' };
const REM_DEFAULT = { limite: ['d1', 'd0'], entrega: ['d1', 'd0'], proveedor: ['d0'], servicio: ['d1', 'd0', 'h1'], otro: ['d0'] };
const arMs = (f, h) => Date.parse(`${f}T${h || '00:00'}:00-03:00`);
const pad = n => String(n).padStart(3, '0');

async function tokensFor(uids) {
  const all = (await db.collection('tokens').get()).docs.map(d => ({ id: d.id, uid: d.data().uid }));
  return all.filter(t => uids.includes(t.uid)).map(t => t.id);
}
async function send(tokens, data) {
  if (!tokens.length) return { sent: 0 };
  const r = await getMessaging().sendEachForMulticast({ tokens, data, android: { priority: 'high', ttl: 86400000 } });
  const bad = [];
  r.responses.forEach((x, i) => { const c = x.error && x.error.code; if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token' || c === 'messaging/invalid-argument') bad.push(tokens[i]); });
  await Promise.all(bad.map(t => db.collection('tokens').doc(t).delete().catch(() => {})));
  return { sent: r.successCount, failed: r.failureCount, removed: bad.length };
}
async function teamUids() {
  const us = (await db.collection('usuarios').get()).docs.map(d => d.id);
  const ts = (await db.collection('tokens').get()).docs.map(d => d.data().uid);
  return [...new Set(us.concat(ts).filter(Boolean))];
}
// Usuarios con permisos limitados: uid -> lista de permisos (los socios y el admin no figuran: reciben todo)
async function limitados() {
  const m = new Map();
  (await db.collection('roles').get()).docs.forEach(d => { const x = d.data(); if (!x.uid || x.rol === 'admin' || x.rol === 'socio') return; m.set(x.uid, x.activo === false ? [] : Array.isArray(x.permisos) ? x.permisos : x.rol === 'produccion' ? PROD_DEF : []); });
  return m;
}
const PERM_TIPO = { limite: ['prod_ver', 'cal_ver'], entrega: ['prod_ver', 'cal_ver'], servicio: ['srv_ver', 'cal_ver'], proveedor: ['compras_ver', 'cal_ver'], otro: ['cal_ver'] };

// Todo lo que va al calendario (misma lógica que la app)
async function calItems() {
  const out = [];
  const live = async c => (await db.collection(c).get()).docs.map(d => Object.assign({ id: d.id }, d.data())).filter(x => !x.deleted);
  for (const j of await live('seguimiento')) {
    const st = Object.values(j.etapas || {}).filter(e => e && e.on), done = st.length > 0 && st.every(e => e.done);
    const lab = (j.cotNumero ? 'COT-' + j.cotNumero : 'Trabajo') + (j.cliente ? ' · ' + j.cliente : ''), a = j.entregaAsig || {};
    if (j.fechaLimite) out.push({ key: 'jl_' + j.id, tipo: 'limite', fecha: j.fechaLimite, hora: j.horaLimite || '', titulo: lab, asignado: a.uid || '', done, tab: 'produccion' });
    if (j.fechaEntrega) out.push({ key: 'je_' + j.id, tipo: 'entrega', fecha: j.fechaEntrega, hora: j.horaEntrega || '', titulo: lab, asignado: a.uid || '', done, tab: 'produccion' });
  }
  for (const s of await live('servicios')) if (s.fecha) out.push({ key: 'sv_' + s.id, tipo: 'servicio', fecha: s.fecha, hora: s.hora || '', titulo: 'S-' + pad(s.numero) + (s.cliente ? ' · ' + s.cliente : ''), asignado: s.asignado || '', done: s.estado === 'hecho' || s.estado === 'cancelado', tab: 'servicios' });
  for (const p of await live('pedidos')) if (p.fecha) out.push({ key: 'pd_' + p.id, tipo: 'proveedor', fecha: p.fecha, hora: p.hora || '', titulo: 'Pedido · ' + (p.proveedor || 'proveedor'), asignado: p.asignado || '', done: p.estado !== 'pendiente', tab: 'compras' });
  for (const e of await live('eventos')) if (e.fecha) out.push({ key: 'ev_' + e.id, tipo: TIPOS[e.tipo] ? e.tipo : 'otro', fecha: e.fecha, hora: e.hora || '', titulo: e.titulo || 'Evento', asignado: e.asignado || '', done: !!e.done, tab: 'calendario' });
  return out;
}
function remTimes(it, opts) {
  const day = arMs(it.fecha, '00:00'), out = [];
  (opts || []).forEach(o => {
    if (o === 'd1') out.push([o, day - 6 * 3600e3, 'Mañana']);
    else if (o === 'd0') out.push([o, day + 8 * 3600e3, 'Hoy']);
    else if (o === 'h1' && it.hora) out.push([o, arMs(it.fecha, it.hora) - 3600e3, 'En 1 hora']);
    else {
      let m = /^D(\d{1,2})@(\d{2}):(\d{2})$/.exec(o);
      if (m) { const n = +m[1]; out.push([o, day - n * 864e5 + (+m[2] * 60 + +m[3]) * 60e3, n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`]); return; }
      m = /^H(\d{1,3})$/.exec(o);
      if (m) out.push([o, arMs(it.fecha, it.hora || '09:00') - +m[1] * 3600e3, `En ${m[1]} h`]);
    }
  });
  return out;
}
async function cron() {
  const now = Date.now(), WIN = 20 * 60e3;
  const prefs = {}; (await db.collection('usuarios').get()).docs.forEach(d => { prefs[d.id] = d.data(); });
  const team = await teamUids(), items = (await calItems()).filter(i => !i.done), lim = await limitados();
  let n = 0;
  for (const it of items) {
    const targets = it.asignado ? [it.asignado] : team;
    for (const uid of targets) {
      if (lim.has(uid) && !(PERM_TIPO[it.tipo] || ['cal_ver']).some(p => lim.get(uid).includes(p))) continue;
      const rem = Object.assign({}, REM_DEFAULT, (prefs[uid] || {}).rem || {});
      for (const [o, t, cuando] of remTimes(it, rem[it.tipo])) {
        if (!(t <= now && t > now - WIN)) continue;
        const key = `${it.key}_${it.fecha}_${(it.hora || '').replace(':', '')}_${o}_${uid}`;
        try { await db.collection('avisos').doc(key).create({ at: now }); } catch (e) { continue; } // ya avisado
        const toks = await tokensFor([uid]);
        await send(toks, { title: `${cuando}: ${TIPOS[it.tipo]}`, body: `${it.titulo}${it.hora ? ' · ' + it.hora : ''}`, tab: it.tab, hilo: '', key: it.key });
        n++;
      }
    }
  }
  // Cotizaciones sin movimiento: avisa solo a quien la hizo
  const ms = v => v && v.toMillis ? v.toMillis() : Number(v) || 0;
  for (const d of (await db.collection('cotizaciones').where('createdAt', '>=', new Date(NUDGE_FROM)).get()).docs) {
    const q = d.data(); if (q.deleted || !q.createdBy) continue;
    const est = q.estado || 'Pendiente', last = Math.max(ms(q.updatedAt), ms(q.createdAt), ms(q.nudgeAt));
    let tipo = '';
    if (est === 'Pendiente' && !q.enviadaConf && now - last >= 864e5) tipo = 'enviada';
    else if ((est === 'Enviada' || (est === 'Pendiente' && q.enviadaConf === 'no')) && now - last >= 3 * 864e5) tipo = 'rechazo';
    if (!tipo) continue;
    const key = `nz_${d.id}_${tipo}_${Math.floor(last / 1000)}`;
    try { await db.collection('avisos').doc(key).create({ at: now }); } catch (e) { continue; }
    const lab = 'COT-' + q.numero + (q.cliente && q.cliente.razon ? ' · ' + q.cliente.razon : '');
    await send(await tokensFor([q.createdBy]), tipo === 'enviada'
      ? { title: '¿Ya mandaste la cotización?', body: `${lab}: hace 1 día que está pendiente. Confirmá si la enviaste.`, tab: 'cotizaciones', hilo: '', cot: d.id }
      : { title: '¿Sigue en pie esta cotización?', body: `${lab}: 3 días sin novedades. Si la rechazaron, marcala como rechazada.`, tab: 'cotizaciones', hilo: '', cot: d.id });
    n++;
  }
  // 3 días hábiles después de terminado un servicio: avisar al jefe de servicio para llamar al cliente
  const hab = (ms0, k) => { let t = ms0, c = 0; while (c < k) { t += 864e5; const d = new Date(t - 3 * 3600e3).getUTCDay(); if (d !== 0 && d !== 6) c++; } return t; };
  const llam = (await db.collection('servicios').where('estado', '==', 'hecho').get()).docs.filter(d => { const x = d.data(); return !x.deleted && !x.encuesta && ms(x.cerradoAt) > NUDGE_FROM && now >= hab(ms(x.cerradoAt), 3); });
  if (llam.length) {
    const jefes = [...lim.entries()].filter(([, p]) => p.includes('srv_llamar')).map(([k]) => k);
    const dest = jefes.length ? jefes : team.filter(x => !lim.has(x));
    for (const d of llam) {
      const key = `ll_${d.id}`;
      try { await db.collection('avisos').doc(key).create({ at: now }); } catch (e) { continue; }
      const x = d.data();
      await send(await tokensFor(dest), { title: 'Llamar al cliente', body: `S-${pad(x.numero)}${x.cliente ? ' · ' + x.cliente : ''}: pasaron 3 días hábiles del servicio. ¿Quedó conforme?`, tab: 'servicios', hilo: '', srv: d.id });
      n++;
    }
  }
  return n;
}

async function esSocio(email) { if (SOCIOS.includes(email)) return true; const s = await db.collection('roles').doc(email).get(); return s.exists && s.data().rol === 'socio'; }
// Usuarios (solo el admin): crear, cambiar contraseña, rol o desactivar
async function adminOp(u, a) {
  if ((await rolOf(u.email)) !== 'admin') throw Object.assign(new Error('Solo el admin'), { status: 403 });
  const user = String(a.usuario || '').trim().toLowerCase().replace(/@.*$/, '');
  if (!/^[a-z0-9._-]{3,30}$/.test(user)) throw Object.assign(new Error('Usuario inválido (3 a 30 letras o números, sin espacios)'), { status: 400 });
  const email = user + '@ferrox.app';
  const socio = await esSocio(email);
  if ((socio || SOCIOS.includes(email)) && !['password', 'socio'].includes(a.op)) throw Object.assign(new Error('A los socios solo se les cambia nombre, usuario o contraseña'), { status: 400 });
  if (a.op === 'socio') {
    if (!socio) throw Object.assign(new Error('Ese usuario no es socio'), { status: 400 });
    const nu = String(a.nuevoUsuario || user).trim().toLowerCase().replace(/@.*$/, '');
    if (!/^[a-z0-9._-]{3,30}$/.test(nu)) throw Object.assign(new Error('Usuario inválido (3 a 30 letras o números, sin espacios)'), { status: 400 });
    const nemail = nu + '@ferrox.app', nombre = String(a.nombre || nu).slice(0, 40), auth = getAuth();
    const rec = await auth.getUserByEmail(email), old = (await db.collection('roles').doc(email).get()).data() || {};
    if (nemail !== email) {
      let ex = null; try { ex = await auth.getUserByEmail(nemail); } catch (e) {}
      if (ex || SOCIOS.includes(nemail) || nemail === ADMIN0) throw Object.assign(new Error('Ese usuario ya existe'), { status: 400 });
    }
    await auth.updateUser(rec.uid, { email: nemail, displayName: nombre });
    await auth.setCustomUserClaims(rec.uid, { rol: 'socio' });
    await db.collection('roles').doc(nemail).set({ rol: 'socio', nombre, usuario: nu, uid: rec.uid, activo: true, socioDe: old.socioDe || email, by: u.uid, at: new Date() });
    if (nemail !== email) { await db.collection('roles').doc(email).delete().catch(() => {}); await auth.revokeRefreshTokens(rec.uid); }
    return { ok: true };
  }
  const rol = ROLES.includes(a.rol) ? a.rol : 'produccion', name = String(a.nombre || user).slice(0, 40);
  const permisos = Array.isArray(a.permisos) ? [...new Set(a.permisos.filter(p => PERM_KEYS.includes(p)))] : null;
  const pass = a.password ? String(a.password) : '';
  if (pass && pass.length < 6) throw Object.assign(new Error('La contraseña tiene que tener al menos 6 caracteres'), { status: 400 });
  const auth = getAuth();
  if (a.op === 'create') {
    if (!pass) throw Object.assign(new Error('Falta la contraseña'), { status: 400 });
    let rec; try { rec = await auth.getUserByEmail(email); } catch (e) { rec = null; }
    if (rec) await auth.updateUser(rec.uid, { password: pass, disabled: false, displayName: name });
    else rec = await auth.createUser({ email, password: pass, displayName: name });
    await auth.setCustomUserClaims(rec.uid, { rol });
    await db.collection('roles').doc(email).set(Object.assign({ rol, nombre: name, usuario: user, uid: rec.uid, activo: true, by: u.uid, at: new Date() }, permisos ? { permisos } : {}), { merge: true });
    return { uid: rec.uid };
  }
  const rec = await auth.getUserByEmail(email);
  if (a.op === 'password') { if (!pass) throw Object.assign(new Error('Falta la contraseña'), { status: 400 }); await auth.updateUser(rec.uid, { password: pass }); await auth.revokeRefreshTokens(rec.uid); return { ok: true }; }
  if (a.op === 'update') {
    const activo = a.activo !== false;
    await auth.updateUser(rec.uid, { disabled: !activo, displayName: name });
    await auth.setCustomUserClaims(rec.uid, activo ? { rol } : {});
    await auth.revokeRefreshTokens(rec.uid);
    await db.collection('roles').doc(email).set(Object.assign({ rol, nombre: name, usuario: user, uid: rec.uid, activo, by: u.uid, at: new Date() }, permisos ? { permisos } : {}), { merge: true });
    return { ok: true };
  }
  throw Object.assign(new Error('Operación desconocida'), { status: 400 });
}

const oauth = new OAuth2Client();
http('ferroxPush', async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.set('Access-Control-Allow-Methods', 'POST');
    res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.set('Access-Control-Max-Age', '3600');
    return res.status(204).send('');
  }
  if (req.method !== 'POST') return res.status(405).send('POST');
  try {
    const m = String(req.get('Authorization') || '').match(/^Bearer (.+)$/);
    if (!m) return res.status(401).send('sin token');
    // Recordatorios: solo Cloud Scheduler (token de Google de la cuenta de servicio del proyecto)
    if (req.path === '/cron') {
      const BASE = 'https://ferrox-push-232884303158.us-central1.run.app';
      const t = await oauth.verifyIdToken({ idToken: m[1], audience: [BASE, BASE + '/', BASE + '/cron'] });
      const p = t.getPayload() || {};
      if (p.email !== SCHED_SA || !p.email_verified) return res.status(403).send('no autorizado');
      return res.json({ ok: true, enviados: await cron() });
    }
    const u = await getAuth().verifyIdToken(m[1]);
    const rol = await rolOf(u.email);
    if (!rol) return res.status(403).send('no es del equipo');
    const body = req.body || {};
    if (body.admin) {
      try { return res.json(Object.assign({ ok: true }, await adminOp(u, body.admin))); }
      catch (e) { return res.status(e.status || 500).json({ ok: false, error: e.status ? e.message : (e.code === 'auth/email-already-exists' ? 'Ese usuario ya existe' : 'No se pudo: ' + (e.message || e)) }); }
    }
    // Servicio asignado: avisa solo al técnico
    if (body.srvAsig) {
      const sv = await db.collection('servicios').doc(String(body.srvAsig)).get(); if (!sv.exists) return res.status(404).send('no existe');
      const x = sv.data(); if (!x.asignado || x.asignado === u.uid) return res.json({ ok: true, skip: true });
      const f = x.fecha ? new Date(x.fecha + 'T12:00:00-03:00').toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'America/Argentina/Buenos_Aires' }) : 'sin fecha';
      return res.json(Object.assign({ ok: true }, await send(await tokensFor([x.asignado]), { title: `Te asignaron S-${pad(x.numero)}${x.cliente ? ' · ' + x.cliente : ''}`.slice(0, 100), body: `${f}${x.hora ? ' ' + x.hora : ''}${x.direccion ? ' · ' + x.direccion : ''}${x.titulo ? '\n' + x.titulo : ''}`.slice(0, 300), tab: 'servicios', hilo: '', srv: sv.id })));
    }
    // Aviso de calendario (texto armado por la app; solo a compañeros que lo tienen activado)
    if (body.aviso) {
      const a = body.aviso, title = String(a.title || 'Ferrox').slice(0, 80), text = String(a.body || '').slice(0, 300);
      const prefs = {}; (await db.collection('usuarios').get()).docs.forEach(d => { prefs[d.id] = d.data(); });
      const lim = await limitados();
      const otros = (await teamUids()).filter(x => x !== u.uid && (!lim.has(x) || lim.get(x).includes('cal_ver')) && (prefs[x] || {}).avisoNuevo !== false);
      return res.json(Object.assign({ ok: true }, await send(await tokensFor(otros), { title, body: text, tab: 'calendario', hilo: '' })));
    }
    // Mensaje del chat
    const id = String(body.chatId || '');
    if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return res.status(400).send('id');
    const ref = db.collection('chat').doc(id);
    const c = await db.runTransaction(async tx => {
      const s = await tx.get(ref);
      if (!s.exists) return null;
      const d = s.data();
      if (d.by !== u.uid || d.pushed) return { skip: true };
      tx.update(ref, { pushed: true });
      return d;
    });
    if (!c) return res.status(404).send('no existe');
    if (c.skip) return res.json({ ok: true, skip: true });
    const lim = await limitados();
    const toks = (await db.collection('tokens').get()).docs.filter(d => d.data().uid !== u.uid && (!lim.has(d.data().uid) || lim.get(d.data().uid).includes('chat'))).map(d => d.id);
    const hilo = c.hilo || 'g';
    const quien = c.sys ? String(c.title || 'Ferrox') : String(c.byName || 'Ferrox');
    const title = (hilo !== 'g' && c.hiloLabel && !c.sys ? `${quien} · ${c.hiloLabel}` : quien).slice(0, 100);
    const refs = (c.refs || []).map(r => r.label).filter(Boolean).join(' · ');
    const text = (String(c.t || '') + (refs && !c.sys ? (c.t ? '\n' : '') + refs : '')).slice(0, 300);
    res.json(Object.assign({ ok: true }, await send(toks, { title, body: text, chatId: id, sys: c.sys ? '1' : '', tab: 'chat', hilo })));
  } catch (e) {
    console.error(e);
    res.status(e && e.code && String(e.code).startsWith('auth/') ? 401 : 500).send('error');
  }
});
