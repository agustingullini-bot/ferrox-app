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
  function quoteTotals(q, ivaPct) {
    const items = (q && q.items) || [];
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
  function displayName(email) {
    const u = String(email || '').split('@')[0] || '';
    return u ? u.charAt(0).toUpperCase() + u.slice(1) : '';
  }

  function cleanFileName(s) {
    return String(s || '').replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_');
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
      items: ((q && q.items) || []).filter(it => (it.desc || '').trim() || num(it.cantidad)).map((it, i) => ({
        item: String(i + 1),
        desc: [it.desc, it.material].filter(x => String(x || '').trim()).join(' — '),
        cant: [fmtQty(it.cantidad), it.unidad].filter(x => String(x || '').trim()).join(' ')
      }))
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
    'cliente.direccion': 'Dirección', 'cliente.localidad': 'Localidad', items: 'Ítems', descuento: 'Descuento', conIva: 'IVA sí/no', moneda: 'Moneda', estado: 'Estado', obs: 'Observaciones',
    'cond.pago': 'Forma de pago', 'cond.sena': 'Seña', 'cond.plazo': 'Plazo', 'cond.lugar': 'Lugar de entrega', 'cond.flete': 'Flete', fecha: 'Fecha', transporte: 'Transporte', deleted: 'Eliminada' };
  const fieldName = k => FIELD_NAMES[k] || k;

  const api = { merge3, fieldName, round2, num, quoteTotals, money, cotLabel, remLabel, userToEmail, displayName, cleanFileName,
    remitoFromQuote, validateQuote, validateRemito, fmtDate, todayISO, ago, matches, fmtQty };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HL = api;
})(this);
