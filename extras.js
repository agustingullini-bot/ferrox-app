// Ferrox Hornero — módulo compartido por la app de celular y la de PC:
// procesos por ítem (selección múltiple), planos, quitar de producción, costo por compra,
// avisos de cotizaciones sin movimiento, usuarios (admin) y registros.
(function (root) {
  'use strict';
  const HL = root.HL;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let O = { config: () => ({}), me: () => ({}) };
  const A = () => root.HT._i.A();
  const st = () => A().store();
  const fmtT = t => t ? new Date(t).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';

  const CSS = `
.hp-procs{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
.hp-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--hl,#3a4250);border-radius:99px;padding:6px 12px;font-size:14px;cursor:pointer;user-select:none;min-height:36px;background:transparent;color:inherit;font-family:inherit;line-height:1.1}
.hp-chip input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
.hp-chip i{width:12px;height:12px;border-radius:50%;border:2px solid currentColor;opacity:.55;flex:0 0 auto}
.hp-chip.on{border-color:var(--ha,#e8572a);background:rgba(232,87,42,.14)}.hp-chip.on i{background:var(--ha,#e8572a);border-color:var(--ha,#e8572a);opacity:1}
.hp-chip.add{border-style:dashed;opacity:.85}
.hp-lbl{font-size:13px;opacity:.75;margin-top:4px}
.hp-pb{width:100%;text-align:left;border:1px solid var(--hl,#3a4250);background:transparent;color:inherit;border-radius:6px;padding:6px 8px;font:inherit;font-size:13px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hp-pl{display:grid;gap:8px}
.hp-pr{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 10px;align-items:center;border:1px solid var(--hl,#3a4250);border-radius:10px;padding:8px 10px}
.hp-pr .ic{width:38px;height:38px;border-radius:8px;display:grid;place-items:center;font-size:11px;font-weight:700;background:rgba(127,127,127,.18);overflow:hidden}
.hp-pr .ic img{width:100%;height:100%;object-fit:cover}
.hp-pr a{color:inherit;font-weight:600;overflow-wrap:anywhere;text-decoration:none}.hp-pr a:hover{text-decoration:underline}
.hp-pr small{display:block;opacity:.7;font-size:12px}
.hp-x{border:0;background:transparent;color:inherit;opacity:.6;font-size:16px;cursor:pointer;min-width:36px;min-height:36px}
.hp-tbl{width:100%;border-collapse:collapse;font-size:14px}.hp-tbl th,.hp-tbl td{text-align:left;padding:7px 8px;border-bottom:1px solid var(--hl,#3a4250);vertical-align:top}
.hp-tbl th{font-size:12px;opacity:.7;font-weight:600}.hp-tbl td small{opacity:.7}
.hp-wrap{overflow-x:auto}
@media(max-width:700px){.hp-tbl thead{display:none}.hp-tbl,.hp-tbl tbody{display:block}.hp-tbl tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px 10px;padding:8px 0;border-bottom:1px solid var(--hl,#3a4250)}
.hp-tbl td{border:0;padding:2px 4px;min-width:0;overflow-wrap:anywhere}.hp-tbl td.w{grid-column:1/-1}.hp-wrap{overflow:visible}}
.hp-rad{display:flex;gap:10px;align-items:center;border:1px solid var(--hl,#3a4250);border-radius:8px;padding:8px 10px;cursor:pointer}
.hp-rad.on{border-color:var(--ha,#e8572a)}.hp-rad input{width:auto;min-height:0;margin:0}.hp-rad span{flex:1;min-width:0}.hp-rad small{display:block;opacity:.7}
.hp-tag{display:inline-block;font-size:11px;font-weight:700;border-radius:4px;padding:1px 6px;background:rgba(127,127,127,.2)}
.hp-tag.tg-produccion{background:#3b2f14;color:#ffcf6e}.hp-tag.tg-admin{background:#2b2343;color:#c6b2ff}.hp-tag.tg-socio{background:#173329;color:#7fe0ad}.hp-tag.tg-in{background:#1f2e42;color:#8fc0ff}
.hp-flt{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.hp-flt select,.hp-flt input{min-height:38px;width:auto;flex:1 1 160px}
.hp-sec{display:grid;gap:10px;margin-bottom:18px}.hp-sec h3{margin:0;font-size:16px}
`;
  let cssOn = false;
  function css() { if (cssOn) return; cssOn = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

  /* ================= Procesos por ítem ================= */
  const tipoKey = t => t === 'servicio' ? 'servicio' : 'producto';
  function procList(tipo, it) {
    const k = tipoKey(tipo), cus = (((O.config() || {}).procsCustom || {})[k] || []).map(n => ['x:' + n, n]);
    const L = HL.PROC_LIST[k].concat(cus);
    HL.itemProcs(it).forEach(p => { if (!L.some(x => x[0] === p)) L.push([p, HL.procLabel(p)]); });
    return L;
  }
  function chipsHtml(it, i, tipo) {
    const on = new Set(HL.itemProcs(it));
    return `<div class="hp-procs" data-hpi="${i}" role="group" aria-label="Procesos del ítem ${i + 1}">${procList(tipo, it).map(([k, l]) =>
      `<label class="hp-chip ${on.has(k) ? 'on' : ''}"><input type="checkbox" data-hpp="${i}" value="${esc(k)}" ${on.has(k) ? 'checked' : ''}><i></i>${esc(l)}</label>`).join('')}
      <button type="button" class="hp-chip add" data-hpo="${i}">+ Otro${tipo === 'servicio' ? ' servicio' : ''}</button></div>`;
  }
  const procsText = it => { const p = HL.itemProcs(it); return p.length ? p.map(HL.procLabel).join(', ') : 'Sin definir'; };
  function procsButton(it, i) { return `<button type="button" class="hp-pb" data-hpb="${i}" title="${esc(procsText(it))}">${esc(procsText(it))} ▾</button>`; }
  async function addCustom(tipo) {
    const srv = tipo === 'servicio';
    const n = String((await A().prompt(srv ? 'Otro servicio' : 'Otro proceso', 'Escribí el nombre. Queda guardado para elegirlo las próximas veces.', srv ? 'Ej: Calibración' : 'Ej: Arenado', 'Agregar')) || '').trim().slice(0, 40);
    if (!n) return null;
    const c = O.config() || {}, k = tipoKey(tipo), pc = { producto: [], servicio: [] };
    Object.assign(pc, JSON.parse(JSON.stringify(c.procsCustom || {})));
    const ex = (pc[k] || []).find(x => x.toLowerCase() === n.toLowerCase()) || (HL.PROC_LIST[k].find(x => x[1].toLowerCase() === n.toLowerCase()) || [])[0];
    if (ex) return HL.PROC_LIST[k].some(x => x[0] === ex) ? ex : 'x:' + ex;
    pc[k] = (pc[k] || []).concat(n); c.procsCustom = pc;
    try { await st().saveConfig({ procsCustom: pc }); } catch (e) { A().toast('No se pudo guardar el proceso para la próxima: ' + (e.message || e)); }
    return 'x:' + n;
  }
  function setProcs(it, list) { it.procs = list; delete it.proc; }
  // Conecta los eventos una sola vez sobre el contenedor del editor
  function bindProcs(box, getEd, onChange) {
    if (!box || box.dataset.hpBound) return; box.dataset.hpBound = '1'; css();
    box.addEventListener('change', e => {
      const cb = e.target.closest('[data-hpp]'); if (!cb) return; const ed = getEd(); if (!ed) return;
      const i = +cb.dataset.hpp, it = ed.data.items[i]; if (!it) return;
      const g = cb.closest('[data-hpi]'); setProcs(it, [...g.querySelectorAll('[data-hpp]:checked')].map(x => x.value));
      cb.closest('.hp-chip').classList.toggle('on', cb.checked); onChange(false);
    });
    box.addEventListener('click', async e => {
      const o = e.target.closest('[data-hpo]'), b = e.target.closest('[data-hpb]'); if (!o && !b) return;
      const ed = getEd(); if (!ed) return; e.preventDefault();
      const i = +(o || b).dataset[o ? 'hpo' : 'hpb'], it = ed.data.items[i]; if (!it) return;
      if (o) { const k = await addCustom(ed.data.tipo); if (!k) return; const L = HL.itemProcs(it); if (!L.includes(k)) L.push(k); setProcs(it, L); onChange(true); return; }
      procsDialog(it, ed.data.tipo, list => { setProcs(it, list); onChange(true); });
    });
  }
  function procsDialog(it, tipo, done) {
    css(); let sel = HL.itemProcs(it);
    const draw = d => { d.querySelector('[data-hpc]').innerHTML = chipsHtml(Object.assign({}, it, { procs: sel }), 0, tipo); };
    A().modal(`<div class="hx hx-dlg"><h3>Procesos del ítem</h3><p class="hx-help">Uso interno: no sale en el PDF. Tildá todos los que lleva.</p><div data-hpc></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Listo</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        draw(d);
        d.addEventListener('change', e => { const cb = e.target.closest('[data-hpp]'); if (!cb) return; sel = [...d.querySelectorAll('[data-hpp]:checked')].map(x => x.value); cb.closest('.hp-chip').classList.toggle('on', cb.checked); });
        d.addEventListener('click', async e => { if (!e.target.closest('[data-hpo]')) return; e.preventDefault(); close(); const k = await addCustom(tipo); if (k && !sel.includes(k)) sel.push(k); procsDialog(Object.assign({}, it, { procs: sel }), tipo, done); });
        d.querySelector('[data-ok]').onclick = () => { done(sel); close(); };
        d.querySelector('[data-x]').onclick = close;
      });
  }

  /* ================= Planos ================= */
  const PL = { list: [], unsub: null, mounts: new Set(), up: {} };
  function planosStart() { if (PL.unsub || !st()) return; PL.unsub = st().watchPlanos(l => { PL.list = l; redraw(); }, () => {}); }
  function planosReset() { if (PL.unsub) PL.unsub(); PL.unsub = null; PL.list = []; PL.mounts.clear(); }
  function redraw() { PL.mounts.forEach(m => { if (m.el.isConnected) drawPlanos(m); else PL.mounts.delete(m); }); }
  const extOf = n => (String(n).split('.').pop() || '').toLowerCase().slice(0, 4);
  const sizeTxt = b => b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  function planosMount(el, ref) { if (!el) return; css(); planosStart(); const m = { el, ref }; PL.mounts.forEach(x => { if (x.el === el) PL.mounts.delete(x); }); PL.mounts.add(m); drawPlanos(m); }
  function planosOf(ref) {
    return PL.list.filter(p => !p.deleted && ((ref.cotId && p.cotId === ref.cotId) || (ref.jobId && p.jobId === ref.jobId) || (ref.srvId && p.srvId === ref.srvId)));
  }
  function drawPlanos(m) {
    const { el, ref } = m, L = planosOf(ref), key = ref.cotId || ref.jobId || ref.srvId || '', up = PL.up[key];
    if (!key) { el.innerHTML = `<p class="hx-help">Guardá la cotización para poder subirle planos.</p>`; return; }
    el.innerHTML = `<div class="hp-pl">${L.map(p => { const e = extOf(p.nombre), img = /^image\//.test(p.mime || '');
      return `<div class="hp-pr"><span class="ic">${img ? `<img src="${esc(p.url)}" alt="" loading="lazy">` : esc(e.toUpperCase() || 'ARCH')}</span>
        <span style="min-width:0"><a href="${esc(p.url)}" target="_blank" rel="noopener" data-hpopen="${esc(p.id)}">${esc(p.nombre)}</a><small>${esc(sizeTxt(p.size || 0))} · ${esc(p.byName || '')} · ${esc(fmtT(p.at))}${p.label && !ref.cotId ? ' · ' + esc(p.label) : ''}</small></span>
        <button type="button" class="hp-x" data-hpdel="${esc(p.id)}" aria-label="Quitar ${esc(p.nombre)}" title="Quitar">✕</button></div>`; }).join('') || '<p class="hx-help" style="margin:0">Sin planos todavía.</p>'}
      ${up ? `<div class="hx-help">Subiendo ${esc(up.n)}… ${Math.round(up.p * 100)} %</div>` : ''}
      <div><button type="button" class="hx-b" data-hpup ${up ? 'disabled' : ''}>+ Subir plano (PDF, DXF, DWG, foto)</button></div></div>`;
    el.querySelector('[data-hpup]').onclick = () => uploadPlanos(m);
    el.querySelectorAll('[data-hpdel]').forEach(b => b.onclick = async () => {
      const p = PL.list.find(x => x.id === b.dataset.hpdel); if (!p) return;
      if (!(await A().confirm('Quitar plano', `¿Quitar "${p.nombre}"? Deja de verse acá (queda en el registro).`, 'Quitar', true))) return;
      try { await st().delPlano(p); } catch (e) { A().toast(A().errMsg ? A().errMsg(e) : e.message); }
    });
  }
  async function uploadPlanos(m) {
    const files = await root.HT.pickFiles('.pdf,.dxf,.dwg,.dwf,.step,.stp,.igs,.iges,.svg,.zip,image/*', null, true); if (!files.length) return;
    const ref = m.ref, key = ref.cotId || ref.jobId || ref.srvId;
    for (const f of files) {
      if (f.size > 50 * 1048576) { A().toast(`${f.name}: pesa más de 50 MB`); continue; }
      PL.up[key] = { n: f.name, p: 0 }; redraw();
      try {
        const rid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name = HL.cleanFileName(f.name) || 'plano';
        const r = await st().uploadFile(`planos/${rid}/${name}`, f, x => { PL.up[key] = { n: f.name, p: x }; redraw(); });
        await st().addPlano({ nombre: f.name.slice(0, 200), url: r.url, path: r.path, size: f.size, mime: f.type || '', cotId: ref.cotId || '', jobId: ref.jobId || '', srvId: ref.srvId || '', label: ref.label || '' });
      } catch (e) { A().toast('No se pudo subir ' + f.name + ': ' + (A().errMsg ? A().errMsg(e) : e.message)); }
    }
    delete PL.up[key]; redraw();
  }
  const planosCount = ref => planosOf(ref).length;

  /* ================= Quitar de producción / servicios ================= */
  async function quitarProd(q, job, srv) {
    const lbl = q && q.numero ? HL.cotLabel(q.numero) : job && job.cotNumero ? HL.cotLabel(job.cotNumero) : 'el trabajo';
    const isSrv = !!srv;
    if (!(await A().confirm(isSrv ? 'Quitar de Servicios' : 'Quitar de Producción', `${lbl} deja de figurar en ${isSrv ? 'Servicios (los insumos reservados se liberan)' : 'Producción (queda en Archivados y se puede restaurar)'}. La cotización no cambia de estado: después podés volver a pasarla.`, 'Quitar', true))) return false;
    try {
      if (isSrv) await st().patchDoc('servicios', srv.id, { deleted: true });
      else await st().updateJob(job.id, { deleted: true });
      const me = O.me() || {};
      root.HT.announce(`${lbl} ${isSrv ? 'quitada de Servicios' : 'quitada de Producción'}`, `${me.name || ''} la sacó${isSrv ? ' de Servicios' : ' de producción'} (por cambios en la cotización).`, [], (q && q.id) || (job && job.cotId) ? 'c_' + ((q && q.id) || job.cotId) : 'g');
      A().toast(isSrv ? 'Quitada de Servicios' : 'Quitada de Producción');
      return true;
    } catch (e) { A().toast(A().errMsg ? A().errMsg(e) : e.message); return false; }
  }

  /* ================= Costo por compra (lista de precios) ================= */
  function costDialog(p, movs, done) {
    css();
    const compras = (movs || []).filter(m => m.productoId === p.id && m.tipo === 'compra' && !m.anulado && m.precioUnit != null).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.at || 0) - (a.at || 0));
    const ref = p.costoRef || 'ult', usd = v => 'US$ ' + HL.fmtQty(HL.round2(v));
    const opts = [['ult', 'Última compra (se actualiza sola)', compras[0] ? usd(compras[0].precioUnit) + ' · ' + (compras[0].fecha || '') : 'sin compras'],
      ['prom', 'Promedio de todas las compras', HL.num(p.comprasCant) > 0 ? usd(HL.avgCost(p)) : '—']].concat(compras.slice(0, 40).map(m => [m.id, `${m.fecha || ''} · ${m.proveedor || 'sin proveedor'}`, `${usd(m.precioUnit)} × ${HL.fmtQty(m.cantidad)}${m.factura ? ' · fact. ' + m.factura : ''}`]));
    A().modal(`<div class="hx hx-dlg"><h3>Costo de ${esc(p.nombre)}</h3><p class="hx-help">Elegí qué compra marca el costo. Si tiene margen cargado, el precio de venta se recalcula.</p>
      <div style="display:grid;gap:6px;max-height:48vh;overflow:auto" data-ops>${opts.map(([k, l, s]) => `<label class="hp-rad ${ref === k ? 'on' : ''}"><input type="radio" name="hpc" value="${esc(k)}" ${ref === k ? 'checked' : ''}><span><b>${esc(l)}</b><small>${esc(s)}</small></span></label>`).join('')}
      <label class="hp-rad ${ref === 'manual' ? 'on' : ''}"><input type="radio" name="hpc" value="manual" ${ref === 'manual' ? 'checked' : ''}><span><b>Costo fijo a mano (USD)</b><input data-man inputmode="decimal" value="${ref === 'manual' ? esc(String(HL.num(p.costo)).replace('.', ',')) : ''}" placeholder="Ej: 12,50" style="margin-top:6px"></span></label></div>
      <label style="margin-top:10px;display:block">Margen de ganancia % (vacío = no tocar el precio)<input data-mg inputmode="decimal" value="${HL.num(p.margen) > 0 ? esc(String(p.margen).replace('.', ',')) : ''}" placeholder="Ej: 40"></label>
      <div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-ops]').addEventListener('change', () => d.querySelectorAll('.hp-rad').forEach(l => l.classList.toggle('on', l.querySelector('input').checked)));
        d.querySelector('[data-man]').addEventListener('focus', () => { const r = d.querySelector('input[value="manual"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const k = (d.querySelector('input[name="hpc"]:checked') || {}).value || 'ult'; let costo;
          if (k === 'ult') costo = compras[0] ? HL.num(compras[0].precioUnit) : HL.num(p.costo);
          else if (k === 'prom') costo = HL.num(p.comprasCant) > 0 ? HL.avgCost(p) : HL.num(p.costo);
          else if (k === 'manual') { costo = HL.num(d.querySelector('[data-man]').value); if (!(costo > 0)) { d.querySelector('[data-er]').textContent = 'Poné el costo'; return; } }
          else costo = HL.num((compras.find(m => m.id === k) || {}).precioUnit);
          const mv = d.querySelector('[data-mg]').value.trim(), margen = mv === '' ? null : HL.num(mv);
          if (margen != null && margen < 0) { d.querySelector('[data-er]').textContent = 'El margen no puede ser negativo'; return; }
          try { await st().setCostBasis(p.id, { costoRef: k, costo, margen }); A().toast('Costo guardado'); close(); done && done(); }
          catch (e) { d.querySelector('[data-er]').textContent = A().errMsg ? A().errMsg(e) : e.message; }
        };
      });
  }
  const costRefText = p => { const r = p.costoRef || 'ult'; return r === 'ult' ? 'última compra' : r === 'prom' ? 'promedio' : r === 'manual' ? 'a mano' : 'compra elegida'; };
  async function setMargen(p, v) {
    const margen = String(v).trim() === '' ? 0 : HL.num(v);
    if (margen < 0) throw new Error('El margen no puede ser negativo');
    await st().setCostBasis(p.id, { costoRef: p.costoRef || 'ult', costo: HL.num(p.costo), margen });
  }

  /* ================= Cotizaciones sin movimiento ================= */
  const NZ = { asked: new Set(), busy: false };
  async function checkNudges(quotes, openQuote) {
    const me = O.me() || {}; if (NZ.busy || !me.uid || !has('cot_crear')) return;
    const now = Date.now();
    const q = (quotes || []).find(x => x.createdBy === me.uid && !NZ.asked.has(x.id) && HL.quoteNudge(x, now)); if (!q) return;
    const n = HL.quoteNudge(q, now); NZ.asked.add(q.id); NZ.busy = true;
    const lab = HL.cotLabel(q.numero) + (q.cliente && q.cliente.razon ? ' · ' + q.cliente.razon : '');
    try {
      if (n.tipo === 'enviada') {
        const r = await choose('¿Ya mandaste la cotización?', `${lab} está pendiente hace más de un día.`, [['si', 'Sí, la envié'], ['no', 'Todavía no'], ['ver', 'Abrirla']]);
        if (r === 'si') await save(q, { estado: 'Enviada', enviadaConf: 'si', nudgeAt: now }, 'Confirmó que la envió');
        else if (r === 'no') await save(q, { enviadaConf: 'no', nudgeAt: now }, 'Todavía no la envió');
        else if (r === 'ver') openQuote(q.id);
      } else {
        const r = await choose('¿Sigue en pie esta cotización?', `${lab}: 3 días sin novedades. Si el cliente la rechazó, marcala como rechazada.`, [['rech', 'La rechazaron'], ['sigue', 'Sigue en curso'], ['ver', 'Abrirla']]);
        if (r === 'rech') await save(q, { estado: 'Rechazada', nudgeAt: now }, 'Marcó rechazada');
        else if (r === 'sigue') await save(q, { nudgeAt: now }, 'Sigue en curso');
        else if (r === 'ver') openQuote(q.id);
      }
    } catch (e) { A().toast(A().errMsg ? A().errMsg(e) : e.message); }
    NZ.busy = false;
  }
  function save(q, patch, accion) { return st().update('cotizaciones', q.id, Object.assign({}, q, patch), q.version, accion); }
  function choose(title, text, opts) {
    return new Promise(res => {
      let done = false; const fin = v => { if (!done) { done = true; res(v); } };
      A().modal(`<div class="hx hx-dlg"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`,
        opts.map(([k, l], i) => `<button class="${i === 0 ? A().btn.pri : A().btn.sec}" data-hpch="${k}">${esc(l)}</button>`).join('') + `<button class="${A().btn.sec}" data-hpch="">Después</button>`,
        (d, close) => { d.querySelectorAll('[data-hpch]').forEach(b => b.onclick = () => { fin(b.dataset.hpch); close(); }); const iv = setInterval(() => { if (!d.isConnected) { clearInterval(iv); fin(''); } }, 500); });
    });
  }

  /* ================= Usuarios y registros ================= */
  const AD = { roles: [], accesos: [], registro: [], unsubs: [], el: null, view: 'usuarios', fu: '', ft: '', q: '' };
  const ROL_TXT = Object.assign({ socio: 'Socio' }, HL.ROLES);
  const SOC = [['agustin', 'Agustin'], ['maximiliano', 'Maximiliano'], ['simon', 'Simon']];
  function adminStart() {
    const me = O.me() || {}; adminReset(); if (!me.uid) return;
    AD.unsubs.push(st().watchRoles(l => { AD.roles = l; adminDraw(); }, () => {}));
    if (me.rol === 'admin') {
      AD.unsubs.push(st().watchLog('accesos', l => { AD.accesos = l; adminDraw(); }, () => {}));
    }
    if (has('registro')) AD.unsubs.push(st().watchLog('registro', l => { AD.registro = l; adminDraw(); }, () => {}));
  }
  function adminReset() { AD.unsubs.forEach(u => u && u()); AD.unsubs = []; AD.roles = []; AD.accesos = []; AD.registro = []; }
  // view: 'usuarios' | 'accesos' | 'registro'
  function adminMount(el, view) { css(); AD.el = el; AD.view = view || AD.view; adminDraw(); }
  function adminDraw() {
    const el = AD.el; if (!el || !el.isConnected) return;
    const me = O.me() || {}, isAdm = me.rol === 'admin';
    if (AD.view !== 'registro' && !isAdm) { el.innerHTML = '<p class="hx-help">Solo el admin ve esto.</p>'; return; }
    const tabs = isAdm ? `<div class="hx-seg" style="margin-bottom:10px">${[['usuarios', 'Usuarios'], ['accesos', 'Entradas y actividad'], ['registro', 'Registro de cargas']].map(([k, l]) => `<button type="button" data-adv="${k}" class="${AD.view === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : '';
    let h = '';
    if (AD.view === 'usuarios') h = usuariosHtml();
    else h = logHtml(AD.view === 'accesos');
    const pos = (document.activeElement && document.activeElement.dataset && document.activeElement.dataset.adq != null) ? document.activeElement.selectionStart : null;
    el.innerHTML = `<div class="hx">${tabs}${h}</div>`;
    el.querySelectorAll('[data-adv]').forEach(b => b.onclick = () => { AD.view = b.dataset.adv; adminDraw(); });
    const nu = el.querySelector('[data-adnew]'); if (nu) nu.onclick = () => userDialog(null);
    el.querySelectorAll('[data-aded]').forEach(b => b.onclick = () => userDialog(AD.roles.find(r => r.id === b.dataset.aded)));
    el.querySelectorAll('[data-adpw]').forEach(b => b.onclick = () => passDialog(b.dataset.adpw));
    el.querySelectorAll('[data-adsoc]').forEach(b => b.onclick = () => { const id = b.dataset.adsoc, r = AD.roles.find(x => x.id === id), f = SOC.find(([u]) => u + '@ferrox.app' === id); socioDialog(r || { id, usuario: f[0], nombre: f[1] }); });
    const fu = el.querySelector('[data-adu]'); if (fu) fu.onchange = () => { AD.fu = fu.value; adminDraw(); };
    const ft = el.querySelector('[data-adt]'); if (ft) ft.onchange = () => { AD.ft = ft.value; adminDraw(); };
    const fq = el.querySelector('[data-adq]'); if (fq) { fq.oninput = () => { AD.q = fq.value; adminDraw(); }; if (pos != null) { fq.focus(); fq.setSelectionRange(pos, pos); } }
  }
  function usuariosHtml() {
    // Socios: los 3 originales, salvo que el admin les haya cambiado nombre o usuario (entonces figuran en roles con rol "socio")
    const socR = AD.roles.filter(r => r.rol === 'socio');
    const rows = SOC.filter(([u]) => !socR.some(r => r.id === u + '@ferrox.app' || r.socioDe === u + '@ferrox.app')).map(([u, n]) => ({ id: u + '@ferrox.app', usuario: u, nombre: n, rol: 'socio', activo: true, fijo: true }))
      .concat(socR.map(r => Object.assign({ fijo: true }, r)))
      .concat(AD.roles.some(r => r.id === 'admin@ferrox.app') ? [] : [{ id: 'admin@ferrox.app', usuario: 'admin', nombre: 'Admin', rol: 'admin', activo: true, fijo: true }])
      .concat(AD.roles.filter(r => r.rol !== 'socio').sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es')));
    const last = {}; AD.accesos.forEach(a => { if (a.tipo === 'login' && !last[a.by]) last[a.by] = a.at; });
    const uidOf = r => r.uid || r.usuario;
    return `<div class="hp-sec"><div class="hx-row" style="align-items:center"><h3 style="flex:1">Usuarios de la app</h3><button type="button" class="hx-b hxpri" data-adnew>+ Nuevo usuario</button></div>
      <p class="hx-help">Socios y Admin ven y hacen todo (a los socios les podés cambiar nombre, usuario y contraseña, no los permisos). A cada usuario de Producción, Ventas, Compras, Logística o Servicio técnico le podés tildar uno por uno qué puede ver y hacer (tocá <b>Editar</b>). Ellos no pueden cambiar su contraseña.</p>
      <div class="hp-wrap"><table class="hp-tbl"><thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Estado</th><th>Puede</th><th>Última entrada</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><b>${esc(r.nombre || r.usuario)}</b></td><td>${esc(r.usuario || r.id.split('@')[0])}</td><td><span class="hp-tag tg-${esc(r.rol)}">${esc(ROL_TXT[r.rol] || r.rol)}</span></td>
        <td>${r.activo === false ? '<span class="hx-r">desactivado</span>' : 'activo'}</td><td><small>${r.fijo || r.rol === 'admin' ? 'todo' : esc(HL.permsOf(r).length + ' de ' + HL.PERM_KEYS.length + ' permisos')}</small></td><td>${esc(fmtT(last[uidOf(r)]) || '—')}</td>
        <td class="w" style="white-space:nowrap">${r.rol === 'socio' ? `<button type="button" class="hx-b" data-adsoc="${esc(r.id)}">Editar</button> ` : r.fijo ? '' : `<button type="button" class="hx-b" data-aded="${esc(r.id)}">Editar</button> `}<button type="button" class="hx-b" data-adpw="${esc(r.usuario || r.id.split('@')[0])}">Contraseña</button></td></tr>`).join('')}
      </tbody></table></div></div>`;
  }
  function permsHtml(sel) {
    return `<div data-perms style="display:grid;gap:10px;max-height:46vh;overflow:auto;border:1px solid var(--hl,#3a4250);border-radius:8px;padding:10px">${HL.PERMS.map(([g, L]) => `<div><div class="hx-h" style="margin:0 0 4px">${esc(g.toUpperCase())}</div><div style="display:grid;gap:4px">${L.map(([k, l]) =>
      `<label style="display:flex;gap:8px;align-items:flex-start;font-size:14px;cursor:pointer"><input type="checkbox" data-perm="${k}" ${sel.includes(k) ? 'checked' : ''} style="width:16px;height:16px;min-height:0;margin:2px 0 0;flex:0 0 auto"> <span>${esc(l)}</span></label>`).join('')}</div></div>`).join('')}</div>`;
  }
  function userDialog(r) {
    const isNew = !r; r = r || { usuario: '', nombre: '', rol: 'ventas', activo: true };
    let sel = HL.permsOf(r);
    A().modal(`<div class="hx hx-dlg"><h3>${isNew ? 'Nuevo usuario' : 'Editar ' + esc(r.nombre)}</h3>
      <div class="hx-row"><label>Nombre que se ve<input data-n value="${esc(r.nombre || '')}" placeholder="Ej: Ventas 1"></label>
      <label>Usuario para entrar<input data-u value="${esc(r.usuario || '')}" placeholder="Ej: ventas1" autocapitalize="none" ${isNew ? '' : 'disabled'}></label></div>
      <div class="hx-row"><label>Puesto (carga los permisos sugeridos)<select data-r>${Object.entries(HL.ROLES).map(([k, l]) => `<option value="${k}" ${r.rol === k ? 'selected' : ''}>${esc(l)}${k === 'admin' ? ' (todo)' : ''}</option>`).join('')}</select></label>
      ${isNew ? '<label>Contraseña (mínimo 6)<input data-p type="password" autocomplete="new-password"></label>' : `<label>Estado<select data-a><option value="1" ${r.activo !== false ? 'selected' : ''}>Activo</option><option value="0" ${r.activo === false ? 'selected' : ''}>Desactivado (no puede entrar)</option></select></label>`}</div>
      <div class="hx-row" style="align-items:center"><b style="flex:1">Qué puede ver y hacer</b><button type="button" class="hx-b" data-pall>Todo</button><button type="button" class="hx-b" data-pnone>Nada</button><button type="button" class="hx-b" data-pdef>Sugerido del puesto</button></div>
      <div data-pbox>${permsHtml(sel)}</div>
      <p class="hx-help">Se entra con el usuario y la contraseña. La contraseña la cambia solo el admin. Los cambios de permisos se aplican la próxima vez que abre la app.</p><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>${isNew ? 'Crear' : 'Guardar'}</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        const box = d.querySelector('[data-pbox]'), rs = d.querySelector('[data-r]');
        const read = () => [...d.querySelectorAll('[data-perm]:checked')].map(x => x.dataset.perm);
        const set = L => { sel = L; box.innerHTML = permsHtml(sel); };
        rs.onchange = () => set(HL.ROLE_PERMS[rs.value].slice());
        d.querySelector('[data-pall]').onclick = () => set(HL.PERM_KEYS.slice());
        d.querySelector('[data-pnone]').onclick = () => set([]);
        d.querySelector('[data-pdef]').onclick = () => set(HL.ROLE_PERMS[rs.value].slice());
        d.querySelector('[data-x]').onclick = close;
        const ok = d.querySelector('[data-ok]');
        ok.onclick = async () => {
          const a = { op: isNew ? 'create' : 'update', usuario: d.querySelector('[data-u]').value.trim().toLowerCase(), nombre: d.querySelector('[data-n]').value.trim(), rol: rs.value, permisos: read() };
          if (isNew) a.password = d.querySelector('[data-p]').value; else a.activo = d.querySelector('[data-a]').value === '1';
          if (!a.nombre) a.nombre = a.usuario;
          if (a.rol !== 'admin' && !a.permisos.length) { d.querySelector('[data-er]').textContent = 'Tildá al menos un permiso'; return; }
          ok.disabled = true; d.querySelector('[data-er]').textContent = '';
          try { await st().adminOp(a); A().toast(isNew ? `Usuario ${a.usuario} creado` : 'Guardado'); close(); }
          catch (e) { d.querySelector('[data-er]').textContent = e.message || String(e); ok.disabled = false; }
        };
      });
  }
  function socioDialog(r) {
    const cur = r.usuario || r.id.split('@')[0];
    A().modal(`<div class="hx hx-dlg"><h3>Socio: ${esc(r.nombre || cur)}</h3>
      <div class="hx-row"><label>Nombre que se ve<input data-n value="${esc(r.nombre || '')}"></label><label>Usuario para entrar<input data-u value="${esc(cur)}" autocapitalize="none"></label></div>
      <p class="hx-help">Los permisos de un socio no se cambian: ve y hace todo. Si cambiás el usuario, se le cierra la sesión y entra con el nuevo (la contraseña sigue igual).</p><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        const ok = d.querySelector('[data-ok]');
        ok.onclick = async () => {
          const a = { op: 'socio', usuario: cur, nuevoUsuario: d.querySelector('[data-u]').value.trim().toLowerCase(), nombre: d.querySelector('[data-n]').value.trim() };
          if (!a.nombre) { d.querySelector('[data-er]').textContent = 'Poné el nombre'; return; }
          if (a.nuevoUsuario !== cur && !(await A().confirm('Cambiar usuario', `${a.nombre} va a entrar con "${a.nuevoUsuario}" en vez de "${cur}". Se le cierra la sesión en sus dispositivos.`, 'Cambiar'))) return;
          ok.disabled = true;
          try { await st().adminOp(a); A().toast('Socio actualizado'); close(); }
          catch (e) { d.querySelector('[data-er]').textContent = e.message || String(e); A().toast(e.message || String(e)); ok.disabled = false; }
        };
      });
  }
  function passDialog(usuario) {
    A().modal(`<div class="hx hx-dlg"><h3>Nueva contraseña para ${esc(usuario)}</h3><label>Contraseña (mínimo 6)<input data-p type="password" autocomplete="new-password"></label>
      <p class="hx-help">Se le cierra la sesión en sus dispositivos y entra con la nueva.</p><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Cambiar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          try { await st().adminOp({ op: 'password', usuario, password: d.querySelector('[data-p]').value }); A().toast('Contraseña cambiada'); close(); }
          catch (e) { d.querySelector('[data-er]').textContent = e.message || String(e); }
        };
      });
  }
  function logHtml(accesos) {
    const me = O.me() || {};
    const src = accesos ? AD.accesos.concat(AD.registro).sort((a, b) => (b.at || 0) - (a.at || 0)) : AD.registro;
    const who = [...new Map(src.map(x => [x.by, x.byName])).entries()];
    const q = AD.q.trim().toLowerCase();
    const L = src.filter(x => (!AD.fu || x.by === AD.fu) && (!AD.ft || (AD.ft === 'prod' ? x.rol === 'produccion' : AD.ft === 'login' ? x.tipo !== 'accion' : x.tipo === 'accion'))
      && (!q || `${x.byName} ${x.accion} ${x.detalle} ${x.donde}`.toLowerCase().includes(q))).slice(0, 400);
    return `<div class="hp-sec"><h3>${accesos ? 'Entradas y actividad de todos' : 'Registro de cargas'}</h3>
      <p class="hx-help">${accesos ? 'A qué hora entró cada uno, desde qué equipo y qué hizo. Solo lo ve el admin.' : 'Quién cargó o cambió qué y desde qué pantalla. Lo ven los socios y el admin.'}</p>
      <div class="hp-flt"><select data-adu aria-label="Usuario"><option value="">Todos los usuarios</option>${who.map(([k, n]) => `<option value="${esc(k)}" ${AD.fu === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      ${accesos ? `<select data-adt aria-label="Tipo"><option value="">Todo</option><option value="login" ${AD.ft === 'login' ? 'selected' : ''}>Solo entradas y salidas</option><option value="acc" ${AD.ft === 'acc' ? 'selected' : ''}>Solo acciones</option><option value="prod" ${AD.ft === 'prod' ? 'selected' : ''}>Solo usuarios de producción</option></select>` : ''}
      <input type="search" data-adq placeholder="Buscar (COT-, cliente, producto…)" value="${esc(AD.q)}"></div>
      <div class="hp-wrap"><table class="hp-tbl"><thead><tr><th>Cuándo</th><th>Quién</th><th>Qué hizo</th><th>Dónde</th></tr></thead><tbody>
      ${L.map(x => `<tr><td style="white-space:nowrap">${esc(fmtT(x.at))}</td><td>${esc(x.byName || '')} ${x.rol && x.rol !== 'socio' ? `<span class="hp-tag tg-${esc(x.rol)}">${esc(ROL_TXT[x.rol] || x.rol)}</span>` : ''}</td>
        <td class="w">${x.tipo !== 'accion' ? '<span class="hp-tag tg-in">' + esc(x.tipo === 'login' ? 'Entró a la app' : 'Salió de la app') + '</span>' : esc(x.accion || '')}${x.detalle ? `<br><small>${esc(x.detalle)}</small>` : ''}</td>
        <td class="w">${esc(x.donde || '')}${x.disp ? ` <small>· ${esc(x.disp)}</small>` : ''}</td></tr>`).join('') || `<tr><td colspan="4" class="hx-m">Todavía no hay registros${me.rol ? '' : '.'}</td></tr>`}
      </tbody></table></div></div>`;
  }
  // Entrada a la app (una vez por apertura) y salida
  function device(mobile) {
    const ua = navigator.userAgent || '';
    const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : '';
    return (mobile ? 'Celular' : 'PC') + (os ? ' · ' + os : '') + (/FerroxAndroid|; wv\)/.test(ua) ? ' (app)' : /Electron/.test(ua) ? ' (app)' : '');
  }
  let loggedFor = '';
  function sessionStart(mobile) {
    const me = O.me() || {}, s = st(); if (!me.uid || !s) return;
    s.device = device(mobile);
    adminStart();
    if (loggedFor === me.uid) return; loggedFor = me.uid;
    let k = 'hornero-login-' + me.uid, t = 0; try { t = +sessionStorage.getItem(k) || 0; } catch (e) {}
    if (Date.now() - t < 30 * 60e3) return; // misma apertura: no repetir
    try { sessionStorage.setItem(k, String(Date.now())); } catch (e) {}
    s.log('login', 'Entró a la app', '');
  }
  async function sessionEnd() { const s = st(); loggedFor = ''; try { const me = O.me() || {}; sessionStorage.removeItem('hornero-login-' + me.uid); await s.log('logout', 'Salió de la app', ''); } catch (e) {} adminReset(); planosReset(); }

  // Qué puede ver cada rol

  /* ================= Mapa general de clientes ================= */
  // Botón GPS: en el celular abre el elegidor del teléfono (Google Maps, Waze…); en la PC, links a Google Maps y Waze
  const isMobile = () => /Android|iPhone|iPad/i.test(navigator.userAgent || '');
  function gpsHtml(lat, lng, name, dir) {
    const q = lat && lng ? `${lat},${lng}` : '', label = encodeURIComponent(name || 'Cliente');
    if (!q && !dir) return '';
    const st = 'display:inline-block;margin:6px 6px 0 0;padding:6px 12px;border-radius:6px;background:#2563eb;color:#fff;text-decoration:none;font-weight:600';
    if (/iPhone|iPad/i.test(navigator.userAgent || '')) return `<a style="${st}" href="${q ? `maps://?q=${label}&ll=${q}` : `maps://?q=${encodeURIComponent(dir)}`}">GPS</a><a style="${st};background:#0ea5e9" href="${q ? `https://waze.com/ul?ll=${q}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(dir)}&navigate=yes`}">Waze</a>`;
    if (isMobile()) return `<a style="${st}" href="${q ? `geo:${q}?q=${q}(${label})` : `geo:0,0?q=${encodeURIComponent(dir)}`}">GPS</a>`;
    return `<a style="${st}" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q || dir)}">Google Maps</a><a style="${st};background:#0ea5e9" target="_blank" rel="noopener" href="https://waze.com/ul?${q ? 'll=' + q : 'q=' + encodeURIComponent(dir)}&navigate=yes">Waze</a>`;
  }
  const MST = {
    srv_pend: ['Servicio: quedó pendiente', '#e5484d', 'srv'], log: ['Listo para entregar', '#14b8a6', 'log'], prod: ['En producción', '#f97316', 'prod'],
    srv_curso: ['Servicio en curso', '#f5a524', 'srv'], srv_prog: ['Servicio programado', '#3b82f6', 'srv'], cot: ['Cotización activa', '#a855f7', 'cot'],
    srv_sin: ['Servicio sin agendar', '#9aa3af', 'srv'], srv_fin: ['Servicio finalizado', '#22c55e', 'srv'], none: ['Sin actividad', '#334155', '']
  };
  const MORD = ['srv_pend', 'log', 'prod', 'srv_curso', 'srv_prog', 'cot', 'srv_sin', 'srv_fin', 'none'];
  const LAYERS = [['srv', 'Servicio técnico', () => has('srv_ver') || has('srv_asignar')], ['cot', 'Cotizaciones', () => has('cot_ver')], ['prod', 'Producción', () => has('prod_ver')], ['log', 'Logística', () => has('rem_ver')]];
  const MP = { el: null, only: '', lay: '', map: null, geoBusy: false, inact: true };
  const nrm = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
  function jobState(j) {
    if (!j || j.deleted) return null;
    const et = j.etapas || {}, on = Object.keys(et).filter(k => et[k] && et[k].on);
    if (on.length && on.every(k => et[k].done)) return null; // terminado y entregado
    const resto = on.filter(k => k !== 'entrega');
    return resto.length && resto.every(k => et[k].done) ? 'log' : 'prod';
  }
  function mapData() {
    const ad = A(), cl = (ad.clientes ? ad.clientes() : []).filter(c => !c.deleted), quotes = ad.quotes ? ad.quotes() : [], jobs = ad.jobs ? ad.jobs() : [], srvs = ad.servicios ? ad.servicios() : [];
    const vis = new Set(LAYERS.filter(l => l[2]()).map(l => l[0]));
    const G = new Map(), keyOf = (id, name) => { const c = (id && cl.find(x => x.id === id)) || cl.find(x => nrm(x.razon) === nrm(name)); return c ? 'c' + c.id : 'n' + nrm(name); };
    const get = (k, name, c) => { if (!G.has(k)) G.set(k, { k, c: c || null, name, items: [], lat: c && c.lat, lng: c && c.lng, dir: c ? root.HA.cliDir(c) : '' }); return G.get(k); };
    const add = (id, name, it, lat, lng, dir) => { if (!name && !id) return; const k = keyOf(id, name), c = k[0] === 'c' ? cl.find(x => 'c' + x.id === k) : null, g = get(k, c ? c.razon : name, c); g.items.push(it); if (!g.lat && lat) { g.lat = lat; g.lng = lng; } if (!g.dir && dir) g.dir = dir; };
    if (vis.has('cot')) quotes.filter(q => !q.deleted && !q.historica && ['Pendiente', 'Enviada'].includes(q.estado || 'Pendiente')).forEach(q => add(q.clienteId, q.cliente && q.cliente.razon, { st: 'cot', t: HL.cotLabel(q.numero) + ' · ' + (q.estado || 'Pendiente'), open: () => ad.openQuote(q.id) }));
    if (vis.has('prod') || vis.has('log')) jobs.forEach(j => { let st = jobState(j); if (!st) return; if (st === 'log' && !vis.has('log')) st = 'prod'; if (st === 'prod' && !vis.has('prod')) return;
      const q = j.cotId && quotes.find(x => x.id === j.cotId);
      add(q && q.clienteId, j.cliente, { st, t: (j.cotNumero ? HL.cotLabel(j.cotNumero) + ' · ' : '') + (j.titulo || 'Trabajo') + (j.fechaEntrega ? ' · entrega ' + j.fechaEntrega.split('-').reverse().slice(0, 2).join('/') : ''), open: () => ad.openJob && ad.openJob(j.id) }); });
    if (vis.has('srv')) srvs.filter(x => !x.deleted && (has('srv_todos') || x.asignado === (O.me() || {}).uid)).forEach(x => { const k = HL.srvMapa(x); if (!k) return;
      add(x.clienteId, x.cliente, { st: 'srv_' + k, t: HL.srvLabel(x.numero) + ' · ' + (x.titulo || '') + (x.asignadoName ? ' · ' + x.asignadoName : '') + (x.pendAbierto ? ' · PENDIENTE: ' + (x.pendiente || '') : ''), open: () => ad.openServicio && ad.openServicio(x.id) }, x.lat, x.lng, x.direccion); });
    if (MP.inact && (full() || has('cli_ver'))) cl.forEach(c => { if (!G.has('c' + c.id)) get('c' + c.id, c.razon, c); });
    const out = [...G.values()];
    out.forEach(g => { const sts = g.items.map(i => i.st); g.all = MORD.filter(k => sts.includes(k)); g.st = g.all[0] || 'none'; });
    return out;
  }
  function mapMount(el, opt) { css(); MP.el = el; MP.only = (opt && opt.only) || ''; if (MP.only) MP.lay = MP.only; drawGeneral(); }
  async function drawGeneral() {
    const el = MP.el; if (!el || !el.isConnected) return;
    const lays = LAYERS.filter(l => l[2]()), all = mapData();
    if (MP.lay && !lays.some(l => l[0] === MP.lay)) MP.lay = '';
    const pts = all.filter(g => !MP.lay ? true : g.items.some(i => MST[i.st][2] === MP.lay)).map(g => { if (!MP.lay) return g; const sts = MORD.filter(k => MST[k][2] === MP.lay && g.items.some(i => i.st === k)); return Object.assign({}, g, { st: sts[0] || 'none', items: g.items.filter(i => MST[i.st][2] === MP.lay) }); });
    const used = MORD.filter(k => pts.some(p => p.st === k));
    const sinUb = pts.filter(p => !(p.lat && p.lng));
    el.innerHTML = `<div class="hx">${MP.only ? '' : `<div class="hx-seg" style="margin-bottom:8px;flex-wrap:wrap"><button type="button" data-ml="" class="${MP.lay ? '' : 'on'}">Todo</button>${lays.map(([k, l]) => `<button type="button" data-ml="${k}" class="${MP.lay === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`}
      ${full() || has('cli_ver') ? `<label style="display:inline-flex;gap:8px;align-items:center;font-size:14px;margin-bottom:8px;cursor:pointer"><input type="checkbox" data-mina ${MP.inact ? 'checked' : ''} style="width:18px;height:18px;min-height:0"> Mostrar clientes sin actividad (${all.filter(g => g.st === 'none').length})</label>` : ''}
      <div class="hx-row" style="gap:6px 14px;margin-bottom:8px;flex-wrap:wrap">${used.map(k => `<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px"><i style="width:12px;height:12px;border-radius:50%;background:${MST[k][1]};border:${k === 'none' ? '2px solid #fff;outline:1px solid #334155' : '1px solid #555'};display:inline-block;${k === 'srv_pend' ? 'box-shadow:0 0 0 3px rgba(229,72,77,.35)' : ''}"></i>${esc(MST[k][0])} (${pts.filter(p => p.st === k).length})</span>`).join('') || '<span class="hx-help">No hay clientes con actividad en tu área.</span>'}</div>
      <div data-mm style="height:${A().mobile ? '62vh' : '68vh'};border-radius:10px;overflow:hidden;border:1px solid var(--hl,#3a4250)"></div>
      <div class="hx-row" style="margin-top:8px;align-items:center"><button class="hx-b" data-mfit>Ver todos los clientes</button><span class="hx-help" data-mprog style="flex:1"></span></div>
      ${sinUb.length ? `<div class="hx-help" style="margin-top:6px"><b>${sinUb.length} sin ubicación</b> (tocá uno para marcarlo a mano): ${sinUb.slice(0, 80).map((p, i) => p.c ? `<button class="hx-b" data-mub="${esc(p.c.id)}" style="min-height:0;padding:2px 8px;margin:2px">${esc(p.name)}${p.c.direccion || p.c.localidad ? '' : ' · sin dirección'}</button>` : `<span style="margin:2px 6px 2px 0;display:inline-block">${esc(p.name)} (no está en Clientes)</span>`).join('')}${sinUb.length > 80 ? ' …' : ''}</div>` : ''}</div>`;
    el.querySelectorAll('[data-ml]').forEach(b => b.onclick = () => { MP.lay = b.dataset.ml; drawGeneral(); });
    const ina = el.querySelector('[data-mina]'); if (ina) ina.onchange = () => { MP.inact = ina.checked; drawGeneral(); };
    el.querySelectorAll('[data-mub]').forEach(b => b.onclick = () => { const c = (A().clientes ? A().clientes() : []).find(x => x.id === b.dataset.mub); if (c) ubicarCliente(c, drawGeneral); });
    let L; try { L = await root.HA.leaflet(); } catch (e) { el.querySelector('[data-mm]').innerHTML = `<p class="hx-help" style="padding:14px">${esc(e.message)}</p>`; return; }
    const mm = el.querySelector('[data-mm]'); if (!mm || !mm.isConnected) return;
    if (MP.map) { try { MP.map.remove(); } catch (e) {} }
    const map = MP.map = L.map(mm).setView([-34.57, -58.54], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    const ll = [];
    const addPt = p => {
      const big = p.st === 'srv_pend';
      const none = p.st === 'none';
      const m = L.circleMarker([p.lat, p.lng], { radius: big ? 11 : 8, color: big ? '#7f1d1d' : none ? '#ffffff' : '#1f2937', weight: big ? 3 : none ? 2.5 : 1.5, fillColor: MST[p.st][1], fillOpacity: 1 }).addTo(map);
      const items = p.items.slice().sort((a, b) => MORD.indexOf(a.st) - MORD.indexOf(b.st)).slice(0, 10);
      m.bindPopup(`<div style="min-width:210px;max-width:280px"><b>${esc(p.name)}</b>${p.dir ? `<br><small>${esc(p.dir)}${p.c && p.c.geoAprox ? ' (ubicación aproximada por localidad)' : ''}</small>` : ''}${items.map((it, i) => `<div style="margin-top:6px;border-left:4px solid ${MST[it.st][1]};padding-left:6px"><small style="opacity:.75">${esc(MST[it.st][0])}</small><br><a href="#" data-mi="${i}">${esc(it.t)}</a></div>`).join('') || '<div style="margin-top:6px"><small>Sin actividad</small></div>'}${p.items.length > 10 ? `<small>+ ${p.items.length - 10} más</small>` : ''}<div>${gpsHtml(p.lat, p.lng, p.name, p.dir)}${p.c ? `<a href="#" data-mfix style="display:inline-block;margin:6px 0 0;font-size:12px">Corregir ubicación</a>` : ''}</div></div>`);
      m.on('popupopen', e => { const pe = e.popup.getElement(); if (!pe) return; pe.querySelectorAll('[data-mi]').forEach(a => a.onclick = ev => { ev.preventDefault(); const it = items[+a.dataset.mi]; map.closePopup(); it.open && it.open(); });
        const fx = pe.querySelector('[data-mfix]'); if (fx) fx.onclick = ev => { ev.preventDefault(); map.closePopup(); ubicarCliente(p.c, drawGeneral); }; });
      ll.push([p.lat, p.lng]);
    };
    pts.filter(p => p.lat && p.lng).sort((a, b) => MORD.indexOf(b.st) - MORD.indexOf(a.st)).forEach(addPt);
    MP.addPt = addPt; MP.ll = ll;
    const fit = () => { if (ll.length) map.fitBounds(ll, { padding: [30, 30], maxZoom: 15 }); };
    fit(); el.querySelector('[data-mfit]').onclick = fit;
    setTimeout(() => map.invalidateSize(), 150);
    autoGeo(sinUb);
  }
  // Ubica TODOS los clientes sin coordenadas, de a uno (OpenStreetMap pide no más de 1 por segundo).
  // Si la dirección exacta no aparece, usa la localidad (queda marcado como aproximado). Los va agregando al mapa.
  async function autoGeo(list) {
    if (MP.geoBusy || !['cli_ver', 'cot_crear', 'rem_crear', 'srv_asignar'].some(has)) return;
    const todo = list.filter(p => p.c && (p.c.direccion || p.c.localidad || p.c.provincia) && !(HL.num(p.c.geoV) >= root.HA.GV() || p.c.geoManual)).sort((a, b) => (b.items.length > 0) - (a.items.length > 0)); if (!todo.length) return;
    MP.geoBusy = true; let n = 0, k = 0;
    const prog = () => { const e = MP.el && MP.el.querySelector('[data-mprog]'); if (e) e.textContent = k < todo.length ? `Ubicando clientes en el mapa: ${k} de ${todo.length}…` : `Listo: se ubicaron ${n} de ${todo.length}.`; };
    for (const p of todo) {
      if (!MP.el || !MP.el.isConnected || MP.el.closest('.hide')) break;
      prog();
      const g0 = await root.HA.geoCliente(p.c), g = g0, aprox = !!(g0 && g0.aprox);
      k++;
      try {
        await st().updateCliente(p.c.id, g ? { lat: g.lat, lng: g.lng, geoAprox: aprox, geoV: root.HA.GV(), geoFail: false } : { lat: null, lng: null, geoV: root.HA.GV(), geoFail: true });
        if (g) { n++; p.c.lat = g.lat; p.c.lng = g.lng; p.c.geoAprox = aprox; if (MP.addPt) MP.addPt(Object.assign({}, p, { lat: g.lat, lng: g.lng })); }
      } catch (e) {}
    }
    MP.geoBusy = false;
    if (n && MP.el && MP.el.isConnected && !MP.el.closest('.hide')) { await drawGeneral(); const e = MP.el.querySelector('[data-mprog]'); if (e) e.textContent = `Se ubicaron ${n} cliente${n > 1 ? 's' : ''} más.`; } else prog();
  }
  // Marcar a mano dónde está un cliente (buscar la dirección o tocar el mapa)
  async function ubicarCliente(c, after) {
    if (!c) return;
    let pos = c.lat && c.lng ? { lat: c.lat, lng: c.lng } : null;
    A().modal(`<div class="hx hx-dlg"><h3>Ubicación de ${esc(c.razon)}</h3>
      <div class="hx-row"><label style="flex:1 1 260px">Dirección<input data-d value="${esc(root.HA.cliDir(c))}"></label><button class="hx-b" data-bus style="align-self:end">Buscar</button></div>
      <p class="hx-help">Si el punto no queda bien, tocá en el mapa el lugar exacto.</p><div data-m style="height:300px;border-radius:8px;overflow:hidden"></div><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar ubicación</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, async (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        let L; try { L = await root.HA.leaflet(); } catch (e) { d.querySelector('[data-er]').textContent = e.message; return; }
        const map = L.map(d.querySelector('[data-m]')).setView(pos ? [pos.lat, pos.lng] : [-34.57, -58.54], pos ? 16 : 11);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
        let mk = pos ? L.circleMarker([pos.lat, pos.lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#e5484d', fillOpacity: 1 }).addTo(map) : null;
        const put = (lat, lng, z) => { pos = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }; if (mk) mk.setLatLng([lat, lng]); else mk = L.circleMarker([lat, lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#e5484d', fillOpacity: 1 }).addTo(map); if (z) map.setView([lat, lng], z); };
        map.on('click', e => put(e.latlng.lat, e.latlng.lng));
        setTimeout(() => map.invalidateSize(), 200);
        d.querySelector('[data-bus]').onclick = async () => { const g = await root.HA.geocode(d.querySelector('[data-d]').value); if (g) put(g.lat, g.lng, 16); else d.querySelector('[data-er]').textContent = 'No encontré esa dirección: tocá el lugar en el mapa'; };
        d.querySelector('[data-ok]').onclick = async () => {
          if (!pos) { d.querySelector('[data-er]').textContent = 'Buscá la dirección o tocá el mapa'; return; }
          try { await st().updateCliente(c.id, { lat: pos.lat, lng: pos.lng, geoAprox: false, geoV: root.HA.GV(), geoManual: true, geoFail: false }); close(); A().toast('Ubicación guardada'); if (after) setTimeout(after, 400); }
          catch (x) { d.querySelector('[data-er]').textContent = A().errMsg ? A().errMsg(x) : x.message; }
        };
      });
  }
  /* ================= Costo de viaje (servicio técnico) ================= */
  const VJ = { el: null, res: null };
  const pesos = v => '$ ' + Math.round(HL.num(v)).toLocaleString('es-AR');
  const vehs = () => ((O.config() || {}).vehiculos || []).filter(v => v && v.id);
  // Costo por km sin carga: combustible + cubiertas + service (aceite y filtros) + mantenimiento extra
  const kmComb = v => HL.num(v.autonomia) > 0 ? HL.num(v.tanque) / HL.num(v.autonomia) : 0;
  const kmCub = v => HL.num(v.cubVida) > 0 ? HL.num(v.cubCosto) / HL.num(v.cubVida) : 0;
  const kmServ = v => (HL.num(v.servKm) > 0 ? HL.num(v.servCosto) / HL.num(v.servKm) : 0) + HL.num(v.extraKm);
  const costoKm = v => kmComb(v) + kmCub(v) + kmServ(v);
  const cargaPct = v => v.cargaPct == null || v.cargaPct === '' ? 20 : HL.num(v.cargaPct);
  const CARGA = [['no', 'Sin carga'], ['ida', 'Con carga a la ida (vuelve vacío)'], ['ambas', 'Con carga ida y vuelta']];
  async function baseLoc() {
    const c = O.config() || {}; if (c.base && c.base.lat) return c.base;
    const dir = 'Billinghurst, San Martín, Buenos Aires', g = await root.HA.geocode(dir);
    return g ? { lat: g.lat, lng: g.lng, dir } : { lat: -34.5745, lng: -58.5383, dir };
  }
  const haversine = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b.lat - a.lat), dn = r(b.lng - a.lng); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  // Distancia por calle (OpenStreetMap); si no responde, línea recta × 1,3
  async function ruta(a, b) {
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=false`); const j = await r.json();
      if (j && j.routes && j.routes[0]) return { km: j.routes[0].distance / 1000, min: j.routes[0].duration / 60, aprox: false };
    } catch (e) {}
    const km = haversine(a, b) * 1.3; return { km, min: km / 40 * 60, aprox: true };
  }
  // carga: 'no' | 'ida' | 'ambas'. Con carga el combustible sube el % del vehículo y las cubiertas se gastan un 10 % más
  function calcViaje(v, km, idaVuelta, peajes, carga) {
    const tramos = idaVuelta ? 2 : 1, k = HL.round2(km * tramos), kc = carga === 'ambas' ? k : carga === 'ida' ? km : 0, f = 1 + cargaPct(v) / 100;
    const comb = kmComb(v) * (k - kc) + kmComb(v) * kc * f, cub = kmCub(v) * (k - kc) + kmCub(v) * kc * 1.1, ext = kmServ(v) * k;
    return { km: k, kmCarga: kc, carga: carga || 'no', comb, cub, ext, peajes: HL.num(peajes), total: comb + cub + ext + HL.num(peajes) };
  }
  async function destinoDe(txt) {
    const cl = (A().clientes ? A().clientes() : []).find(c => nrm(c.razon) === nrm(txt));
    if (cl && cl.lat) return { lat: cl.lat, lng: cl.lng, name: cl.razon };
    const g = cl ? await root.HA.geoCliente(cl) : await root.HA.geocode(txt); return g ? Object.assign({ name: cl ? cl.razon : txt }, g) : null;
  }
  function viajesMount(el) { css(); VJ.el = el; drawViajes(); }
  function drawViajes() {
    const el = VJ.el; if (!el || !el.isConnected) return;
    const V = vehs(), cl = (A().clientes ? A().clientes() : []).filter(c => !c.deleted), c = O.config() || {}, r = VJ.res;
    el.innerHTML = `<div class="hx" style="display:grid;gap:16px">
      <div class="hp-sec"><div class="hx-row" style="align-items:center"><h3 style="flex:1">Calcular costo de un viaje</h3></div>
        <div class="hx-row"><label style="flex:2 1 240px">Destino (cliente o dirección)<input data-vd list="hpCli" placeholder="Elegí un cliente o escribí una dirección"></label>
        <label style="flex:1 1 160px">Vehículo<select data-vv>${V.map(v => `<option value="${esc(v.id)}">${esc(v.nombre)}</option>`).join('') || '<option value="">— Cargá un vehículo abajo —</option>'}</select></label></div>
        <div class="hx-row" style="align-items:end"><label style="flex:1 1 220px">Carga<select data-vc>${CARGA.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label><label style="flex:0 1 160px">Peajes / estacionamiento ($)<input data-vp inputmode="decimal" placeholder="0"></label>
        <label style="display:flex;gap:8px;align-items:center;flex:0 0 auto"><input type="checkbox" data-viv checked style="width:18px;height:18px;min-height:0"> Ida y vuelta</label><button class="hx-b hxpri" data-vcalc>Calcular</button></div>
        <datalist id="hpCli">${cl.map(x => `<option value="${esc(x.razon)}"></option>`).join('')}</datalist>
        <div data-vres>${r ? resHtml(r) : '<p class="hx-help">Sale desde Ferrox (' + esc((c.base && c.base.dir) || 'Billinghurst, San Martín') + '). La distancia se calcula por calle.</p>'}</div></div>
      <div class="hp-sec"><div class="hx-row" style="align-items:center"><h3 style="flex:1">Vehículos</h3><button class="hx-b" data-vnew>+ Vehículo</button></div>
        <div class="hp-wrap"><table class="hp-tbl"><thead><tr><th>Vehículo</th><th>Tanque lleno</th><th>Autonomía</th><th>Cubiertas</th><th>Service</th><th>Costo por km</th><th></th></tr></thead><tbody>
        ${V.map(v => `<tr><td><b>${esc(v.nombre)}</b>${v.cubMedida ? `<br><small>cubiertas ${esc(v.cubMedida)}</small>` : ''}</td><td>${esc(pesos(v.tanque))}</td><td>${esc(HL.fmtQty(v.autonomia))} km<br><small>con carga +${esc(HL.fmtQty(cargaPct(v)))} %</small></td><td>${esc(pesos(v.cubCosto))} el juego · ${esc(HL.fmtQty(v.cubVida))} km</td><td>${HL.num(v.servKm) ? `${esc(pesos(v.servCosto))} c/ ${esc(HL.fmtQty(v.servKm))} km` : '—'}</td><td><b>${esc(pesos(costoKm(v)))}</b>/km vacío<br><small>${esc(pesos(kmComb(v) * (1 + cargaPct(v) / 100) + kmCub(v) * 1.1 + kmServ(v)))}/km cargado</small></td>
          <td class="w" style="white-space:nowrap"><button class="hx-b" data-ved="${esc(v.id)}">Editar</button> <button class="hx-b" data-vdel="${esc(v.id)}" aria-label="Borrar">✕</button></td></tr>`).join('') || '<tr><td colspan="7" class="hx-m">Todavía no hay vehículos.</td></tr>'}
        </tbody></table></div>
        <p class="hx-help">Costo por km = tanque lleno ÷ autonomía + juego de cubiertas ÷ km que duran + service ÷ km entre services. Con carga, el combustible sube el % que cargues en el vehículo (20 % si no ponés nada) y las cubiertas se gastan un 10 % más. Actualizá el precio del tanque cuando cambie el combustible.</p>
        <div class="hx-row" style="align-items:end"><label style="flex:1 1 260px">Punto de salida<input data-vb value="${esc((c.base && c.base.dir) || 'Billinghurst, San Martín, Buenos Aires')}"></label><button class="hx-b" data-vbs>Guardar salida</button></div></div></div>`;
    el.querySelector('[data-vnew]').onclick = () => vehDialog(null);
    el.querySelectorAll('[data-ved]').forEach(b => b.onclick = () => vehDialog(V.find(v => v.id === b.dataset.ved)));
    el.querySelectorAll('[data-vdel]').forEach(b => b.onclick = async () => { const v = V.find(x => x.id === b.dataset.vdel); if (!(await A().confirm('Borrar vehículo', `¿Borrar ${v.nombre}?`, 'Borrar', true))) return; await saveVehs(V.filter(x => x.id !== v.id)); drawViajes(); });
    el.querySelector('[data-vbs]').onclick = async () => { const dir = el.querySelector('[data-vb]').value.trim(), g = await root.HA.geocode(dir); if (!g) { A().toast('No encontré esa dirección'); return; } try { await st().saveConfig({ base: { lat: g.lat, lng: g.lng, dir } }); (O.config() || {}).base = { lat: g.lat, lng: g.lng, dir }; A().toast('Punto de salida guardado'); } catch (e) { A().toast(A().errMsg ? A().errMsg(e) : e.message); } };
    el.querySelector('[data-vcalc]').onclick = async () => {
      const v = V.find(x => x.id === el.querySelector('[data-vv]').value); if (!v) { A().toast('Cargá un vehículo primero'); return; }
      const box = el.querySelector('[data-vres]'); box.innerHTML = '<p class="hx-help">Calculando…</p>';
      const d = await destinoDe(el.querySelector('[data-vd]').value.trim()); if (!d) { box.innerHTML = '<p class="hx-r">No encontré ese destino. Probá con la dirección completa.</p>'; return; }
      const b = await baseLoc(), rt = await ruta(b, d), iv = el.querySelector('[data-viv]').checked;
      VJ.res = Object.assign({ dest: d.name, veh: v.nombre, min: rt.min * (iv ? 2 : 1), aprox: rt.aprox, iv }, calcViaje(v, rt.km, iv, el.querySelector('[data-vp]').value, el.querySelector('[data-vc]').value));
      box.innerHTML = resHtml(VJ.res);
    };
  }
  function resHtml(r) {
    return `<div class="hx-card" style="display:grid;gap:6px"><div><b>${esc(r.dest)}</b> · ${esc(r.veh)} · ${r.iv ? 'ida y vuelta' : 'solo ida'}</div>
      <div class="hx-kv"><span>Distancia</span><b>${esc(HL.fmtQty(Math.round(r.km)))} km${r.aprox ? ' (aprox.)' : ''}${r.kmCarga ? ` · ${esc(HL.fmtQty(Math.round(r.kmCarga)))} km con carga` : ''}</b><span>Tiempo de manejo</span><b>${esc(HL.fmtDur(r.min * 60e3))}</b>
      <span>Combustible</span><b>${esc(pesos(r.comb))}</b><span>Desgaste de cubiertas</span><b>${esc(pesos(r.cub))}</b>${r.ext ? `<span>Service y mantenimiento</span><b>${esc(pesos(r.ext))}</b>` : ''}${r.peajes ? `<span>Peajes / estac.</span><b>${esc(pesos(r.peajes))}</b>` : ''}
      <span>Total del viaje</span><b style="font-size:18px">${esc(pesos(r.total))}</b></div></div>`;
  }
  async function saveVehs(L) { const c = O.config() || {}; c.vehiculos = L; await st().saveConfig({ vehiculos: L }); }
  function vehDialog(v) {
    const x = v || { id: Date.now().toString(36), nombre: '', tanque: '', autonomia: '', cargaPct: 20, cubCosto: '', cubVida: '', cubMedida: '', servCosto: '', servKm: '', extraKm: '' };
    const f = (k, l, ph, num) => `<label>${l}<input data-f="${k}" ${num ? 'inputmode="decimal"' : ''} value="${esc(x[k] == null ? '' : String(x[k]).replace('.', ','))}" placeholder="${esc(ph || '')}"></label>`;
    A().modal(`<div class="hx hx-dlg"><h3>${v ? 'Editar vehículo' : 'Nuevo vehículo'}</h3>
      <div class="hx-row">${f('nombre', 'Nombre', 'Ej: Amarok')}</div>
      <div class="hx-h">COMBUSTIBLE</div>
      <div class="hx-row">${f('tanque', 'Costo del tanque lleno ($)', 'Ej: 95000', 1)}${f('autonomia', 'Autonomía con el tanque, sin carga (km)', 'Ej: 750', 1)}${f('cargaPct', 'Consumo extra con carga (%)', 'Ej: 20', 1)}</div>
      <div class="hx-h">CUBIERTAS</div>
      <div class="hx-row">${f('cubMedida', 'Medida', 'Ej: 245/70 R16')}${f('cubCosto', 'Costo del juego completo ($)', 'Ej: 1200000', 1)}${f('cubVida', 'Cuántos km duran', 'Ej: 50000', 1)}</div>
      <div class="hx-h">SERVICE (aceite y filtros)</div>
      <div class="hx-row">${f('servCosto', 'Costo del service ($)', 'Ej: 180000', 1)}${f('servKm', 'Cada cuántos km', 'Ej: 10000', 1)}${f('extraKm', 'Otro mantenimiento por km ($, opcional)', 'Ej: 0', 1)}</div>
      <p class="hx-help">Con eso calcula el costo por km vacío y cargado. Lo fijo (seguro, patente, cuota) no entra porque no depende de los km.</p><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const o = { id: x.id }; d.querySelectorAll('[data-f]').forEach(i => { o[i.dataset.f] = ['nombre', 'cubMedida'].includes(i.dataset.f) ? i.value.trim() : HL.num(i.value); });
          if (!o.nombre) { d.querySelector('[data-er]').textContent = 'Poné el nombre'; return; }
          if (!(o.tanque > 0 && o.autonomia > 0)) { d.querySelector('[data-er]').textContent = 'Cargá el costo del tanque y la autonomía'; return; }
          const L = vehs().filter(z => z.id !== o.id).concat(o);
          try { await saveVehs(L); close(); A().toast('Vehículo guardado'); drawViajes(); } catch (e) { d.querySelector('[data-er]').textContent = A().errMsg ? A().errMsg(e) : e.message; }
        };
      });
  }
  // Tarjeta de costo de viaje dentro de un servicio
  function viajeCard(el, s) {
    if (!el) return; const V = vehs(), vj = s.viaje;
    el.innerHTML = `${vj ? `<p style="margin:0 0 8px"><b>${esc(pesos(vj.total))}</b> · ${esc(HL.fmtQty(Math.round(vj.km)))} km ${vj.iv ? 'ida y vuelta' : 'solo ida'} · ${esc(vj.veh || '')}${vj.carga && vj.carga !== 'no' ? ' · con carga' + (vj.carga === 'ida' ? ' a la ida' : '') : ''}${vj.peajes ? ' · peajes ' + esc(pesos(vj.peajes)) : ''}</p>` : '<p class="hx-help" style="margin:0 0 8px">Sin calcular.</p>'}
      <div class="hx-row" style="align-items:end"><label style="flex:1 1 150px">Vehículo<select data-cv>${V.map(v => `<option value="${esc(v.id)}" ${vj && vj.vehId === v.id ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('') || '<option value="">— Cargá vehículos en “Viajes” —</option>'}</select></label>
      <label style="flex:1 1 200px">Carga<select data-cg>${CARGA.map(([k, l]) => `<option value="${k}" ${(vj ? vj.carga : 'no') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      <label style="flex:0 1 120px">Peajes ($)<input data-cp inputmode="decimal" value="${vj && vj.peajes ? esc(vj.peajes) : ''}"></label>
      <label style="display:flex;gap:6px;align-items:center;flex:0 0 auto"><input type="checkbox" data-civ ${!vj || vj.iv ? 'checked' : ''} style="width:18px;height:18px;min-height:0"> Ida y vuelta</label>
      <button class="hx-b" data-cc>${vj ? 'Recalcular' : 'Calcular'}</button></div>`;
    el.querySelector('[data-cc]').onclick = async () => {
      const v = V.find(x => x.id === el.querySelector('[data-cv]').value); if (!v) { A().toast('Cargá un vehículo en la pestaña Viajes'); return; }
      let d = s.lat && s.lng ? { lat: s.lat, lng: s.lng } : await destinoDe(s.direccion || s.cliente || '');
      if (!d) { A().toast('Ubicá el servicio en el mapa primero'); return; }
      const b = await baseLoc(), rt = await ruta(b, d), iv = el.querySelector('[data-civ]').checked;
      const r = Object.assign({ veh: v.nombre, vehId: v.id, iv, aprox: rt.aprox, at: Date.now() }, calcViaje(v, rt.km, iv, el.querySelector('[data-cp]').value, el.querySelector('[data-cg]').value));
      try { await st().patchDoc('servicios', s.id, { viaje: r }); A().toast('Costo de viaje: ' + pesos(r.total)); } catch (e) { A().toast(A().errMsg ? A().errMsg(e) : e.message); }
    };
  }

  // Costo de viaje dentro de una cotización: se calcula y se elige cómo cobrarlo
  const VMODOS = [['item', 'Línea aparte en la cotización'], ['prorrateo', 'Sumarlo a los precios (no se ve)'], ['no', 'No cobrarlo (solo para saber)']];
  function viajeCot(el, ed, onChange) {
    css(); if (!el || !ed) return; const d = ed.data, V = vehs(), vj = d.viaje, usd = d.moneda === 'USD', puede = has('cot_crear');
    const mon = n => HL.money(n, d.moneda), vw = HL.quoteView(d);
    const prev = vj && vj.modo === 'prorrateo' && vw.factor !== 1 ? `<p class="hx-help" style="margin:4px 0 0">Precios unitarios con el viaje incluido (así salen en el PDF): ${vw.items.filter(it => HL.num(it.precioBase)).map((it, i) => `${esc(String(it.desc || 'Ítem ' + (i + 1)).slice(0, 40))} <b>${esc(mon(it.precio))}</b>`).join(' · ')}</p>` : '';
    el.innerHTML = `<div class="hx" style="display:grid;gap:8px">
      ${vj ? `<div class="hx-card" style="display:grid;gap:6px"><div><b>Costo del viaje: ${esc(pesos(vj.costo))}</b> · ${esc(HL.fmtQty(Math.round(vj.km)))} km ${vj.iv ? 'ida y vuelta' : 'solo ida'}${vj.aprox ? ' (aprox.)' : ''} · ${esc(vj.veh || '')}${vj.carga && vj.carga !== 'no' ? ' · con carga' : ''}${vj.peajes ? ' · peajes ' + esc(pesos(vj.peajes)) : ''}${vj.dest ? ' · a ' + esc(vj.dest) : ''}</div>
        <div class="hx-row" style="align-items:end">${usd ? `<label style="flex:0 1 150px">Dólar ($ por US$)<input data-vtc inputmode="decimal" value="${esc(vj.tc || '')}" ${puede ? '' : 'disabled'}></label>` : ''}
        <label style="flex:0 1 170px">A cobrar (${usd ? 'US$' : '$'})<input data-vm inputmode="decimal" value="${esc(String(vj.monto ?? '').replace('.', ','))}" ${puede ? '' : 'disabled'}></label>
        <label style="flex:1 1 230px">Cómo cobrarlo<select data-vmo ${puede ? '' : 'disabled'}>${VMODOS.map(([k, l]) => `<option value="${k}" ${vj.modo === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        ${puede ? '<button type="button" class="hx-b" data-vq aria-label="Quitar el viaje">Quitar</button>' : ''}</div>
        <p class="hx-help" style="margin:0">${vj.modo === 'item' ? `En la cotización sale como “${esc(HL.viajeLabel(vj))}”.` : vj.modo === 'prorrateo' ? 'Se reparte en los precios unitarios según lo que pesa cada ítem; el cliente no ve una línea de viaje.' : 'No se suma a la cotización.'}</p>${prev}</div>` : ''}
      ${puede ? `<div class="hx-row" style="align-items:end"><label style="flex:1 1 150px">Vehículo<select data-cv>${V.map(v => `<option value="${esc(v.id)}" ${vj && vj.vehId === v.id ? 'selected' : ''}>${esc(v.nombre)}</option>`).join('') || '<option value="">— Sin vehículos —</option>'}</select></label>
        <label style="flex:1 1 200px">Carga<select data-cg>${CARGA.map(([k, l]) => `<option value="${k}" ${(vj ? vj.carga : 'no') === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label style="flex:0 1 120px">Peajes ($)<input data-cp inputmode="decimal" value="${vj && vj.peajes ? esc(vj.peajes) : ''}"></label>
        <label style="display:flex;gap:6px;align-items:center;flex:0 0 auto"><input type="checkbox" data-civ ${!vj || vj.iv ? 'checked' : ''} style="width:18px;height:18px;min-height:0"> Ida y vuelta</label>
        <button type="button" class="hx-b ${vj ? '' : 'hxpri'}" data-cc>${vj ? 'Recalcular' : 'Calcular viaje'}</button></div>
        <p class="hx-help" style="margin:0">${V.length ? 'Va desde Ferrox hasta la dirección del cliente (o la que cargues arriba).' : 'Primero cargá un vehículo en Servicio técnico → Viajes.'}</p>` : ''}</div>`;
    const redo = () => { onChange(); setTimeout(() => { if (el.isConnected) viajeCot(el, ed, onChange); }, 0); };
    const conv = (costo, tc) => usd ? (HL.num(tc) > 0 ? HL.round2(costo / HL.num(tc)) : 0) : Math.round(costo);
    const q = sel => el.querySelector(sel);
    if (q('[data-vq]')) q('[data-vq]').onclick = () => { delete d.viaje; redo(); };
    if (q('[data-vmo]')) q('[data-vmo]').onchange = e => { d.viaje.modo = e.target.value; redo(); };
    if (q('[data-vm]')) q('[data-vm]').onchange = e => { d.viaje.monto = HL.num(e.target.value); redo(); };
    if (q('[data-vtc]')) q('[data-vtc]').onchange = e => { d.viaje.tc = HL.num(e.target.value); d.viaje.monto = conv(d.viaje.costo, d.viaje.tc); redo(); };
    if (q('[data-cc]')) q('[data-cc]').onclick = async () => {
      const v = V.find(x => x.id === q('[data-cv]').value); if (!v) { A().toast('Cargá un vehículo en Servicio técnico → Viajes'); return; }
      const c = d.cliente || {}, b0 = q('[data-cc]'); b0.disabled = true; b0.textContent = 'Calculando…';
      try {
        let dest = null; const cl = (A().clientes ? A().clientes() : []).find(x => !x.deleted && ((d.clienteId && x.id === d.clienteId) || nrm(x.razon) === nrm(c.razon)));
        const dirTxt = [c.direccion, c.localidad].filter(x => String(x || '').trim()).join(', ');
        if (cl && cl.lat && (!dirTxt || nrm(cl.direccion) === nrm(c.direccion))) dest = { lat: cl.lat, lng: cl.lng, name: cl.razon };
        if (!dest && dirTxt) { const g = await root.HA.geocode(dirTxt); if (g) dest = Object.assign({ name: c.razon || dirTxt }, g); }
        if (!dest && cl) { const g = await root.HA.geoCliente(cl); if (g) dest = Object.assign({ name: cl.razon }, g); }
        if (!dest) { A().toast('No encontré la dirección: cargá Dirección y Localidad del cliente'); return; }
        const b = await baseLoc(), rt = await ruta(b, dest), iv = q('[data-civ]').checked;
        const r = calcViaje(v, rt.km, iv, q('[data-cp]').value, q('[data-cg]').value), old = d.viaje || {};
        const tc = old.tc || 0;
        d.viaje = { costo: Math.round(r.total), km: r.km, kmCarga: r.kmCarga, carga: r.carga, peajes: r.peajes, iv, aprox: rt.aprox, veh: v.nombre, vehId: v.id, dest: dest.name || '', at: Date.now(),
          modo: old.modo || 'item', tc, monto: conv(r.total, tc) };
        if (usd && !tc) A().toast('Cotización en dólares: poné el valor del dólar para pasar el viaje a US$');
        redo();
      } finally { if (b0.isConnected) { b0.disabled = false; } }
    };
  }

  // Qué puede ver cada uno: socios y admin todo; los demás, la lista de permisos que les marcó el admin
  const has = p => HL.permsOf(O.me()).includes(p);
  const full = () => { const r = (O.me() || {}).rol; return r === 'socio' || r === 'admin'; };
  const TAB_PERM = { mapa: 'mapa', cotizaciones: 'cot_ver', remitos: 'rem_ver', clientes: 'cli_ver', produccion: 'prod_ver', calendario: 'cal_ver', servicios: 'srv_ver', stock: 'stock_ver', compras: 'compras_ver', ventas: 'ventas_ver', chapas: 'chapas', chat: 'chat', media: 'media', ajustes: 'ajustes', registro: 'registro' };
  const can = tab => { if (tab === 'admin') return (O.me() || {}).rol === 'admin'; if (tab === 'precios') return has('precios_ver') || has('costos_ver'); const p = TAB_PERM[tab]; return p ? has(p) : full(); };
  const firstTab = () => ['cotizaciones', 'produccion', 'servicios', 'remitos', 'compras', 'stock', 'chapas', 'calendario', 'chat', 'media'].find(can) || 'chat';
  const isProd = () => !full() && !has('cot_ver') && has('prod_ver');
  // Clases en <body>: "no-<permiso>" para esconder lo marcado con data-need="<permiso>"
  function applyPerms() {
    const b = document.body; [...b.classList].filter(c => c.startsWith('no-')).forEach(c => b.classList.remove(c));
    HL.PERM_KEYS.forEach(p => { if (!has(p)) b.classList.add('no-' + p); });
    if (!document.getElementById('hp-need')) { const st = document.createElement('style'); st.id = 'hp-need'; st.textContent = HL.PERM_KEYS.map(p => `body.no-${p} [data-need~="${p}"]`).join(',') + '{display:none!important}'; document.head.appendChild(st); }
  }
  // Productos sin costos para quien no tiene permiso
  const prodView = list => has('costos_ver') ? list : (list || []).map(p => Object.assign({}, p, { costo: null, comprasTotal: null, margen: null, costoRef: null }));

  root.HP = {
    init(o) { O = Object.assign(O, o); css(); },
    chipsHtml, procsButton, procsText, bindProcs, procsDialog,
    planosMount, planosReset, planosCount,
    quitarProd, costDialog, costRefText, setMargen,
    rolesList: () => AD.roles, gpsHtml, ubicarCliente, viajesMount, viajeCard, viajeCot, mapMount, mapRefresh: () => { if (MP.el && MP.el.isConnected && !MP.el.closest('.hide')) drawGeneral(); }, checkNudges, adminMount, adminStart, adminReset, sessionStart, sessionEnd, can, has, full, firstTab, isProd, applyPerms, prodView
  };
})(this);
