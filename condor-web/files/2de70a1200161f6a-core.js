// Cóndor — núcleo de cálculo de chapa plegada, contornos, DXF y visión.
// Sin dependencias: corre en el navegador y en Node (tests).
const D2R = Math.PI / 180;

// ---------- Material y plegado ----------
export const MATERIALS = {
  acero: { name: 'Acero SAE 1010', rm: 42, rv: 0.16 },   // rm kgf/mm², rv: radio ≈ rv·V (estimado, plegado al aire)
  inox: { name: 'Inoxidable 304', rm: 65, rv: 0.21 },
  aluminio: { name: 'Aluminio 5052', rm: 22, rv: 0.14 },
};
export const DIES = [6, 8, 10, 12, 16, 20, 25, 32, 40, 50, 63, 80];

export function suggestDie(t) {
  const target = 8 * t;
  return DIES.reduce((best, v) => (Math.abs(v - target) < Math.abs(best - target) ? v : best), DIES[0]);
}

// DIN 6935: k = 0.65 + 0.5·log10(ri/t) (ri/t ≤ 5), K = k/2, acotado 0.1–0.5
export function kDin(ri, t) {
  const q = ri / t;
  if (!(q > 0)) return 0.33;
  if (q > 5) return 0.5;
  return Math.min(0.5, Math.max(0.1, (0.65 + 0.5 * Math.log10(q)) / 2));
}

// Resuelve parámetros efectivos (radio, K) de la configuración
export function bendParams(cfg) {
  const t = +cfg.t;
  const mat = MATERIALS[cfg.mat] || MATERIALS.acero;
  const ri = cfg.riAuto ? +(mat.rv * cfg.V).toFixed(2) : +cfg.ri;
  const K = cfg.kAuto ? kDin(ri, t) : +cfg.K;
  return { t, ri, K, V: +cfg.V, mat };
}

// angDeg: ángulo de plegado (desvío desde plano). 90 = escuadra.
export function bendCalc(angDeg, ri, t, K) {
  const a = Math.max(0.1, Math.min(179, angDeg)) * D2R;
  const BA = a * (ri + K * t);                                   // largo de arco en la fibra neutra
  const OSSB = angDeg <= 90 ? Math.tan(a / 2) * (ri + t) : ri + t; // retroceso exterior
  const BD = 2 * OSSB - BA;                                      // deducción de plegado
  return { BA, OSSB, BD };
}

// Fuerza aproximada (t por metro) — regla práctica de doblado al aire
export function bendForce(t, V, rm) { return (1.42 * rm * t * t) / V; }
export function minFlange(V) { return 0.7 * V; }

// ---------- Contorno: lados {len, ang (grados), locked} ----------
export function vertices(edges) {
  const v = [[0, 0]];
  let x = 0, y = 0;
  for (const e of edges) { x += e.len * Math.cos(e.ang * D2R); y += e.len * Math.sin(e.ang * D2R); v.push([x, y]); }
  return v; // n+1 puntos; el último debería volver al origen
}
export function closureGap(edges) {
  const v = vertices(edges), p = v[v.length - 1];
  return Math.hypot(p[0], p[1]);
}
// Cierra el contorno ajustando por mínimos cuadrados solo los lados libres
export function solveClosure(edges) {
  const out = edges.map(e => ({ ...e }));
  const v = vertices(out), E = v[v.length - 1];
  const U = out.map((e, i) => i).filter(i => !out[i].locked);
  if (!U.length || Math.hypot(E[0], E[1]) < 1e-9) return { edges: out, gap: Math.hypot(E[0], E[1]) };
  let a = 0, b = 0, c = 0;
  const dir = i => [Math.cos(out[i].ang * D2R), Math.sin(out[i].ang * D2R)];
  for (const i of U) { const [dx, dy] = dir(i); a += dx * dx; b += dx * dy; c += dy * dy; }
  let det = a * c - b * b, inv;
  if (Math.abs(det) < 1e-9) { a += 1e-6; c += 1e-6; det = a * c - b * b; }
  inv = [c / det, -b / det, -b / det, a / det];
  const lx = -(inv[0] * E[0] + inv[1] * E[1]), ly = -(inv[2] * E[0] + inv[3] * E[1]);
  for (const i of U) { const [dx, dy] = dir(i); out[i].len = +(out[i].len + dx * lx + dy * ly).toFixed(3); }
  return { edges: out, gap: closureGap(out) };
}
export function signedArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; s += x1 * y2 - x2 * y1; }
  return s / 2;
}
export function edgesFromPoints(pts, locked = true) {
  const n = pts.length, edges = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
    edges.push({ len: +Math.hypot(x2 - x1, y2 - y1).toFixed(3), ang: +(Math.atan2(y2 - y1, x2 - x1) / D2R).toFixed(4), locked });
  }
  return edges;
}
export function rectEdges(W, L) {
  return [{ len: W, ang: 0, locked: true }, { len: L, ang: 90, locked: true }, { len: W, ang: 180, locked: true }, { len: L, ang: 270, locked: true }];
}
export function snapAngle(a, step = 15, tol = 7) {
  const r = Math.round(a / step) * step;
  return Math.abs(r - a) <= tol ? ((r % 360) + 360) % 360 : a;
}

// ---------- Chapa plegada: desarrollo ----------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
function lineX(p1, d1, p2, d2) {
  const den = d1[0] * d2[1] - d1[1] * d2[0];
  if (Math.abs(den) < 1e-12) return p2;
  const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den;
  return add(p1, mul(d1, t));
}
function arcPts(c, r, a0, sweep, n) {
  const pts = [];
  for (let k = 0; k <= n; k++) { const a = a0 + (sweep * k) / n; pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); }
  return pts;
}

export function defaultFlange() { return { on: false, h: 30, ang: 90, dir: 1, insL: 0, insR: 0 }; }

// Modelo completo de la pieza: base, alas, desarrollo, líneas de plegado, avisos
export function buildPart(doc) {
  const { t, ri, K, V, mat } = bendParams(doc.cfg);
  const edges = doc.edges;
  const n = edges.length;
  const v = vertices(edges).slice(0, n);
  const A = signedArea(v), sg = A >= 0 ? 1 : -1;
  const d = edges.map(e => [Math.cos(e.ang * D2R), Math.sin(e.ang * D2R)]);
  const nrm = d.map(([x, y]) => [sg * y, -sg * x]); // normal hacia afuera
  const fl = edges.map((e, i) => ({ ...defaultFlange(), ...(doc.flanges[i] || {}) }));
  const calc = fl.map(f => (f.on ? bendCalc(f.ang, ri, t, K) : null));
  const warn = [];
  // base plana: lados plegados retroceden OSSB hacia adentro
  const off = calc.map(c => (c ? c.OSSB : 0));
  const P = [];
  for (let i = 0; i < n; i++) {
    const j = (i - 1 + n) % n;
    P.push(lineX(add(v[j], mul(nrm[j], -off[j])), d[j], add(v[i], mul(nrm[i], -off[i])), d[i]));
  }
  const lenP = P.map((p, i) => Math.hypot(...sub(P[(i + 1) % n], p)));
  const rel = { type: doc.relief.type, w: Math.max(+doc.relief.w || t, 0.1), over: Math.max(+doc.relief.over || t, 0) };
  const cor = { type: doc.corner.type, s: Math.max(+doc.corner.s || 0, 0) };
  // alas con varios plegados: chain[i] = [{h, ang, dir, c}] (el primero es el ala principal)
  const chain = fl.map((f, i) => f.on ? [{ h: f.h, ang: f.ang, dir: f.dir, c: calc[i] }, ...(Array.isArray(f.extra) ? f.extra : []).filter(x => x && x.h > 0 && x.ang > 0).map(x => ({ h: +x.h, ang: Math.min(179, +x.ang), dir: x.dir < 0 ? -1 : 1, c: bendCalc(Math.min(179, +x.ang), ri, t, K) }))] : []);
  const chainFlats = chain.map(ch => ch.map((b, k) => b.h - b.c.OSSB - (k + 1 < ch.length ? ch[k + 1].c.OSSB : 0)));
  const F = chain.map((ch, i) => ch.reduce((acc, b, k) => acc + b.c.BA + Math.max(0, chainFlats[i][k]), 0));
  fl.forEach((f, i) => {
    if (!f.on) return;
    const lf = chainFlats[i][0];
    chainFlats[i].forEach((x, k) => { if (k && x <= 0) warn.push(`Lado ${i + 1}: el plegado ${k + 1} del ala es más corto que lo que ocupan sus plegados.`); });
    if (lf <= 0) warn.push(`Lado ${i + 1}: el ala (${f.h} mm) es menor que el retroceso del plegado.`);
    if (f.h < minFlange(V)) warn.push(`Lado ${i + 1}: ala de ${f.h} mm, menor al mínimo recomendado ≈ ${minFlange(V).toFixed(1)} mm para matriz V${V}.`);
    if (f.insL + f.insR >= lenP[i]) warn.push(`Lado ${i + 1}: las sangrías superan el largo del lado.`);
    if ((f.insL > 0 && f.insL < rel.w) || (f.insR > 0 && f.insR < rel.w)) warn.push(`Lado ${i + 1}: la sangría es menor que el ancho del desahogo (${rel.w} mm).`);
  });
  // Redondeo de la esquina i (entre el lado i-1 y el i), convexa o cóncava; el radio se achica si no entra
  function fillet(i) {
    const j = (i - 1 + n) % n, p = P[i], cr = d[j][0] * d[i][1] - d[j][1] * d[i][0], dt = d[j][0] * d[i][0] + d[j][1] * d[i][1];
    const th = Math.atan2(Math.abs(cr), dt); // ángulo de giro
    if (th < 1e-3) return [p];
    let r = +edges[i].r;
    const room = Math.min(lenP[j], lenP[i]) / 2 + 1e-6;
    let tl = r * Math.tan(th / 2);
    if (tl > room) { tl = room; r = tl / Math.tan(th / 2); }
    const t1 = add(p, mul(d[j], -tl)), side = cr > 0 ? 1 : -1;
    const c = add(t1, mul([-d[j][1] * side, d[j][0] * side], r));
    const a0 = Math.atan2(t1[1] - c[1], t1[0] - c[0]);
    return arcPts(c, r, a0, side * th, Math.max(4, Math.round(th / (Math.PI / 24))));
  }
  const convex = i => { const j = (i - 1 + n) % n; return sg * (d[j][0] * d[i][1] - d[j][1] * d[i][0]) > 1e-9; };

  function outline(full) {
    const pts = [];
    const L = (i, u, w) => add(add(P[i], mul(d[i], u)), mul(nrm[i], w)); // coordenadas locales del lado i
    for (let i = 0; i < n; i++) {
      const j = (i - 1 + n) % n, p = P[i];
      const prevFull = fl[j].on && !(fl[j].insR > 0), curFull = fl[i].on && !(fl[i].insL > 0);
      const corner = prevFull && curFull && convex(i) && cor.type !== 'none' && cor.s > 0;
      if (corner) {
        const s = cor.s;
        if (full) pts.push(add(p, mul(nrm[j], F[j])));
        if (cor.type === 'circ') {
          const a0 = full ? Math.atan2(nrm[j][1], nrm[j][0]) : Math.atan2(-d[j][1], -d[j][0]);
          const a1 = full ? Math.atan2(nrm[i][1], nrm[i][0]) : Math.atan2(d[i][1], d[i][0]);
          let sw = -sg * (((sg * (a0 - a1)) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI));
          pts.push(...arcPts(p, s, a0, sw, 24));
        } else {
          if (full) pts.push(add(p, mul(nrm[j], s)), add(add(p, mul(nrm[j], s)), mul(d[j], -s)));
          else pts.push(add(p, mul(d[j], -s)));
          pts.push(add(add(p, mul(d[j], -s)), mul(d[i], s)));
          if (full) pts.push(add(add(p, mul(d[i], s)), mul(nrm[i], s)), add(p, mul(nrm[i], s)));
          else pts.push(add(p, mul(d[i], s)));
        }
        if (full) pts.push(add(p, mul(nrm[i], F[i])));
      } else if (!fl[j].on && !fl[i].on && (+edges[i].r || 0) > 0) {
        pts.push(...fillet(i)); // esquina redondeada (radio del vértice, sin alas)
      } else {
        if (full && prevFull) pts.push(add(p, mul(nrm[j], F[j])));
        pts.push(p);
        if (full && curFull) pts.push(add(p, mul(nrm[i], F[i])));
      }
      const f = fl[i];
      if (!f.on) continue;
      const a = f.insL, b = lenP[i] - f.insR, w = rel.w, o = rel.over, top = full ? F[i] : 0;
      const slot = (u0, u1) => { // muesca de desahogo entre u0 y u1, hacia adentro de la base
        if (rel.type === 'none') return [];
        if (rel.type === 'obround' && o >= w / 2) {
          const c = L(i, (u0 + u1) / 2, -o + w / 2);
          const ang0 = Math.atan2(-d[i][1], -d[i][0]);
          return [L(i, u0, 0), L(i, u0, -o + w / 2), ...arcPts(c, w / 2, ang0, -sg * Math.PI, 10).slice(1, -1), L(i, u1, -o + w / 2), L(i, u1, 0)];
        }
        return [L(i, u0, 0), L(i, u0, -o), L(i, u1, -o), L(i, u1, 0)];
      };
      if (a > 0) { pts.push(...slot(a - w, a)); if (rel.type === 'none') pts.push(L(i, a, 0)); pts.push(L(i, a, top)); }
      if (f.insR > 0) { pts.push(L(i, b, top)); if (rel.type === 'none') pts.push(L(i, b, 0)); pts.push(...slot(b, b + w)); }
    }
    return dedupe(pts);
  }
  const bends = [];
  fl.forEach((f, i) => {
    if (!f.on) return;
    const a = f.insL, b = lenP[i] - f.insR, m = calc[i].BA / 2;
    const p1 = add(add(P[i], mul(d[i], a)), mul(nrm[i], m)), p2 = add(add(P[i], mul(d[i], b)), mul(nrm[i], m));
    bends.push({ edge: i, p1, p2, ang: f.ang, dir: f.dir, ...calc[i] });
    let off = calc[i].BA + Math.max(0, chainFlats[i][0]);
    chain[i].slice(1).forEach((b, k) => {
      const mm = off + b.c.BA / 2;
      bends.push({ edge: i, p1: add(add(P[i], mul(d[i], a)), mul(nrm[i], mm)), p2: add(add(P[i], mul(d[i], b === null ? a : (lenP[i] - f.insR))), mul(nrm[i], mm)), ang: b.ang, dir: b.dir, ...b.c });
      off += b.c.BA + Math.max(0, chainFlats[i][k + 1]);
    });
  });
  const flat = outline(true);
  const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
  const bbox = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const areaMm2 = Math.abs(signedArea(flat));
  const dens = doc.cfg.mat === 'aluminio' ? 2.7 : 7.85;
  return {
    t, ri, K, V, mat, n, v, P, d, nrm, fl, calc, F, lenP, flat, chain, chainFlats, base: outline(false), bends, bbox, warn,
    weightKg: (areaMm2 * t * dens) / 1e6, force: bendForce(t, V, mat.rm),
  };
}
function dedupe(pts) {
  const out = [];
  for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) out.push(p); }
  if (out.length > 1 && Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) < 1e-6) out.pop();
  return out;
}

// Perfil 3D de un ala: secuencia de pares [interior, exterior] en coordenadas (n, z) locales
export function flangeProfile(part, i, segs = 12, fold = 1) {
  const ch = part.chain[i], { t, ri } = part;
  const flats = [0, ...part.chainFlats[i].map(x => Math.max(0, x))];
  const rawBends = ch.map(b => ({ th: b.ang, dir: b.dir, BA: b.c.BA }));
  const { faceL, faceR } = profileSection({ flats, rawBends, t, ri }, fold);
  return faceR.map((q, k) => [[q[0], q[1] + t / 2], [faceL[k][0], faceL[k][1] + t / 2]]); // [abajo, arriba]
}

// ---------- DXF ----------
export function writeDXF(part, name = 'condor', opts = {}) {
  const L = [];
  const p = (...a) => L.push(...a.map(String));
  p(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC');
  p(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, 2);
  p(0, 'LAYER', 2, 'CORTE', 70, 0, 62, 7, 6, 'CONTINUOUS');
  p(0, 'LAYER', 2, 'PLEGADO', 70, 0, 62, 5, 6, 'DASHED');
  p(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  const f = x => x.toFixed(4);
  p(0, 'POLYLINE', 8, 'CORTE', 66, 1, 70, 1);
  for (const q of part.flat) p(0, 'VERTEX', 8, 'CORTE', 10, f(q[0]), 20, f(q[1]), 30, 0);
  p(0, 'SEQEND', 8, 'CORTE');
  for (const hl of part.holes || []) { p(0, 'CIRCLE', 8, 'CORTE', 10, f(hl.x), 20, f(hl.y), 30, 0, 40, f(hl.d / 2)); }
  if (opts.marks) { // muescas en V de 1 mm en los extremos de cada línea de plegado (capa CORTE)
    const md = opts.markSize || 1;
    for (const b of part.bends) {
      const L = Math.hypot(b.p2[0] - b.p1[0], b.p2[1] - b.p1[1]) || 1, u = [(b.p2[0] - b.p1[0]) / L, (b.p2[1] - b.p1[1]) / L], q = [-u[1], u[0]];
      for (const [o, s] of [[b.p1, 1], [b.p2, -1]]) {
        p(0, 'POLYLINE', 8, 'CORTE', 66, 1, 70, 1);
        for (const v of [[o[0] + q[0] * md / 2 - u[0] * s * 0.2, o[1] + q[1] * md / 2 - u[1] * s * 0.2], [o[0] + u[0] * s * md, o[1] + u[1] * s * md], [o[0] - q[0] * md / 2 - u[0] * s * 0.2, o[1] - q[1] * md / 2 - u[1] * s * 0.2]]) p(0, 'VERTEX', 8, 'CORTE', 10, f(v[0]), 20, f(v[1]), 30, 0);
        p(0, 'SEQEND', 8, 'CORTE');
      }
    }
  }
  for (const b of part.bends) {
    p(0, 'LINE', 8, 'PLEGADO', 10, f(b.p1[0]), 20, f(b.p1[1]), 30, 0, 11, f(b.p2[0]), 21, f(b.p2[1]), 31, 0);
    const mx = (b.p1[0] + b.p2[0]) / 2, my = (b.p1[1] + b.p2[1]) / 2;
    const rot = (Math.atan2(b.p2[1] - b.p1[1], b.p2[0] - b.p1[0]) / D2R).toFixed(2);
    p(0, 'TEXT', 8, 'PLEGADO', 10, f(mx), 20, f(my + 2), 30, 0, 40, 3, 50, rot, 1, `${b.dir >= 0 ? 'ARRIBA' : 'ABAJO'} ${b.ang}%%d R${part.ri}`);
  }
  p(0, 'ENDSEC', 0, 'EOF');
  return L.join('\r\n') + '\r\n';
}

// Lector DXF ASCII: LINE, LWPOLYLINE, POLYLINE/VERTEX, CIRCLE, ARC → { polys:[{pts,closed}], circles }
export function parseDXF(text) {
  const raw = text.split(/\r?\n/);
  const pairs = [];
  for (let i = 0; i + 1 < raw.length; i += 2) pairs.push([parseInt(raw[i].trim(), 10), raw[i + 1].trim()]);
  let i = pairs.findIndex((pr, k) => pr[0] === 2 && pr[1] === 'ENTITIES' && pairs[k - 1] && pairs[k - 1][1] === 'SECTION');
  if (i < 0) i = 0;
  const polys = [], circles = [];
  let poly = null;
  const ents = [];
  let cur = null;
  for (; i < pairs.length; i++) {
    const [c, v] = pairs[i];
    if (c === 0) { if (cur) ents.push(cur); if (v === 'ENDSEC' && ents.length) break; cur = { type: v, g: [] }; }
    else if (cur) cur.g.push([c, v]);
  }
  if (cur) ents.push(cur);
  const num = (e, c, dflt = 0) => { const g = e.g.find(x => x[0] === c); return g ? parseFloat(g[1]) : dflt; };
  for (const e of ents) {
    switch (e.type) {
      case 'LINE': polys.push({ pts: [[num(e, 10), num(e, 20)], [num(e, 11), num(e, 21)]], closed: false }); break;
      case 'CIRCLE': circles.push({ x: num(e, 10), y: num(e, 20), r: num(e, 40) }); break;
      case 'ARC': polys.push({ pts: arcPts([num(e, 10), num(e, 20)], num(e, 40), num(e, 50) * D2R, ccwSweep(num(e, 50), num(e, 51)) * D2R, 24), closed: false }); break;
      case 'LWPOLYLINE': {
        const vs = []; let last = null;
        for (const [c, v] of e.g) {
          if (c === 10) { last = { x: +v, y: 0, b: 0 }; vs.push(last); }
          else if (c === 20 && last) last.y = +v;
          else if (c === 42 && last) last.b = +v;
        }
        const closed = (num(e, 70) & 1) === 1;
        polys.push({ pts: bulgePts(vs, closed), closed });
        break;
      }
      case 'POLYLINE': poly = { vs: [], closed: (num(e, 70) & 1) === 1 }; break;
      case 'VERTEX': if (poly) poly.vs.push({ x: num(e, 10), y: num(e, 20), b: num(e, 42) }); break;
      case 'SEQEND': if (poly) { polys.push({ pts: bulgePts(poly.vs, poly.closed), closed: poly.closed }); poly = null; } break;
    }
  }
  return { polys, circles };
}
export function ccwSweep(a0, a1) { let s = a1 - a0; while (s <= 0) s += 360; return s; }
export function bulgePts(vs, closed) {
  const pts = [];
  const n = vs.length;
  for (let k = 0; k < n; k++) {
    const a = vs[k], b = vs[(k + 1) % n];
    pts.push([a.x, a.y]);
    if (!closed && k === n - 1) break;
    if (a.b) {
      const th = 4 * Math.atan(a.b), ch = Math.hypot(b.x - a.x, b.y - a.y);
      if (ch < 1e-12) continue;
      const r = ch / (2 * Math.sin(Math.abs(th) / 2));
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, h = Math.sqrt(Math.max(0, r * r - (ch / 2) ** 2));
      const ux = (b.x - a.x) / ch, uy = (b.y - a.y) / ch, sgn = (a.b > 0 ? 1 : -1) * (Math.abs(th) > Math.PI ? -1 : 1);
      const c = [mx - uy * h * sgn, my + ux * h * sgn];
      const a0 = Math.atan2(a.y - c[1], a.x - c[0]);
      const seg = arcPts(c, r, a0, th, 16);
      pts.push(...seg.slice(1, -1));
    }
  }
  return pts;
}
// Une segmentos sueltos en contornos cerrados; devuelve el de mayor área
export function largestLoop(g) {
  const all = [...g.polys];
  let best = null, bestA = 0;
  const consider = pts => { const a = Math.abs(signedArea(pts)); if (pts.length >= 3 && a > bestA) { bestA = a; best = pts; } };
  all.filter(p => p.closed).forEach(p => consider(p.pts));
  const open = all.filter(p => !p.closed && p.pts.length >= 2).map(p => p.pts.slice());
  const xs = all.flatMap(p => p.pts.map(q => q[0])), ys = all.flatMap(p => p.pts.map(q => q[1]));
  const tol = 1e-4 * Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 1e-6;
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol;
  const used = new Array(open.length).fill(false);
  for (let s = 0; s < open.length; s++) {
    if (used[s]) continue;
    used[s] = true;
    let chain = open[s].slice(), grown = true;
    while (grown && !near(chain[0], chain.at(-1))) {
      grown = false;
      for (let k = 0; k < open.length; k++) {
        if (used[k]) continue;
        const q = open[k];
        if (near(chain.at(-1), q[0])) chain.push(...q.slice(1));
        else if (near(chain.at(-1), q.at(-1))) chain.push(...q.slice(0, -1).reverse());
        else continue;
        used[k] = true; grown = true; break;
      }
    }
    if (chain.length > 3 && near(chain[0], chain.at(-1))) consider(chain.slice(0, -1));
  }
  if (!best) return null;
  return simplifyCollinear(best, tol * 10);
}
export function simplifyCollinear(pts, tol) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    if (Math.abs(cr) / l > tol) out.push(b);
  }
  return out.length >= 3 ? out : pts;
}

// ---------- Visión: foto de un plano → contorno ----------
// img: { w, h, data: Uint8ClampedArray RGBA }
export function toGray(img) {
  const g = new Uint8Array(img.w * img.h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (img.data[j] * 0.299 + img.data[j + 1] * 0.587 + img.data[j + 2] * 0.114) | 0;
  return g;
}
// Umbral adaptativo por media local (imagen integral): tolera sombras de una foto de celular
export function adaptiveThreshold(g, w, h, win = 31, C = 12) {
  const I = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; }
  }
  const r = win >> 1, out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
    const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
    out[y * w + x] = g[y * w + x] < s / ((x1 - x0) * (y1 - y0)) - C ? 1 : 0;
  }
  return out;
}
export function dilate(b, w, h, it = 1) {
  let cur = b;
  for (let k = 0; k < it; k++) {
    const o = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (cur[i] || cur[i - 1] || cur[i + 1] || cur[i - w] || cur[i + w]) o[i] = 1;
    }
    cur = o;
  }
  return cur;
}
// Componentes conexas; devuelve la de mayor caja que no toque el borde de la imagen
export function mainComponent(b, w, h, all = null) {
  const lab = new Int32Array(w * h), stack = [];
  let best = null, id = 0;
  for (let s = 0; s < w * h; s++) {
    if (!b[s] || lab[s]) continue;
    id++; stack.push(s); lab[s] = id;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, cnt = 0, start = s;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0;
      cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < w * h && b[j] && !lab[j] && Math.abs((j % w) - x) <= 1) { lab[j] = id; stack.push(j); }
    }
    const touches = x0 <= 2 || y0 <= 2 || x1 >= w - 3 || y1 >= h - 3;
    const box = (x1 - x0) * (y1 - y0);
    if (!touches && cnt > 30) { const c = { id, box, x0, y0, x1, y1, start, cnt }; if (all) all.push(c); if (!best || box > best.box) best = c; }
  }
  return best ? { ...best, lab } : null;
}
// Contorno exterior (seguimiento de Moore) de la componente
export function traceOuter(lab, id, w, h, start) {
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && lab[y * w + x] === id;
  const sx = start % w, sy = (start / w) | 0; // primer píxel en orden de barrido: su vecino oeste está afuera
  const dirs = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
  const pts = [[sx, sy]];
  let cx = sx, cy = sy, bd = 0, guard = 0;
  do {
    let found = false;
    for (let k = 0; k < 8; k++) {
      const di = (bd + k) % 8, nx = cx + dirs[di][0], ny = cy + dirs[di][1];
      if (inside(nx, ny)) { cx = nx; cy = ny; bd = (di + 6) % 8; found = true; break; }
    }
    if (!found) break;
    pts.push([cx, cy]);
  } while (!(cx === sx && cy === sy) && ++guard < 200000);
  return pts;
}
export function douglasPeucker(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)];
  let idx = 0, dm = 0;
  for (let i = 1; i < pts.length - 1; i++) { const dd = segDist(pts[i], a, b); if (dd > dm) { dm = dd; idx = i; } }
  if (dm <= eps) return [a, b];
  return [...douglasPeucker(pts.slice(0, idx + 1), eps).slice(0, -1), ...douglasPeucker(pts.slice(idx), eps)];
}
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
// Pipeline completo: imagen → polígono en píxeles (y hacia arriba)
export function detectOutline(img) {
  const { w, h } = img;
  const g = toGray(img);
  const bin = dilate(adaptiveThreshold(g, w, h, Math.max(15, (Math.min(w, h) / 25) | 1), 10), w, h, 2);
  const comp = mainComponent(bin, w, h);
  if (!comp) return null;
  const ring = traceOuter(comp.lab, comp.id, w, h, comp.start);
  const diag = Math.hypot(comp.x1 - comp.x0, comp.y1 - comp.y0);
  // cerrar: partir el anillo en el punto más lejano para que DP funcione con extremos fijos
  let far = 0, fd = 0;
  ring.forEach((p, i) => { const dd = Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]); if (dd > fd) { fd = dd; far = i; } });
  const eps = diag * 0.025;
  const A = douglasPeucker(ring.slice(0, far + 1), eps), B = douglasPeucker(ring.slice(far), eps);
  let poly = [...A.slice(0, -1), ...B.slice(0, -1)];
  poly = simplifyCollinear(poly, diag * 0.01).filter((p, i, arr) => Math.hypot(p[0] - arr[(i + 1) % arr.length][0], p[1] - arr[(i + 1) % arr.length][1]) > diag * 0.03);
  return { poly, box: comp, bin };
}
// Asigna números leídos (OCR) al lado más cercano y arma los lados con escala
export function assignDims(poly, words) {
  const n = poly.length;
  const diag = Math.hypot(...[0, 1].map(k => Math.max(...poly.map(p => p[k])) - Math.min(...poly.map(p => p[k]))));
  const best = new Array(n).fill(null);
  for (const wd of words) {
    const c = [(wd.x0 + wd.x1) / 2, (wd.y0 + wd.y1) / 2];
    let bi = -1, bd = Infinity;
    for (let i = 0; i < n; i++) { const dd = segDist(c, poly[i], poly[(i + 1) % n]); if (dd < bd) { bd = dd; bi = i; } }
    if (bi >= 0 && bd < diag * 0.2 && (!best[bi] || bd < best[bi].dist)) best[bi] = { value: wd.value, dist: bd, word: wd };
  }
  const pxLen = poly.map((p, i) => Math.hypot(poly[(i + 1) % n][0] - p[0], poly[(i + 1) % n][1] - p[1]));
  const ratios = best.map((b, i) => (b ? b.value / pxLen[i] : null)).filter(x => x).sort((a, b) => a - b);
  const scale = ratios.length ? ratios[(ratios.length / 2) | 0] : 1;
  const edges = poly.map((p, i) => {
    const q = poly[(i + 1) % n];
    const ang = snapAngle(Math.atan2(-(q[1] - p[1]), q[0] - p[0]) / D2R); // la imagen tiene y hacia abajo
    return { len: best[i] ? best[i].value : +(pxLen[i] * scale).toFixed(1), ang: +((ang + 360) % 360).toFixed(3), locked: !!best[i] };
  });
  return { edges, assigned: best, scale };
}
export function parseNumber(s) {
  const m = String(s).replace(/[oO]/g, '0').replace(/,/g, '.').match(/\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

// ---------- Perfil plegado (sombrero, U, Z, L…) ----------
// doc.prof = { segs:[{len, turn}], L, dims:'ext'|'int' }  turn: ángulo de plegado al final del tramo (+ arriba / − abajo)
export function buildProfile(doc) {
  const { t, ri, K, V, mat } = bendParams(doc.cfg);
  const pr = doc.prof, segs = pr.segs, n = segs.length, warn = [];
  const bends = [];
  for (let j = 0; j < n - 1; j++) {
    const th = Math.abs(segs[j].turn || 0);
    if (th < 0.01) { bends.push(null); continue; }
    const c = bendCalc(th, ri, t, K);
    const sb = pr.dims === 'int' ? Math.tan(Math.min(th, 90) * D2R / 2) * ri : c.OSSB;
    bends.push({ j, th, dir: Math.sign(segs[j].turn), ...c, sb });
  }
  const flats = segs.map((s, i) => s.len - (i > 0 && bends[i - 1] ? bends[i - 1].sb : 0) - (i < n - 1 && bends[i] ? bends[i].sb : 0));
  flats.forEach((f, i) => { if (f < 0) warn.push(`Tramo ${i + 1}: la cota (${segs[i].len} mm) es menor que lo que ocupa el plegado.`); });
  segs.forEach((s, i) => { if (i < n - 1 && bends[i] && s.len < minFlange(V) && (i === 0 || i === n - 2 + 1)) warn.push(`Tramo ${i + 1}: ${s.len} mm es menor al ala mínima ≈ ${minFlange(V).toFixed(1)} mm para V${V}.`); });
  if (segs.at(-1) && n > 1 && bends[n - 2] && segs[n - 1].len < minFlange(V)) warn.push(`Tramo ${n}: ${segs[n - 1].len} mm es menor al ala mínima ≈ ${minFlange(V).toFixed(1)} mm para V${V}.`);
  let total = 0;
  const bendLines = [];
  for (let i = 0; i < n; i++) {
    total += Math.max(0, flats[i]);
    if (i < n - 1 && bends[i]) { bendLines.push({ x: total + bends[i].BA / 2, ...bends[i] }); total += bends[i].BA; }
  }
  const L = +pr.L;
  const flat = [[0, 0], [total, 0], [total, L], [0, L]];
  const blines = bendLines.map(b => ({ p1: [b.x, 0], p2: [b.x, L], ang: +b.th.toFixed(2), dir: b.dir, BA: b.BA, BD: b.BD, edge: b.j }));
  const a0 = +(pr.a0 || 0);
  const { section, centerline: cl } = profileSection({ flats, rawBends: bends, t, ri, a0 }, 1);
  const xs = section.map(q => q[0]), ys = section.map(q => q[1]);
  const dens = doc.cfg.mat === 'aluminio' ? 2.7 : 7.85;
  return {
    kind: 'perfil', a0, t, ri, K, V, mat, segs, flats, bends: blines, rawBends: bends, total, L, flat, section, centerline: cl,
    bbox: { x0: 0, y0: 0, x1: total, y1: L }, secBox: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) },
    warn, weightKg: (total * L * t * dens) / 1e6, force: bendForce(t, V, mat.rm), fl: segs.map(s => ({ h: s.len })),
  };
}

// Sección del perfil (línea media con arcos y sus dos caras); f = fracción de plegado (1 plegado, 0 plano)
export function profileSection(p, f = 1) {
  const { flats, rawBends: bends, t, ri } = p, n = flats.length, rc = ri + t / 2, a0 = (p.a0 ?? p.segs0 ?? 0);
  const cl = [], normals = [];
  let pos = [0, 0], h = (+a0 || 0) * D2R;
  const pushP = (q, hh) => { cl.push(q); normals.push([-Math.sin(hh), Math.cos(hh)]); };
  pushP(pos, h);
  for (let i = 0; i < n; i++) {
    const fl = Math.max(0, flats[i]);
    pos = [pos[0] + fl * Math.cos(h), pos[1] + fl * Math.sin(h)]; pushP(pos, h);
    if (i < n - 1 && bends[i]) {
      const s = bends[i].dir, th = bends[i].th * D2R * f;
      if (th < 1e-6) { const L = bends[i].BA; pos = [pos[0] + L * Math.cos(h), pos[1] + L * Math.sin(h)]; pushP(pos, h); continue; }
      const r = Math.max(rc, (bends[i].BA) / (bends[i].th * D2R * f) - (bends[i].BA / (bends[i].th * D2R) - rc)); // conserva el largo desarrollado
      const c = [pos[0] - s * r * Math.sin(h), pos[1] + s * r * Math.cos(h)];
      for (let k = 1; k <= 12; k++) { const a = h + s * th * k / 12; pushP([c[0] + s * r * Math.sin(a), c[1] - s * r * Math.cos(a)], a); }
      h += s * th; pos = cl.at(-1);
    }
  }
  const faceL = cl.map((q, i) => [q[0] + normals[i][0] * t / 2, q[1] + normals[i][1] * t / 2]);
  const faceR = cl.map((q, i) => [q[0] - normals[i][0] * t / 2, q[1] - normals[i][1] * t / 2]);
  return { section: [...faceL, ...faceR.slice().reverse()], centerline: cl, faceL, faceR };
}

// ---------- Visión: perfil dibujado de costado ----------
function otsu(vals) {
  const hist = new Array(256).fill(0); vals.forEach(v => hist[v]++);
  const N = vals.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, thr = 128, m0 = 0, m1 = 0;
  for (let i = 0; i < 256; i++) {
    wB += hist[i]; if (!wB) continue; const wF = N - wB; if (!wF) break;
    sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, b = wB * wF * (mB - mF) ** 2;
    if (b > best) { best = b; thr = i; m0 = mB; m1 = mF; }
  }
  return { thr, m0, m1 };
}
function fillHoles(mask, w, h) {
  const out = new Uint8Array(w * h), seen = new Uint8Array(w * h), st = [];
  for (let x = 0; x < w; x++) { st.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { st.push(y * w, y * w + w - 1); }
  while (st.length) {
    const i = st.pop(); if (seen[i] || mask[i]) continue; seen[i] = 1;
    const x = i % w; if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (h - 1)) st.push(i + w);
  }
  for (let i = 0; i < w * h; i++) out[i] = seen[i] ? 0 : 1;
  return out;
}
export function erode2(b, w, h, it) { return erode(b, w, h, it); }
function erode(b, w, h, it) {
  let cur = b;
  for (let k = 0; k < it; k++) {
    const o = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = cur[i] && cur[i - 1] && cur[i + 1] && cur[i - w] && cur[i + w] ? 1 : 0; }
    cur = o;
  }
  return cur;
}
function thin(b, w, h) { // Zhang-Suen
  const m = b.slice(); let changed = true;
  const P = (i) => [m[i - w], m[i - w + 1], m[i + 1], m[i + w + 1], m[i + w], m[i + w - 1], m[i - 1], m[i - w - 1]];
  while (changed) {
    changed = false;
    for (let pass = 0; pass < 2; pass++) {
      const del = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x; if (!m[i]) continue;
        const p = P(i), B = p.reduce((a, c) => a + c, 0); if (B < 2 || B > 6) continue;
        let A = 0; for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++;
        if (A !== 1) continue;
        if (pass === 0 ? (p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) : (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
        del.push(i);
      }
      del.forEach(i => (m[i] = 0)); if (del.length) changed = true;
    }
  }
  return m;
}
function longestPath(sk, w, h) {
  const nb = i => [i - w - 1, i - w, i - w + 1, i - 1, i + 1, i + w - 1, i + w, i + w + 1].filter(j => sk[j]);
  let any = -1; for (let i = 0; i < w * h; i++) if (sk[i]) { any = i; break; }
  if (any < 0) return [];
  const bfs = s => { const prev = new Map([[s, -1]]), q = [s]; let last = s; while (q.length) { const i = q.shift(); last = i; for (const j of nb(i)) if (!prev.has(j)) { prev.set(j, i); q.push(j); } } return { last, prev }; };
  const a = bfs(any).last, r = bfs(a);
  const path = []; for (let i = r.last; i !== -1; i = r.prev.get(i)) path.push([i % w, (i / w) | 0]);
  return path;
}
function dpIdx(P, a, b, eps) {
  let im = -1, dm = 0;
  for (let i = a + 1; i < b; i++) { const d = segDist(P[i], P[a], P[b]); if (d > dm) { dm = d; im = i; } }
  if (dm <= eps || im < 0) return [a, b];
  return [...dpIdx(P, a, im, eps).slice(0, -1), ...dpIdx(P, im, b, eps)];
}
function lineX2(a1, a2, b1, b2) {
  const d1 = [a2[0] - a1[0], a2[1] - a1[1]], d2 = [b2[0] - b1[0], b2[1] - b1[1]];
  const den = d1[0] * d2[1] - d1[1] * d2[0]; if (Math.abs(den) < 1e-9) return a2;
  const s = ((b1[0] - a1[0]) * d2[1] - (b1[1] - a1[1]) * d2[0]) / den; return [a1[0] + d1[0] * s, a1[1] + d1[1] * s];
}
function finishProfile(path, tReal, comp, diag, doubleLine, tPx = tReal, extK = 0.5) {
  // tramos rectos: DP sobre índices, luego recta ajustada (PCA) a la parte central de cada tramo
  const idx = dpIdx(path, 0, path.length - 1, Math.max(tPx * 0.35, diag * 0.012));
  let runs = [];
  for (let k = 0; k < idx.length - 1; k++) runs.push([idx[k], idx[k + 1]]);
  const dirOf = ([a, b]) => Math.atan2(path[b][1] - path[a][1], path[b][0] - path[a][0]);
  const plen = ([a, b]) => Math.hypot(path[b][0] - path[a][0], path[b][1] - path[a][1]);
  const minSeg = Math.max(tPx * 2, diag * 0.03);
  // quitar tramos cortos (radios) y unir tramos casi colineales
  runs = runs.filter((r, i) => plen(r) >= minSeg || i === 0 || i === runs.length - 1);
  const merged = [];
  for (const r of runs) {
    const last = merged.at(-1);
    if (last) { let dd = Math.abs(dirOf(last) - dirOf(r)); if (dd > Math.PI) dd = 2 * Math.PI - dd; if (dd < 12 * D2R) { last[1] = r[1]; continue; } }
    merged.push([...r]);
  }
  const lines = merged.map(([a, b]) => {
    const m = Math.round((b - a) * 0.18), A = a + m, B = Math.max(A + 2, b - m);
    let cx = 0, cy = 0, N = 0; for (let i = A; i <= B; i++) { cx += path[i][0]; cy += path[i][1]; N++; }
    cx /= N; cy /= N; let sxx = 0, sxy = 0, syy = 0;
    for (let i = A; i <= B; i++) { const dx = path[i][0] - cx, dy = path[i][1] - cy; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); let d = [Math.cos(th), Math.sin(th)];
    const ref = [path[b][0] - path[a][0], path[b][1] - path[a][1]]; if (d[0] * ref[0] + d[1] * ref[1] < 0) d = [-d[0], -d[1]];
    return { c: [cx, cy], d };
  });
  const proj = (p, L) => { const s = (p[0] - L.c[0]) * L.d[0] + (p[1] - L.c[1]) * L.d[1]; return [L.c[0] + L.d[0] * s, L.c[1] + L.d[1] * s]; };
  const pts = [proj(path[merged[0][0]], lines[0])];
  for (let k = 0; k < lines.length - 1; k++) pts.push(lineX2(lines[k].c, [lines[k].c[0] + lines[k].d[0], lines[k].c[1] + lines[k].d[1]], lines[k + 1].c, [lines[k + 1].c[0] + lines[k + 1].d[0], lines[k + 1].c[1] + lines[k + 1].d[1]]));
  pts.push(proj(path[merged.at(-1)[1]], lines.at(-1)));
  // extender extremos: el esqueleto se acorta media chapa en las puntas
  const ext = (a, b) => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + (a[0] - b[0]) / d * tPx * extK, a[1] + (a[1] - b[1]) / d * tPx * extK]; };
  if (doubleLine) { pts[0] = ext(pts[0], pts[1]); pts[pts.length - 1] = ext(pts.at(-1), pts.at(-2)); }
  // ordenar de izquierda a derecha
  if (pts[0][0] > pts.at(-1)[0]) pts.reverse();
  if (pts[0][0] > pts.at(-1)[0]) pts.reverse();
  return { kind: 'profile', pts, tPx: tReal, box: comp, skeleton: path, strip: extK > 0.5 };
}
// Analiza la imagen: decide si es un contorno plano o un perfil, y devuelve su geometría en píxeles
export function detectShape(img, force = null) {
  const { w, h } = img, g = toGray(img);
  const win = Math.max(15, (Math.min(w, h) / 25) | 1);
  let cand = adaptiveThreshold(g, w, h, win, 10);
  let candAll = cand.slice(), paperT = 200;
  // separar tinta negra (pieza) de gris (cotas y textos) si hay dos tonos
  const vals = []; for (let i = 0; i < w * h; i++) if (cand[i]) vals.push(g[i]);
  if (vals.length > 50) {
    const o = otsu(vals);
    if (o.m1 - o.m0 > 45) { const c2 = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) c2[i] = cand[i] && g[i] <= o.thr ? 1 : 0; cand = c2; }
  }
  { // trabajar solo sobre el papel: zonas claras (descarta fondo, mesa, dedos)
    const r = Math.max(8, (Math.min(w, h) / 30) | 0), I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const sample = []; for (let i = 0; i < w * h; i += 7) sample.push(g[i]);
    const T = otsu(sample).thr; paperT = T; if (typeof process !== "undefined" && process.env.DBG) console.log("T", T);
    const c2 = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!candAll[i]) continue;
      const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
      const mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      if (mean > T * 0.9) c2[i] = 1;
    }
    for (let i = 0; i < w * h; i++) { const p = c2[i]; c2[i] = p && cand[i] ? 1 : 0; candAll[i] = p; }
    cand = c2;
  }
  if (force !== 'plate') { // pieza dibujada con doble línea: cerrar la franja y borrar líneas finas (cotas)
    const found = [];
    const combos = []; for (const r of [2, 3, 4, 5, 6]) for (const ro of [r - 1, r, r + 1]) if (ro >= 2) combos.push([r, ro]);
    const closed = {};
    for (const [r, ro] of combos) {
      const cl = closed[r] || (closed[r] = erode(dilate(candAll, w, h, r), w, h, r));
      const op0 = dilate(erode(cl, w, h, ro), w, h, ro), op = dilate(op0, w, h, ro + 1); // reconectar tramos cortados en los plegados
      const all = [], c0 = mainComponent(op, w, h, all); if (!c0) continue;
      const lab = c0.lab, cxm = w / 2, cym = h / 2;
      if (typeof process !== 'undefined' && process.env.DBG2) console.log(r, ro, all.filter(k => k.x0 < 300 && k.x1 > 350 && k.y0 < 700 && k.y1 > 700).map(k => [k.x0, k.y0, k.x1, k.y1, k.cnt].join(',')).join(' | '));
      const cands = all.filter(k => { const bw = k.x1 - k.x0 + 1, bh = k.y1 - k.y0 + 1; return Math.hypot(bw, bh) >= 0.12 * Math.min(w, h) && Math.min(bw, bh) > 4 * k.cnt / (bw + bh) && k.cnt / (bw * bh) < 0.35 && k.y0 > 0.04 * h && k.y1 < 0.96 * h && k.x0 > 0.02 * w && k.x1 < 0.98 * w; });
      if (typeof process !== 'undefined' && process.env.DBG) console.log('r', r, 'comps', all.length, 'cands', cands.length, all.slice(0,6).map(k=>[k.x0,k.y0,k.x1,k.y1,k.cnt].join(',')).join(' | '));
      if (!cands.length) continue;
      const score = k => Math.hypot(k.x1 - k.x0, k.y1 - k.y0) * (1 - 0.8 * Math.hypot((k.x0 + k.x1) / 2 - cxm, (k.y0 + k.y1) / 2 - cym) / Math.hypot(cxm, cym));
      const c = { ...cands.sort((p, q) => score(q) - score(p))[0], lab };
      if (typeof process !== 'undefined' && process.env.DBG) console.log('r', r, c.x0, c.y0, c.x1, c.y1, c.cnt);
      const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
      const m2 = new Uint8Array(w * h); let area = 0, a0 = 0; for (let i = 0; i < w * h; i++) if (c.lab[i] === c.id && op[i]) { m2[i] = 1; area++; if (op0[i]) a0++; }
      if (area / (bw * bh) > 0.35) continue;
      { const fh = fillHoles(m2, w, h); let fa = 0; for (let i = 0; i < w * h; i++) fa += fh[i]; if (fa > 2 * area) continue; } // contorno cerrado = chapa plana
      let path = longestPath(thin(m2, w, h), w, h); if (path.length < 20) continue;
      { // recortar puntas que siguen por líneas de cota (más claras que la pieza)
        const dk = path.map(([x, y]) => { let m = 255; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) m = Math.min(m, g[yy * w + xx]); } return m; });
        const sorted = dk.slice().sort((p, q) => p - q), med = sorted[(sorted.length * 0.4) | 0], lim = med + 0.25 * (paperT - med);
        const run = 6; let a = 0, b = path.length - 1;
        const light = (i0, dir) => { let k = 0; for (let i = i0; i >= 0 && i < path.length && k < run; i += dir) if (dk[i] > lim) k++; else return false; return true; };
        while (a < b && light(a, 1)) a++;
        while (b > a && light(b, -1)) b--;
        path = path.slice(a, b + 1); if (path.length < 20) continue;
      }
      { const e0 = path[0], e1 = path.at(-1); if (Math.hypot(e0[0] - e1[0], e0[1] - e1[1]) < 0.15 * Math.hypot(bw, bh)) continue; } // extremos juntos = contorno cerrado (chapa plana)
      found.push({ path, t: a0 / path.length, c, d: Math.hypot(bw, bh), ro });
    }
    if (found.length) { const dm = Math.max(...found.map(x => x.d)); const f = found.filter(x => x.d >= 0.7 * dm).sort((p, q) => q.ro - p.ro || q.d - p.d)[0]; return finishProfile(f.path, f.t, f.c, f.d, true, f.t, 1.1); }
  }
  const bin = dilate(cand, w, h, Math.max(1, Math.round(Math.min(w, h) / 400)));
  const comp = mainComponent(bin, w, h);
  if (!comp) return null;
  const mask = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) mask[i] = comp.lab[i] === comp.id ? 1 : 0;
  const filled = fillHoles(mask, w, h);
  let area = 0; for (let i = 0; i < w * h; i++) area += filled[i];
  const bw = comp.x1 - comp.x0 + 1, bh = comp.y1 - comp.y0 + 1;
  // espesor medio ≈ área / mitad del perímetro (contorno exterior)
  const ring = traceOuter(comp.lab, comp.id, w, h, comp.start);
  const tPx = (2 * area) / Math.max(ring.length, 1);
  const fillRatio = area / (bw * bh);
  const isProfile = force ? force === 'profile' : fillRatio < 0.35 && tPx / Math.max(bw, bh) < 0.08;
  if (!isProfile) { const o = detectOutline(img); return o ? { kind: 'plate', ...o } : null; }
  // limpiar líneas finas pegadas (eje, líneas de cota) con una apertura
  let solid = filled, r = Math.max(1, Math.round(tPx * 0.3));
  const doubleLine = tPx > 7;
  if (doubleLine) { solid = dilate(erode(filled, w, h, r), w, h, r); }
  const comp2 = mainComponent(solid, w, h) || comp;
  const m2 = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) m2[i] = (comp2.lab || comp.lab)[i] === comp2.id && solid[i] ? 1 : 0;
  const sk = thin(m2, w, h);
  const path = longestPath(sk, w, h);
  if (path.length < 10) return null;
  const diag = Math.hypot(bw, bh);
  // espesor real: ancho del relleno menos el grosor del trazo
  let mArea = 0, fArea = 0; for (let i = 0; i < w * h; i++) { if (m2[i]) { fArea++; if (mask[i]) mArea++; } }
  const tReal = doubleLine ? Math.max(1, fArea / path.length - mArea / (2 * path.length)) : null;
  return finishProfile(path, tReal, comp, diag, doubleLine, tPx);

}
// Convierte la línea media detectada a tramos con cotas, usando los números leídos
export function profileFromDetection(det, words, cfg) {
  const P = det.pts.map(p => [p[0], -p[1]]); // y hacia arriba
  const n = P.length - 1;
  const dirs = [], lens = [];
  for (let i = 0; i < n; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1]; lens.push(Math.hypot(dx, dy)); dirs.push(snapAngle(Math.atan2(dy, dx) / D2R, 15, 10)); }
  const turns = dirs.map((d, i) => { if (i === n - 1) return 0; let tt = dirs[i + 1] - d; while (tt > 180) tt -= 360; while (tt < -180) tt += 360; return +tt.toFixed(1); });
  const nums = words.filter(w => !w.isR).map(w => w.value);
  const rw = words.find(w => w.isR);
  const xs = det.pts.map(p => p[0]), ys = det.pts.map(p => p[1]);
  const tPxv = det.tPx || 0;
  const pad = det.strip ? 0 : tPxv, bw = Math.max(...xs) - Math.min(...xs) + pad, bh = Math.max(...ys) - Math.min(...ys) + pad;
  // probar escalas: cada número contra ancho y alto totales; gana la que explica más números
  const tan2 = th => Math.tan(Math.min(Math.abs(th), 90) * D2R / 2);
  const geomFor = (s, t) => {
    const cl = lens.map(l => l * s);
    const out = cl.map((c, i) => c + (i > 0 ? (t / 2) * tan2(turns[i - 1]) : 0) + (i < n - 1 ? (t / 2) * tan2(turns[i]) : 0));
    const inn = out.map((o, i) => o - (i > 0 && turns[i - 1] ? t * tan2(turns[i - 1]) : 0) - (i < n - 1 && turns[i] ? t * tan2(turns[i]) : 0));
    return { out, inn, W: bw * s, H: bh * s };
  };
  let best = null;
  for (const v of nums) for (const ref of [bw, bh]) {
    const s = v / ref; if (!(s > 0)) continue;
    const t = tPxv ? tPxv * s : cfg.t;
    const g = geomFor(s, t), targets = [...g.out, ...g.inn, g.W, g.H, t];
    const score = nums.filter(x => targets.some(q => Math.abs(q - x) <= Math.max(0.35, 0.04 * x))).length + (v === Math.max(...nums) ? 1.5 : 0); // la cota mayor suele ser el total
    if (!best || score > best.score || (score === best.score && v > best.v)) best = { s, score, v };
  }
  const s = best ? best.s : 1;
  let t = tPxv ? tPxv * s : cfg.t;
  const tNum = nums.filter(x => x > 0.3 && x < 12).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
  if (tPxv && tNum && Math.abs(tNum - t) < Math.max(0.5, 0.35 * t)) t = tNum;
  const g = geomFor(s, t);
  const tanT = j => (j >= 0 && j < n - 1 && turns[j] ? t * tan2(turns[j]) : 0);
  const Wt = g.W, Ht = g.H;
  const segs = g.out.map((o, i) => {
    // números ubicados a lo largo de este tramo (la cota se escribe en el medio de su línea de cota)
    const a = det.pts[i], b = det.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const elig = words.filter(wd => !wd.isR && wd.x0 != null).filter(wd => {
      const c = [(wd.x0 + wd.x1) / 2 - a[0], (wd.y0 + wd.y1) / 2 - a[1]];
      const sp = c[0] * u[0] + c[1] * u[1], pd = Math.abs(c[0] * u[1] - c[1] * u[0]);
      return sp > -0.2 * L && sp < 1.2 * L && pd < 0.75 * Math.max(bw, bh) && !(Math.abs(wd.value - Wt) < 0.05 * Wt) ;
    }).map(wd => wd.value);
    const pool = words.some(wd => wd.x0 != null) ? elig : nums;
    const variants = [o, o - tanT(i - 1), o - tanT(i), g.inn[i]];
    let best = null;
    for (const x of pool) for (const q of variants) {
      const e = Math.abs(q - x);
      if (e <= Math.max(0.4, 0.06 * x) && (!best || e / x < best.r)) best = { r: e / x, len: +(o + (x - q)).toFixed(2), x };
    }
    return best ? { len: best.len, turn: turns[i], read: true, from: best.x } : { len: +o.toFixed(1), turn: turns[i], read: false };
  });
  // simetría: un tramo sin cota copia al espejo si miden parecido
  segs.forEach((sg, i) => {
    const m = n - 1 - i; if (sg.read || m === i || !segs[m].read) return;
    if (Math.abs(g.out[i] - g.out[m]) < 0.08 * Math.max(g.out[i], g.out[m])) { sg.len = segs[m].len; sg.read = true; sg.from = segs[m].from; sg.mirror = true; }
  });
  return { segs, t: +t.toFixed(2), ri: rw ? rw.value : null, scale: s, matched: best ? best.score : 0 };
}

// Agrupa caracteres sueltos en "palabras" (cotas) para leerlas una por una
export function textClusters(bin, w, h) {
  const lab = new Int32Array(w * h), boxes = [];
  let id = 0;
  for (let s = 0; s < w * h; s++) {
    if (!bin[s] || lab[s]) continue;
    id++; const st = [s]; lab[s] = id; let x0 = w, y0 = h, x1 = 0, y1 = 0, cnt = 0;
    while (st.length) {
      const i = st.pop(), x = i % w, y = (i / w) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < w * h && bin[j] && !lab[j] && Math.abs((j % w) - x) <= 1) { lab[j] = id; st.push(j); }
    }
    boxes.push({ x0, y0, x1, y1, cnt });
  }
  const M = Math.max(w, h), lo = 0.006 * M, hi = 0.05 * M;
  const ch = boxes.filter(b => { const s = Math.max(b.x1 - b.x0, b.y1 - b.y0) + 1, d = b.cnt / ((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1)); return s >= lo && s <= hi && d > 0.12; });
  if (!ch.length) return [];
  const sz = ch.map(b => Math.max(b.x1 - b.x0, b.y1 - b.y0)).sort((a, b) => a - b)[(ch.length / 2) | 0];
  const par = ch.map((_, i) => i), f = i => (par[i] === i ? i : (par[i] = f(par[i])));
  const gap = 0.55 * sz;
  for (let i = 0; i < ch.length; i++) for (let j = i + 1; j < ch.length; j++) {
    const a = ch[i], b = ch[j];
    const dx = Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1)), dy = Math.max(0, Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1));
    const ovx = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), ovy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    if ((dx <= gap && ovy > -0.2 * sz) || (dy <= gap && ovx > -0.2 * sz)) par[f(i)] = f(j);
  }
  const groups = new Map();
  ch.forEach((b, i) => { const r = f(i); const g = groups.get(r) || { x0: w, y0: h, x1: 0, y1: 0, n: 0 }; g.x0 = Math.min(g.x0, b.x0); g.y0 = Math.min(g.y0, b.y0); g.x1 = Math.max(g.x1, b.x1); g.y1 = Math.max(g.y1, b.y1); g.n++; groups.set(r, g); });
  return [...groups.values()].filter(g => g.n <= 8 && (g.x1 - g.x0) < 12 * sz && (g.y1 - g.y0) < 12 * sz).map(g => ({ ...g, sz }));
}

// Agujeros: coordenadas en el desarrollo, medidas desde la esquina inferior izquierda
export function placeHoles(part, holes) {
  const b = part.bbox;
  part.holes = (holes || []).filter(h => h && h.d > 0).map(h => ({ x: b.x0 + (+h.x || 0), y: b.y0 + (+h.y || 0), d: +h.d }));
  const warn = [];
  part.holes.forEach((h, k) => {
    if (h.x - h.d / 2 < b.x0 || h.x + h.d / 2 > b.x1 || h.y - h.d / 2 < b.y0 || h.y + h.d / 2 > b.y1) warn.push(`Agujero ${k + 1}: queda fuera de la chapa.`);
    for (const bl of part.bends) {
      const dx = bl.p2[0] - bl.p1[0], dy = bl.p2[1] - bl.p1[1], L = Math.hypot(dx, dy) || 1;
      const dist = Math.abs((h.x - bl.p1[0]) * dy - (h.y - bl.p1[1]) * dx) / L;
      if (dist < h.d / 2 + (bl.BA || 0) / 2 + part.t) { warn.push(`Agujero ${k + 1}: está muy cerca de una línea de plegado (se va a deformar).`); break; }
    }
    if (h.d < part.t) warn.push(`Agujero ${k + 1}: Ø${h.d} es menor que el espesor; el láser puede no cortarlo limpio.`);
  });
  part.warn.push(...warn);
  return part;
}

// Caja / bandeja a partir de dos secciones (X e Y): la base es el tramo indicado de cada una
export function boxFromSections(doc) {
  const take = (sec, side) => { // side: -1 = tramos antes de la base (izquierda/abajo), 1 = después
    const s = sec.segs, b = Math.max(0, Math.min(s.length - 1, sec.base ?? 0)), out = [];
    if (side > 0) for (let k = b + 1; k < s.length; k++) out.push({ h: s[k].len, ang: Math.abs(s[k - 1].turn), dir: Math.sign(s[k - 1].turn) || 1 });
    else for (let k = b - 1; k >= 0; k--) out.push({ h: s[k].len, ang: Math.abs(s[k].turn), dir: Math.sign(s[k].turn) || 1 });
    return out.filter(x => x.ang > 0);
  };
  const X = doc.prof, Yp = doc.prof2;
  const W = X.segs[X.base ?? 0].len, L = Yp.segs[Yp.base ?? 0].len;
  const sides = [take(Yp, -1), take(X, 1), take(Yp, 1), take(X, -1)]; // abajo, derecha, arriba, izquierda
  const flanges = {};
  sides.forEach((c, i) => { if (c.length) flanges[i] = { on: true, h: c[0].h, ang: c[0].ang, dir: c[0].dir, insL: 0, insR: 0, extra: c.slice(1) }; });
  return { ...doc, edges: rectEdges(W, L), flanges };
}
