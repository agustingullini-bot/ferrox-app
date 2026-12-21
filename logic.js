// Ferrox Hornero — pure business logic (no DOM). Testable with node.
(function (root) {
  const round2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const num = v => {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const s = String(v ?? '').trim().replace(/\s/g, '');
    if (!s) return 0;
    // Accept "1.234,56" (AR) and "1234.56"
    const norm = /,\d{1,2}$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    const n = parseFloat(norm);
    return isFinite(n) ? n : 0;
  };

  // Same math as the current cotizador: IVA over (subtotal - descuento)
  // Gasto de viaje de la cotización (q.viaje = { monto, modo: 'item' | 'prorrateo' | 'no', km, iv, ... }).
  // 'item': línea aparte "Gasto de viaje ida y vuelta (N km)". 'prorrateo': se reparte en los precios
  // unitarios en proporción a lo que pesa cada ítem. Los precios cargados quedan intactos: se ajustan al mostrar.
  function viajeLabel(v) {
    return 'Gasto de viaje ' + (v && v.iv === false ? 'solo ida' : 'ida y vuelta') + (v && num(v.km) ? ' (' + Math.round(num(v.km)) + ' km)' : '');
  }
  function quoteView(q) {
    const items = (q && q.items) || [], v = q && q.viaje, monto = v ? round2(num(v.monto)) : 0;
    const base = items.reduce((a, it) => a + num(it.cantidad) * num(it.precio), 0);
    if (!v || monto <= 0 || v.modo === 'no') return { items, extra: null, factor: 1, viaje: 0 };
    if (v.modo === 'prorrateo' && base > 0) {
      const f = 1 + monto / base;
      return { items: items.map(it => Object.assign({}, it, { precio: round2(num(it.precio) * f), precioBase: num(it.precio) })), extra: null, factor: f, viaje: monto };
    }
    return { items, extra: { desc: viajeLabel(v), unidad: 'viaje', cantidad: 1, precio: monto, viaje: true }, factor: 1, viaje: monto };
  }
  function quoteTotals(q, ivaPct) {
    const vw = quoteView(q), items = vw.extra ? vw.items.concat(vw.extra) : vw.items;
    const subtotal = round2(items.reduce((a, it) => a + num(it.cantidad) * num(it.precio), 0));
    const descuento = round2(num(q && q.descuento));
    const base = round2(subtotal - descuento);
    const conIva = !(q && q.conIva === false);
    const iva = conIva ? round2(base * num(ivaPct ?? 21) / 100) : 0;
    return { subtotal, descuento, base, iva, conIva, total: round2(base + iva) };
  }

  function money(n, moneda) {
    const s = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(round2(n));
    return (moneda === 'USD' ? 'US$ ' : '$ ') + s;
  }

  const cotLabel = n => 'COT-' + String(n);
  const remLabel = n => String(n).padStart(4, '0');

  // Username -> pseudo e-mail used by Firebase Auth (no mail is ever sent)
  function userToEmail(user, domain) {
    const u = String(user || '').trim().toLowerCase();
    if (!u) return '';
    return u.includes('@') ? u : u + '@' + (domain || 'ferrox.app');
  }
  // Rol fijo por mail: los 3 socios; admin@ arranca como admin (los demás vienen de la colección roles)
  const SOCIOS = ['agustin', 'maximiliano', 'simon', 'usuario2', 'usuario3'];
  function rolBase(email) { const u = String(email || '').toLowerCase().split('@'); if (u[1] === 'ferrox.app' || u[1] === 'demo') { if (SOCIOS.includes(u[0]) && (u[1] === 'demo' || !/^usuario/.test(u[0]))) return 'socio'; if (u[0] === 'admin') return 'admin'; } return ''; }
  function displayName(email) {
    const u = String(email || '').split('@')[0] || '';
    return u ? u.charAt(0).toUpperCase() + u.slice(1) : '';
  }

  function cleanFileName(s) {
    return String(s || '').replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_');
  }

  // ---- Stock ----
  // Cantidades vinculadas a productos de stock en un remito (anulado = no descuenta nada)
  function linkedQty(r) {
    const m = {};
    if (!r || r.deleted) return m;
    (r.items || []).forEach(it => { if (it.productoId) m[it.productoId] = round2((m[it.productoId] || 0) + num(it.qty)); });
    return m;
  }
  // Cuánto sumar al stock de cada producto al pasar de "antes" a "despues" (null = no existe)
  function stockDeltas(antes, despues) {
    const a = linkedQty(antes), d = linkedQty(despues), out = {};
    new Set([...Object.keys(a), ...Object.keys(d)]).forEach(pid => { const x = round2((a[pid] || 0) - (d[pid] || 0)); if (x) out[pid] = x; });
    return out;
  }
  // Margen sobre costo (igual que la planilla): (venta - costo) / costo
  function margin(costo, precio) { costo = num(costo); precio = num(precio); return costo > 0 && precio > 0 ? round2((precio - costo) / costo * 100) : null; }
  // Costo que usa la lista de precios según lo que elija cada producto (costoRef):
  //  'ult' (por defecto) = precio unitario de la última compra · 'prom' = promedio ponderado · id de una compra o 'manual' = fijo, no cambia solo
  // Si el producto tiene margen cargado, el precio de venta se recalcula cuando cambia el costo.
  function costFields(p, m, sign, o) {
    const ref = (p && p.costoRef) || 'ult'; let costo = num(p && p.costo);
    if (ref === 'prom') costo = num(o.comprasCant) > 0 ? avgCost(o) : costo;
    else if (ref === 'ult' && m && m.tipo === 'compra' && sign > 0 && m.precioUnit != null && m.precioUnit !== '') costo = num(m.precioUnit);
    const r = { costo };
    if (num(p && p.margen) > 0 && costo > 0 && costo !== num(p && p.costo)) { r.precio = priceFor(costo, p.margen); r.precioFecha = new Date().toLocaleDateString('es-AR'); }
    return r;
  }
  const priceFor = (costo, margen) => round2(num(costo) * (1 + num(margen) / 100));
  // Costo promedio ponderado: total gastado en compras / unidades compradas
  const avgCost = p => num(p && p.comprasCant) > 0 ? Math.round(num(p.comprasTotal) / num(p.comprasCant) * 10000) / 10000 : num(p && p.costo);
  // "02/07/2026", "08/08/2026 (sábado noche)", Date o número de serie de Excel -> "2026-07-02"
  function isoFrom(v) {
    if (v instanceof Date && !isNaN(v)) return v.toISOString().slice(0, 10);
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
    const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(v || ''));
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) ? String(v).slice(0, 10) : '');
  }
  // Lee la planilla "Ferrox_Control_Stock": sheets = { Stock: [[...]], 'Lista de Precios': [[...]], Compras: [[...]], Ventas: [[...]] } (filas crudas)
  function parseStockBook(sheets) {
    const S = sheets || {}, txt = v => String(v ?? '').trim(), isNum = v => v !== '' && v != null && !isNaN(Number(v));
    const hdr = (rows, first) => { const i = (rows || []).findIndex(r => txt(r[0]).toLowerCase().startsWith(first) || txt(r[1]).toLowerCase().startsWith(first)); return i < 0 ? 0 : i + 1; };
    const compras = (S.Compras || []).slice(hdr(S.Compras, 'fecha')).filter(r => txt(r[1]) && isNum(r[2])).map(r => ({
      fecha: isoFrom(r[0]), fechaTxt: txt(r[0]), nombre: txt(r[1]), cantidad: num(r[2]), precioUnit: isNum(r[3]) ? Number(r[3]) : 0, proveedor: txt(r[5]), factura: txt(r[6]), nota: txt(r[7]) }));
    const ventas = (S.Ventas || []).slice(hdr(S.Ventas, 'fecha')).filter(r => txt(r[1]) && isNum(r[2])).map(r => ({
      fecha: isoFrom(r[0]), fechaTxt: txt(r[0]), nombre: txt(r[1]), cantidad: num(r[2]), precioUnit: isNum(r[3]) ? Number(r[3]) : null, cliente: txt(r[5]), nota: txt(r[6]) }));
    const precios = {};
    (S['Lista de Precios'] || []).forEach(r => { if (txt(r[0]) && isNum(r[3])) precios[txt(r[0])] = { equiv: txt(r[1]).startsWith('—') ? '' : txt(r[1]), precio: Number(r[3]), precioFecha: txt(r[4]) }; });
    const names = [];
    (S.Stock || []).slice(hdr(S.Stock, 'producto')).forEach(r => { const n = txt(r[0]); if (n && n.toUpperCase() !== 'TOTAL' && !names.includes(n)) names.push(n); });
    [...compras, ...ventas].forEach(m => { if (!names.includes(m.nombre)) names.push(m.nombre); });
    const productos = names.map(nombre => {
      const c = compras.filter(m => m.nombre === nombre), v = ventas.filter(m => m.nombre === nombre);
      const comprasCant = round2(c.reduce((a, m) => a + m.cantidad, 0)), comprasTotal = round2(c.reduce((a, m) => a + m.cantidad * m.precioUnit, 0));
      const ventasCant = round2(v.reduce((a, m) => a + m.cantidad, 0)), lp = precios[nombre] || {};
      const p = { nombre, equiv: lp.equiv || '', unidad: 'unidades', moneda: 'USD', precio: lp.precio || 0, precioFecha: lp.precioFecha || '', comprasCant, comprasTotal, ventasCant, ajustesCant: 0, stock: round2(comprasCant - ventasCant), stockMin: 0, notas: '' };
      p.costo = avgCost(p); return p;
    });
    return { productos, compras, ventas };
  }
  // Costo de los ítems que vienen del stock en una cotización
  function quoteCost(q) {
    const its = ((q && q.items) || []).filter(it => it.productoId);
    if (!its.length) return null;
    const costo = round2(its.reduce((a, it) => a + num(it.costo) * num(it.cantidad), 0));
    const venta = round2(its.reduce((a, it) => a + num(it.precio) * num(it.cantidad), 0));
    return { costo, venta, ganancia: round2(venta - costo), margen: margin(costo, venta), n: its.length };
  }
  function validateProduct(p) {
    const e = [];
    if (!String(p && p.nombre || '').trim()) e.push('Falta el nombre del producto');
    if (num(p.costo) < 0 || num(p.precio) < 0) e.push('Costo y precio no pueden ser negativos');
    return e;
  }
  const prodLabel = n => 'P-' + String(n).padStart(3, '0');
  // Faltantes antes de sacar un remito: [{nombre, hay, sale}]
  function shortages(remito, prevRemito, productos) {
    const deltas = stockDeltas(prevRemito, remito), out = [];
    Object.entries(deltas).forEach(([pid, dlt]) => {
      const p = (productos || []).find(x => x.id === pid); if (!p || dlt >= 0) return;
      const queda = round2(num(p.stock) + dlt);
      if (queda < 0) out.push({ nombre: p.nombre, hay: num(p.stock), sale: -dlt, unidad: p.unidad || '' });
    });
    return out;
  }

  // ---- Seguimiento de producción ----
  const STAGES = [['diseno', 'Diseño'], ['corte', 'Corte'], ['plegado', 'Plegado'], ['soldadura', 'Soldadura'], ['pintura', 'Pintura'], ['armado', 'Armado'], ['entrega', 'Entregado / transporte']];
  const OPTIONAL_STAGES = STAGES.map(s => s[0]); // todas las etapas se tildan según el trabajo
  const stageLabel = k => (STAGES.find(s => s[0] === k) || [k, k])[1];
  // Trabajo nuevo desde una cotización; on = { plegado: true, ... } para las etapas opcionales
  function newJob(q, on, extra) {
    q = q || {}; on = on || {};
    const etapas = {};
    STAGES.forEach(([k]) => { etapas[k] = { on: k in on ? !!on[k] : ['diseno', 'corte', 'entrega'].includes(k), done: false }; });
    const first = ((q.items || []).find(it => String(it.desc || '').trim()) || {}).desc || '';
    return Object.assign({ cotId: q.id || '', cotNumero: q.numero || null, cliente: (q.cliente && q.cliente.razon) || '', titulo: String(first).slice(0, 120),
      entrega: 'Retira', nota: '', etapas, deleted: false }, q.items ? { piezas: quotePieces(q) } : {}, extra || {});
  }
  function jobProgress(j) {
    const et = (j && j.etapas) || {};
    const act = STAGES.filter(([k]) => et[k] && et[k].on);
    const done = act.filter(([k]) => et[k].done).length;
    const nx = act.find(([k]) => !et[k].done);
    const now = Date.now(), cur = act.filter(([k]) => ['curso', 'late'].includes(stageState(et[k], now)));
    return { total: act.length, done, pct: act.length ? Math.round(done / act.length * 100) : 0, finished: act.length > 0 && done === act.length,
      next: nx ? { key: nx[0], label: nx[1] } : null, curso: cur.map(([k, l]) => ({ key: k, label: l, late: stageState(et[k], now) === 'late' })) };
  }

  // ---- Etapas con avance parcial: pendiente → en curso (inicio + horas estimadas) → terminada ----
  const stageEnd = e => e && e.start && num(e.estH) > 0 ? e.start + num(e.estH) * 3600000 : null;
  function stageState(e, now) {
    if (!e || !e.on) return 'off';
    if (e.done) return 'done';
    if (e.start) { const end = stageEnd(e); return end && (now || Date.now()) > end ? 'late' : 'curso'; }
    return 'pend';
  }
  function fmtDur(ms) {
    const t = Math.max(0, Math.round(ms / 60000)), d = Math.floor(t / 1440), h = Math.floor(t % 1440 / 60), m = t % 60;
    return d ? `${d} d${h ? ' ' + h + ' h' : ''}` : h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
  }
  const stageNotes = e => Object.entries((e && e.notas) || {}).filter(([, n]) => n && n.t).map(([id, n]) => Object.assign({ id }, n)).sort((a, b) => (a.at || 0) - (b.at || 0));
  // ---- Procesos por ítem de la cotización (uso interno, no sale en el PDF) ----
  const PROCS = [['', 'Sin definir'], ['corte', 'Solo corte'], ['corte_plegado', 'Corte + plegado'], ['plegado', 'Solo plegado'], ['otro', 'Otro proceso']];
  // Procesos tildables por ítem (selección múltiple). Los propios ("Otro") se guardan como "x:Nombre".
  const PROC_LIST = {
    producto: [['corte', 'Corte láser'], ['plegado', 'Plegado'], ['soldadura', 'Soldadura'], ['pintura', 'Pintura'], ['agujereado', 'Agujereado / roscado'], ['armado', 'Armado']],
    servicio: [['diagnostico', 'Diagnóstico'], ['reparacion', 'Reparación'], ['instalacion', 'Instalación'], ['mantenimiento', 'Mantenimiento'], ['repuestos', 'Repuestos']]
  };
  const LEGACY_PROC = { corte: ['corte'], corte_plegado: ['corte', 'plegado'], plegado: ['plegado'], otro: ['x:Otro'] };
  function itemProcs(it) {
    if (!it) return [];
    if (Array.isArray(it.procs)) return it.procs.filter(x => typeof x === 'string' && x);
    return LEGACY_PROC[it.proc] ? LEGACY_PROC[it.proc].slice() : [];
  }
  function procLabel(k) {
    if (String(k).startsWith('x:')) return String(k).slice(2);
    const f = PROC_LIST.producto.concat(PROC_LIST.servicio).find(p => p[0] === k); return f ? f[1] : k;
  }
  function quotePieces(q) {
    const r = { corte: 0, corte_plegado: 0, plegado: 0, otro: 0, sin: 0 };
    ((q && q.items) || []).forEach(it => {
      if (!String(it.desc || '').trim() && !num(it.cantidad)) return;
      const ps = itemProcs(it);
      if (it.productoId && !ps.length) return; // reventa de stock: no pasa por el taller
      const c = ps.includes('corte'), pl = ps.includes('plegado');
      const k = c && pl ? 'corte_plegado' : c ? 'corte' : pl ? 'plegado' : ps.length ? 'otro' : 'sin';
      r[k] = round2(r[k] + (num(it.cantidad) || 1));
    });
    return r;
  }
  function piezasText(p) {
    if (!p) return '';
    return [['corte_plegado', 'corte + plegado'], ['corte', 'solo corte'], ['plegado', 'solo plegado'], ['otro', 'otro proceso'], ['sin', 'sin definir']]
      .filter(([k]) => num(p[k]) > 0).map(([k, l]) => `${fmtQty(p[k])} ${l}`).join(' · ');
  }
  function stagesFromQuote(q) {
    const p = quotePieces(q), corte = p.corte + p.corte_plegado, pleg = p.corte_plegado + p.plegado;
    const all = ((q && q.items) || []).reduce((a, it) => a.concat(itemProcs(it)), []), has = k => all.includes(k);
    return { diseno: true, corte: corte > 0 || (pleg === 0 && !all.length), plegado: pleg > 0, soldadura: has('soldadura'), pintura: has('pintura'), armado: has('armado') || has('agujereado'), entrega: true };
  }
  // ---- Stock de chapa: chapas enteras y recortes (polígono en mm, eje Y hacia arriba) ----
  const MATERIALES = ['Hierro DD (decapado)', 'Hierro LAF (laminado en frío)', 'Hierro LAC (laminado en caliente)', 'Galvanizado', 'Inoxidable 304', 'Inoxidable 430', 'Aluminio', 'Otro'];
  const densidad = m => /alum/i.test(m || '') ? 2700 : /inox/i.test(m || '') ? 7900 : 7850;
  const chapaLabel = (tipo, n) => (tipo === 'recorte' ? 'R-' : 'CH-') + String(n).padStart(3, '0');
  function ptsOf(c) { const f = (c && c.pts) || [], o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([num(f[i]), num(f[i + 1])]); return o; }
  const flatPts = p => p.reduce((a, [x, y]) => a.concat([round2(x), round2(y)]), []);
  const rectPts = (w, h) => [[0, 0], [num(w), 0], [num(w), num(h)], [0, num(h)]];
  function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; }
  function polyBox(p) {
    if (!p.length) return { x: 0, y: 0, w: 0, h: 0 };
    const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }
  const normPts = p => { const b = polyBox(p); return p.map(([x, y]) => [round2(x - b.x), round2(y - b.y)]); };
  function segCross(a, b, c, d) {
    const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  }
  function polyError(p) {
    if (p.length < 3) return 'El recorte necesita al menos 3 puntos';
    if (polyArea(p) < 1) return 'El recorte no tiene superficie';
    for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
      if (i === 0 && j === p.length - 1) continue;
      if (segCross(p[i], p[(i + 1) % p.length], p[j], p[(j + 1) % p.length])) return 'Los lados se cruzan: revisá el orden de los puntos';
    }
    return '';
  }
  const chapaShape = c => c && c.tipo === 'entera' ? rectPts(c.largo, c.ancho) : ptsOf(c);
  const chapaKg = c => round2(polyArea(chapaShape(c)) / 1e6 * num(c.espesor) / 1000 * densidad(c.material));
  const chapaM2 = c => round2(polyArea(chapaShape(c)) / 1e6);
  // DXF R12 (el formato que abre cualquier programa de CAD/CAM): un contorno cerrado en mm
  function chapaDxf(c) {
    const p = normPts(chapaShape(c)), f = v => String(round2(v)), L = [];
    const add = (...a) => a.forEach(x => L.push(String(x)));
    add(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC');
    add(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, 1, 0, 'LAYER', 2, 'CONTORNO', 70, 0, 62, 7, 6, 'CONTINUOUS', 0, 'ENDTAB', 0, 'ENDSEC');
    add(0, 'SECTION', 2, 'ENTITIES', 0, 'POLYLINE', 8, 'CONTORNO', 66, 1, 10, '0.0', 20, '0.0', 30, '0.0', 70, 1);
    p.forEach(([x, y]) => add(0, 'VERTEX', 8, 'CONTORNO', 10, f(x), 20, f(y), 30, '0.0'));
    add(0, 'SEQEND', 8, 'CONTORNO', 0, 'ENDSEC', 0, 'EOF');
    return L.join('\r\n') + '\r\n';
  }

  // Build a remito draft from a quote (cliente + ítems)
  function remitoFromQuote(q, today) {
    const c = (q && q.cliente) || {};
    return {
      fecha: today,
      cliente: { razon: c.razon || '', cuit: c.cuit || '', localidad: c.localidad || '', direccion: c.direccion || '' },
      transporte: '',
      cotRef: q && q.numero ? cotLabel(q.numero) : '',
      cotId: q && q.id || '',
      items: quoteView(q).items.filter(it => (it.desc || '').trim() || num(it.cantidad)).map((it, i) => Object.assign({
        item: String(i + 1),
        desc: [it.desc, it.material].filter(x => String(x || '').trim()).join(' — '),
        cant: [fmtQty(it.cantidad), it.unidad].filter(x => String(x || '').trim()).join(' ')
      }, it.productoId ? { productoId: it.productoId, qty: num(it.cantidad), unidad: it.unidad || '', precio: num(it.precio), moneda: (q && q.moneda) || 'ARS' } : {}))
    };
  }
  function fmtQty(v) {
    const n = num(v);
    return Number.isInteger(n) ? String(n) : String(round2(n)).replace('.', ',');
  }

  function validateQuote(q) {
    const e = [];
    if (!q || !String(q.cliente && q.cliente.razon || '').trim()) e.push('Falta Empresa / Razón Social');
    if (!q.items || !q.items.some(it => String(it.desc || '').trim())) e.push('Cargá al menos un servicio con descripción');
    if (q.items && q.items.some(it => num(it.cantidad) < 0 || num(it.precio) < 0)) e.push('Cantidad y precio no pueden ser negativos');
    return e;
  }
  function validateRemito(r) {
    const e = [];
    if (!r || !String(r.cliente && r.cliente.razon || '').trim()) e.push('Falta Empresa / Razón Social');
    if (!r.items || !r.items.some(it => String(it.desc || '').trim())) e.push('Cargá al menos un ítem con descripción');
    return e;
  }

  // dd/mm/yyyy from yyyy-mm-dd without UTC shift
  function fmtDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
  }
  function todayISO(d) {
    d = d || new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function ago(ms, now) {
    const s = Math.max(0, Math.round(((now || Date.now()) - ms) / 1000));
    if (s < 45) return 'recién';
    const m = Math.round(s / 60); if (m < 60) return `hace ${m} min`;
    const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
    const d = Math.round(h / 24); return d === 1 ? 'ayer' : `hace ${d} días`;
  }

  function matches(doc, q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return true;
    const c = doc.cliente || {};
    const hay = [doc.numero, cotLabel(doc.numero), remLabel(doc.numero), c.razon, c.cuit, c.contacto, c.localidad, doc.cotRef,
      ...(doc.items || []).map(i => i.desc)].join(' ').toLowerCase();
    return q.split(/\s+/).every(w => hay.includes(w));
  }

  // ---- Fusión de cambios simultáneos (3 vías) ----
  const META = new Set(['id', 'numero', 'version', 'createdAt', 'createdBy', 'createdByName', 'updatedAt', 'updatedBy', 'updatedByName', '_pending']);
  function flat(d) {
    const out = {};
    Object.keys(d || {}).forEach(k => {
      if (META.has(k)) return;
      const v = d[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.keys(v).forEach(s => { out[k + '.' + s] = JSON.stringify(v[s] ?? ''); });
      else out[k] = JSON.stringify(v ?? '');
    });
    return out;
  }
  // base = lo que yo cargué, mine = lo que estoy editando, theirs = lo que guardó otro
  function merge3(base, mine, theirs) {
    const fb = flat(base), fm = flat(mine), ft = flat(theirs);
    const keys = new Set([...Object.keys(fb), ...Object.keys(fm), ...Object.keys(ft)]);
    const result = JSON.parse(JSON.stringify(theirs));
    const conflicts = [];
    keys.forEach(k => {
      const b = fb[k] ?? '""', m = fm[k] ?? '""', t = ft[k] ?? '""';
      if (m === b || m === t) return;            // no lo toqué, o coincidimos
      if (t !== b) conflicts.push(k);             // los dos cambiamos lo mismo distinto
      const val = JSON.parse(m);
      const [a, s] = k.split('.');
      if (s !== undefined) { result[a] = result[a] || {}; result[a][s] = val; } else result[a] = val;
    });
    return { result, conflicts };
  }
  const FIELD_NAMES = { 'cliente.razon': 'Razón social', 'cliente.cuit': 'CUIT', 'cliente.contacto': 'Contacto', 'cliente.tel': 'Teléfono', 'cliente.email': 'E-mail',
    'cliente.direccion': 'Dirección', 'cliente.localidad': 'Localidad', items: 'Ítems', viaje: 'Gasto de viaje', descuento: 'Descuento', conIva: 'IVA sí/no', moneda: 'Moneda', estado: 'Estado', obs: 'Observaciones',
    'cond.pago': 'Forma de pago', 'cond.sena': 'Seña', 'cond.plazo': 'Plazo', 'cond.lugar': 'Lugar de entrega', 'cond.flete': 'Flete', fecha: 'Fecha', transporte: 'Transporte', deleted: 'Eliminada' };
  const fieldName = k => FIELD_NAMES[k] || k;


  // ===== Calendario, servicios y recordatorios =====
  const CAL_TIPOS = {
    limite: { label: 'Fecha límite de entrega', short: 'Límite', color: '#e5484d' },
    entrega: { label: 'Entrega estimada', short: 'Entrega', color: '#3e9bff' },
    proveedor: { label: 'Pedido de proveedor', short: 'Proveedor', color: '#f5a524' },
    servicio: { label: 'Servicio técnico', short: 'Servicio', color: '#a970ff' },
    otro: { label: 'Otro', short: 'Otro', color: '#8b949e' }
  };
  const srvLabel = n => 'S-' + String(n || 0).padStart(3, '0');
  const REM_OPTS = [['d1', 'El día anterior a las 18:00'], ['d0', 'El mismo día a las 8:00'], ['h1', '1 hora antes (si tiene hora)']];
  // Avisos propios: "D<días>@HH:MM" (ej. D2@07:30 = 2 días antes a las 7:30; D0 = el mismo día) y "H<horas>" (horas antes de la hora del evento; si no tiene hora, desde las 9:00)
  function remOptLabel(o) {
    const f = REM_OPTS.find(x => x[0] === o); if (f) return f[1];
    let m = /^D(\d{1,2})@(\d{2}:\d{2})$/.exec(o || '');
    if (m) return (+m[1] === 0 ? 'El mismo día' : +m[1] === 1 ? 'El día anterior' : m[1] + ' días antes') + ' a las ' + m[2];
    m = /^H(\d{1,3})$/.exec(o || ''); if (m) return m[1] + (m[1] === '1' ? ' hora' : ' horas') + ' antes';
    return o;
  }
  const REM_DEFAULT = { limite: ['d1', 'd0'], entrega: ['d1', 'd0'], proveedor: ['d0'], servicio: ['d1', 'd0', 'h1'], otro: ['d0'] };
  // Fecha local de Argentina (UTC-3, sin horario de verano) → milisegundos
  const arMs = (fecha, hora) => Date.parse(`${fecha}T${hora || '00:00'}:00-03:00`);
  function remTimes(item, opts) {
    if (!item || !item.fecha) return [];
    const out = [], day = arMs(item.fecha, '00:00');
    (opts || []).forEach(o => {
      if (o === 'd1') out.push([o, day - 6 * 3600e3]);            // 18:00 del día anterior
      else if (o === 'd0') out.push([o, day + 8 * 3600e3]);       // 08:00 del día
      else if (o === 'h1' && item.hora) out.push([o, arMs(item.fecha, item.hora) - 3600e3]);
      else {
        let m = /^D(\d{1,2})@(\d{2}):(\d{2})$/.exec(o || '');
        if (m) out.push([o, day - (+m[1]) * 864e5 + (+m[2]) * 3600e3 + (+m[3]) * 60e3]);
        else if ((m = /^H(\d{1,3})$/.exec(o || ''))) out.push([o, arMs(item.fecha, item.hora || '09:00') - (+m[1]) * 3600e3]);
      }
    });
    return out;
  }
  // Junta en una sola lista todo lo que va al calendario
  function calItems(src) {
    const out = [], jobs = src.jobs || [], srvs = src.servicios || [], peds = src.pedidos || [], evs = src.eventos || [];
    jobs.filter(j => !j.deleted).forEach(j => {
      const lab = (j.cotNumero ? cotLabel(j.cotNumero) : 'Trabajo') + (j.cliente ? ' · ' + j.cliente : '');
      const done = jobProgress(j).finished, a = j.entregaAsig || {};
      if (j.fechaLimite) out.push({ key: 'jl_' + j.id, tipo: 'limite', fecha: j.fechaLimite, hora: j.horaLimite || '', titulo: lab, sub: j.titulo || '', asignado: a.uid || '', asignadoName: a.name || '', src: { col: 'seguimiento', id: j.id }, cotId: j.cotId || '', done, at: j.fechasAt || 0, by: j.fechasBy || '' });
      if (j.fechaEntrega) out.push({ key: 'je_' + j.id, tipo: 'entrega', fecha: j.fechaEntrega, hora: j.horaEntrega || '', titulo: lab, sub: j.titulo || '', asignado: a.uid || '', asignadoName: a.name || '', src: { col: 'seguimiento', id: j.id }, cotId: j.cotId || '', done, at: j.fechasAt || 0, by: j.fechasBy || '' });
    });
    srvs.filter(x => !x.deleted && x.fecha).forEach(x => out.push({ key: 'sv_' + x.id, tipo: 'servicio', fecha: x.fecha, hora: x.hora || '', titulo: srvLabel(x.numero) + (x.cliente ? ' · ' + x.cliente : ''), sub: x.titulo || '',
      asignado: x.asignado || '', asignadoName: x.asignadoName || '', src: { col: 'servicios', id: x.id }, cotId: x.cotId || '', done: x.estado === 'hecho' || x.estado === 'cancelado', at: x.createdAt || 0, by: x.createdBy || '' }));
    peds.filter(x => !x.deleted && x.fecha).forEach(x => out.push({ key: 'pd_' + x.id, tipo: 'proveedor', fecha: x.fecha, hora: x.hora || '', titulo: 'Pedido · ' + (x.proveedor || 'proveedor'), sub: (x.items || []).map(i => `${fmtQty(i.cantidad)} ${i.nombre}`).join(', ').slice(0, 120),
      asignado: x.asignado || '', asignadoName: x.asignadoName || '', src: { col: 'pedidos', id: x.id }, cotId: '', done: x.estado === 'recibido' || x.estado === 'cancelado', at: x.createdAt || 0, by: x.createdBy || '' }));
    evs.filter(x => !x.deleted && x.fecha).forEach(x => out.push({ key: 'ev_' + x.id, tipo: CAL_TIPOS[x.tipo] ? x.tipo : 'otro', fecha: x.fecha, hora: x.hora || '', titulo: x.titulo || 'Evento', sub: x.notas || '',
      asignado: x.asignado || '', asignadoName: x.asignadoName || '', src: { col: 'eventos', id: x.id }, cotId: x.cotId || '', done: !!x.done, at: x.createdAt || 0, by: x.createdBy || '' }));
    return out.sort((a, b) => (a.fecha + (a.hora || '99')).localeCompare(b.fecha + (b.hora || '99')));
  }
  // Insumos reservados por servicio (en curso) y por cotizaciones de servicio todavía no aceptadas
  function reservas(servicios, quotes) {
    const r = {};
    const add = (pid, cant, ref) => { if (!pid || !(num(cant) > 0)) return; const x = r[pid] = r[pid] || { cant: 0, refs: [] }; x.cant = round2(x.cant + num(cant)); x.refs.push(Object.assign({ cant: num(cant) }, ref)); };
    const conSrv = new Set();
    (servicios || []).filter(x => !x.deleted && x.estado !== 'cancelado').forEach(x => {
      if (x.cotId) conSrv.add(x.cotId);
      (x.insumos || []).filter(i => (i.estado || 'reservado') === 'reservado').forEach(i => add(i.productoId, i.cantidad, { tipo: 'srv', id: x.id, label: srvLabel(x.numero) + (x.cliente ? ' · ' + x.cliente : '') }));
    });
    (quotes || []).filter(q => !q.deleted && q.tipo === 'servicio' && q.estado !== 'Rechazada' && q.estado !== 'Cancelada' && !conSrv.has(q.id)).forEach(q =>
      (q.insumos || []).forEach(i => add(i.productoId, i.cantidad, { tipo: 'cot', id: q.id, label: cotLabel(q.numero) + ' (cotizando)' + (q.cliente && q.cliente.razon ? ' · ' + q.cliente.razon : '') })));
    return r;
  }
  // Cotizaciones sin movimiento: a quien la hizo se le pregunta si la envió (1 día en Pendiente) o si la rechazaron (3 días sin actividad)
  // ---- Permisos por usuario (socios y admin: todo) ----
  const PERMS = [
    ['Cotizaciones', [['cot_ver', 'Ver cotizaciones'], ['cot_crear', 'Crear y editar cotizaciones'], ['cot_srv', 'Cotizar servicios técnicos (si no, solo productos)'], ['cot_costos', 'Ver costo y ganancia dentro de la cotización']]],
    ['Remitos y clientes', [['rem_ver', 'Ver remitos'], ['rem_crear', 'Generar y corregir remitos (descuenta stock)'], ['cli_ver', 'Ver y cargar clientes']]],
    ['Taller', [['prod_ver', 'Ver producción'], ['prod_editar', 'Marcar etapas y dejar notas'], ['prod_crear', 'Crear, editar, archivar o quitar trabajos'], ['cal_ver', 'Calendario'], ['planos', 'Ver y subir planos']]],
    ['Servicio técnico', [['srv_ver', 'Ver y hacer sus servicios (empezar, repuestos, pendientes, terminar)'], ['srv_todos', 'Ver los servicios de todos los técnicos'], ['srv_asignar', 'Crear servicios, agendar, asignar técnico y re-agendar (jefe)'], ['srv_llamar', 'Llamar a los clientes después del servicio (conformidad)']]],
    ['Stock y precios', [['stock_ver', 'Ver stock (cantidades)'], ['precios_ver', 'Ver precio de venta'], ['costos_ver', 'Ver costos de compra, valor del stock y márgenes'], ['precios_editar', 'Cambiar precios, costos y márgenes'], ['prod_alta', 'Crear y editar productos de stock'], ['chapas', 'Stock de chapa']]],
    ['Compras y ventas', [['compras_ver', 'Ver compras y pedidos a proveedores'], ['compras_cargar', 'Cargar compras y pedidos'], ['ventas_ver', 'Ver ventas (salidas de stock)'], ['ventas_cargar', 'Cargar ventas sueltas']]],
    ['Equipo', [['mapa', 'Mapa de clientes (ve solo lo de su área)'], ['chat', 'Chat del equipo'], ['media', 'Fotos y videos'], ['registro', 'Ver el registro de cargas'], ['ajustes', 'Ajustes generales (numeración, PDF)']]]
  ];
  const PERM_KEYS = PERMS.reduce((a, g) => a.concat(g[1].map(x => x[0])), []);
  const ROLES = { produccion: 'Producción', ventas: 'Ventas', compras: 'Compras', despacho: 'Logística', tecnico: 'Servicio técnico', jefe_servicio: 'Jefe de servicio técnico', admin: 'Admin' };
  const ROLE_PERMS = {
    produccion: ['prod_ver', 'prod_editar', 'planos', 'chapas', 'mapa', 'chat', 'media'],
    ventas: ['cot_ver', 'cot_crear', 'cli_ver', 'stock_ver', 'precios_ver', 'prod_ver', 'planos', 'mapa', 'chat', 'media'],
    compras: ['stock_ver', 'costos_ver', 'compras_ver', 'compras_cargar', 'chapas', 'cal_ver', 'chat'],
    despacho: ['rem_ver', 'rem_crear', 'cli_ver', 'stock_ver', 'prod_ver', 'cal_ver', 'mapa', 'chat', 'media'],
    tecnico: ['srv_ver', 'stock_ver', 'planos', 'mapa', 'chat', 'media'],
    jefe_servicio: ['srv_ver', 'srv_todos', 'srv_asignar', 'srv_llamar', 'mapa', 'cli_ver', 'cal_ver', 'cot_ver', 'stock_ver', 'planos', 'chat', 'media'],
    admin: PERM_KEYS.slice()
  };
  function permsOf(me) {
    if (!me) return [];
    if (me.rol === 'socio' || me.rol === 'admin') return PERM_KEYS.slice();
    return Array.isArray(me.permisos) ? me.permisos.filter(p => PERM_KEYS.includes(p)) : (ROLE_PERMS[me.rol] || []).slice();
  }
  // ---- Servicio técnico: estado para el mapa y días hábiles ----
  const SRV_MAPA = { pend: ['Quedó algo pendiente', '#e5484d'], curso: ['En curso', '#f5a524'], prog: ['Programado', '#3b82f6'], sin: ['Sin agendar', '#9aa3af'], fin: ['Finalizado', '#22c55e'] };
  const SRV_ORDEN = ['pend', 'curso', 'prog', 'sin', 'fin'];
  function srvMapa(s) {
    if (!s || s.deleted || s.estado === 'cancelado') return null;
    if (s.pendAbierto) return 'pend';
    if (s.estado === 'en_curso') return 'curso';
    if (s.estado === 'pendiente') return s.fecha ? 'prog' : 'sin';
    return 'fin';
  }
  // Suma días hábiles (lunes a viernes, hora Argentina)
  function habiles(ms, n) {
    let t = num(ms), k = 0;
    while (k < n) { t += 864e5; const d = new Date(t - 3 * 3600e3).getUTCDay(); if (d !== 0 && d !== 6) k++; }
    return t;
  }
  const llamarPendiente = (s, now) => !!s && !s.deleted && s.estado === 'hecho' && !s.encuesta && num(s.cerradoAt) > 0 && now >= habiles(s.cerradoAt, 3);
  const NUDGE_FROM = Date.UTC(2026, 11, 19, 3); // solo cotizaciones hechas desde que existe el aviso
  function quoteNudge(q, now) {
    if (!q || q.deleted || q.historica || q.importada || num(q.createdAt) < NUDGE_FROM) return null;
    const est = q.estado || 'Pendiente', last = Math.max(num(q.updatedAt), num(q.createdAt), num(q.nudgeAt));
    if (est === 'Pendiente' && !q.enviadaConf && now - last >= 864e5) return { tipo: 'enviada', key: 'env_' + q.id + '_' + Math.floor(last / 1000) };
    if ((est === 'Enviada' || (est === 'Pendiente' && q.enviadaConf === 'no')) && now - last >= 3 * 864e5) return { tipo: 'rechazo', key: 'rech_' + q.id + '_' + Math.floor(last / 1000) };
    return null;
  }
  const api = { SRV_MAPA, SRV_ORDEN, srvMapa, habiles, llamarPendiente, PERMS, PERM_KEYS, ROLES, ROLE_PERMS, permsOf, rolBase, NUDGE_FROM, PROC_LIST, itemProcs, procLabel, remOptLabel, costFields, priceFor, quoteNudge, STAGES, OPTIONAL_STAGES, stageLabel, newJob, jobProgress, stageEnd, stageState, fmtDur, stageNotes, PROCS, quotePieces, piezasText, stagesFromQuote,
    MATERIALES, densidad, chapaLabel, ptsOf, flatPts, rectPts, polyArea, polyBox, normPts, polyError, chapaShape, chapaKg, chapaM2, chapaDxf, avgCost, isoFrom, parseStockBook, linkedQty, stockDeltas, margin, quoteCost, validateProduct, prodLabel, shortages, merge3, fieldName, round2, num, quoteTotals, quoteView, viajeLabel, money, cotLabel, remLabel, userToEmail, displayName, cleanFileName,
    remitoFromQuote, validateQuote, validateRemito, fmtDate, todayISO, ago, matches, fmtQty, CAL_TIPOS, srvLabel, REM_OPTS, REM_DEFAULT, arMs, remTimes, calItems, reservas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HL = api;
})(this);
