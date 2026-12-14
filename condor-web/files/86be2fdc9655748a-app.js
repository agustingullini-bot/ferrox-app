// Cóndor v0.1 — interfaz. Nodo Sur Software · Proyecto Cóndor
import * as C from './core.js';
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
const abs = p => new URL(p, location.href).href;
const num = el => { const v = parseFloat(String(el.value).replace(',', '.')); return Number.isFinite(v) ? v : null; };

// ---------- Estado ----------
const TRAY_Y = { segs: [{ len: 30, turn: 90 }, { len: 150, turn: 90 }, { len: 30, turn: 0 }], base: 1, L: 0, dims: 'ext', a0: -90 };
const HAT = { segs: [{ len: 16.6, turn: 90 }, { len: 13.6, turn: -90 }, { len: 20, turn: -90 }, { len: 13.6, turn: 90 }, { len: 16.6, turn: 0 }], L: 100, dims: 'ext' };
const DEFAULT = {
  name: 'Sombrero 50 × 13,6', kind: 'perfil', prof: HAT,
  cfg: { mat: 'acero', t: 1.6, V: 12, ri: 1.75, riAuto: false, K: 0.33, kAuto: true },
  edges: C.rectEdges(200, 100),
  flanges: { 0: { on: true, h: 30, ang: 90, dir: 1 }, 1: { on: true, h: 30, ang: 90, dir: 1 }, 2: { on: true, h: 30, ang: 90, dir: 1 }, 3: { on: true, h: 30, ang: 90, dir: 1, insL: 15, insR: 15 } },
  relief: { type: 'rect', w: 2, over: 4.5 }, corner: { type: 'circ', s: 4.5 },
};
let doc = load() || structuredClone(DEFAULT);
let part = null, view = '3d', tab = 'pieza', imported = null, photo = null, fold = 1, foldAnim = 0;
const draw = { pts: [] };
function load() { try { const s = localStorage.getItem('condor.doc'); return s ? sanitize(JSON.parse(s)) : null; } catch { return null; } }
// Seguridad: todo proyecto externo se valida y se convierte a números antes de usarse
function sanitize(d) {
  const n = (v, def, min = -1e9, max = 1e9) => { const x = +v; return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : def; };
  const pick = (v, ok, def) => (ok.includes(v) ? v : def);
  if (!d || !Array.isArray(d.edges) || d.edges.length < 3 || d.edges.length > 500) throw new Error('no es un proyecto de Cóndor');
  const c = d.cfg || {};
  const out = {
    name: String(d.name || 'Pieza').slice(0, 80),
    cfg: { mat: pick(c.mat, Object.keys(C.MATERIALS), 'acero'), t: n(c.t, 2, 0.1, 50), V: n(c.V, 16, 4, 200), ri: n(c.ri, 2, 0, 500), riAuto: !!c.riAuto, K: n(c.K, 0.33, 0.1, 0.5), kAuto: !!c.kAuto },
    edges: d.edges.map(e => ({ len: n(e.len, 10, 0.001), ang: n(e.ang, 0, -720, 720), locked: !!e.locked, r: n(e.r, 0, 0, 1e4) })),
    flanges: {}, relief: { type: pick(d.relief?.type, ['rect', 'obround', 'none'], 'rect'), w: n(d.relief?.w, 2, 0.1, 100), over: n(d.relief?.over, 2, 0, 100) },
    corner: { type: pick(d.corner?.type, ['circ', 'rect', 'none'], 'circ'), s: n(d.corner?.s, 3, 0, 100) },
    kind: pick(d.kind, ['perfil', 'chapa', 'caja'], d.prof ? 'perfil' : 'chapa'),
    holes: (Array.isArray(d.holes) ? d.holes : []).slice(0, 500).map(h => ({ x: n(h.x, 0), y: n(h.y, 0), d: n(h.d, 8, 0.1, 1e4) })),
    prof2: d.prof2 && Array.isArray(d.prof2.segs) ? { segs: d.prof2.segs.slice(0, 60).map(x => ({ len: n(x.len, 10, 0.01, 1e5), turn: n(x.turn, 0, -179, 179) })), base: n(d.prof2.base, 0, 0, 59), L: 0, dims: 'ext', a0: n(d.prof2.a0, 0, -360, 360) } : null,
    prof: { segs: (Array.isArray(d.prof?.segs) && d.prof.segs.length >= 1 && d.prof.segs.length <= 60 ? d.prof.segs : HAT.segs).map(x => ({ len: n(x.len, 10, 0.01, 1e5), turn: n(x.turn, 0, -179, 179) })), L: n(d.prof?.L, 100, 1, 1e5), dims: pick(d.prof?.dims, ['ext', 'int'], 'ext'), a0: n(d.prof?.a0, 0, -360, 360), base: d.prof?.base == null ? undefined : n(d.prof.base, 0, 0, 59) },
  };
  for (const [k, f] of Object.entries(d.flanges || {})) {
    const i = parseInt(k, 10); if (!(i >= 0 && i < out.edges.length) || !f) continue;
    out.flanges[i] = { on: !!f.on, h: n(f.h, 30, 0, 1e4), ang: n(f.ang, 90, 1, 135), dir: f.dir < 0 ? -1 : 1, insL: n(f.insL, 0, 0, 1e5), insR: n(f.insR, 0, 0, 1e5), extra: (Array.isArray(f.extra) ? f.extra : []).slice(0, 10).map(x => ({ h: n(x.h, 15, 0.1, 1e4), ang: n(x.ang, 90, 1, 179), dir: x.dir < 0 ? -1 : 1 })) };
  }
  return out;
}
let saveT = 0;
function persist() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('condor.doc', JSON.stringify(doc)); } catch {} }, 300); }

// ---------- Ocupado ----------
function busy(on, txt = 'Procesando…', p = null) {
  $('busy').classList.toggle('on', on);
  $('busyTxt').textContent = txt;
  $('busyBar').style.width = p == null ? '30%' : Math.round(p * 100) + '%';
}
const tick = () => new Promise(r => setTimeout(r, 30));
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar ' + src)); document.head.appendChild(s); });
}

// ---------- Vista 2D (SVG con zoom y desplazamiento) ----------
const svg = $('v2d');
const v2 = { cx: 0, cy: 0, k: 1, render: null, onTap: null }; // k = unidades por píxel
function v2fit(b, pad = 0.12) {
  const W = svg.clientWidth || 360, H = svg.clientHeight || 300;
  const w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0);
  const top = 58, bot = 120; // espacio para botones e información
  v2.k = Math.max(w / (W * (1 - 2 * pad)), h / (Math.max(80, H - top - bot) * (1 - 2 * pad)));
  v2.cx = (b.x0 + b.x1) / 2; v2.cy = (b.y0 + b.y1) / 2 + ((bot - top) / 2) * v2.k;
}
function v2draw() {
  const W = svg.clientWidth || 360, H = svg.clientHeight || 300;
  svg.setAttribute('viewBox', `${v2.cx - (W * v2.k) / 2} ${v2.cy - (H * v2.k) / 2} ${W * v2.k} ${H * v2.k}`);
  svg.innerHTML = v2.render ? v2.render(v2.k) : '';
}
function v2world(e) {
  const r = svg.getBoundingClientRect();
  return [v2.cx + (e.clientX - r.left - r.width / 2) * v2.k, v2.cy + (e.clientY - r.top - r.height / 2) * v2.k];
}
{
  const ptrs = new Map(); let moved = false, start = null, pinch = null;
  svg.addEventListener('pointerdown', e => { svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = false; start = [e.clientX, e.clientY]; if (ptrs.size === 2) pinch = null; });
  svg.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 1) {
      if (Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 6) moved = true;
      if (moved) { v2.cx -= (e.clientX - prev[0]) * v2.k; v2.cy -= (e.clientY - prev[1]) * v2.k; v2draw(); }
    } else if (ptrs.size === 2) {
      moved = true;
      const [a, b] = [...ptrs.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) { v2.k *= pinch / dd; v2draw(); }
      pinch = dd;
    }
  });
  const up = e => {
    if (ptrs.size === 1 && !moved && v2.onTap && ptrs.has(e.pointerId)) v2.onTap(v2world(e), e);
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch = null; });
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const w0 = v2world(e), f = Math.exp(e.deltaY * 0.0015);
    v2.k *= f; v2.cx = w0[0] + (v2.cx - w0[0]) * f; v2.cy = w0[1] + (v2.cy - w0[1]) * f; v2draw();
  }, { passive: false });
}

// ---------- Vista 3D ----------
let T = null; // THREE
const g3 = { renderer: null, scene: null, cam: null, ortho: null, useOrtho: false, target: [0, 0, 0], dist: 400, th: -0.9, ph: 1.0, obj: null, size: 200, flat2d: false, dirty: true };
async function init3D() {
  if (T) return;
  T = await import('./lib/three.module.min.js');
  const cv = $('c3d');
  g3.renderer = new T.WebGLRenderer({ canvas: cv, antialias: true });
  g3.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  g3.scene = new T.Scene();
  g3.cam = new T.PerspectiveCamera(40, 1, 0.1, 1e6); g3.cam.up.set(0, 0, 1);
  g3.ortho = new T.OrthographicCamera(-1, 1, 1, -1, -1e6, 1e6); g3.ortho.up.set(0, 0, 1);
  g3.scene.add(new T.HemisphereLight(0xdfe8f0, 0x2a3440, 1.6));
  const d1 = new T.DirectionalLight(0xffffff, 2.2); d1.position.set(0.6, -1, 1.4); g3.scene.add(d1);
  const d2 = new T.DirectionalLight(0xbfd4ff, 0.8); d2.position.set(-1, 0.8, 0.4); g3.scene.add(d2);
  const ptrs = new Map(); let pinch = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY, e.button]); });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY, prev[2]]);
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    if (ptrs.size === 1) {
      if (prev[2] === 2 || e.shiftKey || g3.useOrtho) pan(dx, dy);
      else { g3.th -= dx * 0.008; g3.ph = Math.max(0.02, Math.min(Math.PI - 0.02, g3.ph - dy * 0.008)); }
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) g3.dist *= pinch / dd;
      pinch = dd; pan(dx / 2, dy / 2);
    }
    g3.dirty = true;
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); g3.dist *= Math.exp(e.deltaY * 0.0015); g3.dirty = true; }, { passive: false });
  const loop = () => { if (g3.dirty && view !== 'photo' && !$('c3d').hidden) render3D(); requestAnimationFrame(loop); };
  loop();
}
function pan(dx, dy) {
  const s = (g3.useOrtho ? g3.dist * 0.9 : g3.dist * 0.75) / ($('c3d').clientHeight || 300);
  const cam = g3.useOrtho ? g3.ortho : g3.cam;
  const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), upv = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  g3.target[0] -= (right.x * dx - upv.x * dy) * s; g3.target[1] -= (right.y * dx - upv.y * dy) * s; g3.target[2] -= (right.z * dx - upv.z * dy) * s;
}
function render3D() {
  const cv = $('c3d'), W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return;
  g3.renderer.setSize(W, H, false);
  const [tx, ty, tz] = g3.target;
  const dir = [Math.sin(g3.ph) * Math.cos(g3.th), Math.sin(g3.ph) * Math.sin(g3.th), Math.cos(g3.ph)];
  let cam;
  if (g3.useOrtho) {
    cam = g3.ortho; const hh = g3.dist * 0.45, ww = (hh * W) / H;
    Object.assign(cam, { left: -ww, right: ww, top: hh, bottom: -hh });
    cam.position.set(tx + dir[0] * g3.size * 4, ty + dir[1] * g3.size * 4, tz + dir[2] * g3.size * 4);
  } else {
    cam = g3.cam; cam.aspect = W / H;
    cam.position.set(tx + dir[0] * g3.dist, ty + dir[1] * g3.dist, tz + dir[2] * g3.dist);
  }
  cam.up.set(0, 0, 1);
  if (Math.abs(dir[2]) > 0.999) cam.up.set(-Math.cos(g3.th), -Math.sin(g3.th), 0);
  cam.lookAt(tx, ty, tz); cam.updateProjectionMatrix();
  g3.scene.background = new T.Color(g3.flat2d ? 0xffffff : 0x141a20);
  g3.renderer.render(g3.scene, cam);
  g3.dirty = false;
}
function setObject(obj, refit = true) {
  if (g3.obj) { g3.scene.remove(g3.obj); g3.obj.traverse(o => { o.geometry?.dispose(); }); }
  g3.obj = obj; g3.scene.add(obj);
  if (refit) fit3D();
  g3.dirty = true;
}
function fit3D() {
  if (!g3.obj) return;
  const b = new T.Box3().setFromObject(g3.obj), c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3());
  g3.target = [c.x, c.y, c.z]; g3.size = Math.max(s.x, s.y, s.z, 1);
  g3.dist = g3.size * 2.1; g3.dirty = true;
}
const steel = () => new T.MeshStandardMaterial({ color: 0xa9b3bd, metalness: 0.55, roughness: 0.42, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const edgeMat = () => new T.LineBasicMaterial({ color: 0x1b232b });
function withEdges(mesh, ang = 25) { const g = new T.Group(); g.add(mesh); g.add(new T.LineSegments(new T.EdgesGeometry(mesh.geometry, ang), edgeMat())); return g; }

function flatObject(p) {
  const grp = new T.Group();
  const sh = new T.Shape(p.flat.map(q => new T.Vector2(q[0], q[1])));
  (p.holes || []).forEach(h => { const ph = new T.Path(); ph.absarc(h.x, h.y, h.d / 2, 0, Math.PI * 2, true); sh.holes.push(ph); });
  grp.add(withEdges(new T.Mesh(new T.ExtrudeGeometry(sh, { depth: p.t, bevelEnabled: false, curveSegments: 24 }), steel())));
  const pos = []; p.bends.forEach(b => pos.push(b.p1[0], b.p1[1], p.t + 0.05, b.p2[0], b.p2[1], p.t + 0.05));
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  grp.add(new T.LineSegments(lg, new T.LineDashedMaterial({ color: 0x2f80ff, dashSize: 4, gapSize: 3 })).computeLineDistances());
  return grp;
}
function profileObject(p, f) {
  if (f <= 0.001) return flatObject(p);
  const { section } = C.profileSection(p, f);
  const mesh = new T.Mesh(new T.ExtrudeGeometry(new T.Shape(section.map(q => new T.Vector2(q[0], q[1]))), { depth: p.L, bevelEnabled: false, curveSegments: 24 }), steel());
  const grp = withEdges(mesh, 30); grp.rotation.x = Math.PI / 2; const o = new T.Group(); o.add(grp); return o;
}
function partObject(p, f = 1) {
  if (p.kind === 'perfil') return profileObject(p, f);
  if (f <= 0.001) return flatObject(p);
  if (f < 1) p = { ...p, fl: p.fl.map(x => ({ ...x, ang: x.ang * f })) };
  const grp = new T.Group(), mat = steel();
  const shape = new T.Shape(p.base.map(q => new T.Vector2(q[0], q[1])));
  grp.add(withEdges(new T.Mesh(new T.ExtrudeGeometry(shape, { depth: p.t, bevelEnabled: false, curveSegments: 24 }), mat)));
  p.fl.forEach((f, i) => {
    if (!f.on) return;
    const prof = C.flangeProfile(p, i, 14), a = f.insL || 0, b = p.lenP[i] - (f.insR || 0);
    if (b <= a) return;
    const W = (u, q) => [p.P[i][0] + p.d[i][0] * u + p.nrm[i][0] * q[0], p.P[i][1] + p.d[i][1] * u + p.nrm[i][1] * q[0], q[1]];
    const pos = [], idx = [];
    const strip = (rows) => { // rows: lista de pares de puntos [A,B]; arma quads consecutivos
      const base = pos.length / 3;
      rows.forEach(([A, B]) => pos.push(...A, ...B));
      for (let k = 0; k < rows.length - 1; k++) { const o = base + 2 * k; idx.push(o, o + 1, o + 3, o, o + 3, o + 2); }
    };
    strip(prof.map(s => [W(a, s[0]), W(b, s[0])]));
    strip(prof.map(s => [W(a, s[1]), W(b, s[1])]));
    strip(prof.map(s => [W(a, s[0]), W(a, s[1])]));
    strip(prof.map(s => [W(b, s[0]), W(b, s[1])]));
    const L = prof.at(-1); strip([[W(a, L[0]), W(b, L[0])], [W(a, L[1]), W(b, L[1])]]);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    grp.add(withEdges(new T.Mesh(geo, mat), 40));
  });
  return grp;
}

// ---------- Cálculo y panel ----------
function recompute() {
  try {
    part = doc.kind === 'perfil' ? C.buildProfile(doc) : doc.kind === 'caja' ? C.buildPart(C.boxFromSections(doc)) : C.buildPart(doc);
    if (part) { part.kindDoc = doc.kind; C.placeHoles(part, doc.holes); }
  } catch (err) { part = null; console.error(err); }
  renderPanel(); persist(); refreshView(false);
}
function syncInputs() {
  const c = doc.cfg;
  $('mat').value = c.mat; $('t').value = c.t;
  $('V').innerHTML = C.DIES.map(v => `<option value="${v}">V${v}${v === C.suggestDie(c.t) ? ' · sugerida' : ''}</option>`).join('');
  $('V').value = c.V; $('riAuto').checked = c.riAuto; $('kAuto').checked = c.kAuto;
  $('ri').disabled = c.riAuto; $('K').disabled = c.kAuto; $('ri').value = c.riAuto ? C.bendParams(c).ri : c.ri;
  $('relT').value = doc.relief.type; $('relW').value = doc.relief.w; $('relO').value = doc.relief.over;
  $('corT').value = doc.corner.type; $('corS').value = doc.corner.s;
}
function renderPanel() {
  $('sampleNote').hidden = doc.name !== DEFAULT.name;
  panel.dataset.kind = doc.kind;
  document.querySelectorAll('#kindSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === doc.kind));
  $('profL').value = doc.prof.L; $('profDims').value = doc.prof.dims;
  $('secXTitle').textContent = doc.kind === 'caja' ? 'Sección longitudinal (largo)' : 'Perfil';
  $('profL').closest('.grid2').hidden = doc.kind === 'caja';
  renderProfTable('prof', 'profTable'); if (doc.kind === 'caja') renderProfTable('prof2', 'profTable2');
  renderHoles();
  $('docname').textContent = doc.name + ' · ' + C.MATERIALS[doc.cfg.mat].name + ' ' + fmt(doc.cfg.t) + ' mm';
  if (!part) { $('resKv').innerHTML = ''; $('warns').innerHTML = '<div class="warn">La geometría no es válida. Revisá las cotas del contorno.</div>'; return; }
  const bp = C.bendParams(doc.cfg), c90 = C.bendCalc(90, bp.ri, bp.t, bp.K);
  if (doc.cfg.riAuto) $('ri').value = bp.ri; if (doc.cfg.kAuto) $('K').value = bp.K.toFixed(3);
  $('bendKv').innerHTML = [
    ['Factor K', bp.K.toFixed(3)], ['Radio int.', fmt(bp.ri, 2) + ' mm'], ['BA a 90°', fmt(c90.BA, 2) + ' mm'],
    ['Deducción 90°', fmt(c90.BD, 2) + ' mm'], ['Fuerza aprox.', fmt(part.force, 1) + ' t/m'], ['Ala mínima', '≈ ' + fmt(C.minFlange(bp.V), 1) + ' mm'],
  ].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  renderKv();
  if (doc.kind !== 'chapa') return;
  // tabla de lados
  const gap = C.closureGap(doc.edges);
  $('edgeTable').innerHTML = `<table><thead><tr><th>Lado</th><th style="text-align:right">Largo mm</th><th style="text-align:right">Ángulo °</th><th style="text-align:right" title="Radio de la esquina donde empieza el lado">R esq.</th><th>Fija</th></tr></thead><tbody>${doc.edges.map((e, i) => `<tr><td>${i + 1}</td><td><input data-e="${i}" data-k="len" type="number" inputmode="decimal" step="0.1" value="${+e.len.toFixed(2)}"></td><td><input data-e="${i}" data-k="ang" type="number" inputmode="decimal" step="1" value="${+e.ang.toFixed(2)}"></td><td><input data-e="${i}" data-k="r" type="number" inputmode="decimal" step="0.5" min="0" value="${+(e.r || 0).toFixed(2)}" style="max-width:64px"></td><td><label class="chk"><input type="checkbox" data-e="${i}" data-k="locked" ${e.locked ? 'checked' : ''}></label></td></tr>`).join('')}</tbody></table>` + (gap > 0.01 ? `<div class="warn">El contorno no cierra por ${fmt(gap, 2)} mm. Liberá algún lado (destildá "Fija") para que se ajuste.</div>` : '');
  // alas
  $('flangeList').innerHTML = doc.edges.map((e, i) => {
    const f = { ...C.defaultFlange(), ...(doc.flanges[i] || {}) };
    return `<details class="fl" ${f.on ? 'open' : ''}><summary><span>Lado ${i + 1}</span><span class="pill">${fmt(e.len, 1)} mm</span><span class="pill ${f.on ? 'on' : ''}">${f.on ? `${f.dir >= 0 ? '↑' : '↓'} ${f.ang}° · ${f.h} mm` : 'sin ala'}</span></summary>
    <label class="chk"><input type="checkbox" data-f="${i}" data-k="on" ${f.on ? 'checked' : ''}> Plegar este lado</label>
    <div class="grid3" style="margin-top:6px">
      <label class="f">Alto ala<input data-f="${i}" data-k="h" type="number" inputmode="decimal" step="0.5" value="${f.h}"></label>
      <label class="f">Ángulo °<input data-f="${i}" data-k="ang" type="number" inputmode="decimal" step="1" min="1" max="135" value="${f.ang}"></label>
      <div class="f" style="font-size:13px;color:var(--mute)">Sentido<span class="seg"><button data-f="${i}" data-k="dir" data-v="1" aria-pressed="${f.dir >= 0}">Arriba</button><button data-f="${i}" data-k="dir" data-v="-1" aria-pressed="${f.dir < 0}">Abajo</button></span></div>
      <label class="f">Sangría inicio<input data-f="${i}" data-k="insL" type="number" inputmode="decimal" step="0.5" min="0" value="${f.insL || 0}"></label>
      <label class="f">Sangría fin<input data-f="${i}" data-k="insR" type="number" inputmode="decimal" step="0.5" min="0" value="${f.insR || 0}"></label>
    </div>
    ${(f.extra || []).map((x, k) => `<div class="grid3" style="margin-top:6px;align-items:end"><label class="f">Plegado ${k + 2}: alto<input data-fx="${i}" data-x="${k}" data-k="h" type="number" inputmode="decimal" step="0.5" value="${x.h}"></label><label class="f">Ángulo °<input data-fx="${i}" data-x="${k}" data-k="ang" type="number" inputmode="decimal" step="1" value="${x.ang}"></label><div style="display:flex;gap:6px"><span class="seg"><button data-fx="${i}" data-x="${k}" data-k="dir" data-v="1" aria-pressed="${x.dir >= 0}">↑</button><button data-fx="${i}" data-x="${k}" data-k="dir" data-v="-1" aria-pressed="${x.dir < 0}">↓</button></span><button class="x-del" data-fxdel="${i}" data-x="${k}" aria-label="Quitar">✕</button></div></div>`).join('')}
    ${f.on ? `<button class="btn" data-fxadd="${i}" style="margin-top:8px">Agregar otro plegado a esta ala</button>` : ''}
    </details>`;
  }).join('');
}
function renderKv() {
  const W = part.bbox.x1 - part.bbox.x0, H = part.bbox.y1 - part.bbox.y0;
  $('resKv').innerHTML = [['Desarrollo', `${fmt(W)} × ${fmt(H)}`], ['Peso', fmt(part.weightKg, 2) + ' kg'], ['Plegados', part.bends.length]].map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('');
  $('warns').innerHTML = part.warn.length ? part.warn.map(w => `<div class="warn">${esc(w)}</div>`).join('') : '<p class="okmsg">Sin avisos: la pieza es fabricable con estos parámetros.</p>';
  $('bendTable').innerHTML = part.bends.length ? `<table><thead><tr><th>${part.kind === 'perfil' ? 'Tramo' : 'Lado'}</th><th>Plegado</th><th style="text-align:right">Ala</th><th style="text-align:right">BA</th><th style="text-align:right">BD</th></tr></thead><tbody>${part.bends.map(b => `<tr><td>${b.edge + 1}</td><td>${b.dir >= 0 ? 'Arriba' : 'Abajo'} ${b.ang}°</td><td class="num">${fmt(part.fl[b.edge].h)}</td><td class="num">${fmt(b.BA, 2)}</td><td class="num">${fmt(b.BD, 2)}</td></tr>`).join('')}</tbody></table>` : '';
  renderInfo();
}
function renderProfTable(key, el) {
  const pr = doc[key], sg = pr.segs, box = doc.kind === 'caja';
  $(el).innerHTML = `<table><thead><tr>${box ? '<th>Base</th>' : ''}<th>Tramo</th><th style="text-align:right">Largo mm</th><th style="text-align:right">Plegado °</th><th>Hacia</th></tr></thead><tbody>${sg.map((x, i) => {
    const last = i === sg.length - 1, a = Math.abs(x.turn), up = x.turn >= 0;
    return `<tr>${box ? `<td><label class="chk"><input type="radio" name="base-${key}" data-sec="${key}" data-base="${i}" ${(pr.base ?? 0) === i ? 'checked' : ''}></label></td>` : ''}<td>${i + 1}</td><td><input data-sec="${key}" data-p="${i}" data-k="len" type="number" inputmode="decimal" step="0.1" value="${x.len}"></td><td>${last ? '<span class="note">fin</span>' : `<input data-sec="${key}" data-p="${i}" data-k="ang" type="number" inputmode="decimal" step="1" min="0" max="179" value="${a}">`}</td><td>${last ? '' : `<span class="seg"><button data-sec="${key}" data-p="${i}" data-k="dir" data-v="1" aria-pressed="${up}" aria-label="Arriba">↑</button><button data-sec="${key}" data-p="${i}" data-k="dir" data-v="-1" aria-pressed="${!up}" aria-label="Abajo">↓</button></span>`}</td></tr>`;
  }).join('')}</tbody></table>`;
}
function renderHoles() {
  const H = doc.holes || [];
  $('holeTable').innerHTML = H.length ? `<table><thead><tr><th>#</th><th style="text-align:right">X mm</th><th style="text-align:right">Y mm</th><th style="text-align:right">Ø mm</th><th></th></tr></thead><tbody>${H.map((h, i) => `<tr><td>${i + 1}</td><td><input data-h="${i}" data-k="x" type="number" inputmode="decimal" step="0.5" value="${h.x}"></td><td><input data-h="${i}" data-k="y" type="number" inputmode="decimal" step="0.5" value="${h.y}"></td><td><input data-h="${i}" data-k="d" type="number" inputmode="decimal" step="0.5" value="${h.d}"></td><td><button class="hole-del" data-hdel="${i}" aria-label="Quitar">✕</button></td></tr>`).join('')}</tbody></table>` : '<p class="note" style="margin:0">Sin agujeros.</p>';
}
function renderInfo() {
  let h = '';
  if (view === 'imp' && imported) h = `<b>${esc(imported.name)}</b>${esc(imported.info)}`;
  else if (view === 'photo') h = photo ? '<b>Foto</b>Pieza detectada en naranja, cotas leídas en azul' : '';
  else if (view === 'draw') h = `<b>Dibujo</b>${draw.pts.length} puntos`;
  else if (part) h = `<b>Desarrollo ${fmt(part.bbox.x1 - part.bbox.x0, 2)} × ${fmt(part.bbox.y1 - part.bbox.y0, part.kind === 'perfil' ? 0 : 2)} mm</b>${view === 'flat' ? 'CORTE naranja · PLEGADO azul' : view === 'contour' ? (part.kind === 'perfil' ? 'Sección con cotas ' + (doc.prof.dims === 'ext' ? 'exteriores' : 'interiores') : 'Contorno de la base (cotas exteriores)') : (fold < 1 ? 'Desplegado · ' : 'Plegado · ') + part.bends.length + ' plegados · ' + fmt(part.weightKg, 2) + ' kg'}`;
  $('vinfo').innerHTML = h;
}

// eventos del panel
const panel = $('panel');
panel.addEventListener('change', e => {
  const el = e.target, c = doc.cfg;
  if (el.id === 'mat') c.mat = el.value;
  else if (el.id === 't') { if (num(el) > 0) { c.t = num(el); c.V = C.suggestDie(c.t); } }
  else if (el.id === 'V') c.V = +el.value;
  else if (el.id === 'ri') { if (num(el) >= 0) c.ri = num(el); }
  else if (el.id === 'K') { const k = num(el); if (k > 0 && k <= 0.5) c.K = k; }
  else if (el.id === 'riAuto') { c.riAuto = el.checked; if (!el.checked) c.ri = C.bendParams({ ...c, riAuto: true }).ri; }
  else if (el.id === 'kAuto') { c.kAuto = el.checked; if (!el.checked) c.K = +C.bendParams({ ...c, kAuto: true }).K.toFixed(3); }
  else if (el.id === 'relT') doc.relief.type = el.value;
  else if (el.id === 'relW') { if (num(el) > 0) doc.relief.w = num(el); }
  else if (el.id === 'relO') { if (num(el) >= 0) doc.relief.over = num(el); }
  else if (el.id === 'corT') doc.corner.type = el.value;
  else if (el.id === 'corS') { if (num(el) >= 0) doc.corner.s = num(el); }
  else if (el.id === 'profL') { if (num(el) > 0) doc.prof.L = num(el); }
  else if (el.id === 'profDims') doc.prof.dims = el.value;
  else if (el.dataset.base != null) { doc[el.dataset.sec].base = +el.dataset.base; }
  else if (el.dataset.h != null) { const v = num(el); if (v == null || (el.dataset.k === 'd' && v <= 0)) return setTimeout(renderPanel); doc.holes[+el.dataset.h][el.dataset.k] = v; }
  else if (el.dataset.fx != null) { const f = doc.flanges[+el.dataset.fx], x = f.extra[+el.dataset.x], v = num(el); if (v == null || v <= 0) return setTimeout(renderPanel); x[el.dataset.k] = el.dataset.k === 'ang' ? Math.min(179, v) : v; }
  else if (el.dataset.p != null) {
    const i = +el.dataset.p, v = num(el), x = doc[el.dataset.sec || 'prof'].segs[i];
    if (v == null || v < 0) return setTimeout(renderPanel);
    if (el.dataset.k === 'len') { if (v > 0) x.len = v; } else x.turn = Math.min(179, v) * (x.turn < 0 ? -1 : 1) || 0;
  }
  else if (el.dataset.e != null) {
    const i = +el.dataset.e, k = el.dataset.k, ed = doc.edges.map(x => ({ ...x }));
    if (k === 'r') { const v = num(el); ed[i].r = v > 0 ? v : 0; doc.edges = ed; recompute(); return; }
    if (k === 'locked') ed[i].locked = el.checked;
    else { const v = num(el); if (v == null || (k === 'len' && v <= 0)) return setTimeout(renderPanel); ed[i][k] = v; ed[i].locked = true; }
    // si todos quedaron fijos, se libera el lado opuesto para poder cerrar
    if (k !== 'locked' && ed.every(x => x.locked) && C.closureGap(ed) > 0.01) ed[(i + Math.floor(ed.length / 2)) % ed.length].locked = false;
    doc.edges = C.solveClosure(ed).edges;
    if (doc.edges.some(x => x.len <= 0)) { doc.edges = ed; }
  } else if (el.dataset.f != null) {
    const i = +el.dataset.f, k = el.dataset.k, f = (doc.flanges[i] = { ...C.defaultFlange(), ...(doc.flanges[i] || {}) });
    if (k === 'on') f.on = el.checked;
    else { const v = num(el); if (v == null || v < 0) return setTimeout(renderPanel); f[k] = k === 'ang' ? Math.min(135, Math.max(1, v)) : v; }
  } else return;
  setTimeout(() => { syncInputs(); recompute(); }); // diferido: el campo puede estar perdiendo el foco
});
panel.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.kind) { doc.kind = b.dataset.kind; if (!doc.prof) doc.prof = structuredClone(HAT); if (doc.kind === 'caja') { if (!doc.prof2) doc.prof2 = structuredClone(TRAY_Y); if (doc.prof.base == null) doc.prof.base = longest(doc.prof.segs); } fold = 1; recompute(); refreshView(true); return; }
  if (b.dataset.addtramo) { const sg = doc[b.dataset.addtramo].segs; if (sg.length) sg.at(-1).turn = sg.at(-1).turn || 90; sg.push({ len: 20, turn: 0 }); recompute(); return; }
  if (b.dataset.deltramo) { const pr = doc[b.dataset.deltramo], sg = pr.segs; if (sg.length > 1) { sg.pop(); sg.at(-1).turn = 0; if ((pr.base ?? 0) >= sg.length) pr.base = sg.length - 1; recompute(); } return; }
  if (b.dataset.hdel != null) { doc.holes.splice(+b.dataset.hdel, 1); recompute(); return; }
  if (b.dataset.fxadd != null) { const f = doc.flanges[+b.dataset.fxadd]; (f.extra ||= []).push({ h: 15, ang: 90, dir: 1 }); recompute(); return; }
  if (b.dataset.fxdel != null) { doc.flanges[+b.dataset.fxdel].extra.splice(+b.dataset.x, 1); recompute(); return; }
  if (b.dataset.fx != null && b.dataset.k === 'dir') { doc.flanges[+b.dataset.fx].extra[+b.dataset.x].dir = +b.dataset.v; recompute(); return; }
  if (b.dataset.p != null && b.dataset.k === 'dir') { const x = doc[b.dataset.sec || 'prof'].segs[+b.dataset.p]; x.turn = Math.abs(x.turn || 90) * +b.dataset.v; recompute(); return; }
  if (b.dataset.f != null && b.dataset.k === 'dir') { const i = +b.dataset.f; doc.flanges[i] = { ...C.defaultFlange(), ...(doc.flanges[i] || {}), dir: +b.dataset.v }; recompute(); }
});
const longest = sg => sg.reduce((bi, x, i) => (x.len > sg[bi].len ? i : bi), 0);
$('btnAddHole').onclick = () => { const W = part ? part.bbox.x1 - part.bbox.x0 : 100, H = part ? part.bbox.y1 - part.bbox.y0 : 100; (doc.holes ||= []).push({ x: +(W / 2).toFixed(1), y: +(H / 2).toFixed(1), d: 8 }); recompute(); };
$('btnAddRow').onclick = () => { // fila de 4 agujeros a lo largo, centrada
  const W = part ? part.bbox.x1 - part.bbox.x0 : 100, H = part ? part.bbox.y1 - part.bbox.y0 : 100, n = 4, m = Math.min(50, H * 0.1);
  for (let k = 0; k < n; k++) (doc.holes ||= []).push({ x: +(W / 2).toFixed(1), y: +(m + (H - 2 * m) * k / (n - 1)).toFixed(1), d: 8 });
  recompute();
};
$('btnRect').onclick = () => {
  const W = num($('rw')), L = num($('rl')); if (!(W > 0 && L > 0)) return;
  doc.edges = C.rectEdges(W, L); doc.name = `Pieza ${fmt(W, 0)} × ${fmt(L, 0)}`;
  if (Object.keys(doc.flanges).some(k => +k > 3)) doc.flanges = {};
  recompute();
};
$('btnRelAuto').onclick = () => {
  const bp = C.bendParams(doc.cfg);
  doc.relief = { type: doc.relief.type === 'none' ? 'rect' : doc.relief.type, w: bp.t, over: +(bp.ri + bp.t).toFixed(2) };
  doc.corner = { type: doc.corner.type === 'none' ? 'circ' : doc.corner.type, s: +(bp.ri + bp.t).toFixed(2) };
  syncInputs(); recompute();
};

document.addEventListener('focusin', e => { const el = e.target; if (el.tagName === 'INPUT' && /^(number|text|search)$/.test(el.type)) setTimeout(() => { try { el.select(); } catch {} }, 0); });
document.addEventListener('pointerup', e => { const el = e.target; if (el.tagName === 'INPUT' && el.type === 'number' && document.activeElement === el && !el.dataset.sel) { el.dataset.sel = 1; try { el.select(); } catch {} } });
document.addEventListener('focusout', e => { if (e.target.dataset) delete e.target.dataset.sel; });

// ---------- Vistas ----------
const Y = y => -y; // CAD (y arriba) → pantalla
function pathD(pts, close = true) { return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(3)} ${Y(p[1]).toFixed(3)}`).join('') + (close ? 'Z' : ''); }
function txt(x, y, s, k, o = {}) {
  const fs = (o.size || 12) * k;
  return `<text x="${x}" y="${y}" font-size="${fs}" fill="${o.fill || '#e8ebee'}" text-anchor="${o.anchor || 'middle'}" dominant-baseline="middle" ${o.rot ? `transform="rotate(${o.rot} ${x} ${y})"` : ''} font-family="Archivo,system-ui,sans-serif" font-weight="${o.w || 600}" paint-order="stroke" stroke="#141a20" stroke-width="${3 * k}">${esc(s)}</text>`;
}
function dimLine(x0, x1, y, k, label, vert = false) {
  const t = 6 * k;
  if (!vert) return `<path d="M${x0} ${y}H${x1}M${x0} ${y - t}V${y + t}M${x1} ${y - t}V${y + t}" stroke="#8b97a3" stroke-width="1" vector-effect="non-scaling-stroke"/>` + txt((x0 + x1) / 2, y + 12 * k, label, k, { fill: '#cdd5dc' });
  return `<path d="M${y} ${x0}V${x1}M${y - t} ${x0}H${y + t}M${y - t} ${x1}H${y + t}" stroke="#8b97a3" stroke-width="1" vector-effect="non-scaling-stroke"/>` + txt(y - 12 * k, (x0 + x1) / 2, label, k, { fill: '#cdd5dc', rot: -90 });
}
function renderFlat(k) {
  if (!part) return '';
  const b = part.bbox;
  let s = `<path d="${pathD(part.flat)}" fill="rgba(255,90,31,.10)" stroke="#ff5a1f" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
  for (const bd of part.bends) {
    s += `<line x1="${bd.p1[0]}" y1="${Y(bd.p1[1])}" x2="${bd.p2[0]}" y2="${Y(bd.p2[1])}" stroke="#2f80ff" stroke-width="1.6" stroke-dasharray="8 5" vector-effect="non-scaling-stroke"/>`;
    const mx = (bd.p1[0] + bd.p2[0]) / 2, my = (bd.p1[1] + bd.p2[1]) / 2;
    let rot = -Math.atan2(bd.p2[1] - bd.p1[1], bd.p2[0] - bd.p1[0]) * 180 / Math.PI;
    if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
    if ($('marks').checked) for (const [o, sg] of [[bd.p1, 1], [bd.p2, -1]]) { const L = Math.hypot(bd.p2[0] - bd.p1[0], bd.p2[1] - bd.p1[1]) || 1, u = [(bd.p2[0] - bd.p1[0]) / L, (bd.p2[1] - bd.p1[1]) / L], q = [-u[1], u[0]]; s += `<path d="${pathD([[o[0] + q[0] * 0.5, o[1] + q[1] * 0.5], [o[0] + u[0] * sg, o[1] + u[1] * sg], [o[0] - q[0] * 0.5, o[1] - q[1] * 0.5]])}" fill="#ff5a1f"/>`; }
    s += txt(mx, Y(my), `${bd.dir >= 0 ? '↑' : '↓'} ${bd.ang}° R${fmt(part.ri, 2)}`, k, { fill: '#8fb8ff', size: 11, rot });
  }
  (part.holes || []).forEach((h, i) => { s += `<circle cx="${h.x}" cy="${Y(h.y)}" r="${h.d / 2}" fill="#141a20" stroke="#ff5a1f" stroke-width="1.6" vector-effect="non-scaling-stroke"/>` + txt(h.x + h.d / 2 + 4 * k, Y(h.y) - 9 * k, `Ø${fmt(h.d, 1)}`, k, { size: 10, anchor: 'start', fill: '#cdd5dc' }); });
  s += dimLine(b.x0, b.x1, Y(b.y0) + 22 * k, k, fmt(b.x1 - b.x0, 2) + ' mm');
  s += dimLine(Y(b.y1), Y(b.y0), b.x0 - 22 * k, k, fmt(b.y1 - b.y0, 2) + ' mm', true);
  return s;
}
function renderContour(k) {
  const v = C.vertices(doc.edges).slice(0, doc.edges.length);
  let s = `<path d="${pathD(v)}" fill="rgba(169,179,189,.12)" stroke="#a9b3bd" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
  const A = C.signedArea(v) >= 0 ? 1 : -1;
  doc.edges.forEach((e, i) => {
    const p = v[i], q = v[(i + 1) % v.length], f = doc.flanges[i];
    if (f && f.on) s += `<line x1="${p[0]}" y1="${Y(p[1])}" x2="${q[0]}" y2="${Y(q[1])}" stroke="#2f80ff" stroke-width="4" vector-effect="non-scaling-stroke"/>`;
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
    const ox = (A * dy / L) * 18 * k, oy = (-A * dx / L) * 18 * k;
    s += txt(mx + ox, Y(my + oy), `${i + 1}: ${fmt(e.len, 1)}`, k, { size: 12, fill: e.locked ? '#fff' : '#f59e0b' });
  });
  return s;
}

function renderSection(k) {
  if (!part) return '';
  if (part.kind !== 'perfil') { if (doc.kind !== 'caja') return ''; const px = C.buildProfile({ ...doc, prof: doc.prof }); const save = part; part = px; const o = renderSection(k); part = save; return o; }
  const { section, centerline } = C.profileSection(part, 1);
  let s = `<path d="${pathD(section)}" fill="rgba(169,179,189,.25)" stroke="#a9b3bd" stroke-width="1.6" vector-effect="non-scaling-stroke"/>`;
  // cota de cada tramo en el medio de su parte recta
  let ci = 0;
  part.segs.forEach((sg, i) => {
    const a = centerline[ci], b = centerline[ci + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const side = i === 0 || i === part.segs.length - 1 ? -1 : (part.rawBends[i - 1]?.dir || 1) * -1;
    const off = (part.t / 2) + 14 * k;
    s += txt((a[0] + b[0]) / 2 + nx * off * side, Y((a[1] + b[1]) / 2 + ny * off * side), `${i + 1}: ${fmt(sg.len, 2)}`, k, { size: 12, fill: part.flats[i] < 0 ? '#f59e0b' : '#fff' });
    ci += 1 + (i < part.segs.length - 1 && part.rawBends[i] ? 12 : 0);
  });
  const b = part.secBox;
  s += dimLine(b.x0, b.x1, Y(b.y0) + 26 * k, k, fmt(b.x1 - b.x0, 2) + ' total');
  return s;
}
function setChips() {
  const per = doc.kind !== 'chapa';
  const list = [['3d', '3D'], ['flat', 'Desarrollo'], ['contour', per ? 'Sección' : 'Contorno']];
  if (photo) list.push(['photo', 'Foto']);
  if (tab === 'dibujar' || draw.pts.length) list.push(['draw', 'Dibujo']);
  if (imported) list.push(['imp', 'Importado']);
  $('chips').innerHTML = list.map(([k, l]) => `<button class="chip" data-v="${k}" aria-pressed="${view === k}">${l}</button>`).join('');
  let tools = '';
  if (view === 'imp' && imported?.kind === 'mesh') tools = [['iso', 'Iso'], ['top', 'Planta'], ['front', 'Frente'], ['side', 'Lateral']].map(([k, l]) => `<button class="chip" data-cam="${k}">${l}</button>`).join('') + `<button class="chip" data-tool="2d" aria-pressed="${g3.flat2d}">2D</button>`;
  tools += `<button class="chip" data-tool="fit">Encuadrar</button>`;
  $('vtools').innerHTML = tools;
  const fs = $('foldSw'); fs.hidden = view !== '3d' || !part; fs.classList.toggle('flat', fold < 0.5);
  fs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (+b.dataset.fold === 1) === (fold >= 0.5)));
}
$('chips').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) setView(b.dataset.v); });
$('vtools').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tool === 'fit') { if (is3D()) fit3D(); else refreshView(true); }
  if (b.dataset.tool === '2d') { set2DLook(!g3.flat2d); setChips(); }
  if (b.dataset.tool === 'fold') animateFold(fold < 1 ? 1 : 0);
  if (b.dataset.cam) {
    const m = { iso: [-0.9, 1.0], top: [-Math.PI / 2, 0.0001], front: [-Math.PI / 2, Math.PI / 2], side: [0, Math.PI / 2] }[b.dataset.cam];
    g3.th = m[0]; g3.ph = m[1]; g3.useOrtho = b.dataset.cam !== 'iso' || g3.flat2d; fit3D();
  }
});
$('foldSw').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const to = +b.dataset.fold; if ((fold >= 0.5) !== (to === 1)) { $('foldSw').classList.toggle('flat', to === 0); $('foldSw').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); animateFold(to); } });

// ---------- Biblioteca de piezas prediseñadas (todas con cotas, modificables) ----------
const P90 = (lens, turns, a0 = 0) => ({ segs: lens.map((l, i) => ({ len: l, turn: turns[i] ?? 0 })), dims: 'ext', a0 });
const LIB = [
  { name: 'Ángulo L 50×50', desc: 'e 3 · largo 1000 · 6 agujeros Ø9', icon: 'M10 10V42H90', make: () => ({ kind: 'perfil', cfg: { t: 3 }, prof: { ...P90([50, 50], [90], 0), L: 1000 }, holes: W => [100, 500, 900].flatMap(y => [{ x: 24, y, d: 9 }, { x: +(W - 24).toFixed(1), y, d: 9 }]) }) },
  { name: 'Canal U 40×80×40', desc: 'e 2 · largo 1000', icon: 'M15 8V42H85V8', make: () => ({ kind: 'perfil', cfg: { t: 2 }, prof: { ...P90([40, 80, 40], [90, 90], -90), L: 1000 } }) },
  { name: 'Perfil C con pestañas', desc: '15/40/80/40/15 · e 2 · largo 1000', icon: 'M30 8H15V42H85V8H70', make: () => ({ kind: 'perfil', cfg: { t: 2 }, prof: { ...P90([15, 40, 80, 40, 15], [90, 90, 90, 90], 180), L: 1000 } }) },
  { name: 'Perfil Z', desc: '40/60/40 · e 2 · largo 1000', icon: 'M10 10H45V40H90', make: () => ({ kind: 'perfil', cfg: { t: 2 }, prof: { ...P90([40, 60, 40], [-90, 90], 0), L: 1000 } }) },
  { name: 'Omega (sombrero)', desc: '20/30/40/30/20 · e 1,6 · largo 1000', icon: 'M5 42H25V10H75V42H95', make: () => ({ kind: 'perfil', cfg: { t: 1.6 }, prof: { ...P90([20, 30, 40, 30, 20], [90, -90, -90, 90], 0), L: 1000 } }) },
  { name: 'Cantonera 30×30', desc: 'e 1,2 · largo 2000', icon: 'M20 10V40H80', make: () => ({ kind: 'perfil', cfg: { t: 1.2 }, prof: { ...P90([30, 30], [90], 0), L: 2000 } }) },
  { name: 'Escuadra de fijación', desc: '60×60 · e 3 · ancho 40 · 2 agujeros', icon: 'M15 8V42H85', make: () => ({ kind: 'perfil', cfg: { t: 3 }, prof: { ...P90([60, 60], [90], 0), L: 40 }, holes: W => [{ x: 30, y: 20, d: 8.5 }, { x: +(W - 30).toFixed(1), y: 20, d: 8.5 }] }) },
  { name: 'Bandeja 300×200', desc: 'alas 30 · e 1,5 · desahogo de esquina', icon: 'M10 15L25 40H75L90 15', make: () => ({ kind: 'chapa', cfg: { t: 1.5 }, edges: C.rectEdges(300, 200), flanges: { 0: { on: true, h: 30, ang: 90, dir: 1 }, 1: { on: true, h: 30, ang: 90, dir: 1 }, 2: { on: true, h: 30, ang: 90, dir: 1 }, 3: { on: true, h: 30, ang: 90, dir: 1 } }, corner: { type: 'circ', s: 4 } }) },
  { name: 'Caja con pestañas', desc: '400×300×50 · pestaña 15 · e 1,2', icon: 'M25 15H15V42H85V15H75', make: () => ({ kind: 'caja', cfg: { t: 1.2 }, prof: { ...P90([15, 50, 400, 50, 15], [90, 90, 90, 90], 180), base: 2, L: 1000 }, prof2: { ...P90([15, 50, 300, 50, 15], [90, 90, 90, 90], 180), base: 2 }, corner: { type: 'circ', s: 3 } }) },
  { name: 'Tapa con doble plegado', desc: '400×300 · ala 20 + 10 · e 1,2', icon: 'M20 18H10V42H90V18H80', make: () => ({ kind: 'chapa', cfg: { t: 1.2 }, edges: C.rectEdges(400, 300), flanges: Object.fromEntries([0, 1, 2, 3].map(i => [i, { on: true, h: 20, ang: 90, dir: -1, extra: [{ h: 10, ang: 90, dir: -1 }] }])), corner: { type: 'rect', s: 3 } }) },
  { name: 'Planchuela perforada', desc: '200×50 · e 4 · 2 agujeros Ø10', icon: 'M10 18H90V34H10Z', make: () => ({ kind: 'chapa', cfg: { t: 4 }, edges: C.rectEdges(200, 50), flanges: {}, holes: () => [{ x: 25, y: 25, d: 10 }, { x: 175, y: 25, d: 10 }] }) },
  { name: 'Ménsula con pestaña', desc: 'L 100×80 + pestaña 15 · e 2 · ancho 60', icon: 'M10 10V42H80V30', make: () => ({ kind: 'perfil', cfg: { t: 2 }, prof: { ...P90([100, 80, 15], [-90, 90], 90), L: 60 }, holes: W => [{ x: 40, y: 30, d: 8.5 }] }) },
];
function openLib(on) { $('libSheet').classList.toggle('on', on); $('libSheet').setAttribute('aria-hidden', !on); }
$('libGrid').innerHTML = LIB.map((p, i) => `<button data-libi="${i}"><svg viewBox="0 0 100 50"><path d="${p.icon}"/></svg><b>${esc(p.name)}</b><span>${esc(p.desc)}</span></button>`).join('');
$('libSheet').addEventListener('click', e => {
  if (e.target.id === 'libSheet' || e.target.closest('[data-lib=close]')) return openLib(false);
  const b = e.target.closest('[data-libi]'); if (!b) return;
  const p = LIB[+b.dataset.libi], m = p.make(), base = structuredClone(DEFAULT);
  doc = { ...base, ...m, name: p.name, cfg: { ...base.cfg, ...m.cfg, riAuto: true, kAuto: true }, relief: { type: 'rect', w: m.cfg.t, over: 2 * m.cfg.t }, corner: m.corner || base.corner, holes: [], flanges: m.flanges || {} };
  doc.cfg.V = C.suggestDie(doc.cfg.t);
  if (!doc.prof) doc.prof = structuredClone(HAT);
  recompute();
  if (m.holes && part) { doc.holes = m.holes(part.bbox.x1 - part.bbox.x0, part.bbox.y1 - part.bbox.y0); recompute(); }
  fold = 1; openLib(false); setTab('pieza'); syncInputs(); recompute(); setView('3d');
});
$('btnLib').onclick = () => openLib(true);
function showStart(on) { $('start').classList.toggle('on', on); $('start').setAttribute('aria-hidden', !on); }
$('btnNew').onclick = () => showStart(true);
$('start').addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b && e.target.id !== 'start') return;
  const go = b ? b.dataset.go : 'close'; showStart(false);
  if (go === 'foto') { setTab('foto'); setTimeout(() => $('photoIn').click(), 350); }
  else if (go === 'perfil') { doc.kind = 'perfil'; doc.prof = structuredClone(HAT); doc.name = 'Perfil nuevo'; fold = 1; setTab('pieza'); syncInputs(); recompute(); setView('3d'); }
  else if (go === 'dibujar') setTab('dibujar');
  else if (go === 'biblioteca') setTimeout(() => openLib(true), 300);
  else if (go === 'importar') { setTab('importar'); setTimeout(() => $('fileIn').click(), 350); }
});
function animateFold(to) {
  const from = fold, t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 900, id = ++foldAnim;
  const step = now => {
    if (id !== foldAnim || view !== '3d' || !part) return;
    const u = Math.min(1, (now - t0) / dur), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    fold = from + (to - from) * e;
    if (u >= 1) fold = to;
    setObject(partObject(part, fold), false);
    if (u < 1) requestAnimationFrame(step); else { renderInfo(); fit3D(); }
  };
  requestAnimationFrame(step);
}
const is3D = () => view === '3d' || (view === 'imp' && imported?.kind === 'mesh');
function setView(v) { view = v; refreshView(true); }
async function refreshView(refit) {
  setChips(); renderInfo();
  const three = is3D();
  $('viewer').classList.toggle('light', three && view === 'imp' && g3.flat2d);
  $('c3d').hidden = !three; svg.toggleAttribute('hidden', three);
  v2.onTap = null;
  if (three) {
    await init3D();
    if (!is3D()) return;
    if (view === '3d') { g3.useOrtho = false; set2DLook(false, false); if (part) setObject(partObject(part, fold), refit || !g3.fitted); g3.fitted = true; }
    else { setObject(imported.object(), refit); }
    g3.dirty = true;
    return;
  }
  if (view === 'flat') { v2.render = renderFlat; if (refit && part) { const b = flipB(part.bbox), m = 0.18 * Math.max(b.x1 - b.x0, b.y1 - b.y0); v2fit({ x0: b.x0 - m * 0.6, x1: b.x1, y0: b.y0, y1: b.y1 + m }, 0.08); } else if (refit) v2fit({ x0: 0, y0: 0, x1: 100, y1: 100 }); }
  else if (view === 'contour' && doc.kind !== 'chapa') { v2.render = renderSection; if (refit && part) { const b = flipB((doc.kind === 'caja' ? C.buildProfile(doc) : part).secBox), m = 0.25 * Math.max(b.x1 - b.x0, b.y1 - b.y0); v2fit({ x0: b.x0 - m, x1: b.x1 + m, y0: b.y0 - m, y1: b.y1 + m }, 0.04); } }
  else if (view === 'contour') { v2.render = renderContour; if (refit) { const v = C.vertices(doc.edges); v2fit(flipB(bboxOf(v)), 0.16); } }
  else if (view === 'photo') { v2.render = renderPhoto; if (refit && photo) { const b = photo.det?.box, m = b ? Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.5 : 0; v2fit(b ? { x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m } : { x0: 0, y0: 0, x1: photo.w, y1: photo.h }, 0.02); } }
  else if (view === 'draw') { v2.render = renderDraw; v2.onTap = drawTap; if (refit) v2fit(flipB(draw.pts.length > 1 ? bboxOf(draw.pts) : { x0: -20, y0: -20, x1: 220, y1: 160 }), 0.12); }
  else if (view === 'imp' && imported) { v2.render = imported.render; if (refit) v2fit(imported.bbox, 0.06); }
  v2draw();
}
const flipB = b => ({ x0: b.x0, x1: b.x1, y0: -b.y1, y1: -b.y0 });
function bboxOf(pts) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; }
function set2DLook(on, redraw = true) {
  g3.flat2d = on;
  if (g3.obj) g3.obj.traverse(o => {
    if (o.isMesh) { o.userData.mat ||= o.material; o.material = on ? new T.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: T.DoubleSide }) : o.userData.mat; }
    if (o.isLineSegments) o.material.color.set(on ? 0x111111 : 0x1b232b);
  });
  if (on) g3.useOrtho = true;
  $('viewer').classList.toggle('light', on);
  if (redraw) g3.dirty = true;
}
new ResizeObserver(() => { if (svg.hasAttribute('hidden')) g3.dirty = true; else v2draw(); }).observe($('viewer'));

// ---------- Pestañas ----------
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); });
$('btnExport').onclick = () => setTab('exportar');
function setTab(t) {
  tab = t;
  document.querySelectorAll('.tab').forEach(s => s.classList.toggle('on', s.id === 'tab-' + t));
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === t));
  const v = { pieza: view === 'photo' || view === 'draw' || view === 'imp' ? '3d' : view, foto: photo ? 'photo' : view, dibujar: 'draw', importar: imported ? 'imp' : view, exportar: 'flat' }[t];
  setView(v);
  $('panel').scrollTop = 0;
  const sec = $('tab-' + t); sec.classList.remove('anim'); void sec.offsetWidth; sec.classList.add('anim');
}

// ---------- Dibujo ----------
function renderDraw(k) {
  const step = +$('gridStep').value, W = svg.clientWidth * k, H = svg.clientHeight * k;
  let g = step; while (g / k < 12) g *= 2;
  const x0 = Math.floor((v2.cx - W / 2) / g) * g, y0 = Math.floor((v2.cy - H / 2) / g) * g;
  let s = '<g stroke="#26303a" stroke-width="1" vector-effect="non-scaling-stroke">';
  for (let x = x0; x < v2.cx + W / 2; x += g) s += `<line x1="${x}" y1="${v2.cy - H}" x2="${x}" y2="${v2.cy + H}" vector-effect="non-scaling-stroke" ${Math.abs(x) < 1e-9 ? 'stroke="#3b4a58"' : ''}/>`;
  for (let y = y0; y < v2.cy + H / 2; y += g) s += `<line x1="${v2.cx - W}" y1="${y}" x2="${v2.cx + W}" y2="${y}" vector-effect="non-scaling-stroke" ${Math.abs(y) < 1e-9 ? 'stroke="#3b4a58"' : ''}/>`;
  s += '</g>';
  const P = draw.pts;
  if (P.length > 1) s += `<path d="${pathD(P, false)}" fill="none" stroke="#ff5a1f" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
  P.forEach((p, i) => {
    s += `<circle cx="${p[0]}" cy="${Y(p[1])}" r="${(i === 0 ? 9 : 5) * k}" fill="${i === 0 ? 'none' : '#ff5a1f'}" stroke="#ff5a1f" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    if (i) { const q = P[i - 1]; s += txt((p[0] + q[0]) / 2, Y((p[1] + q[1]) / 2) - 12 * k, fmt(Math.hypot(p[0] - q[0], p[1] - q[1]), 1), k, { size: 12 }); }
  });
  if (!P.length) s += txt(v2.cx, v2.cy, 'Tocá para empezar a dibujar', k, { size: 15, fill: '#9aa4ae' });
  return s;
}
let drawMode = 'perfil';
$('drawMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; drawMode = b.dataset.dm; document.querySelectorAll('#drawMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('btnClose').textContent = drawMode === 'perfil' ? 'Usar como perfil' : 'Cerrar y usar'; });
function drawTap(w) {
  const step = +$('gridStep').value;
  let p = [Math.round(w[0] / step) * step, Math.round(-w[1] / step) * step];
  const P = draw.pts;
  if (drawMode === 'contorno' && P.length >= 3) { const f = P[0]; if (Math.hypot(f[0] - p[0], f[1] - p[1]) < 14 * v2.k) return closeDraw(); }
  if (P.length && $('ortho').checked) { const q = P.at(-1); if (Math.abs(p[0] - q[0]) > Math.abs(p[1] - q[1])) p[1] = q[1]; else p[0] = q[0]; }
  if (P.length && Math.hypot(p[0] - P.at(-1)[0], p[1] - P.at(-1)[1]) < 1e-9) return;
  P.push(p); drawChanged();
}
function drawChanged() { $('drawMsg').textContent = draw.pts.length ? `${draw.pts.length} puntos. ${draw.pts.length >= 3 ? 'Tocá el primer punto o "Cerrar y usar".' : ''}` : ''; setChips(); renderInfo(); v2draw(); }
$('btnAddSeg').onclick = () => {
  const L = num($('segLen')), a = num($('segAng')); if (!(L > 0) || a == null) return;
  if (!draw.pts.length) draw.pts.push([0, 0]);
  const q = draw.pts.at(-1); draw.pts.push([+(q[0] + L * Math.cos(a * Math.PI / 180)).toFixed(3), +(q[1] + L * Math.sin(a * Math.PI / 180)).toFixed(3)]);
  if (view !== 'draw') setView('draw'); else { v2fit(flipB(bboxOf(draw.pts)), 0.15); drawChanged(); }
};
$('btnUndo').onclick = () => { draw.pts.pop(); drawChanged(); };
$('btnClear').onclick = () => { draw.pts.length = 0; drawChanged(); };
$('btnClose').onclick = closeDraw;
$('gridStep').onchange = () => v2draw();
function closeDraw() {
  if (drawMode === 'perfil') {
    const P = draw.pts; if (P.length < 2) { $('drawMsg').textContent = 'Marcá al menos 2 puntos (un tramo).'; return; }
    const segs = [], dirs = [];
    for (let i = 0; i < P.length - 1; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1]; segs.push({ len: +Math.hypot(dx, dy).toFixed(2), turn: 0 }); dirs.push(Math.atan2(dy, dx) * 180 / Math.PI); }
    for (let i = 0; i < segs.length - 1; i++) { let t = dirs[i + 1] - dirs[i]; while (t > 180) t -= 360; while (t < -180) t += 360; segs[i].turn = +t.toFixed(2); }
    doc.kind = 'perfil'; doc.name = 'Perfil dibujado'; doc.prof = { segs, L: doc.prof?.L || 1000, dims: 'ext', a0: +dirs[0].toFixed(2) }; fold = 1;
    draw.pts.length = 0; $('drawMsg').textContent = '';
    setTab('pieza'); syncInputs(); recompute(); setView('3d'); return;
  }
  if (draw.pts.length < 3) { $('drawMsg').textContent = 'Necesitás al menos 3 puntos para cerrar un contorno.'; return; }
  useContour(draw.pts, 'Pieza dibujada'); draw.pts.length = 0; $('drawMsg').textContent = '';
}
function useContour(pts, name, edges = null) {
  doc.edges = edges || C.edgesFromPoints(pts);
  doc.flanges = {}; doc.name = name; doc.kind = 'chapa'; fold = 1;
  setTab('pieza'); syncInputs(); recompute(); setView('contour');
}

// ---------- Foto → contorno ----------
let tessWorker = null;
// OCR: recorta la zona de la pieza, la limpia, agrupa los caracteres y lee cada cota (horizontal o vertical)
async function ocrWords(cv, box) {
  if (!window.Tesseract) await loadScript('lib/tess/tesseract.min.js');
  if (!tessWorker) {
    busy(true, 'Preparando lector de cotas…', 0.4);
    tessWorker = await Tesseract.createWorker('eng', 1, { workerPath: abs('lib/tess/worker-wrap.js'), corePath: abs('lib/tess/tesseract-core-simd-lstm.wasm.js'), langPath: abs('lib/tess'), workerBlobURL: false, cacheMethod: 'none' });
    await tessWorker.setParameters({ tessedit_char_whitelist: '0123456789.,R', tessedit_pageseg_mode: '7' });
  }
  const m = Math.max(box.x1 - box.x0, box.y1 - box.y0) * 0.6;
  const X0 = Math.max(0, (box.x0 - m) | 0), Y0 = Math.max(0, (box.y0 - m) | 0), X1 = Math.min(cv.width, (box.x1 + m) | 0), Y1 = Math.min(cv.height, (box.y1 + m) | 0);
  const S = Math.min(3, 2400 / Math.max(X1 - X0, Y1 - Y0)), W = Math.round((X1 - X0) * S), H = Math.round((Y1 - Y0) * S);
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
  const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.imageSmoothingQuality = 'high'; g2.drawImage(cv, X0, Y0, X1 - X0, Y1 - Y0, 0, 0, W, H);
  const d2 = g2.getImageData(0, 0, W, H), bin = C.adaptiveThreshold(C.toGray({ w: W, h: H, data: d2.data }), W, H, 61, 8);
  for (let i = 0; i < W * H; i++) { const v = bin[i] ? 0 : 255; d2.data[4 * i] = d2.data[4 * i + 1] = d2.data[4 * i + 2] = v; }
  g2.putImageData(d2, 0, 0);
  const groups = C.textClusters(bin, W, H).slice(0, 40), words = [];
  for (let k = 0; k < groups.length; k++) {
    const g = groups[k]; busy(true, `Leyendo cotas… ${k + 1}/${groups.length}`, (k + 1) / groups.length);
    const pad = Math.round(g.sz * 0.5), gw = g.x1 - g.x0 + 1 + 2 * pad, gh = g.y1 - g.y0 + 1 + 2 * pad;
    const rots = gw > gh * 1.15 ? [0] : gh > gw * 1.15 ? [90, -90] : [0, 90, -90];
    let best = null;
    for (const rot of rots) {
      const c = document.createElement('canvas'), rw = rot ? gh : gw, rh = rot ? gw : gh; c.width = rw + 20; c.height = rh + 20;
      const r = c.getContext('2d'); r.fillStyle = '#fff'; r.fillRect(0, 0, c.width, c.height);
      r.translate(c.width / 2, c.height / 2); r.rotate(rot * Math.PI / 180); r.drawImage(c2, g.x0 - pad, g.y0 - pad, gw, gh, -gw / 2, -gh / 2, gw, gh);
      const { data } = await tessWorker.recognize(c);
      const txt = data.text.trim().replace(/\s+/g, '');
      if (/\d/.test(txt) && (!best || data.confidence > best.conf)) best = { txt, conf: data.confidence };
    }
    if (!best || best.conf < 40) continue;
    const value = C.parseNumber(best.txt); if (value == null || value <= 0) continue;
    words.push({ value, text: best.txt, isR: /^R/i.test(best.txt), conf: best.conf, x0: X0 + g.x0 / S, y0: Y0 + g.y0 / S, x1: X0 + g.x1 / S, y1: Y0 + g.y1 / S });
  }
  if (words.length < 3) { // respaldo: lectura de la zona completa (sirve para croquis a mano)
    await tessWorker.setParameters({ tessedit_pageseg_mode: '11' });
    try {
      const { data } = await tessWorker.recognize(c2, {}, { blocks: true });
      const all = []; (data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => l.words.forEach(x => all.push(x)))));
      for (const x of all) {
        const value = C.parseNumber(x.text); if (value == null || value <= 0 || x.confidence < 35) continue;
        const wd = { value, text: x.text, isR: /^R/i.test(x.text), conf: x.confidence, x0: X0 + x.bbox.x0 / S, y0: Y0 + x.bbox.y0 / S, x1: X0 + x.bbox.x1 / S, y1: Y0 + x.bbox.y1 / S };
        if (!words.some(o => Math.abs(o.x0 - wd.x0) < 5 && Math.abs(o.y0 - wd.y0) < 5)) words.push(wd);
      }
    } finally { await tessWorker.setParameters({ tessedit_pageseg_mode: '7' }); }
  }
  return words;
}
async function processPhoto(src, label, force = null) {
  busy(true, 'Buscando la pieza en la foto…', 0.1); await tick();
  try {
    const img = new Image(); img.src = src; await img.decode();
    const sc = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
    const cx = cv.getContext('2d', { willReadFrequently: true });
    { // reducción en pasos (como un filtro antialias) para no cortar líneas finas
      let src = img, sw = img.naturalWidth, sh = img.naturalHeight;
      while (sw / 2 > cv.width) { const t = document.createElement('canvas'); t.width = Math.round(sw / 2); t.height = Math.round(sh / 2); const tc = t.getContext('2d'); tc.imageSmoothingQuality = 'high'; tc.drawImage(src, 0, 0, t.width, t.height); src = t; sw = t.width; sh = t.height; }
      cx.imageSmoothingQuality = 'high'; cx.drawImage(src, 0, 0, cv.width, cv.height);
    }
    const id = cx.getImageData(0, 0, cv.width, cv.height);
    const det = C.detectShape({ w: cv.width, h: cv.height, data: id.data }, force);
    const words0 = photo && photo.src === src ? photo.words : null;
    photo = { src, w: cv.width, h: cv.height, det, kind: det?.kind, poly: det?.kind === 'plate' ? det.poly : [], words: [], label };
    if (!det || (det.kind === 'plate' ? det.poly.length < 3 : det.pts.length < 2)) { busy(false); photoMsg('No encontré la pieza. Probá con más luz, el papel derecho y la pieza centrada.'); setView('photo'); return; }
    let ocrErr = null;
    try { photo.words = words0 || await ocrWords(cv, det.box); } catch (err) { ocrErr = err; console.error(err); }
    if (det.kind === 'plate') {
      const res = C.assignDims(det.poly, photo.words.filter(w => !w.isR));
      photo.assigned = res.assigned;
      const solved = C.solveClosure(res.edges); photo.edges = solved.edges; photo.gap = solved.gap;
      photoMsg(`Contorno plano · ${det.poly.length} lados · ${res.assigned.filter(Boolean).length} cotas leídas${ocrErr ? ' (no pude cargar el lector de cotas)' : ''}. Revisá los lados marcados "escala".`);
    } else {
      const r = C.profileFromDetection(det, photo.words, doc.cfg);
      photo.prof = r;
      const nRead = r.segs.filter(x => x.read).length;
      photoMsg(`Perfil plegado · ${r.segs.length} tramos · ${r.segs.length - 1} plegados · espesor ${fmt(r.t, 2)} mm${r.ri ? ' · radio ' + fmt(r.ri, 2) : ''} · ${nRead} de ${r.segs.length} tramos con cota leída${ocrErr ? ' (no pude cargar el lector de cotas)' : ''}. Las cotas se pasaron a exteriores.`);
    }
    busy(false);
    document.querySelectorAll('#photoKind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.pk === det.kind));
    renderPhotoTable(); setView('photo');
  } catch (err) { busy(false); console.error(err); photoMsg('No pude procesar la imagen: ' + err.message); }
}
$('photoKind').addEventListener('click', e => { const b = e.target.closest('button'); if (b && photo && b.dataset.pk !== photo.kind) processPhoto(photo.src, photo.label, b.dataset.pk); });
function photoMsg(m) { $('photoRes').hidden = false; $('photoMsg').innerHTML = `<p class="note" style="margin:0;font-size:14px">${esc(m)}</p>`; }
function renderPhotoTable() {
  if (photo?.kind === 'profile' && photo.prof) {
    const r = photo.prof;
    $('photoTable').innerHTML = `<div class="grid3" style="margin-bottom:8px"><label class="f">Espesor<input id="phT" type="number" inputmode="decimal" step="0.1" value="${r.t}"></label><label class="f">Radio int.<input id="phR" type="number" inputmode="decimal" step="0.05" value="${r.ri ?? ''}" placeholder="según matriz"></label><label class="f">Largo pieza<input id="phL" type="number" inputmode="decimal" value="${r.L || doc.prof?.L || 100}"></label></div>
    <table><thead><tr><th>Tramo</th><th>Leído</th><th style="text-align:right">Largo ext.</th><th style="text-align:right">Giro ° (+ izq / − der)</th></tr></thead><tbody>${r.segs.map((x, i) => `<tr><td>${i + 1}</td><td>${x.read ? esc(fmt(x.from, 2)) + (x.mirror ? ' (simetría)' : '') : '<span style="color:var(--warn)">escala</span>'}</td><td><input data-pp="${i}" type="number" inputmode="decimal" step="0.1" value="${x.len}"></td><td>${i < r.segs.length - 1 ? `<input data-pt="${i}" type="number" inputmode="decimal" step="1" value="${x.turn}">` : '<span class="note">fin</span>'}</td></tr>`).join('')}</tbody></table>`;
    return;
  }
  if (!photo?.edges) { $('photoTable').innerHTML = ''; return; }
  $('photoTable').innerHTML = `<table><thead><tr><th>Lado</th><th>Leído</th><th style="text-align:right">Largo mm</th><th style="text-align:right">Ángulo °</th></tr></thead><tbody>${photo.edges.map((e, i) => `<tr><td>${i + 1}</td><td>${photo.assigned[i] ? esc(fmt(photo.assigned[i].value, 1)) : '<span style="color:var(--warn)">escala</span>'}</td><td><input data-pe="${i}" data-k="len" type="number" inputmode="decimal" value="${+e.len.toFixed(1)}"></td><td><input data-pe="${i}" data-k="ang" type="number" inputmode="decimal" value="${+e.ang.toFixed(1)}"></td></tr>`).join('')}</tbody></table>${photo.gap > 0.05 ? `<div class="warn">No cierra por ${fmt(photo.gap, 2)} mm: corregí alguna cota.</div>` : ''}`;
}
$('photoTable').addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.pp != null) { const v = num(el); if (v > 0) { photo.prof.segs[+el.dataset.pp].len = v; } return; }
  if (el.dataset.pt != null) { const v = num(el); if (v != null) photo.prof.segs[+el.dataset.pt].turn = Math.max(-179, Math.min(179, v)); return; }
  if (el.id === 'phT') { const v = num(el); if (v > 0) photo.prof.t = v; return; }
  if (el.id === 'phR') { const v = num(el); photo.prof.ri = v > 0 ? v : null; return; }
  if (el.dataset.pe == null) return;
  const i = +el.dataset.pe, v = num(el); if (v == null) return;
  const ed = photo.edges.map(x => ({ ...x })); ed[i][el.dataset.k] = v; ed[i].locked = true;
  const s = C.solveClosure(ed); photo.edges = s.edges; photo.gap = s.gap; renderPhotoTable();
});
$('btnUsePhoto').onclick = () => {
  if (photo?.kind === 'profile' && photo.prof) {
    const r = photo.prof, L = num($('phL')) || 100;
    doc.kind = 'perfil'; doc.name = 'Perfil desde foto'; fold = 1;
    doc.prof = { segs: r.segs.map(x => ({ len: x.len, turn: x.turn })), L, dims: 'ext', a0: r.a0 || 0 };
    if (photo.ai) doc.name = photo.ai.name;
    doc.cfg.t = r.t; doc.cfg.V = C.suggestDie(r.t);
    if (r.ri) { doc.cfg.riAuto = false; doc.cfg.ri = r.ri; }
    setTab('pieza'); syncInputs(); recompute(); setView('3d');
  } else if (photo?.edges) {
    useContour(null, photo.ai?.name || 'Pieza desde foto', photo.edges.map(e => ({ ...e })));
    if (photo.holes) { doc.holes = photo.holes.map(h => ({ ...h })); recompute(); }
    if (photo.flanges) { doc.flanges = photo.flanges; if (photo.t) { doc.cfg.t = photo.t; doc.cfg.V = C.suggestDie(photo.t); } if (photo.ri) { doc.cfg.riAuto = false; doc.cfg.ri = photo.ri; } syncInputs(); recompute(); setView('3d'); }
  }
};
// ---------- IA con internet: Claude (dentro de Claude) o Gemini (en la app, con clave gratis) ----------
let aiMode = 'ia', sampleFn = null;
const native0 = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const GK = 'condor-gemini-key', GM = 'condor-gemini-model';
const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} };
function geminiKey() { return lsGet(GK).trim(); }
function aiAvailable() { return !!sampleFn || !!geminiKey(); }
function aiStatus() {
  const n = $('aiNote'); if (!n) return;
  const box = $('gemBox'), k = geminiKey();
  $('lnkWeb').style.display = 'none';
  if (box) box.hidden = aiMode === 'local' || !!sampleFn;
  if (box && !box.hidden) { $('gemSet').hidden = !!k && !gemEditing; $('gemOk').hidden = !k || gemEditing; }
  if (aiMode === 'local') n.textContent = 'Lectura en el celular, sin internet y sin costo. Sirve para planos de imprenta limpios; los croquis a mano no los entiende bien.';
  else if (sampleFn) n.textContent = 'IA lista: usa tu cuenta de Claude, sin costo extra.';
  else if (k) n.textContent = 'IA lista: Gemini de Google (nivel gratis). Entiende croquis a mano.';
  else n.textContent = 'Para leer croquis a mano, cargá una vez tu clave gratis de Gemini (abajo). Sin clave se usa la lectura del celular.';
}
let gemEditing = false;
$('gemSave').onclick = async () => {
  const k = $('gemKey').value.trim(); if (!k) return;
  $('gemMsg').textContent = 'Probando la clave…';
  try { const m = await geminiModels(k); lsSet(GK, k); lsSet(GM, ''); gemEditing = false; $('gemKey').value = ''; $('gemMsg').textContent = `Clave guardada en este celular. Modelos disponibles: ${m.slice(0, 3).join(', ')}.`; }
  catch (err) { $('gemMsg').textContent = 'No funcionó: ' + (err?.message || err); }
  aiStatus();
};
$('gemChange').onclick = () => { gemEditing = true; aiStatus(); $('gemKey').focus(); };
$('gemDel').onclick = () => { lsSet(GK, ''); lsSet(GM, ''); gemEditing = false; $('gemMsg').textContent = 'Clave borrada.'; aiStatus(); };
const GAPI = 'https://generativelanguage.googleapis.com/v1beta/';
async function gemFetch(url, key, body) {
  let r;
  try { r = await fetch(GAPI + url + (url.includes('?') ? '&' : '?') + 'key=' + encodeURIComponent(key), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); }
  catch { throw Object.assign(new Error('sin conexión con Google'), { code: 'net' }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const m = j?.error?.message || ('error ' + r.status);
    const code = r.status === 429 || /quota|limit: 0|exhausted/i.test(m) ? 'quota' : (r.status === 400 && /api key/i.test(m)) || r.status === 403 ? 'key' : r.status === 404 ? 'model' : 'other';
    throw Object.assign(new Error(code === 'key' ? 'la clave no es válida' : code === 'quota' ? 'se terminó el cupo gratis de este modelo por ahora' : m), { code });
  }
  return j;
}
// Modelos de visión ordenados del más capaz al más liviano (Pro, Flash, Flash-Lite; solo versiones estables)
async function geminiModels(key) {
  const j = await gemFetch('models?pageSize=200', key);
  const ver = n => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  const rank = n => /-pro$/.test(n) ? 0 : /-flash$/.test(n) ? 1 : 2;
  const ok = (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace('models/', ''))
    .filter(n => /^gemini-\d+(\.\d+)?-(pro|flash|flash-lite)$/.test(n));
  ok.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a));
  if (!ok.length) throw new Error('la clave no tiene modelos de Gemini habilitados');
  return ok;
}
async function askGemini(imgs) {
  const key = geminiKey();
  const parts = [{ text: AI_PROMPT }];
  for (const b of imgs) parts.push({ inline_data: { mime_type: 'image/jpeg', data: await blobToB64(b) } });
  const body = { contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } };
  let list; const saved = lsGet(GM);
  try { list = await geminiModels(key); } catch (e) { if (e.code === 'key' || e.code === 'net') throw e; list = ['gemini-2.5-pro', 'gemini-2.5-flash']; }
  if (saved && list.includes(saved)) list = [saved, ...list.filter(x => x !== saved)];
  let last;
  for (const m of list.slice(0, 5)) {
    try {
      busyText(`La IA está leyendo el croquis (${m})…`);
      const j = await gemFetch(`models/${m}:generateContent`, key, body);
      const txt = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought && p.text).map(p => p.text).join('');
      if (!txt) throw Object.assign(new Error(j.candidates?.[0]?.finishReason === 'SAFETY' ? 'Google bloqueó la imagen' : 'la IA no respondió'), { code: 'other' });
      lsSet(GM, m);
      return parseJSONLoose(txt);
    } catch (e) { last = e; if (e.code === 'key' || e.code === 'net') throw e; }
  }
  throw last || new Error('la IA no respondió');
}
function busyText(t) { const el = $('busyTxt'); if (el) el.textContent = t; }
$('aiMode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; aiMode = b.dataset.ai; document.querySelectorAll('#aiMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); aiStatus(); });
aiStatus();
(async () => { try { if (window.claude?.use) sampleFn = await window.claude.use('sample'); } catch { sampleFn = null; } aiStatus(); })();

const AI_PROMPT = `Sos un dibujante técnico experto en chapa plegada (plegadora). Te paso foto(s) de UN plano o croquis a mano de UNA pieza de chapa: puede haber un corte/sección, una vista en planta, una vista en perspectiva, cotas escritas a mano (pueden estar torcidas), espesor ("ESP", "e=", "t=") y largo. Interpretá el dibujo como lo haría un plegador con experiencia y armá la pieza.

Clasificala:
- "perfil": pieza de sección constante a lo largo de un largo (U, L, Z, omega, sombrero, bandeja de dos alas, con pestaña o dobladillo). Describí la SECCIÓN como una lista de tramos rectos recorridos de punta a punta, y el largo de la pieza aparte.
- "chapa": chapa plana con contorno (rectángulo u otro polígono) y alas plegadas en algunos lados (bandeja, caja).

Convenciones (obligatorias):
- Medidas en mm. Cotas EXTERIORES a vértice virtual (cara de afuera de cada plegado). Si el dibujo acota por dentro o mezclado, convertí sumando el espesor donde corresponda y decilo en "notas".
- Perfil: "tramos" en orden. "giro" = ángulo con signo que gira la pieza al terminar ese tramo, mirando la sección: positivo = antihorario (izquierda), negativo = horario (derecha). El último tramo lleva giro 0. "angulo_inicial" = dirección del primer tramo en grados (0 = hacia la derecha, 90 = hacia arriba, -90 = hacia abajo).
- Chapa: "contorno" = lados del polígono exterior recorrido antihorario empezando por la esquina de abajo a la izquierda, cada uno con "largo", "angulo" (dirección en grados: 0 derecha, 90 arriba, 180 izquierda, -90 abajo) y "radio" = radio de la esquina donde EMPIEZA ese lado (0 = canto vivo). Las ranuras, muescas, entallas y escotaduras que llegan al borde son parte del contorno (entran y vuelven a salir). Un fondo de ranura redondeado de ancho w se arma con un lado de largo w y radio w/2 en sus dos esquinas. Una ranura más angosta al fondo que en la boca tiene los lados inclinados: calculá su ángulo con las cotas. El contorno tiene que cerrar.
- "agujeros" = perforaciones cerradas (redondas): centro "x","y" medido desde la esquina de abajo a la izquierda del rectángulo que encierra la pieza, y diámetro "d". Una perforación oblonga o rectangular interior anotala en "notas".
- "alas" = qué lado (índice desde 0) tiene ala, con "alto" exterior, "angulo" de plegado (90 = escuadra), "sentido" 1 arriba / -1 abajo, "sangria_inicio"/"sangria_fin" si el ala no llega a las puntas. Una chapa plana sin plegados lleva "alas": [].
- Los croquis a mano suelen tener: rayado (= material de la pieza), vistas de detalle aparte unidas con una línea o flecha (sus cotas valen para esa zona de la pieza), números escritos de cualquier forma (la coma o el punto son decimales: "9,5" = 9.5) y líneas que no están a escala. Mandan las cotas, no el dibujo.
- Si un dato no está, usá null y explicalo en "notas". No inventes cotas: si deducís una por suma o diferencia de otras, decilo.
- Verificá que las cotas cierren entre sí (sumas de tramos contra totales). Si dos cotas se contradicen o una no se entiende a qué se refiere, NO lo disimules: poné una nota que empiece con "⚠" explicando cuáles y qué valor usaste, y bajá la confianza.

Respondé SOLO con este JSON:
{"tipo":"perfil"|"chapa","nombre":"texto corto","espesor":number|null,"radio_interior":number|null,"largo":number|null,"angulo_inicial":number,"tramos":[{"largo":number,"giro":number}],"contorno":[{"largo":number,"angulo":number,"radio":number}],"agujeros":[{"x":number,"y":number,"d":number}],"alas":[{"lado":number,"alto":number,"angulo":number,"sentido":1|-1,"sangria_inicio":number,"sangria_fin":number}],"notas":["..."],"confianza":"alta"|"media"|"baja"}`;

async function blobToB64(b) { const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
async function shrink(file) { // JPEG ≤ 1600 px para mandar rápido
  const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
  const sc = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
}
function parseJSONLoose(t) { try { return JSON.parse(t); } catch {} const m = t.match(/\{[\s\S]*\}/); if (m) return JSON.parse(m[0]); throw new Error('la IA no devolvió datos'); }
async function askAI(files) {
  const imgs = []; for (const f of files) imgs.push(await shrink(f));
  if (sampleFn) return await sampleFn.json(AI_PROMPT, { images: imgs, modelTier: 'complex', cache: false });
  if (geminiKey()) return await askGemini(imgs);
  throw new Error('falta la clave de Gemini');
}
function fromAI(a) {
  const N = (v, d = null) => { const x = +v; return Number.isFinite(x) ? x : d; };
  const notes = Array.isArray(a?.notas) ? a.notas.map(String).slice(0, 8) : [];
  if (a?.tipo === 'chapa' && Array.isArray(a.contorno) && a.contorno.length >= 3) {
    const edges = a.contorno.map(e => ({ len: Math.max(0.1, N(e.largo, 10)), ang: N(e.angulo, 0), locked: true, r: Math.max(0, N(e.radio, 0) || 0) }));
    const holes = (Array.isArray(a.agujeros) ? a.agujeros : []).map(h => ({ x: N(h.x, 0), y: N(h.y, 0), d: N(h.d, 0) })).filter(h => h.d > 0).slice(0, 200);
    const flanges = {}; (a.alas || []).forEach(f => { const i = N(f.lado, -1); if (i >= 0 && i < edges.length) flanges[i] = { on: true, h: N(f.alto, 20), ang: Math.min(135, Math.max(1, N(f.angulo, 90))), dir: N(f.sentido, 1) < 0 ? -1 : 1, insL: N(f.sangria_inicio, 0) || 0, insR: N(f.sangria_fin, 0) || 0 }; });
    return { kind: 'plate', edges, flanges, holes, t: N(a.espesor), ri: N(a.radio_interior), name: String(a.nombre || 'Pieza desde croquis').slice(0, 60), notes, conf: a.confianza };
  }
  const tr = Array.isArray(a?.tramos) ? a.tramos : [];
  if (!tr.length) throw new Error('la IA no encontró la pieza en la foto');
  const segs = tr.map((x, i) => ({ len: Math.max(0.1, N(x.largo, 10)), turn: i === tr.length - 1 ? 0 : Math.max(-179, Math.min(179, N(x.giro, 0))), read: true, from: N(x.largo, 10) }));
  return { kind: 'profile', segs, t: N(a.espesor), ri: N(a.radio_interior), L: N(a.largo), a0: N(a.angulo_inicial, 0), name: String(a.nombre || 'Perfil desde croquis').slice(0, 60), notes, conf: a.confianza };
}
async function processAI(files) {
  busy(true, 'La IA está leyendo el croquis…', 0.35);
  const ctlTick = setInterval(() => { const b = $('busyBar'); const w = parseFloat(b.style.width) || 35; if (w < 92) b.style.width = (w + 3) + '%'; }, 1500);
  try {
    const a = await askAI(files), r = fromAI(a);
    photo = { src: URL.createObjectURL(files[0]), w: 1, h: 1, det: null, kind: r.kind, poly: [], words: [], label: files[0].name, ai: r };
    const img = new Image(); img.src = photo.src; await img.decode(); photo.w = img.naturalWidth; photo.h = img.naturalHeight;
    if (r.kind === 'profile') photo.prof = { segs: r.segs, t: r.t ?? doc.cfg.t, ri: r.ri, L: r.L, a0: r.a0 };
    else { photo.edges = r.edges; photo.assigned = r.edges.map(e => ({ value: e.len })); photo.gap = C.closureGap(r.edges); photo.flanges = r.flanges; photo.holes = r.holes; photo.t = r.t; photo.ri = r.ri; }
    photoMsg(`IA: ${r.kind === 'profile' ? `perfil de ${r.segs.length} tramos` : `chapa de ${r.edges.length} lados con ${Object.keys(r.flanges).length} alas`}${r.t ? ' · espesor ' + fmt(r.t, 2) : ''}${r.L ? ' · largo ' + fmt(r.L, 0) : ''} · confianza ${r.conf || '—'}.`);
    if (r.notes.length) $('photoMsg').insertAdjacentHTML('beforeend', '<ul class="note" style="margin:6px 0 0;padding-left:18px">' + r.notes.map(n => /^\s*⚠/.test(n) ? '<li style="color:var(--warn);font-weight:600">' + esc(n) + '</li>' : '<li>' + esc(n) + '</li>').join('') + '</ul>');
    if (r.notes.some(n => /^\s*⚠/.test(n))) $('photoMsg').insertAdjacentHTML('beforeend', '<div class="warn">Hay cotas que no cierran: revisalas en la tabla antes de usar la pieza.</div>');
    document.querySelectorAll('#photoKind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.pk === r.kind));
    renderPhotoTable(); setView('photo');
  } catch (err) {
    console.error(err);
    const code = err?.code;
    const why = code === 'not_granted' ? 'no se dio permiso para usar Claude' : code === 'rate_limited' ? 'se alcanzó el límite de uso, probá en un rato' : code === 'net' ? 'sin conexión' : (err?.message || String(err));
    photoMsg('La IA no pudo leer el croquis (' + why + '). Lo intento sin internet…');
    await processPhoto(URL.createObjectURL(files[0]), files[0].name);
  } finally { clearInterval(ctlTick); busy(false); }
}
function handlePhotos(fs) {
  fs = fs.slice(0, 4); if (!fs.length) return;
  if (aiMode === 'ia' && aiAvailable() && navigator.onLine !== false) processAI(fs);
  else processPhoto(URL.createObjectURL(fs[0]), fs[0].name);
}
const CAM = native0 ? ((window.Capacitor.Plugins && window.Capacitor.Plugins.Camera) || null) : null;
async function webPathToFile(p, i) { const b = await (await fetch(p)).blob(); return new File([b], `foto-${i + 1}.jpg`, { type: b.type || 'image/jpeg' }); }
$('btnCam').onclick = async () => {
  if (!CAM) return $('camIn').click();
  try {
    const perm = await CAM.requestPermissions({ permissions: ['camera'] });
    if (perm.camera === 'denied') return photoMsg('Cóndor no tiene permiso para usar la cámara. Activalo en Ajustes de Android → Apps → Cóndor CAD → Permisos.');
    const ph = await CAM.getPhoto({ quality: 85, resultType: 'uri', source: 'CAMERA', correctOrientation: true, saveToGallery: false });
    handlePhotos([await webPathToFile(ph.webPath, 0)]);
  } catch (err) { if (!/cancel/i.test(err?.message || '')) photoMsg('No se pudo usar la cámara: ' + (err?.message || err)); }
};
$('btnGal').onclick = async () => {
  if (!CAM) return $('photoIn').click();
  try { const r = await CAM.pickImages({ quality: 85, limit: 4, correctOrientation: true }); handlePhotos(await Promise.all(r.photos.map((p, i) => webPathToFile(p.webPath, i)))); }
  catch (err) { if (!/cancel/i.test(err?.message || '')) photoMsg('No se pudo abrir la galería: ' + (err?.message || err)); }
};
$('camIn').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; handlePhotos(fs); };
$('photoIn').onchange = e => {
  const fs = [...e.target.files].slice(0, 4); e.target.value = ''; if (!fs.length) return;
  if (aiMode === 'ia' && aiAvailable() && navigator.onLine !== false) processAI(fs);
  else processPhoto(URL.createObjectURL(fs[0]), fs[0].name);
};
$('btnSample').onclick = () => processPhoto(sampleSketch(), 'croquis de ejemplo');
function renderPhoto(k) {
  if (!photo) return '';
  let s = `<image href="${photo.src}" x="0" y="0" width="${photo.w}" height="${photo.h}" opacity=".9"/>`;
  if (photo.poly.length) s += `<path d="${photo.poly.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')}Z" fill="rgba(255,90,31,.12)" stroke="#ff5a1f" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
  photo.poly.forEach((p, i) => { const q = photo.poly[(i + 1) % photo.poly.length]; s += `<circle cx="${(p[0] + q[0]) / 2}" cy="${(p[1] + q[1]) / 2}" r="${11 * k}" fill="#ff5a1f"/>` + `<text x="${(p[0] + q[0]) / 2}" y="${(p[1] + q[1]) / 2}" font-size="${12 * k}" fill="#fff" text-anchor="middle" dominant-baseline="central" font-weight="700" font-family="Archivo,sans-serif">${i + 1}</text>`; });
  if (photo.kind === 'profile' && photo.det?.pts) {
    const P = photo.det.pts;
    s += `<path d="${P.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join('')}" fill="none" stroke="#ff5a1f" stroke-width="3" vector-effect="non-scaling-stroke"/>`;
    P.slice(0, -1).forEach((p, i) => { const q = P[i + 1], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; s += `<circle cx="${mx}" cy="${my}" r="${11 * k}" fill="#ff5a1f"/><text x="${mx}" y="${my}" font-size="${12 * k}" fill="#fff" text-anchor="middle" dominant-baseline="central" font-weight="700" font-family="Archivo,sans-serif">${i + 1}</text>`; });
  }
  (photo.words || []).forEach(w => { s += `<rect x="${w.x0}" y="${w.y0}" width="${w.x1 - w.x0}" height="${w.y1 - w.y0}" fill="none" stroke="#2f80ff" stroke-width="2" vector-effect="non-scaling-stroke"/>`; });
  if (false) (photo.assigned || []).forEach(a => { if (a) s += `<rect x="${a.word.x0}" y="${a.word.y0}" width="${a.word.x1 - a.word.x0}" height="${a.word.y1 - a.word.y0}" fill="none" stroke="#2f80ff" stroke-width="2" vector-effect="non-scaling-stroke"/>`; });
  return s;
}
function sampleSketch() {
  // croquis de ejemplo: L de 200 × 120 dibujada "a mano", con sus cotas
  const cv = document.createElement('canvas'); cv.width = 900; cv.height = 680;
  const x = cv.getContext('2d');
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, 900, 680);
  for (let i = 0; i < 30; i++) { x.strokeStyle = 'rgba(120,150,200,.18)'; x.beginPath(); x.moveTo(0, 30 + i * 22); x.lineTo(900, 30 + i * 22); x.stroke(); }
  const s = 3.2, ox = 130, oy = 560, P = [[0, 0], [200, 0], [200, 50], [80, 50], [80, 120], [0, 120]].map(([a, b]) => [ox + a * s, oy - b * s]);
  let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280 - 0.5);
  x.strokeStyle = '#1d2733'; x.lineWidth = 4; x.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    x.beginPath();
    P.forEach((p, i) => { const q = P[(i + 1) % P.length]; x.moveTo(p[0] + rnd() * 3, p[1] + rnd() * 3); x.quadraticCurveTo((p[0] + q[0]) / 2 + rnd() * 6, (p[1] + q[1]) / 2 + rnd() * 6, q[0] + rnd() * 3, q[1] + rnd() * 3); });
    x.stroke();
  }
  x.fillStyle = '#1d2733'; x.font = 'bold 40px "Comic Sans MS", "Segoe Print", cursive, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const lab = [['200', [100, -14]], ['50', [214, 25]], ['120', [140, 64]], ['70', [94, 85]], ['80', [40, 134]], ['120', [-16, 60]]];
  lab.forEach(([t, [a, b]]) => x.fillText(t, ox + a * s, oy - b * s));
  return cv.toDataURL('image/png');
}

// ---------- Importar ----------
let occt = null, dwgLib = null;
function impMsg(m, ok = false) { $('impMsg').innerHTML = `<p class="${ok ? 'okmsg' : 'note'}" style="margin:0;font-size:14px">${esc(m)}</p>`; }
$('fileIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const ext = f.name.split('.').pop().toLowerCase();
  $('impActions').innerHTML = '';
  try {
    if (ext === 'sldprt') { impMsg('Los .SLDPRT son un formato cerrado (Parasolid de SolidWorks) y no hay lector libre que funcione sin internet. Abrilo en SolidWorks o eDrawings y exportalo como STEP (.step): Cóndor lo abre sin problema.'); return; }
    const buf = new Uint8Array(await f.arrayBuffer());
    if (['step', 'stp', 'igs', 'iges'].includes(ext)) {
      busy(true, 'Cargando el motor 3D (OpenCascade)…', 0.2); await tick();
      if (!occt) { await loadScript('lib/occt/occt-import-js.js'); occt = await occtimportjs({ locateFile: n => abs('lib/occt/' + n) }); }
      busy(true, 'Leyendo ' + f.name + '…', 0.6); await tick();
      const r = ext.startsWith('st') ? occt.ReadStepFile(buf, null) : occt.ReadIgesFile(buf, null);
      busy(false);
      if (!r.success || !r.meshes.length) return impMsg('No pude leer la geometría del archivo. ¿Está completo y es un sólido o superficie?');
      importMesh(f.name, r.meshes);
    } else if (ext === 'dxf') {
      const g = C.parseDXF(new TextDecoder().decode(buf));
      if (!g.polys.length && !g.circles.length) return impMsg('El DXF no tiene entidades que Cóndor entienda (líneas, polilíneas, arcos, círculos). Si es binario, guardalo como DXF ASCII.');
      import2D(f.name, g);
    } else if (ext === 'dwg') {
      busy(true, 'Cargando el lector DWG (LibreDWG)…', 0.2); await tick();
      if (!dwgLib) { const m = await import('./lib/dwg/dist/libredwg-web.js'); dwgLib = { m, lib: await m.LibreDwg.create(abs('lib/dwg/wasm/')) }; }
      busy(true, 'Leyendo ' + f.name + '…', 0.6); await tick();
      const raw = dwgLib.lib.dwg_read_data(buf, dwgLib.m.Dwg_File_Type.DWG);
      const db = dwgLib.lib.convert(raw); try { dwgLib.lib.dwg_free(raw); } catch {}
      busy(false);
      import2D(f.name, dwgToGeo(db));
    } else impMsg('Formato no soportado. Usá STEP, IGES, DXF o DWG.');
  } catch (err) { busy(false); console.error(err); impMsg('Error al abrir el archivo: ' + err.message); }
};
function dwgToGeo(db) {
  const polys = [], circles = []; let skipped = 0;
  const D = 180 / Math.PI;
  for (const e of db.entities || []) {
    switch (e.type) {
      case 'LINE': polys.push({ pts: [[e.startPoint.x, e.startPoint.y], [e.endPoint.x, e.endPoint.y]], closed: false }); break;
      case 'LWPOLYLINE': { const vs = (e.vertices || []).map(v => ({ x: v.x, y: v.y, b: v.bulge || 0 })), cl = (e.flag & 1) === 1; if (vs.length > 1) polys.push({ pts: C.bulgePts(vs, cl), closed: cl }); break; }
      case 'CIRCLE': circles.push({ x: e.center.x, y: e.center.y, r: e.radius }); break;
      case 'ARC': { const a0 = e.startAngle * D, sw = C.ccwSweep(a0, e.endAngle * D), pts = []; for (let k = 0; k <= 24; k++) { const a = (a0 + sw * k / 24) / D; pts.push([e.center.x + e.radius * Math.cos(a), e.center.y + e.radius * Math.sin(a)]); } polys.push({ pts, closed: false }); break; }
      default: if (e.vertices?.length > 1 && e.vertices[0].x != null) { polys.push({ pts: e.vertices.map(v => [v.x, v.y]), closed: !!(e.flag & 1) }); } else skipped++;
    }
  }
  return { polys, circles, skipped };
}
function geoBBox(g) {
  const pts = [...g.polys.flatMap(p => p.pts), ...g.circles.flatMap(c => [[c.x - c.r, c.y - c.r], [c.x + c.r, c.y + c.r]])];
  return bboxOf(pts.length ? pts : [[0, 0], [1, 1]]);
}
function import2D(name, g) {
  const b = geoBBox(g), loop = C.largestLoop(g);
  imported = {
    kind: '2d', name, bbox: { x0: b.x0, x1: b.x1, y0: -b.y1, y1: -b.y0 },
    info: `${g.polys.length} trazos · ${g.circles.length} círculos · ${fmt(b.x1 - b.x0)} × ${fmt(b.y1 - b.y0)}`,
    render: k => {
      let s = `<rect x="${b.x0 - 1e6}" y="${-b.y1 - 1e6}" width="2e6" height="2e6" fill="#fff"/>`;
      s += g.polys.map(p => `<path d="${pathD(p.pts, p.closed)}" fill="none" stroke="#111" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`).join('');
      s += g.circles.map(c => `<circle cx="${c.x}" cy="${Y(c.y)}" r="${c.r}" fill="none" stroke="#111" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`).join('');
      if (loop) s += `<path d="${pathD(loop)}" fill="rgba(255,90,31,.10)" stroke="#ff5a1f" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`;
      return s;
    },
    object: () => {
      const pos = [];
      g.polys.forEach(p => { const P = p.closed ? [...p.pts, p.pts[0]] : p.pts; for (let i = 0; i < P.length - 1; i++) pos.push(P[i][0], P[i][1], 0, P[i + 1][0], P[i + 1][1], 0); });
      g.circles.forEach(c => { for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, b2 = (k + 1) / 48 * 2 * Math.PI; pos.push(c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a), 0, c.x + c.r * Math.cos(b2), c.y + c.r * Math.sin(b2), 0); } });
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      const grp = new T.Group(); grp.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xe8ebee }))); return grp;
    },
  };
  impMsg(`Abierto: ${name} · ${imported.info}${g.skipped ? ` · ${g.skipped} entidades no soportadas (bloques, textos, cotas) se omitieron` : ''}`, true);
  $('impActions').innerHTML = (loop ? '<button class="btn cut" id="btnUseImp">Usar contorno exterior como chapa</button>' : '<span class="note">No encontré un contorno cerrado para convertir en chapa.</span>') + '<button class="btn" id="btnImp3d">Ver en 3D</button>';
  if (loop) $('btnUseImp').onclick = () => useContour(loop, 'Pieza desde ' + name);
  $('btnImp3d').onclick = async () => { view = 'imp'; $('c3d').hidden = false; svg.toggleAttribute('hidden', true); await init3D(); setObject(imported.object()); };
  setView('imp');
}
function importMesh(name, meshes) {
  let tris = 0;
  const build = () => {
    const grp = new T.Group();
    for (const m of meshes) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(m.attributes.position.array, 3));
      if (m.attributes.normal) geo.setAttribute('normal', new T.Float32BufferAttribute(m.attributes.normal.array, 3));
      if (m.index) geo.setIndex(Array.from(m.index.array));
      if (!m.attributes.normal) geo.computeVertexNormals();
      const mat = steel(); if (m.color) mat.color.setRGB(m.color[0], m.color[1], m.color[2]);
      grp.add(withEdges(new T.Mesh(geo, mat), 30));
    }
    return grp;
  };
  meshes.forEach(m => { tris += (m.index ? m.index.array.length : m.attributes.position.array.length / 3) / 3; });
  const all = meshes.flatMap(m => { const a = m.attributes.position.array, out = []; for (let i = 0; i < a.length; i += 3) out.push([a[i], a[i + 1], a[i + 2]]); return out; });
  const ext = [0, 1, 2].map(k => Math.max(...all.map(p => p[k])) - Math.min(...all.map(p => p[k])));
  imported = { kind: 'mesh', name, info: `${meshes.length} cuerpo(s) · ${Math.round(tris).toLocaleString('es-AR')} triángulos · ${ext.map(v => fmt(v)).join(' × ')} mm`, object: build };
  impMsg(`Abierto: ${name} · ${imported.info}. Usá Planta, Frente o Lateral y el botón 2D para ver vistas de plano.`, true);
  $('impActions').innerHTML = '';
  g3.flat2d = false; g3.useOrtho = false; g3.th = -0.9; g3.ph = 1.0;
  setView('imp');
}

// ---------- Exportar ----------
let dl = null;
(async () => { try { if (window.claude?.use) dl = await window.claude.use('downloads'); } catch { dl = null; } })();
function expMsg(m, ok = true) { $('expMsg').innerHTML = `<p class="${ok ? 'okmsg' : 'note'}" style="margin:0;font-size:14px">${esc(m)}</p>`; }
// Exportación: en la app Android usa el sistema de archivos y la hoja de compartir nativa;
// en Chrome usa Web Share; en el visor de Claude, su capacidad de descargas.
const Cap = window.Capacitor, native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
const plug = n => (Cap?.Plugins && Cap.Plugins[n]) || (typeof Cap?.registerPlugin === 'function' ? Cap.registerPlugin(n) : null);
const FS = native ? plug('Filesystem') : null, SH = native ? plug('Share') : null;
const MIME = { dxf: 'application/dxf', json: 'application/json' };
async function nativeWrite(filename, text, dir) {
  const r = await FS.writeFile({ path: dir === 'CACHE' ? filename : 'Condor/' + filename, data: text, directory: dir, encoding: 'utf8', recursive: true });
  return r.uri;
}
async function shareFile(filename, text) {
  try {
    if (native) { const uri = await nativeWrite(filename, text, 'CACHE'); await SH.share({ title: filename, files: [uri], dialogTitle: 'Compartir ' + filename }); return expMsg('Listo para compartir: ' + filename); }
    const file = new File([text], filename, { type: MIME[filename.split('.').pop()] || 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: filename }); return expMsg('Compartido: ' + filename); }
    expMsg('Este navegador no permite compartir archivos. En la app Android sí: abre WhatsApp, Drive, mail, etc.', false);
  } catch (err) { if (err?.name !== 'AbortError' && !/cancel/i.test(err?.message || '')) expMsg('No se pudo compartir: ' + (err.message || err), false); }
}
async function saveFile(filename, text) {
  if (native) {
    try { await nativeWrite(filename, text, 'DOCUMENTS'); return expMsg('Guardado en Documentos/Condor/' + filename); }
    catch (err) { return expMsg('No se pudo guardar: ' + (err.message || err) + '. Probá con Compartir → Guardar en Drive o Archivos.', false); }
  }
  if (dl) {
    try { await dl.save({ filename, data: text }); return expMsg('Archivo guardado: ' + filename); }
    catch (err) {
      if (err?.code === 'declined') return expMsg('Descarga cancelada.', false);
      if (err?.code === 'rejected_extension') return expMsg('El visor de Claude no permite bajar archivos .dxf. Usá "Copiar DXF", o la app Android, que guarda y comparte el .dxf directo.', false);
    }
  }
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: MIME[filename.split('.').pop()] || 'text/plain' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); expMsg('Descargado: ' + filename); }
  catch { expMsg('No se pudo descargar aquí. Usá "Copiar DXF".', false); }
}
const safeName = () => doc.name.normalize('NFD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'pieza';
const dxfText = () => C.writeDXF(part, doc.name, { marks: $('marks').checked });
$('btnDxf').onclick = () => { if (!part) return expMsg('La pieza no es válida.', false); saveFile(safeName() + '-desarrollo.dxf', dxfText()); };
$('btnShareDxf').onclick = () => { if (!part) return expMsg('La pieza no es válida.', false); shareFile(safeName() + '-desarrollo.dxf', dxfText()); };
$('btnShareProj').onclick = () => shareFile(safeName() + '.json', JSON.stringify({ app: 'condor', v: 1, doc }, null, 1));
$('btnCopyDxf').onclick = async () => {
  if (!part) return;
  try { await navigator.clipboard.writeText(dxfText()); expMsg('DXF copiado. Pegalo en un archivo de texto y guardalo como .dxf.'); }
  catch { expMsg('El navegador no dejó copiar.', false); }
};
$('marks').onchange = () => { try { localStorage.setItem('condor.marks', $('marks').checked ? '1' : ''); } catch {} v2draw(); };
try { $('marks').checked = localStorage.getItem('condor.marks') !== ''; } catch {}
$('btnSave').onclick = () => saveFile(safeName() + '.json', JSON.stringify({ app: 'condor', v: 1, doc }, null, 1));
if (!native && !navigator.canShare) { $('btnShareDxf').hidden = true; $('btnShareProj').hidden = true; }
$('projIn').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    if (f.size > 5e6) throw new Error('archivo demasiado grande');
    const j = JSON.parse(await f.text());
    doc = sanitize(j.doc || j); syncInputs(); recompute(); setTab('pieza'); setView('3d');
  } catch (err) { expMsg('No pude abrir el proyecto: ' + err.message, false); }
};

// ---------- Inicio ----------
syncInputs(); recompute(); setView('3d');
try { if (!localStorage.getItem('condor.seen')) { localStorage.setItem('condor.seen', '1'); setTimeout(() => showStart(true), 600); } } catch {}
}
