// Ferrox Hornero — calendario, servicios técnicos, pedidos a proveedores, novedades y preferencias.
// Compartido por la app de PC (desktop.html) y la de celular (index.html). Usa el adaptador de HT.init.
(function (root) {
  const HL = root.HL, HT = root.HT, I = HT._i, esc = I.esc;
  const A = () => I.A();
  const D = { servicios: [], pedidos: [], eventos: [], users: [] };
  const T = HL.CAL_TIPOS;
  const today = () => HL.todayISO();
  const me = () => A().me() || {};
  const fmtD = f => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); if (!m) return ''; const d = new Date(+m[1], +m[2] - 1, +m[3]); return d.toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' }); };
  const dayName = f => { const t = today(); if (f === t) return 'Hoy'; const d = new Date(); d.setDate(d.getDate() + 1); if (f === HL.todayISO(d)) return 'Mañana'; return fmtD(f); };
  const endMs = it => HL.arMs(it.fecha, it.hora || '23:59');
  const late = it => !it.done && endMs(it) < Date.now();
  const products = () => (A().products ? A().products() : []).filter(p => p.activo !== false);
  const prodName = p => `${p.codigo ? p.codigo + ' · ' : ''}${p.nombre || ''}`;

  const CSS = `
.ha{--hl:var(--stroke,var(--line));--hm:var(--ink2,var(--mute));--hc:var(--card);--hf:var(--field);--ha:var(--acc,var(--red))}
.ha .ha-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.ha .ha-bar h3{margin:0 6px;font-size:20px;min-width:170px}
.ha-chips{display:flex;gap:6px;flex-wrap:wrap}
.ha-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--hl);background:var(--hc);color:inherit;border-radius:99px;padding:4px 11px;font:inherit;font-size:13px;cursor:pointer}
.ha-chip i{width:10px;height:10px;border-radius:50%;display:inline-block}.ha-chip.off{opacity:.45}.ha-chip.off i{background:transparent!important;border:2px solid currentColor}
.ha-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--hl);border-radius:12px;overflow:hidden;background:var(--hl);gap:1px}
.ha-grid .wd{background:var(--hc);text-align:center;font-size:12px;color:var(--hm);padding:6px 0;font-weight:700}
.ha-day{background:var(--hc);min-height:96px;padding:4px 5px;cursor:pointer;display:flex;flex-direction:column;gap:2px;border:0;text-align:left;color:inherit;font:inherit;position:relative}
.ha-day.out{opacity:.45}.ha-day:hover{background:var(--hf)}.ha-day.sel{box-shadow:inset 0 0 0 2px var(--ha)}
.ha-day .ha-n{font-size:13px;font-weight:700}.ha-day.hoy .ha-n{background:var(--ha);color:#fff;border-radius:99px;padding:0 7px;align-self:flex-start}
.ha-pill{font-size:11px;line-height:1.25;border-radius:5px;padding:1px 5px;color:#fff;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.ha-pill.done{opacity:.45;text-decoration:line-through}
.ha-more{font-size:11px;color:var(--hm)}
.ha-dots{display:none;gap:3px;flex-wrap:wrap}.ha-dots i{width:7px;height:7px;border-radius:50%}
.ha-list{display:grid;gap:6px;margin-top:12px}
.ha-it{display:grid;grid-template-columns:6px 64px minmax(0,1fr) auto;gap:10px;align-items:center;border:1px solid var(--hl);background:var(--hc);border-radius:10px;padding:8px 12px 8px 0;cursor:pointer;color:inherit;font:inherit;text-align:left;width:100%;overflow:hidden}
.ha-it .c{align-self:stretch;margin:-8px 0}.ha-it .h{font-size:13px;color:var(--hm);text-align:center}.ha-it b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ha-it small{display:block;color:var(--hm);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ha-it .ha-r{text-align:right;font-size:12px;white-space:nowrap}.ha-it.done{opacity:.55}.ha-it .late{color:#e5484d;font-weight:700}
.ha-who{display:inline-block;border:1px solid var(--hl);border-radius:99px;padding:1px 8px;font-size:12px}
.ha-sec{font-size:12px;letter-spacing:.08em;font-weight:700;color:var(--hm);margin:14px 0 2px}
.ha-tag{display:inline-block;border-radius:99px;padding:1px 9px;font-size:12px;font-weight:700;color:#fff}
.ha-srv{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;border:1px solid var(--hl);border-left:5px solid #a970ff;background:var(--hc);border-radius:10px;padding:10px 14px;cursor:pointer;color:inherit;font:inherit;text-align:left;width:100%}
.ha-srv.on{box-shadow:0 0 0 2px #a970ff}.ha-srv b{font-size:16px}.ha-srv small{color:var(--hm);display:block}
.ha-tbl{width:100%;border-collapse:collapse;font-size:14px}.ha-tbl th,.ha-tbl td{border-bottom:1px solid var(--hl);padding:6px 6px;text-align:left;vertical-align:middle}.ha-tbl th{font-size:12px;color:var(--hm)}
.ha-tbl tr.hl td{background:color-mix(in srgb,#a970ff 20%,transparent)}
.ha-irow{display:grid;grid-template-columns:minmax(0,1fr) 90px 100px 36px;gap:6px;align-items:end}
.ha-irow input{min-height:40px;border:1px solid var(--hl);border-radius:7px;background:var(--hf);padding:6px 10px;color:inherit;font:inherit;width:100%}
.ha-st{font-size:12px;border-radius:99px;padding:1px 8px;border:1px solid currentColor;white-space:nowrap}
.ha-ped{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;border:1px solid var(--hl);border-left:5px solid #f5a524;background:var(--hc);border-radius:10px;padding:10px 14px}
.ha-ped small{color:var(--hm);display:block}.ha-ped .acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:center}
.ha-pref{display:grid;gap:10px}.ha-pref label.ck{display:flex;gap:8px;align-items:center;font-size:14px}.ha-pref .tp{border:1px solid var(--hl);border-radius:10px;padding:10px 12px;display:grid;gap:6px}
.ha-res{color:#a970ff;font-weight:700;cursor:pointer;text-decoration:underline;border:0;background:none;font:inherit;padding:0}
.ha-co{display:grid;gap:8px}.ha-co .ln{display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px;align-items:center;border:1px solid var(--hl);border-radius:9px;padding:8px 10px}
.ha-co .ln input{min-height:38px;border:1px solid var(--hl);border-radius:7px;background:var(--hf);padding:4px 8px;color:inherit;font:inherit;width:100%}
@media (max-width:760px){.ha-day{min-height:48px;padding:3px}.ha-day .ha-pill,.ha-day .ha-more{display:none}.ha-dots{display:flex}.ha .ha-bar h3{min-width:0;font-size:17px;flex:1}.ha-it{grid-template-columns:6px 52px minmax(0,1fr)}.ha-it .ha-r{grid-column:3;text-align:left}.ha-irow{grid-template-columns:minmax(0,1fr) 70px 36px}.ha-irow .cu{display:none}}
`;
  let cssDone = false;
  function css() { if (cssDone || document.getElementById('ha-css')) return; cssDone = true; const s = document.createElement('style'); s.id = 'ha-css'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------- equipo (para asignar responsables) ---------- */
  function team() {
    const m = new Map();
    D.users.forEach(u => { if (u.id && u.name) m.set(u.id, u.name); });
    const add = (uid, name) => { if (uid && name && !m.has(uid)) m.set(uid, name); };
    (A().quotes ? A().quotes() : []).forEach(d => { add(d.createdBy, d.createdByName); add(d.updatedBy, d.updatedByName); });
    (A().jobs ? A().jobs() : []).forEach(d => { add(d.createdBy, d.createdByName); add(d.updatedBy, d.updatedByName); });
    const u = me(); add(u.uid, u.name);
    return [...m.entries()].map(([uid, name]) => ({ uid, name })).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }
  const whoOpts = sel => `<option value="">— Sin asignar —</option>` + team().map(t => `<option value="${esc(t.uid)}" ${sel === t.uid ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
  const whoName = uid => (team().find(t => t.uid === uid) || {}).name || '';

  /* ---------- datos ---------- */
  function items() { return HL.calItems({ jobs: A().jobs ? A().jobs() : [], servicios: D.servicios, pedidos: D.pedidos, eventos: D.eventos }); }
  function set(kind, list) {
    const prev = D[kind]; D[kind] = list || [];
    if (kind === 'users') { HT.usersSet(D.users); }
    if (kind === 'servicios' && root.HT) setTimeout(checkPending, 400);
    detectNewCal();
    refreshViews(kind);
    return prev;
  }
  function refreshViews(kind) {
    if (CAL.el && visible(CAL.el)) renderCal();
    if (SV.el && visible(SV.el) && (kind === 'servicios' || kind === 'products' || !kind)) renderSrv();
    if (PD.el && visible(PD.el) && (kind === 'pedidos' || !kind)) renderPed();
    if (PF.el && visible(PF.el) && kind === 'users') renderPrefs();
    if (JD.el && visible(JD.el)) renderJobDates();
    novRefresh();
  }
  const visible = el => el && el.isConnected && !el.closest('.hide');
  // Aviso emergente cuando otro agrega algo al calendario (con la app abierta)
  const NC = { seen: null, t0: 0 };
  function detectNewCal() {
    const its = items(), u = me().uid; if (!u) return;
    if (!NC.seen) { NC.seen = new Set(its.map(i => i.key + i.fecha)); NC.t0 = Date.now(); return; }
    its.forEach(i => {
      const k = i.key + i.fecha; if (NC.seen.has(k)) return; NC.seen.add(k);
      if (i.by && i.by !== u && (i.at || 0) > NC.t0 - 60000 && !i.done) I.popup('Nuevo en el calendario', `${T[i.tipo].short}: ${i.titulo} · ${dayName(i.fecha)}${i.hora ? ' ' + i.hora : ''}${i.asignadoName ? ' · ' + i.asignadoName : ''}`, () => openItem(i));
    });
  }
  // Aviso push a los otros dos cuando se agenda algo
  function avisar(it) {
    const u = me();
    A().store().push && A().store().push({ tipo: 'calendario', title: 'Nuevo en el calendario', body: `${u.name || ''} agendó ${T[it.tipo].short.toLowerCase()}: ${it.titulo} · ${HL.fmtDate(it.fecha)}${it.hora ? ' ' + it.hora : ''}${it.asignadoName ? ' · a cargo de ' + it.asignadoName : ''}` });
  }

  /* ================= Calendario ================= */
  const CAL = { el: null, y: 0, m: 0, sel: '', off: {}, mine: false };
  function calMount(el) { css(); CAL.el = el; if (!CAL.y) { const d = new Date(); CAL.y = d.getFullYear(); CAL.m = d.getMonth(); CAL.sel = today(); } renderCal(); }
  function renderCal() {
    const el = CAL.el; if (!el) return;
    const all = items().filter(i => !CAL.off[i.tipo] && (!CAL.mine || !i.asignado || i.asignado === me().uid));
    const by = {}; all.forEach(i => (by[i.fecha] = by[i.fecha] || []).push(i));
    const first = new Date(CAL.y, CAL.m, 1), start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    let cells = '';
    for (let k = 0; k < 42; k++) {
      const d = new Date(start); d.setDate(start.getDate() + k); const f = HL.todayISO(d), L = by[f] || [];
      if (k === 35 && d.getMonth() !== CAL.m) break;
      cells += `<button class="ha-day ${d.getMonth() !== CAL.m ? 'out' : ''} ${f === today() ? 'hoy' : ''} ${f === CAL.sel ? 'sel' : ''}" data-d="${f}" aria-label="${esc(fmtD(f))}${L.length ? ', ' + L.length + ' eventos' : ''}"><span class="ha-n">${d.getDate()}</span>
        ${L.slice(0, 3).map(i => `<span class="ha-pill ${i.done ? 'done' : ''}" style="background:${T[i.tipo].color}">${esc((i.hora ? i.hora + ' ' : '') + i.titulo)}</span>`).join('')}${L.length > 3 ? `<span class="ha-more">+${L.length - 3} más</span>` : ''}
        <span class="ha-dots">${L.slice(0, 6).map(i => `<i style="background:${T[i.tipo].color};opacity:${i.done ? .4 : 1}"></i>`).join('')}</span></button>`;
    }
    const mes0 = first.toLocaleDateString('es-AR', { month: A().mobile ? 'short' : 'long', year: 'numeric' }).replace('.', ''), mes = mes0.charAt(0).toUpperCase() + mes0.slice(1);
    const dayL = by[CAL.sel] || [];
    const prox = all.filter(i => !i.done && i.fecha > CAL.sel && i.fecha <= HL.todayISO(new Date(Date.now() + 14 * 864e5))).slice(0, 30);
    const atras = all.filter(i => late(i) && i.fecha < today());
    const seen = novPrev('calendario');
    el.innerHTML = `<div class="ha">
      <div class="ha-bar"><button class="hx-b" data-cm="-1" aria-label="Mes anterior">‹</button><h3>${esc(mes)}</h3><button class="hx-b" data-cm="1" aria-label="Mes siguiente">›</button><button class="hx-b" data-cm="0">Hoy</button>
        <span style="flex:1"></span><button class="hx-b hxpri" data-cadd>+ Agendar</button></div>
      <div class="ha-bar ha-chips">${Object.entries(T).map(([k, t]) => `<button class="ha-chip ${CAL.off[k] ? 'off' : ''}" data-ct="${k}"><i style="background:${t.color}"></i>${esc(t.short)}</button>`).join('')}
        <button class="ha-chip ${CAL.mine ? '' : 'off'}" data-cmine>👤 Solo lo mío</button></div>
      <div class="ha-grid">${['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(w => `<div class="wd">${w}</div>`).join('')}${cells}</div>
      ${atras.length ? `<div class="ha-sec" style="color:#e5484d">ATRASADO (${atras.length})</div><div class="ha-list">${atras.map(i => itRow(i, seen)).join('')}</div>` : ''}
      <div class="ha-sec">${esc(dayName(CAL.sel).toUpperCase())}</div>
      <div class="ha-list">${dayL.map(i => itRow(i, seen)).join('') || '<p class="hx-help">Nada agendado este día.</p>'}</div>
      <div class="ha-sec">PRÓXIMOS 14 DÍAS</div>
      <div class="ha-list">${prox.map(i => itRow(i, seen, true)).join('') || '<p class="hx-help">Nada en las próximas dos semanas.</p>'}</div></div>`;
    el.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { const v = +b.dataset.cm; if (!v) { const d = new Date(); CAL.y = d.getFullYear(); CAL.m = d.getMonth(); CAL.sel = today(); } else { const d = new Date(CAL.y, CAL.m + v, 1); CAL.y = d.getFullYear(); CAL.m = d.getMonth(); } renderCal(); });
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { CAL.sel = b.dataset.d; renderCal(); });
    el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { CAL.off[b.dataset.ct] = !CAL.off[b.dataset.ct]; renderCal(); });
    el.querySelector('[data-cmine]').onclick = () => { CAL.mine = !CAL.mine; renderCal(); };
    el.querySelector('[data-cadd]').onclick = () => agendar(CAL.sel);
    el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { const i = items().find(x => x.key === b.dataset.it); if (i) openItem(i); });
  }
  function itRow(i, seen, showDay) {
    const isNew = seen != null && i.by && i.by !== me().uid && (i.at || 0) > seen;
    return `<button class="ha-it ${i.done ? 'done' : ''} ${isNew ? 'hx-new' : ''}" data-it="${esc(i.key)}"><span class="c" style="background:${T[i.tipo].color}"></span>
      <span class="h">${showDay ? esc(dayName(i.fecha)) + '<br>' : ''}${esc(i.hora || '—')}</span>
      <span><b>${esc(i.titulo)}</b><small><span style="color:${T[i.tipo].color};font-weight:700">${esc(T[i.tipo].short)}</span>${i.sub ? ' · ' + esc(i.sub) : ''}</small></span>
      <span class="ha-r">${i.asignadoName ? `<span class="ha-who">${esc(i.asignadoName)}</span>` : '<span class="hx-m">sin asignar</span>'}<br>${i.done ? '<span class="hx-g">✓ listo</span>' : late(i) ? '<span class="late">atrasado</span>' : ''}</span></button>`;
  }
  function openItem(i) {
    const src = i.src, col = src.col;
    const extra = col === 'seguimiento' ? `<button class="${A().btn.sec}" data-go="job">Ver producción</button><button class="${A().btn.sec}" data-go="fechas">Cambiar fechas</button>`
      : col === 'servicios' ? `<button class="${A().btn.sec}" data-go="srv">Abrir servicio</button>`
      : col === 'pedidos' ? `${i.done ? '' : `<button class="${A().btn.pri}" data-go="recibido">Llegó: cargar al stock</button>`}<button class="${A().btn.sec}" data-go="ped">Editar pedido</button>`
      : `<button class="${A().btn.sec}" data-go="ev">Editar</button>${i.done ? '' : `<button class="${A().btn.sec}" data-go="evdone">Marcar hecho</button>`}`;
    A().modal(`<div class="hx hx-dlg"><h3><span class="ha-tag" style="background:${T[i.tipo].color}">${esc(T[i.tipo].label)}</span></h3>
      <div><b style="font-size:18px">${esc(i.titulo)}</b>${i.sub ? `<p class="hx-help" style="margin-top:4px">${esc(i.sub)}</p>` : ''}</div>
      <div class="hx-kv"><span>Fecha</span><b>${esc(fmtD(i.fecha))}${i.hora ? ' · ' + esc(i.hora) : ''}</b><span>A cargo de</span><b>${esc(i.asignadoName || 'sin asignar')}</b><span>Estado</span><b>${i.done ? 'Listo' : late(i) ? '<span style="color:#e5484d">Atrasado</span>' : 'Pendiente'}</b></div>
      <div class="hx-row">${extra}${i.cotId || col !== 'pedidos' && col !== 'eventos' ? `<button class="${A().btn.sec}" data-go="chat">Chat</button>` : ''}</div></div>`,
      `<button class="${A().btn.sec}" data-x>Cerrar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => {
          const g = b.dataset.go; close();
          const job = col === 'seguimiento' ? (A().jobs() || []).find(j => j.id === src.id) : null;
          if (g === 'job') A().openJob(src.id);
          else if (g === 'fechas') jobDatesDialog(job);
          else if (g === 'srv') openServicio(src.id);
          else if (g === 'recibido') recibirPedido(D.pedidos.find(p => p.id === src.id));
          else if (g === 'ped') pedidoDialog(D.pedidos.find(p => p.id === src.id));
          else if (g === 'ev') eventoDialog(D.eventos.find(p => p.id === src.id));
          else if (g === 'evdone') { try { await A().store().patchDoc('eventos', src.id, { done: true }); A().toast('Marcado como hecho'); } catch (x) { A().toast(A().errMsg(x)); } }
          else if (g === 'chat') { if (col === 'servicios') I.openHilo(I.hiloOf({ tipo: 'srv', id: src.id })); else if (job) I.openHilo(I.hiloOf({ tipo: 'job', id: job.id })); else if (i.cotId) I.openHilo('c_' + i.cotId); else I.openHilo('g'); }
        });
      });
  }
  // "+ Agendar": elegir qué se agenda
  function agendar(fecha) {
    const jobs = (A().jobs() || []).filter(j => !j.deleted && !HL.jobProgress(j).finished);
    const srvs = D.servicios.filter(s => !s.deleted && s.estado === 'pendiente');
    A().modal(`<div class="hx hx-dlg"><h3>¿Qué querés agendar?</h3><div class="hx-pk">
      <button data-ag="job"><span class="ha-tag" style="background:${T.limite.color}">Límite / entrega</span><span>Fecha límite o entrega estimada de un trabajo en producción<small>${jobs.length} trabajos en curso</small></span></button>
      <button data-ag="srv"><span class="ha-tag" style="background:${T.servicio.color}">Servicio</span><span>Fecha y responsable de un servicio técnico<small>${srvs.length} servicios pendientes</small></span></button>
      <button data-ag="ped"><span class="ha-tag" style="background:${T.proveedor.color}">Proveedor</span><span>Cuándo llega un pedido de un proveedor</span></button>
      <button data-ag="otro"><span class="ha-tag" style="background:${T.otro.color}">Otro</span><span>Cualquier otra cosa (visita, reunión, recordatorio)</span></button></div></div>`,
      `<button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelectorAll('[data-ag]').forEach(b => b.onclick = () => {
          const k = b.dataset.ag; close();
          if (k === 'job') pickList('Elegí el trabajo', jobs.map(j => ({ id: j.id, t: I.jobLabel(j), s: j.titulo || '' })), id => jobDatesDialog(jobs.find(j => j.id === id), fecha));
          else if (k === 'srv') pickList('Elegí el servicio', srvs.map(s => ({ id: s.id, t: HL.srvLabel(s.numero) + (s.cliente ? ' · ' + s.cliente : ''), s: s.fecha ? 'Agendado ' + HL.fmtDate(s.fecha) : 'Sin agendar' })), id => srvDialog(srvs.find(s => s.id === id), fecha));
          else if (k === 'ped') pedidoDialog(null, fecha);
          else eventoDialog(null, fecha);
        });
      });
  }
  function pickList(title, rows, cb) {
    if (!rows.length) { A().toast('No hay nada para elegir'); return; }
    A().modal(`<div class="hx hx-dlg"><h3>${esc(title)}</h3><input type="search" class="hx-ta" style="min-height:42px" data-q placeholder="Buscar"><div class="hx-pk" data-l></div></div>`,
      `<button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        const l = d.querySelector('[data-l]'), q = d.querySelector('[data-q]');
        const draw = () => { const f = q.value.trim().toLowerCase(); l.innerHTML = rows.filter(r => !f || (r.t + ' ' + r.s).toLowerCase().includes(f)).slice(0, 80).map(r => `<button data-id="${esc(r.id)}"><span><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span></button>`).join('') || '<p class="hx-help">Nada.</p>'; l.querySelectorAll('[data-id]').forEach(b => b.onclick = () => { close(); cb(b.dataset.id); }); };
        q.oninput = draw; d.querySelector('[data-x]').onclick = close; draw();
      });
  }
  // Fechas de un trabajo (desde Producción o el calendario)
  function jobDatesDialog(j, fecha) {
    if (!j) return;
    A().modal(`<div class="hx hx-dlg"><h3>Fechas de ${esc(I.jobLabel(j))}</h3>
      <div class="hx-row"><label><span><i class="ha-tag" style="background:${T.limite.color};padding:0 6px">&nbsp;</i> Fecha límite (opcional)</span><input type="date" data-f="fechaLimite" value="${esc(j.fechaLimite || '')}"></label><label>Hora<input type="time" data-f="horaLimite" value="${esc(j.horaLimite || '')}"></label></div>
      <div class="hx-row"><label><span><i class="ha-tag" style="background:${T.entrega.color};padding:0 6px">&nbsp;</i> Entrega estimada</span><input type="date" data-f="fechaEntrega" value="${esc(j.fechaEntrega || (fecha && !j.fechaLimite ? fecha : ''))}"></label><label>Hora<input type="time" data-f="horaEntrega" value="${esc(j.horaEntrega || '')}"></label></div>
      <div class="hx-row"><label>Responsable de la entrega<select data-f="asig">${whoOpts((j.entregaAsig || {}).uid || '')}</select></label></div>
      <p class="hx-help">Las dos son opcionales: si el trabajo no tiene un límite, cargá solo la entrega estimada. Aparecen en el calendario y al responsable le llegan los recordatorios.</p>
      <div><button type="button" class="hx-b" data-nolim>Sin fecha límite</button></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-nolim]').onclick = () => { d.querySelector('[data-f="fechaLimite"]').value = ''; d.querySelector('[data-f="horaLimite"]').value = ''; };
        d.querySelector('[data-ok]').onclick = async () => {
          const v = k => d.querySelector(`[data-f="${k}"]`).value; const uid = v('asig');
          const patch = { fechaLimite: v('fechaLimite'), horaLimite: v('horaLimite'), fechaEntrega: v('fechaEntrega'), horaEntrega: v('horaEntrega'), entregaAsig: uid ? { uid, name: whoName(uid) } : null, fechasAt: Date.now(), fechasBy: me().uid };
          try {
            await A().store().updateJob(j.id, patch); close(); A().toast('Fechas guardadas');
            const lab = I.jobLabel(j), nombre = uid ? whoName(uid) : '';
            if (patch.fechaLimite && patch.fechaLimite !== j.fechaLimite) avisar({ tipo: 'limite', titulo: lab, fecha: patch.fechaLimite, hora: patch.horaLimite, asignadoName: nombre });
            if (patch.fechaEntrega && patch.fechaEntrega !== j.fechaEntrega) avisar({ tipo: 'entrega', titulo: lab, fecha: patch.fechaEntrega, hora: patch.horaEntrega, asignadoName: nombre });
          } catch (x) { A().toast(A().errMsg(x)); }
        };
      });
  }
  const JD = { el: null, j: null };
  function jobDatesMount(el, j) { css(); JD.el = el; JD.j = j; renderJobDates(); }
  function renderJobDates() {
    const el = JD.el; if (!el || !JD.j) return; const j = (A().jobs() || []).find(x => x.id === JD.j.id) || JD.j; JD.j = j;
    const f = (k, h) => j[k] ? `${fmtD(j[k])}${j[h] ? ' · ' + j[h] : ''}` : '—';
    el.innerHTML = `<div class="hx-card" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center">
      <span><span class="hx-m" style="font-size:12px;display:block"><i class="ha-tag" style="background:${T.limite.color};padding:0 5px">&nbsp;</i> Fecha límite</span><b>${esc(f('fechaLimite', 'horaLimite'))}</b></span>
      <span><span class="hx-m" style="font-size:12px;display:block"><i class="ha-tag" style="background:${T.entrega.color};padding:0 5px">&nbsp;</i> Entrega estimada</span><b>${esc(f('fechaEntrega', 'horaEntrega'))}</b></span>
      <span><span class="hx-m" style="font-size:12px;display:block">Responsable de entrega</span><b>${esc((j.entregaAsig || {}).name || 'sin asignar')}</b></span>
      <span style="flex:1"></span><button class="hx-b" data-jd>${j.fechaLimite || j.fechaEntrega ? 'Cambiar fechas' : 'Agendar fechas'}</button></div>`;
    el.querySelector('[data-jd]').onclick = () => jobDatesDialog(j);
  }
  function eventoDialog(ev, fecha) {
    const e = ev || { tipo: 'otro', fecha: fecha || today() };
    A().modal(`<div class="hx hx-dlg"><h3>${ev ? 'Editar evento' : 'Agendar'}</h3>
      <div class="hx-row"><label style="flex-basis:100%">Qué<input data-f="titulo" value="${esc(e.titulo || '')}" placeholder="Ej: Visita a obra, medición, reunión"></label></div>
      <div class="hx-row"><label>Fecha<input type="date" data-f="fecha" value="${esc(e.fecha || '')}"></label><label>Hora<input type="time" data-f="hora" value="${esc(e.hora || '')}"></label><label>A cargo de<select data-f="asig">${whoOpts(e.asignado || '')}</select></label></div>
      <textarea class="hx-ta" data-f="notas" placeholder="Notas">${esc(e.notas || '')}</textarea><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button>${ev ? `<button class="${A().btn.sec}" data-del>Borrar</button>` : ''}<button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        const del = d.querySelector('[data-del]'); if (del) del.onclick = async () => { if (!(await A().confirm('¿Borrar este evento?', 'Se borra del calendario de los 3.', 'Borrar', true))) return; await A().store().patchDoc('eventos', ev.id, { deleted: true }); close(); };
        d.querySelector('[data-ok]').onclick = async () => {
          const v = k => d.querySelector(`[data-f="${k}"]`).value.trim(); const uid = v('asig');
          const o = { tipo: 'otro', titulo: v('titulo'), fecha: v('fecha'), hora: v('hora'), notas: v('notas'), asignado: uid, asignadoName: uid ? whoName(uid) : '', done: !!e.done };
          if (!o.titulo || !o.fecha) { d.querySelector('[data-er]').textContent = 'Falta qué y la fecha'; return; }
          try { if (ev) await A().store().patchDoc('eventos', ev.id, o); else { await A().store().addDoc('eventos', o); avisar(o); } close(); A().toast('Agendado'); } catch (x) { d.querySelector('[data-er]').textContent = A().errMsg(x); }
        };
      });
  }

  /* ================= Servicio técnico ================= */
  const SV = { el: null, f: 'pend', q: '', id: null, hlPid: '', map: null, layer: null };
  const P = k => !root.HP || root.HP.has(k);
  function srvMount(el, id, pid) { css(); SV.el = el; if (id) { SV.id = id; SV.hlPid = pid || ''; } renderSrv(); }
  function srvBack() { if (SV.id) { SV.id = null; SV.hlPid = ''; renderSrv(); return true; } return false; }
  function openServicio(id, pid) { SV.id = id; SV.hlPid = pid || ''; if (A().openTab) A().openTab('servicios'); else renderSrv(); }
  const estTxt = s => { const k = HL.srvMapa(s); if (!k) return '<span class="ha-st hx-m">cancelado</span>';
    const lbl = k === 'prog' ? (late({ fecha: s.fecha, hora: s.hora }) ? 'pasó la fecha' : 'programado') : HL.SRV_MAPA[k][0].toLowerCase();
    return `<span class="ha-st" style="color:${HL.SRV_MAPA[k][1]}">${esc(lbl)}</span>${s.estado === 'hecho' && s.pendAbierto ? ' <span class="ha-st hx-g">terminado</span>' : ''}`; };
  const mios = () => D.servicios.filter(x => !x.deleted && (P('srv_todos') || x.asignado === me().uid));
  const aLlamar = () => P('srv_llamar') ? D.servicios.filter(x => HL.llamarPendiente(x, Date.now())) : [];
  const clientes = () => (A().clientes ? A().clientes() : []).filter(c => !c.deleted);
  function tecnicos() {
    const roles = (root.HP && root.HP.rolesList) ? root.HP.rolesList() : [];
    const tec = new Set(roles.filter(r => ['tecnico', 'jefe_servicio'].includes(r.rol) && r.activo !== false).map(r => r.uid));
    return team().slice().sort((a, b) => (tec.has(b.uid) - tec.has(a.uid)) || a.name.localeCompare(b.name)).map(t => Object.assign({ tec: tec.has(t.uid) }, t));
  }
  const tecOpts = sel => `<option value="">— Sin asignar —</option>` + tecnicos().map(t => `<option value="${esc(t.uid)}" ${sel === t.uid ? 'selected' : ''}>${esc(t.name)}${t.tec ? ' (técnico)' : ''}</option>`).join('');
  function renderSrv() {
    const el = SV.el; if (!el) return;
    if (SV.id) return renderSrvDetail();
    const f = SV.q.trim().toLowerCase(), seen = novPrev('servicios'), L0 = mios(), llam = aLlamar();
    const segs = [['curso', 'En curso'], ['pend', 'Pendientes'], ['fin', 'Finalizados'], ...(llam.length || P('srv_llamar') ? [['llamar', `A llamar${llam.length ? ' (' + llam.length + ')' : ''}`]] : []), ...(P('mapa') ? [['mapa', 'Mapa']] : []), ...(P('srv_asignar') ? [['viajes', 'Viajes']] : []), ['todos', 'Todos']];
    if (!segs.some(x => x[0] === SV.f)) SV.f = 'pend';
    const filt = s => SV.f === 'todos' ? true : SV.f === 'curso' ? s.estado === 'en_curso' : SV.f === 'pend' ? s.estado === 'pendiente' || (s.pendAbierto && !s.pendAgendado && s.estado !== 'cancelado') : SV.f === 'fin' ? ['hecho', 'cancelado'].includes(s.estado) : SV.f === 'llamar' ? llam.includes(s) : true;
    const L = (SV.f === 'llamar' ? llam : L0).filter(filt)
      .filter(s => !f || `${HL.srvLabel(s.numero)} ${s.cliente} ${s.titulo} ${s.asignadoName} ${s.direccion} ${HL.cotLabel(s.cotNumero)}`.toLowerCase().includes(f))
      .sort((a, b) => SV.f === 'fin' ? (b.cerradoAt || 0) - (a.cerradoAt || 0) : (a.fecha || '9999').localeCompare(b.fecha || '9999') || b.numero - a.numero);
    el.innerHTML = `<div class="ha"><div class="hx-tools" style="margin-bottom:10px"><div class="hx-seg">${segs.map(([k, l]) => `<button data-sf="${k}" class="${SV.f === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
      ${SV.f === 'mapa' || SV.f === 'viajes' ? '' : `<input type="search" data-sq placeholder="Buscar servicio, cliente, técnico o dirección" value="${esc(SV.q)}">`}${P('srv_asignar') ? '<button class="hx-b hxpri" data-snew>+ Nuevo servicio</button>' : ''}</div>
      ${SV.f === 'mapa' ? '<div data-map></div>' : SV.f === 'viajes' ? '<div data-viajes></div>' : `<p class="hx-help" style="margin-bottom:10px">${SV.f === 'llamar' ? 'Servicios terminados hace 3 días hábiles: llamá al cliente para ver si quedó conforme.' : P('srv_todos') ? 'Los servicios llegan al aceptar una cotización de “Servicio técnico” o se crean con “+ Nuevo servicio”.' : 'Tus servicios asignados.'}</p>
      <div class="hx-list">${L.map(s => { const res = (s.insumos || []).filter(i => (i.estado || 'reservado') === 'reservado'), k = HL.srvMapa(s) || 'fin';
        const isNew = seen != null && s.createdBy !== me().uid && (s.createdAt || 0) > seen;
        return `<button class="ha-srv ${isNew ? 'hx-new' : ''}" data-sid="${esc(s.id)}" style="border-left-color:${HL.SRV_MAPA[k][1]}"><span><b>${esc(HL.srvLabel(s.numero))} · ${esc(s.cliente || 'sin cliente')}</b><small>${esc(s.titulo || '')}</small>
          <small>${s.fecha ? esc(fmtD(s.fecha)) + (s.hora ? ' ' + esc(s.hora) : '') : 'Sin fecha'} · ${esc(s.asignadoName || 'sin asignar')}${s.direccion ? ' · ' + esc(s.direccion) : ''}${res.length ? ` · ${res.length} repuesto${res.length > 1 ? 's' : ''} reservado${res.length > 1 ? 's' : ''}` : ''}</small>
          ${s.pendAbierto ? `<small style="color:#e5484d"><b>Pendiente:</b> ${esc(s.pendiente || '')}${s.pendAgendado ? ' · ya re-agendado' : ''}</small>` : ''}</span>${estTxt(s)}</button>`; }).join('') || '<p class="hx-help">No hay servicios en este filtro.</p>'}</div>`}</div>`;
    el.querySelectorAll('[data-sf]').forEach(b => b.onclick = () => { SV.f = b.dataset.sf; renderSrv(); });
    const q = el.querySelector('[data-sq]'); if (q) q.oninput = () => { SV.q = q.value; renderSrvKeep(); };
    const nb = el.querySelector('[data-snew]'); if (nb) nb.onclick = () => nuevoServicio();
    el.querySelectorAll('[data-sid]').forEach(b => b.onclick = () => { SV.id = b.dataset.sid; renderSrv(); if (A().mobile) root.scrollTo(0, 0); });
    if (SV.f === 'mapa') drawMap(el.querySelector('[data-map]'));
    if (SV.f === 'viajes' && root.HP) root.HP.viajesMount(el.querySelector('[data-viajes]'));
  }
  function renderSrvKeep() { const pos = SV.q.length; renderSrv(); const q = SV.el.querySelector('[data-sq]'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }
  function renderSrvDetail() {
    const el = SV.el, s = D.servicios.find(x => x.id === SV.id);
    if (!s) { SV.id = null; return renderSrv(); }
    const prods = products(), ins = s.insumos || [], abierto = ['pendiente', 'en_curso'].includes(s.estado), mio = s.asignado === me().uid || P('srv_asignar');
    const prev = s.prevId ? D.servicios.find(x => x.id === s.prevId) : null, sig = s.pendAgendado ? D.servicios.find(x => x.id === s.pendAgendado) : null;
    el.innerHTML = `<div class="ha hx"><div class="hx-jh"><button class="hx-b" data-sb>← Servicio técnico</button><div class="t"><h2>${esc(HL.srvLabel(s.numero))} · ${esc(s.cliente || 'sin cliente')}</h2><p>${esc(s.titulo || '')}</p></div>${estTxt(s)}</div>
      <div class="hx-row" style="margin:10px 0">
        ${abierto && P('srv_asignar') ? `<button class="hx-b hxpri" data-sa="agenda">${s.fecha ? 'Cambiar fecha / técnico' : 'Agendar y asignar técnico'}</button>` : ''}
        ${s.estado === 'pendiente' && mio ? '<button class="hx-b hxpri" data-sa="empezar">Empezar servicio</button>' : ''}
        ${abierto && mio ? '<button class="hx-b" data-sa="fin">Terminar servicio</button>' : ''}
        ${s.cotId && P('cot_ver') ? '<button class="hx-b" data-sa="cot">Ver cotización</button>' : ''}${P('chat') ? '<button class="hx-b" data-sa="chat">Chat</button>' : ''}
        ${s.direccion || (s.lat && s.lng) ? `<span data-gps style="display:inline-flex;align-items:center">${root.HP ? root.HP.gpsHtml(s.lat, s.lng, s.cliente, s.direccion) : ''}</span>` : ''}
        ${abierto && P('srv_asignar') ? '<button class="hx-b" data-sa="cancel">Cancelar</button>' : ''}</div>
      <div class="hx-card"><div class="hx-kv"><span>Fecha</span><b>${s.fecha ? esc(fmtD(s.fecha)) + (s.hora ? ' · ' + esc(s.hora) : '') : 'Sin agendar'}</b><span>Técnico</span><b>${esc(s.asignadoName || 'sin asignar')}</b>
        <span>Dónde</span><b>${esc(s.direccion || '—')} ${P('mapa') || P('srv_asignar') ? `<button class="hx-b" data-sa="ubicar" style="min-height:0;padding:2px 8px">${s.lat ? 'Corregir ubicación' : 'Ubicar en el mapa'}</button>` : ''}</b>
        ${s.inicioAt ? `<span>Empezó</span><b>${esc(new Date(s.inicioAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }))} · ${esc(s.inicioByName || '')}</b>` : ''}
        ${s.cerradoAt ? `<span>Terminó</span><b>${esc(new Date(s.cerradoAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }))}</b>` : ''}
        ${s.notas ? `<span>Notas</span><b style="white-space:pre-wrap">${esc(s.notas)}</b>` : ''}
        ${prev ? `<span>Viene de</span><b><button class="hx-b" data-go="${esc(prev.id)}" style="min-height:0;padding:2px 8px">${esc(HL.srvLabel(prev.numero))}</button></b>` : ''}</div></div>
      <div class="hx-h" style="margin-top:14px">PENDIENTE / QUÉ FALTÓ O FALLÓ</div>
      <div class="hx-card" style="${s.pendAbierto ? 'border-color:#e5484d' : ''}">
        ${s.pendAbierto ? `<p style="margin:0 0 8px;white-space:pre-wrap"><b style="color:#e5484d">Quedó pendiente:</b> ${esc(s.pendiente || '')}<br><small class="hx-m">${esc(s.pendByName || '')}${s.pendAt ? ' · ' + esc(new Date(s.pendAt).toLocaleDateString('es-AR')) : ''}</small></p>` : '<p class="hx-help" style="margin:0 0 8px">Nada pendiente.</p>'}
        <div class="hx-row">${mio || P('srv_llamar') ? `<button class="hx-b" data-sa="pend">${s.pendAbierto ? 'Editar pendiente' : 'Anotar algo pendiente'}</button>` : ''}
        ${s.pendAbierto && mio ? '<button class="hx-b" data-sa="pendok">Marcar resuelto</button>' : ''}
        ${s.pendAbierto && P('srv_asignar') ? (sig ? `<button class="hx-b" data-go="${esc(sig.id)}">Ver visita ${esc(HL.srvLabel(sig.numero))}</button>` : '<button class="hx-b hxpri" data-sa="reag">Re-agendar visita</button>') : ''}</div></div>
      ${s.estado === 'hecho' ? `<div class="hx-h" style="margin-top:14px">CONFORMIDAD DEL CLIENTE</div><div class="hx-card">${s.encuesta ? `<b class="${s.encuesta.ok ? 'hx-g' : 'hx-r'}">${s.encuesta.ok ? 'Conforme' : 'No conforme'}</b> <small class="hx-m">· llamó ${esc(s.encuesta.byName || '')} ${esc(new Date(s.encuesta.at || 0).toLocaleDateString('es-AR'))}</small>${s.encuesta.nota ? `<p style="margin:6px 0 0;white-space:pre-wrap">${esc(s.encuesta.nota)}</p>` : ''}`
        : `<p class="hx-help" style="margin:0 0 8px">${HL.llamarPendiente(s, Date.now()) ? 'Ya pasaron 3 días hábiles: llamá al cliente.' : 'A los 3 días hábiles de terminado se avisa para llamar al cliente.'}</p>${P('srv_llamar') ? '<button class="hx-b" data-sa="llamar">Registrar llamada</button>' : ''}`}</div>` : ''}
      ${P('srv_asignar') ? '<div class="hx-h" style="margin-top:14px">COSTO DE VIAJE</div><div class="hx-card" data-sviaje></div>' : ''}
      <div class="hx-h" style="margin-top:14px">REPUESTOS</div>
      <table class="ha-tbl"><thead><tr><th>Producto</th><th>Cant.</th><th>Estado</th><th></th></tr></thead><tbody>
        ${ins.map((i, k) => { const p = prods.find(x => x.id === i.productoId); const est = i.estado || 'reservado';
          return `<tr class="${SV.hlPid && SV.hlPid === i.productoId ? 'hl' : ''}"><td>${esc(p ? prodName(p) : i.nombre)}</td><td>${esc(HL.fmtQty(i.cantidad))}</td>
            <td>${est === 'reservado' ? '<span class="ha-st" style="color:#a970ff">reservado</span>' : est === 'usado' ? `<span class="ha-st hx-g">usado ${esc(HL.fmtQty(i.usado != null ? i.usado : i.cantidad))}</span>${i.devuelto ? ` <span class="ha-st hx-m">no usó ${esc(HL.fmtQty(i.devuelto))}</span>` : ''}` : '<span class="ha-st hx-m">no se usó (volvió)</span>'}</td>
            <td>${abierto && mio && est === 'reservado' ? `<button class="hx-b" data-irm="${k}" aria-label="Quitar">✕</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="4" class="hx-m">Sin repuestos cargados.</td></tr>'}
      </tbody></table>
      ${abierto && mio ? '<div style="margin-top:8px"><button class="hx-b" data-sa="ins">+ Agregar repuesto del stock</button> <span class="hx-help">Al terminar marcás cuáles usaste y cuáles no.</span></div>' : ''}
      <div class="hx-h" style="margin-top:14px">PLANOS</div><div class="hx-card" data-splanos></div>
      ${s.cotId && abierto ? '<div style="margin-top:14px"><button class="hx-b" data-sa="quitar" data-need="prod_crear">Quitar de Servicios</button></div>' : ''}</div>`;
    el.querySelector('[data-sb]').onclick = srvBack;
    if (root.HP) root.HP.planosMount(el.querySelector('[data-splanos]'), { srvId: s.id, cotId: s.cotId || '', label: HL.srvLabel(s.numero) });
    if (root.HP && el.querySelector('[data-sviaje]')) root.HP.viajeCard(el.querySelector('[data-sviaje]'), s);
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { SV.id = b.dataset.go; renderSrv(); });
    const st = () => A().store();
    el.querySelectorAll('[data-sa]').forEach(b => b.onclick = async () => {
      const a = b.dataset.sa;
      try {
        if (a === 'agenda') srvDialog(s);
        else if (a === 'cot') A().openQuote(s.cotId);
        else if (a === 'chat') I.openHilo(I.hiloOf({ tipo: 'srv', id: s.id }));
        else if (a === 'empezar') { await st().patchDoc('servicios', s.id, { estado: 'en_curso', inicioAt: Date.now(), inicioBy: me().uid, inicioByName: me().name || '' }); A().toast('Servicio en curso'); }
        else if (a === 'fin') closeout(s, true);
        else if (a === 'cancel') cancelSrv(s);
        else if (a === 'ins') insumoDialog(list => st().patchDoc('servicios', s.id, { insumos: ins.concat(list) }).catch(x => A().toast(A().errMsg(x))));
        else if (a === 'quitar') root.HP.quitarProd(s.cotId ? A().quote(s.cotId) : null, null, s).then(ok => { if (ok) srvBack(); });
        else if (a === 'ubicar') ubicarDialog(s);
        else if (a === 'pend') pendDialog(s);
        else if (a === 'pendok') { if (await A().confirm('Pendiente resuelto', '¿Ya quedó solucionado lo que faltaba?', 'Sí, resuelto')) { await st().patchDoc('servicios', s.id, { pendAbierto: false, pendOkAt: Date.now(), pendOkByName: me().name || '' }); A().toast('Pendiente resuelto'); } }
        else if (a === 'reag') reagendar(s);
        else if (a === 'llamar') llamarDialog(s);
      } catch (x) { A().toast(A().errMsg(x)); }
    });
    el.querySelectorAll('[data-irm]').forEach(b => b.onclick = async () => { const L = ins.slice(); L.splice(+b.dataset.irm, 1); try { await A().store().patchDoc('servicios', s.id, { insumos: L }); } catch (x) { A().toast(A().errMsg(x)); } });
    if (SV.hlPid) setTimeout(() => { const r = el.querySelector('tr.hl'); if (r) r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
  }
  // Aviso al técnico cuando le asignan (o le cambian) un servicio
  function avisarTecnico(id) { const s = A().store(); if (s.notify) s.notify({ srvAsig: id }); }
  function srvDialog(s, fecha) {
    if (!s) return;
    A().modal(`<div class="hx hx-dlg"><h3>${esc(HL.srvLabel(s.numero))} · ${esc(s.cliente || '')}</h3>
      <div class="hx-row"><label style="flex-basis:100%">Qué se hace<input data-f="titulo" value="${esc(s.titulo || '')}"></label></div>
      <div class="hx-row"><label>Fecha<input type="date" data-f="fecha" value="${esc(s.fecha || fecha || '')}"></label><label>Hora<input type="time" data-f="hora" value="${esc(s.hora || '')}"></label><label>Técnico<select data-f="asig">${tecOpts(s.asignado || '')}</select></label></div>
      <div class="hx-row"><label style="flex-basis:100%">Dónde<input data-f="direccion" value="${esc(s.direccion || '')}" placeholder="Dirección del cliente o en planta"></label></div>
      <textarea class="hx-ta" data-f="notas" placeholder="Notas para el técnico">${esc(s.notas || '')}</textarea>
      <p class="hx-help">Al técnico le llega una notificación con el cliente, la fecha y la dirección.</p></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const v = k => d.querySelector(`[data-f="${k}"]`).value.trim(); const uid = v('asig');
          const o = { titulo: v('titulo'), fecha: v('fecha'), hora: v('hora'), direccion: v('direccion'), notas: v('notas'), asignado: uid, asignadoName: uid ? whoName(uid) : '' };
          if (o.direccion !== (s.direccion || '')) { o.lat = null; o.lng = null; }
          try { await A().store().patchDoc('servicios', s.id, o); close(); A().toast(uid && (uid !== s.asignado || o.fecha !== s.fecha || o.hora !== s.hora) ? `Guardado · le avisé a ${o.asignadoName}` : 'Servicio guardado');
            if (uid && uid !== me().uid && (uid !== s.asignado || o.fecha !== s.fecha || o.hora !== s.hora || o.direccion !== s.direccion)) avisarTecnico(s.id);
            if (o.fecha && (o.fecha !== s.fecha || o.hora !== s.hora || o.asignado !== s.asignado)) avisar({ tipo: 'servicio', titulo: HL.srvLabel(s.numero) + (s.cliente ? ' · ' + s.cliente : ''), fecha: o.fecha, hora: o.hora, asignadoName: o.asignadoName });
            if (o.direccion && !o.lat) geocode(o.direccion).then(g => { if (g) A().store().patchDoc('servicios', s.id, { lat: g.lat, lng: g.lng }).catch(() => {}); });
          } catch (x) { A().toast(A().errMsg(x)); }
        };
      });
  }
  function nuevoServicio(base) {
    const cl = clientes();
    A().modal(`<div class="hx hx-dlg"><h3>${base ? 'Re-agendar visita' : 'Nuevo servicio técnico'}</h3>
      <div class="hx-row"><label style="flex-basis:100%">Cliente<input data-f="cli" list="haCli" value="${esc(base ? base.cliente || '' : '')}" placeholder="Elegí de la lista o escribí uno nuevo"></label></div>
      <div class="hx-row"><label style="flex-basis:100%">Qué se hace<input data-f="titulo" value="${esc(base ? 'Volver por pendiente: ' + (base.pendiente || '').slice(0, 100) : '')}"></label></div>
      <div class="hx-row"><label style="flex-basis:100%">Dirección<input data-f="dir" value="${esc(base ? base.direccion || '' : '')}"></label></div>
      <div class="hx-row"><label>Fecha<input type="date" data-f="fecha"></label><label>Hora<input type="time" data-f="hora"></label><label>Técnico<select data-f="asig">${tecOpts(base ? base.asignado || '' : '')}</select></label></div>
      <textarea class="hx-ta" data-f="notas" placeholder="Notas para el técnico">${esc(base && base.pendiente ? 'Pendiente de la visita anterior (' + HL.srvLabel(base.numero) + '): ' + base.pendiente : '')}</textarea>
      <datalist id="haCli">${cl.map(c => `<option value="${esc(c.razon)}"></option>`).join('')}</datalist><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Crear</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        const ci = d.querySelector('[data-f=cli]');
        ci.onchange = () => { const c = cl.find(x => x.razon === ci.value); if (c) { const di = d.querySelector('[data-f=dir]'); if (!di.value) di.value = cliDir(c); } };
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const v = k => d.querySelector(`[data-f="${k}"]`).value.trim(), c = cl.find(x => x.razon === v('cli')), uid = v('asig');
          if (!v('cli')) { d.querySelector('[data-er]').textContent = 'Elegí el cliente'; return; }
          const o = { cotId: base ? base.cotId || '' : '', cotNumero: base ? base.cotNumero || null : null, cliente: v('cli'), clienteId: c ? c.id : (base ? base.clienteId || '' : ''), titulo: v('titulo'), fecha: v('fecha'), hora: v('hora'),
            asignado: uid, asignadoName: uid ? whoName(uid) : '', direccion: v('dir'), estado: 'pendiente', insumos: [], notas: v('notas'), prevId: base ? base.id : '' };
          if (c && c.lat && o.direccion === cliDir(c)) { o.lat = c.lat; o.lng = c.lng; }
          try {
            const r = await A().store().createServicio(o); close();
            if (base) await A().store().patchDoc('servicios', base.id, { pendAgendado: r.id });
            A().toast(`${HL.srvLabel(r.numero)} creado${uid ? ' · le avisé a ' + o.asignadoName : ''}`);
            if (uid && uid !== me().uid) avisarTecnico(r.id);
            if (o.direccion && !o.lat) geocode(o.direccion).then(g => { if (g) A().store().patchDoc('servicios', r.id, { lat: g.lat, lng: g.lng }).catch(() => {}); });
            SV.id = r.id; renderSrv();
          } catch (x) { d.querySelector('[data-er]').textContent = A().errMsg(x); }
        };
      });
  }
  const reagendar = s => nuevoServicio(s);
  function pendDialog(s) {
    A().modal(`<div class="hx hx-dlg"><h3>Qué quedó pendiente · ${esc(HL.srvLabel(s.numero))}</h3><p class="hx-help">Lo que faltó hacer o lo que falló. En el mapa el cliente queda marcado en rojo hasta que se resuelva.</p>
      <textarea class="hx-ta" data-p style="min-height:110px" placeholder="Ej: falta cambiar el sensor, hay que traer el repuesto">${esc(s.pendiente || '')}</textarea></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const t = d.querySelector('[data-p]').value.trim();
          try { await A().store().patchDoc('servicios', s.id, t ? { pendiente: t.slice(0, 1000), pendAbierto: true, pendAt: Date.now(), pendBy: me().uid, pendByName: me().name || '' } : { pendiente: '', pendAbierto: false }); close(); A().toast(t ? 'Pendiente anotado' : 'Sin pendientes'); }
          catch (x) { A().toast(A().errMsg(x)); }
        };
      });
  }
  function llamarDialog(s) {
    A().modal(`<div class="hx hx-dlg"><h3>Llamada a ${esc(s.cliente || 'el cliente')}</h3><p class="hx-help">${esc(HL.srvLabel(s.numero))} · ${esc(s.titulo || '')}</p>
      <div class="hx-seg" style="margin-bottom:8px"><button type="button" data-ok1="1" class="on">Conforme</button><button type="button" data-ok1="0">No conforme</button></div>
      <textarea class="hx-ta" data-n placeholder="Qué dijo el cliente (si no está conforme, queda como pendiente para re-agendar)"></textarea></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        let ok = true; d.querySelectorAll('[data-ok1]').forEach(b => b.onclick = () => { ok = b.dataset.ok1 === '1'; d.querySelectorAll('[data-ok1]').forEach(x => x.classList.toggle('on', x === b)); });
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const n = d.querySelector('[data-n]').value.trim();
          const o = { encuesta: { ok, nota: n.slice(0, 1000), by: me().uid, byName: me().name || '', at: Date.now() } };
          if (!ok) Object.assign(o, { pendAbierto: true, pendiente: n || 'Cliente no conforme', pendAt: Date.now(), pendBy: me().uid, pendByName: me().name || '' });
          try { await A().store().patchDoc('servicios', s.id, o); close(); A().toast(ok ? 'Cliente conforme' : 'Quedó como pendiente para re-agendar'); } catch (x) { A().toast(A().errMsg(x)); }
        };
      });
  }

  /* ---- Mapa de clientes (OpenStreetMap + Leaflet) ---- */
  // ---- Mapas: Google Maps si hay clave (config.mapsKey); si no, OpenStreetMap (Leaflet) ----
  // La app habla siempre con la misma interfaz (map, circleMarker, popups); acá se traduce a Google.
  let leafletP = null, gP = null;
  const GKEY = () => ((root.HORNERO_CONFIG || {}).mapsKey || '');
  function gmapsLoad() {
    if (root.google && root.google.maps && root.google.maps.Map) return Promise.resolve(root.google.maps);
    if (gP) return gP;
    gP = new Promise((ok, ko) => {
      const cb = '__ferroxGmaps' + Date.now(); root[cb] = () => { ok(root.google.maps); delete root[cb]; };
      root.gm_authFailure = () => { gP = null; ko(new Error('La clave de Google Maps no funciona desde acá')); };
      const s = document.createElement('script'); s.async = true;
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GKEY())}&v=weekly&language=es&region=AR&libraries=places&loading=async&callback=${cb}`;
      s.onerror = () => { gP = null; ko(new Error('Sin conexión para cargar el mapa')); }; document.head.appendChild(s);
    });
    return gP;
  }
  function gShim(g) {
    const LL = a => Array.isArray(a) ? { lat: +a[0], lng: +a[1] } : { lat: +a.lat, lng: +a.lng };
    let openIW = null;
    const L = {
      map(el) {
        const m = new g.Map(el, { center: { lat: -34.57, lng: -58.54 }, zoom: 11, mapTypeControl: true, streetViewControl: false, fullscreenControl: true, clickableIcons: false, gestureHandling: 'greedy' });
        const api = { _g: m,
          setView(ll, z) { m.setCenter(LL(ll)); if (z) m.setZoom(z); return api; },
          fitBounds(list, o) { if (!list.length) return api; if (list.length === 1) { m.setCenter(LL(list[0])); m.setZoom(Math.min((o && o.maxZoom) || 15, 15)); return api; }
            const b = new g.LatLngBounds(); list.forEach(x => b.extend(LL(x))); m.fitBounds(b, (o && o.padding && o.padding[0]) || 30);
            const mz = o && o.maxZoom; if (mz) g.event.addListenerOnce(m, 'idle', () => { if (m.getZoom() > mz) m.setZoom(mz); }); return api; },
          on(ev, fn) { if (ev === 'click') m.addListener('click', e => fn({ latlng: { lat: e.latLng.lat(), lng: e.latLng.lng() } })); if (ev === 'popupopen') api._pop = fn; return api; },
          invalidateSize() { return api; }, remove() { if (openIW) openIW.close(); }, closePopup() { if (openIW) { openIW.close(); openIW = null; } }
        };
        return api;
      },
      tileLayer() { return { addTo() { return this; } }; },
      circleMarker(ll, st) {
        st = st || {}; let mk = null, html = null; const evs = {};
        const icon = () => ({ path: g.SymbolPath.CIRCLE, scale: st.radius || 8, fillColor: st.fillColor || '#3b82f6', fillOpacity: st.fillOpacity == null ? 1 : st.fillOpacity, strokeColor: st.color || '#1f2937', strokeWeight: st.weight == null ? 1.5 : st.weight });
        const o = {
          addTo(map) { mk = new g.Marker({ position: LL(ll), map: map._g, icon: icon(), zIndex: Math.round((st.radius || 8) * 10) });
            mk.addListener('click', () => { if (!html) return; if (openIW) openIW.close(); const div = document.createElement('div'); div.innerHTML = html; div.style.color = '#111';
              const iw = new g.InfoWindow({ content: div }); openIW = iw; iw.open({ map: map._g, anchor: mk });
              g.event.addListenerOnce(iw, 'domready', () => { const e = { popup: { getElement: () => div } }; (evs.popupopen || []).forEach(f => f(e)); if (map._pop) map._pop(e); }); });
            return o; },
          setLatLng(p) { if (mk) mk.setPosition(LL(p)); return o; },
          bindPopup(h) { html = h; return o; },
          on(ev, fn) { (evs[ev] = evs[ev] || []).push(fn); return o; }
        };
        return o;
      }
    };
    return L;
  }
  function leaflet() {
    if (GKEY()) return gmapsLoad().then(gShim);
    if (root.L && root.L.map) return Promise.resolve(root.L);
    if (leafletP) return leafletP;
    leafletP = new Promise((ok, ko) => {
      const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(c);
      const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'; s.onload = () => ok(root.L); s.onerror = () => { leafletP = null; ko(new Error('Sin conexión para cargar el mapa')); }; document.head.appendChild(s);
    });
    return leafletP;
  }
  const GEO = {};
  const GV = () => GKEY() ? 5 : 4; // versión de la ubicación: al cambiar de buscador se re-ubican los clientes no confirmados a mano
  // Dirección completa de un cliente: calle, localidad, provincia
  const cliDir = c => c ? [c.direccion, c.localidad, c.provincia].map(x => String(x || '').trim()).filter(Boolean).join(', ') : '';
  const PROVINCIAS = ['Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán'];
  const VB = '&viewbox=-59.3,-34.1,-57.8,-35.2&bounded=0';
  let lastQ = 0;
  async function nomi(params) { // 1 consulta por segundo como pide OpenStreetMap
    const w = lastQ + 1100 - Date.now(); if (w > 0) await new Promise(r => setTimeout(r, w)); lastQ = Date.now();
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&countrycodes=ar&addressdetails=1&' + params, { headers: { 'Accept-Language': 'es' } });
    return r.json();
  }
  // Google: geocodificador oficial (dirección -> varios resultados con sus partes)
  async function gGeo(address, prov) {
    const g = await gmapsLoad(), gc = new g.Geocoder();
    const req = { address: /argentina/i.test(address) ? address : address + ', Argentina', region: 'AR', componentRestrictions: { country: 'AR' } };
    if (!prov) req.bounds = new g.LatLngBounds({ lat: -35.2, lng: -59.3 }, { lat: -34.1, lng: -57.8 });
    try { const r = await gc.geocode(req); return r.results || []; } catch (e) { return []; }
  }
  const gParse = x => { const c = t => (x.address_components.find(a => a.types.includes(t)) || {}).long_name || '';
    return { lat: +x.geometry.location.lat().toFixed(6), lng: +x.geometry.location.lng().toFixed(6), nombre: x.formatted_address, calle: [c('route'), c('street_number')].filter(Boolean).join(' '),
      localidad: c('locality') || c('administrative_area_level_2') || c('sublocality'), provincia: c('administrative_area_level_1').replace(/^Provincia de /, ''), cp: c('postal_code'),
      exacto: ['ROOFTOP', 'RANGE_INTERPOLATED'].includes(x.geometry.location_type) && !x.partial_match }; };
  // Texto libre (búsqueda rápida). Sin provincia lejana, da prioridad al AMBA pero acepta todo el país.
  async function geocode(q, opt) {
    q = String(q || '').trim(); if (!q) return null; const key = q + (opt && opt.amba === false ? '|n' : '');
    if (GEO[key] !== undefined) return GEO[key];
    if (GKEY()) { try { const L = await gGeo(q, opt && opt.amba === false ? 'x' : ''); GEO[key] = L[0] ? (({ lat, lng }) => ({ lat, lng }))(gParse(L[0])) : null; return GEO[key]; } catch (e) {} }
    try { const j = await nomi('limit=1' + (opt && opt.amba === false ? '' : VB) + '&q=' + encodeURIComponent(/argentina/i.test(q) ? q : q + ', Argentina')); GEO[key] = j && j[0] ? { lat: +(+j[0].lat).toFixed(6), lng: +(+j[0].lon).toFixed(6) } : null; }
    catch (e) { return null; }
    return GEO[key];
  }
  // Búsqueda por campos (calle, localidad, provincia, CP): devuelve hasta n candidatos con la dirección normalizada
  async function buscarDir(c, n) {
    const prov = String(c.provincia || '').trim(), out = [], seen = new Set();
    if (GKEY() && (c.direccion || c.localidad)) {
      try { const L = await gGeo([cliDir(c), c.cp].filter(Boolean).join(', '), prov); L.slice(0, n || 5).forEach(x => { const p = gParse(x), k = p.lat.toFixed(4) + ',' + p.lng.toFixed(4); if (!seen.has(k)) { seen.add(k); out.push(p); } }); if (out.length) return out; } catch (e) {}
    }
    const add = j => (j || []).forEach(x => { const k = (+x.lat).toFixed(4) + ',' + (+x.lon).toFixed(4); if (seen.has(k)) return; seen.add(k); const a = x.address || {};
      out.push({ lat: +(+x.lat).toFixed(6), lng: +(+x.lon).toFixed(6), nombre: x.display_name, calle: [a.road, a.house_number].filter(Boolean).join(' '), localidad: a.city || a.town || a.village || a.suburb || a.city_district || a.municipality || '', provincia: (a.state || '').replace(/^Provincia de /, ''), cp: a.postcode || '', exacto: !!a.house_number || x.type === 'house' }); });
    try {
      const st = new URLSearchParams({ limit: String(n || 5), country: 'Argentina' });
      if (c.direccion) st.set('street', c.direccion); if (c.localidad) st.set('city', c.localidad); if (prov) st.set('state', prov); if (c.cp) st.set('postalcode', c.cp);
      if (c.direccion || c.localidad) add(await nomi(st.toString()));
      if (out.length < (n || 5) && (c.direccion || c.localidad)) { const lejos = prov && !/buenos aires/i.test(prov); add(await nomi(`limit=${n || 5}${lejos ? '' : VB}&q=` + encodeURIComponent(cliDir(c) + ', Argentina'))); }
    } catch (e) {}
    return out;
  }
  // Sugerencias de Google mientras se escribe la dirección (Places API New)
  async function sugerir(text, tok) {
    if (!GKEY() || String(text || '').trim().length < 4) return [];
    try {
      const g = await gmapsLoad(), P = await g.importLibrary('places');
      const r = await P.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: text, includedRegionCodes: ['ar'], language: 'es', region: 'ar', locationBias: { center: { lat: -34.6, lng: -58.5 }, radius: 50000 }, sessionToken: tok || undefined });
      return (r.suggestions || []).map(x => x.placePrediction).filter(Boolean).slice(0, 5).map(pr => ({ texto: pr.text.toString(), pred: pr }));
    } catch (e) { return []; }
  }
  async function sesionLugar() { if (!GKEY()) return null; try { const g = await gmapsLoad(), P = await g.importLibrary('places'); return new P.AutocompleteSessionToken(); } catch (e) { return null; } }
  async function lugar(pred) {
    const pl = pred.toPlace(); await pl.fetchFields({ fields: ['location', 'addressComponents', 'formattedAddress'] });
    const c = t => ((pl.addressComponents || []).find(a => a.types.includes(t)) || {}).longText || '';
    return { lat: +pl.location.lat().toFixed(6), lng: +pl.location.lng().toFixed(6), nombre: pl.formattedAddress, calle: [c('route'), c('street_number')].filter(Boolean).join(' '),
      localidad: c('locality') || c('administrative_area_level_2') || c('sublocality'), provincia: c('administrative_area_level_1').replace(/^Provincia de /, ''), cp: c('postal_code'), exacto: !!c('street_number') };
  }
  // Ubica un cliente: búsqueda por campos; si no, localidad + provincia (aproximado)
  async function geoCliente(c) {
    const L = await buscarDir(c, 1); if (L[0]) return Object.assign({ aprox: !c.direccion || !L[0].calle }, L[0]);
    const prov = String(c.provincia || '').trim(), loc = String(c.localidad || '').trim();
    if (loc) { const g = await geocode([loc, prov].filter(Boolean).join(', '), { amba: !(prov && !/buenos aires/i.test(prov)) }); if (g) return Object.assign({ aprox: true }, g); }
    if (prov && !/buenos aires/i.test(prov)) { const g = await geocode(prov, { amba: false }); if (g) return Object.assign({ aprox: true }, g); }
    return null;
  }
  // Puntos: un punto por cliente (con su servicio más importante) y los servicios sin cliente
  function mapPoints() {
    const cl = clientes(), byCli = new Map(), pts = [];
    const svs = (P('srv_todos') ? D.servicios : mios()).filter(s => HL.srvMapa(s));
    svs.forEach(s => { const c = s.clienteId ? cl.find(x => x.id === s.clienteId) : cl.find(x => x.razon === s.cliente); const key = c ? 'c' + c.id : 's' + s.id;
      if (!byCli.has(key)) byCli.set(key, { c, s: [], lat: (c && c.lat) || s.lat, lng: (c && c.lng) || s.lng, name: c ? c.razon : s.cliente || HL.srvLabel(s.numero), dir: c ? cliDir(c) : s.direccion });
      const g = byCli.get(key); g.s.push(s); if (!g.lat && s.lat) { g.lat = s.lat; g.lng = s.lng; } });
    if (P('srv_todos')) cl.filter(c => c.lat && c.lng && !byCli.has('c' + c.id)).forEach(c => byCli.set('c' + c.id, { c, s: [], lat: c.lat, lng: c.lng, name: c.razon, dir: cliDir(c) }));
    byCli.forEach(g => { const ks = g.s.map(HL.srvMapa); g.k = HL.SRV_ORDEN.find(k => ks.includes(k)) || 'none'; pts.push(g); });
    return pts;
  }
  async function drawMap(box) {
    if (!box) return;
    const pts = mapPoints(), sinUb = pts.filter(p => !(p.lat && p.lng) && p.s.length);
    const cnt = k => pts.filter(p => p.k === k).length;
    box.innerHTML = `<div class="hx-row" style="gap:6px 14px;margin-bottom:8px;flex-wrap:wrap">${HL.SRV_ORDEN.map(k => `<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px"><i style="width:12px;height:12px;border-radius:50%;background:${HL.SRV_MAPA[k][1]};display:inline-block;${k === 'pend' ? 'box-shadow:0 0 0 3px rgba(229,72,77,.35)' : ''}"></i>${esc(HL.SRV_MAPA[k][0])} (${cnt(k)})</span>`).join('')}<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px"><i style="width:12px;height:12px;border-radius:50%;background:#fff;border:2px solid #777;display:inline-block"></i>Cliente sin servicios</span></div>
      <div data-mm style="height:${A().mobile ? '62vh' : '66vh'};border-radius:10px;overflow:hidden;border:1px solid var(--hl)"></div>
      ${sinUb.length ? `<p class="hx-help" style="margin-top:8px">Sin ubicación en el mapa: ${sinUb.map(p => `<button class="hx-b" data-ub="${esc(p.s[0].id)}" style="min-height:0;padding:2px 8px;margin:2px">${esc(p.name)}</button>`).join(' ')} (tocá para ubicarlos)</p>` : ''}`;
    box.querySelectorAll('[data-ub]').forEach(b => b.onclick = () => ubicarDialog(D.servicios.find(x => x.id === b.dataset.ub)));
    let L; try { L = await leaflet(); } catch (e) { box.querySelector('[data-mm]').innerHTML = `<p class="hx-help" style="padding:14px">${esc(e.message)}</p>`; return; }
    const mm = box.querySelector('[data-mm]'); if (!mm || !mm.isConnected) return;
    if (SV.map) { try { SV.map.remove(); } catch (e) {} }
    const map = SV.map = L.map(mm, { zoomControl: true }).setView([-34.57, -58.54], 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    const ll = [];
    pts.filter(p => p.lat && p.lng).forEach(p => {
      const col = p.k === 'none' ? '#ffffff' : HL.SRV_MAPA[p.k][1];
      const m = L.circleMarker([p.lat, p.lng], { radius: p.k === 'pend' ? 11 : 8, color: p.k === 'none' ? '#777' : p.k === 'pend' ? '#7f1d1d' : '#1f2937', weight: p.k === 'pend' ? 3 : 1.5, fillColor: col, fillOpacity: .95 }).addTo(map);
      const act = p.s.slice().sort((a, b) => HL.SRV_ORDEN.indexOf(HL.srvMapa(a)) - HL.SRV_ORDEN.indexOf(HL.srvMapa(b)) || (b.numero - a.numero)).slice(0, 6);
      m.bindPopup(`<div style="min-width:200px"><b>${esc(p.name)}</b><br><small>${esc(p.dir || '')}</small>${act.map(s => `<div style="margin-top:6px;border-left:4px solid ${HL.SRV_MAPA[HL.srvMapa(s)][1]};padding-left:6px"><a href="#" data-pop="${esc(s.id)}"><b>${esc(HL.srvLabel(s.numero))}</b></a> · ${esc(HL.SRV_MAPA[HL.srvMapa(s)][0])}<br><small>${esc(s.titulo || '')}${s.fecha ? ' · ' + esc(fmtD(s.fecha)) : ''}${s.asignadoName ? ' · ' + esc(s.asignadoName) : ''}</small>${s.pendAbierto ? `<br><small style="color:#e5484d"><b>Pendiente:</b> ${esc(s.pendiente || '')}</small>` : ''}</div>`).join('') || '<div style="margin-top:6px"><small>Sin servicios</small></div>'}<div>${root.HP ? root.HP.gpsHtml(p.lat, p.lng, p.name, p.dir) : ''}</div></div>`);
      ll.push([p.lat, p.lng]);
    });
    map.on('popupopen', e => { const el = e.popup.getElement(); el && el.querySelectorAll('[data-pop]').forEach(a => a.onclick = ev => { ev.preventDefault(); SV.id = a.dataset.pop; renderSrv(); }); });
    if (ll.length) map.fitBounds(ll, { padding: [30, 30], maxZoom: 15 });
    setTimeout(() => map.invalidateSize(), 150);
  }
  // Ubicar un servicio (y su cliente) en el mapa: buscar la dirección o tocar el lugar
  async function ubicarDialog(s) {
    if (!s) return;
    const cl = clientes(), c = s.clienteId ? cl.find(x => x.id === s.clienteId) : cl.find(x => x.razon === s.cliente);
    let pos = s.lat && s.lng ? { lat: s.lat, lng: s.lng } : c && c.lat ? { lat: c.lat, lng: c.lng } : null;
    A().modal(`<div class="hx hx-dlg"><h3>Ubicación de ${esc(s.cliente || HL.srvLabel(s.numero))}</h3>
      <div class="hx-row"><label style="flex:1 1 260px">Dirección<input data-d value="${esc(s.direccion || (c ? cliDir(c) : ''))}"></label><button class="hx-b" data-bus style="align-self:end">Buscar</button></div>
      <p class="hx-help">Si el punto no queda bien, tocá en el mapa el lugar exacto.</p><div data-m style="height:300px;border-radius:8px;overflow:hidden"></div><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar ubicación</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, async (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        let L; try { L = await leaflet(); } catch (e) { d.querySelector('[data-er]').textContent = e.message; return; }
        const map = L.map(d.querySelector('[data-m]')).setView(pos ? [pos.lat, pos.lng] : [-34.57, -58.54], pos ? 16 : 11);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
        let mk = pos ? L.circleMarker([pos.lat, pos.lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#e5484d', fillOpacity: 1 }).addTo(map) : null;
        const put = (lat, lng, z) => { pos = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }; if (mk) mk.setLatLng([lat, lng]); else mk = L.circleMarker([lat, lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#e5484d', fillOpacity: 1 }).addTo(map); if (z) map.setView([lat, lng], z); };
        map.on('click', e => put(e.latlng.lat, e.latlng.lng));
        setTimeout(() => map.invalidateSize(), 200);
        d.querySelector('[data-bus]').onclick = async () => { const g = await geocode(d.querySelector('[data-d]').value); if (g) put(g.lat, g.lng, 16); else d.querySelector('[data-er]').textContent = 'No encontré esa dirección: tocá el lugar en el mapa'; };
        d.querySelector('[data-ok]').onclick = async () => {
          if (!pos) { d.querySelector('[data-er]').textContent = 'Buscá la dirección o tocá el mapa'; return; }
          const dir = d.querySelector('[data-d]').value.trim();
          try {
            await A().store().patchDoc('servicios', s.id, { lat: pos.lat, lng: pos.lng, direccion: dir });
            if (c && (P('cli_ver') || P('srv_asignar'))) await A().store().updateCliente(c.id, { lat: pos.lat, lng: pos.lng, geoV: GV(), geoManual: true, geoAprox: false, geoFail: false }).catch(() => {});
            close(); A().toast('Ubicación guardada');
          } catch (x) { d.querySelector('[data-er]').textContent = A().errMsg(x); }
        };
      });
  }
  // Elegir productos del stock (con lo que hay disponible descontando reservas)
  function insumoDialog(cb, quoteId) {
    const prods = products(), res = reservas();
    const rows = [{ pid: '', cant: '' }];
    A().modal(`<div class="hx hx-dlg ha"><h3>Insumos del stock</h3><p class="hx-help">Quedan reservados (no se descuentan) hasta que el servicio termine.</p><div data-rows style="display:grid;gap:8px"></div>
      <button class="hx-b" data-more>+ Otro producto</button><datalist id="haProd">${prods.map(p => `<option value="${esc(prodName(p))}"></option>`).join('')}</datalist><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Agregar</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        const box = d.querySelector('[data-rows]');
        const find = txt => prods.find(p => prodName(p) === txt) || prods.find(p => String(p.codigo || '').toLowerCase() === String(txt).trim().toLowerCase());
        const draw = () => {
          box.innerHTML = rows.map((r, k) => { const p = prods.find(x => x.id === r.pid); const disp = p ? HL.round2(HL.num(p.stock) - ((res[p.id] || {}).cant || 0)) : null;
            return `<div class="ha-irow"><label class="hx-m" style="font-size:12px;display:grid;gap:3px">Producto<input list="haProd" data-p="${k}" value="${esc(p ? prodName(p) : r.txt || '')}" placeholder="Código o nombre"></label>
              <label class="hx-m" style="font-size:12px;display:grid;gap:3px">Cantidad<input inputmode="decimal" data-c="${k}" value="${esc(r.cant)}"></label>
              <span class="cu hx-m" style="font-size:12px;padding-bottom:10px">${p ? `disponible ${esc(HL.fmtQty(disp))} ${esc(p.unidad || '')}` : ''}</span>
              <button class="hx-b" data-rm="${k}" aria-label="Quitar">✕</button></div>`; }).join('');
          box.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { const r = rows[+i.dataset.p], p = find(i.value); r.pid = p ? p.id : ''; r.txt = i.value; setTimeout(draw, 0); });
          box.querySelectorAll('[data-c]').forEach(i => i.oninput = () => { rows[+i.dataset.c].cant = i.value; });
          box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { rows.splice(+b.dataset.rm, 1); if (!rows.length) rows.push({ pid: '', cant: '' }); draw(); });
        };
        draw();
        d.querySelector('[data-more]').onclick = () => { rows.push({ pid: '', cant: '' }); draw(); };
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = () => {
          const ok = rows.filter(r => r.pid && HL.num(r.cant) > 0);
          if (!ok.length) { d.querySelector('[data-er]').textContent = 'Elegí al menos un producto del stock y la cantidad'; return; }
          const warn = ok.map(r => { const p = prods.find(x => x.id === r.pid), disp = HL.num(p.stock) - ((res[p.id] || {}).cant || 0); return HL.num(r.cant) > disp ? `${prodName(p)}: pedís ${HL.fmtQty(r.cant)} y hay ${HL.fmtQty(disp)} disponibles` : ''; }).filter(Boolean);
          const go = () => { close(); cb(ok.map(r => { const p = prods.find(x => x.id === r.pid); return { productoId: p.id, codigo: p.codigo || '', nombre: p.nombre || '', cantidad: HL.num(r.cant), estado: 'reservado' }; })); };
          if (warn.length) A().confirm('No alcanza el stock disponible', warn.join(' · ') + '. ¿Agregarlo igual?', 'Agregar igual').then(y => { if (y) go(); }); else go();
        };
      });
  }
  // Terminar / revisar un servicio: qué insumos se usaron y cuáles vuelven
  async function closeout(s, manual) {
    const ins = (s.insumos || []), pend = ins.map((i, k) => [i, k]).filter(([i]) => (i.estado || 'reservado') === 'reservado');
    if (!pend.length) {
      if (manual && await A().confirm(`¿Terminar ${HL.srvLabel(s.numero)}?`, 'Pasa a terminados y su chat a Finalizados.', 'Terminar')) { await A().store().patchDoc('servicios', s.id, { estado: 'hecho', cerradoAt: Date.now(), cerradoBy: me().uid }); A().toast('Servicio terminado'); }
      return;
    }
    const prods = products();
    A().modal(`<div class="hx hx-dlg ha"><h3>${esc(HL.srvLabel(s.numero))} · ${esc(s.cliente || '')}</h3>
      <p class="hx-help">${manual ? 'Indicá cuánto se usó de cada repuesto. Lo que no se usó vuelve al stock.' : `La fecha del servicio ya pasó (${esc(fmtD(s.fecha))}${s.hora ? ' ' + esc(s.hora) : ''}). Indicá qué repuestos se usaron y cuáles vuelven al stock.`}</p>
      <div class="ha-co">${pend.map(([i, k]) => { const p = prods.find(x => x.id === i.productoId); return `<div class="ln"><span><b>${esc(p ? prodName(p) : i.nombre)}</b><small class="hx-m" style="display:block">llevó ${esc(HL.fmtQty(i.cantidad))} ${esc((p && p.unidad) || '')}</small></span>
        <label class="hx-m" style="font-size:12px;display:grid;gap:2px">Se usó<input inputmode="decimal" data-u="${k}" value="${esc(HL.fmtQty(i.cantidad))}"></label></div>`; }).join('')}</div>
      <div class="hx-row"><button class="hx-b" data-all="1">Se usó todo</button><button class="hx-b" data-all="0">No se usó nada (vuelve todo)</button></div><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Confirmar y terminar</button><button class="${A().btn.sec}" data-x>${manual ? 'Cancelar' : 'Después'}</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = () => { CO.skip.add(s.id); close(); };
        d.querySelectorAll('[data-all]').forEach(b => b.onclick = () => d.querySelectorAll('[data-u]').forEach(inp => { const i = ins[+inp.dataset.u]; inp.value = b.dataset.all === '1' ? HL.fmtQty(i.cantidad) : '0'; }));
        d.querySelector('[data-ok]').onclick = async () => {
          const btn = d.querySelector('[data-ok]'); btn.disabled = true;
          try {
            const L = ins.map(x => Object.assign({}, x));
            for (const inp of d.querySelectorAll('[data-u]')) {
              const k = +inp.dataset.u, i = L[k], u = Math.min(Math.max(HL.num(inp.value), 0), HL.num(i.cantidad)), dev = HL.round2(HL.num(i.cantidad) - u);
              if (u > 0) await A().store().addMovement(i.productoId, { tipo: 'venta', fecha: HL.todayISO(), cantidad: u, precioUnit: null, cliente: s.cliente || '', nota: `Usado en servicio ${HL.srvLabel(s.numero)}${s.cotNumero ? ' (' + HL.cotLabel(s.cotNumero) + ')' : ''}` });
              Object.assign(i, u > 0 ? { estado: 'usado', usado: u, devuelto: dev } : { estado: 'devuelto', usado: 0, devuelto: HL.num(i.cantidad) });
            }
            await A().store().patchDoc('servicios', s.id, { insumos: L, estado: 'hecho', cerradoAt: Date.now(), cerradoBy: me().uid });
            close(); A().toast('Servicio terminado · stock actualizado');
          } catch (x) { d.querySelector('[data-er]').textContent = A().errMsg(x); btn.disabled = false; }
        };
      });
  }
  async function cancelSrv(s) {
    if (!(await A().confirm(`¿Cancelar ${HL.srvLabel(s.numero)}?`, 'Los insumos reservados vuelven a estar disponibles.', 'Cancelar servicio', true))) return;
    const L = (s.insumos || []).map(i => (i.estado || 'reservado') === 'reservado' ? Object.assign({}, i, { estado: 'devuelto', usado: 0, devuelto: HL.num(i.cantidad) }) : i);
    try { await A().store().patchDoc('servicios', s.id, { estado: 'cancelado', insumos: L }); A().toast('Servicio cancelado'); } catch (x) { A().toast(A().errMsg(x)); }
  }
  // Al entrar: si a mí me toca un servicio que ya pasó y tiene repuestos reservados, preguntar qué pasó con ellos
  const CO = { skip: new Set(), open: false };
  function checkPending() {
    const u = me().uid; if (!u || CO.open || document.querySelector('.hx-dlg')) return;
    const s = D.servicios.find(x => !x.deleted && x.estado === 'pendiente' && x.fecha && endMs(x) < Date.now() && (!x.asignado || x.asignado === u) && !CO.skip.has(x.id) && (x.insumos || []).some(i => (i.estado || 'reservado') === 'reservado'));
    if (s) { CO.skip.add(s.id); closeout(s, false); }
  }
  // Reservas de stock: por servicio en curso y por cotización de servicio todavía no aceptada
  function reservas() { return HL.reservas(D.servicios, A().quotes ? A().quotes() : []); }
  function resHtml(pid) {
    const r = reservas()[pid]; if (!r) return '';
    return `<button type="button" class="ha-res" data-res="${esc(pid)}" title="${esc(r.refs.map(x => `${x.label}: ${HL.fmtQty(x.cant)}`).join(' · '))}">${esc(HL.fmtQty(r.cant))} reservado${r.cant === 1 ? '' : 's'}</button>`;
  }
  // Toca "reservado" en el stock → lleva al servicio (o la cotización) que lo usa, resaltado
  function resClick(pid) {
    const r = reservas()[pid]; if (!r) return;
    const go = x => x.tipo === 'srv' ? openServicio(x.id, pid) : A().openQuote(x.id);
    if (r.refs.length === 1) { go(r.refs[0]); return; }
    pickList('¿Dónde está reservado?', r.refs.map((x, k) => ({ id: String(k), t: x.label, s: `${HL.fmtQty(x.cant)} reservado` })), k => go(r.refs[+k]));
  }
  function bindRes(el) { el.querySelectorAll('[data-res]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); resClick(b.dataset.res); }); }

  /* ================= Cotización de servicio: tipo e insumos (interno, no sale en el PDF) ================= */
  function quoteExtra(box, ed, onChange) {
    css(); if (!box || !ed) return;
    const d = ed.data, isSrv = d.tipo === 'servicio', prods = products();
    box.innerHTML = `<div class="ha" style="display:grid;gap:8px"><div class="hx-row" style="align-items:center"><span class="hx-m" style="font-size:13px">Tipo de trabajo (interno):</span>
      ${!root.HP || root.HP.has('cot_srv') ? `<div class="hx-seg"><button type="button" data-qt="" class="${isSrv ? '' : 'on'}">Fabricación</button><button type="button" data-qt="servicio" class="${isSrv ? 'on' : ''}">Servicio técnico</button></div>` : `<b>${isSrv ? 'Servicio técnico' : 'Fabricación (productos)'}</b>`}</div>
      ${isSrv ? `<p class="hx-help">Al aceptarla pasa a <b>Servicios</b> (no a Producción). Los insumos que cargues quedan reservados en el stock.</p>
      <table class="ha-tbl"><thead><tr><th>Insumo del stock</th><th>Cant.</th><th></th></tr></thead><tbody>${(d.insumos || []).map((i, k) => { const p = prods.find(x => x.id === i.productoId); return `<tr><td>${esc(p ? prodName(p) : i.nombre)}</td><td>${esc(HL.fmtQty(i.cantidad))}</td><td><button type="button" class="hx-b" data-qrm="${k}" aria-label="Quitar">✕</button></td></tr>`; }).join('') || '<tr><td colspan="3" class="hx-m">Sin insumos.</td></tr>'}</tbody></table>
      <div><button type="button" class="hx-b" data-qadd>+ Insumo del stock</button></div>` : ''}</div>`;
    box.querySelectorAll('[data-qt]').forEach(b => b.onclick = () => { if (b.dataset.qt) d.tipo = 'servicio'; else delete d.tipo; onChange(); quoteExtra(box, ed, onChange); });
    box.querySelectorAll('[data-qrm]').forEach(b => b.onclick = () => { d.insumos.splice(+b.dataset.qrm, 1); onChange(); quoteExtra(box, ed, onChange); });
    const add = box.querySelector('[data-qadd]'); if (add) add.onclick = () => insumoDialog(list => { d.insumos = (d.insumos || []).concat(list.map(i => ({ productoId: i.productoId, codigo: i.codigo, nombre: i.nombre, cantidad: i.cantidad }))); onChange(); quoteExtra(box, ed, onChange); });
  }

  /* ================= Pedidos a proveedores (en Compras) ================= */
  const PD = { el: null, all: false };
  function pedMount(el) { css(); PD.el = el; renderPed(); }
  function renderPed() {
    const el = PD.el; if (!el) return; const seen = novPrev('compras');
    const L = D.pedidos.filter(p => !p.deleted && (PD.all || p.estado === 'pendiente')).sort((a, b) => (a.fecha || '9999').localeCompare(b.fecha || '9999'));
    el.innerHTML = `<div class="ha hx" style="display:grid;gap:8px;margin-bottom:16px"><div class="hx-row" style="align-items:center"><b style="flex:1;font-size:16px"><i class="ha-tag" style="background:${T.proveedor.color};padding:0 6px">&nbsp;</i> Pedidos a proveedores</b>
      <label class="hx-m" style="display:flex;gap:6px;align-items:center;flex:0 0 auto;min-width:0"><input type="checkbox" data-pall ${PD.all ? 'checked' : ''} style="width:auto;min-height:0"> ver recibidos</label><button class="hx-b hxpri" data-pnew>+ Nuevo pedido</button></div>
      ${L.map(p => { const isNew = seen != null && p.createdBy !== me().uid && (p.createdAt || 0) > seen; const atr = p.estado === 'pendiente' && p.fecha && late({ fecha: p.fecha, hora: p.hora });
        return `<div class="ha-ped ${isNew ? 'hx-new' : ''}"><span><b>${esc(p.proveedor || 'Proveedor')}</b> ${p.estado === 'recibido' ? '<span class="ha-st hx-g">recibido</span>' : p.estado === 'cancelado' ? '<span class="ha-st hx-m">cancelado</span>' : atr ? '<span class="ha-st" style="color:#e5484d">atrasado</span>' : ''}
          <small>${p.fecha ? 'Llega ' + esc(fmtD(p.fecha)) + (p.hora ? ' ' + esc(p.hora) : '') : 'Sin fecha'} · recibe ${esc(p.asignadoName || 'sin asignar')}</small>
          <small>${esc((p.items || []).map(i => `${HL.fmtQty(i.cantidad)} × ${i.nombre}`).join(' · '))}</small></span>
          <span class="acts">${p.estado === 'pendiente' ? `<button class="hx-b hxpri" data-prec="${esc(p.id)}">Llegó</button><button class="hx-b" data-ped="${esc(p.id)}">Editar</button>` : ''}</span></div>`; }).join('') || '<p class="hx-help">No hay pedidos pendientes. Cargá uno para que figure en el calendario y se avise cuando tiene que llegar.</p>'}</div>`;
    el.querySelector('[data-pnew]').onclick = () => pedidoDialog(null);
    el.querySelector('[data-pall]').onchange = e => { PD.all = e.target.checked; renderPed(); };
    el.querySelectorAll('[data-prec]').forEach(b => b.onclick = () => recibirPedido(D.pedidos.find(p => p.id === b.dataset.prec)));
    el.querySelectorAll('[data-ped]').forEach(b => b.onclick = () => pedidoDialog(D.pedidos.find(p => p.id === b.dataset.ped)));
  }
  function pedidoDialog(ped, fecha) {
    const prods = products(), x = ped || { fecha: fecha || '', items: [] };
    const rows = (x.items || []).map(i => Object.assign({}, i)); if (!rows.length) rows.push({ productoId: '', cantidad: '', costo: '' });
    const provs = [...new Set((A().provs ? A().provs() : []).concat(D.pedidos.map(p => p.proveedor)).filter(Boolean))];
    A().modal(`<div class="hx hx-dlg ha"><h3>${ped ? 'Editar pedido' : 'Nuevo pedido a proveedor'}</h3>
      <div class="hx-row"><label style="flex-basis:100%">Proveedor<input data-f="proveedor" list="haProv" value="${esc(x.proveedor || '')}"></label></div>
      <div class="hx-row"><label>Llega el<input type="date" data-f="fecha" value="${esc(x.fecha || '')}"></label><label>Hora<input type="time" data-f="hora" value="${esc(x.hora || '')}"></label><label>Quién lo recibe<select data-f="asig">${whoOpts(x.asignado || '')}</select></label></div>
      <div class="hx-h">PRODUCTOS</div><div data-rows style="display:grid;gap:8px"></div><button class="hx-b" data-more>+ Otro producto</button>
      <textarea class="hx-ta" data-f="notas" placeholder="Notas (N° de pedido, transporte…)">${esc(x.notas || '')}</textarea>
      <datalist id="haProd2">${prods.map(p => `<option value="${esc(prodName(p))}"></option>`).join('')}</datalist><datalist id="haProv">${provs.map(p => `<option value="${esc(p)}"></option>`).join('')}</datalist><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Guardar</button>${ped ? `<button class="${A().btn.sec}" data-cancel>Cancelar pedido</button>` : ''}<button class="${A().btn.sec}" data-x>Cerrar</button>`, (d, close) => {
        const box = d.querySelector('[data-rows]');
        const find = txt => prods.find(p => prodName(p) === txt) || prods.find(p => String(p.codigo || '').toLowerCase() === String(txt).trim().toLowerCase());
        const draw = () => {
          box.innerHTML = rows.map((r, k) => { const p = prods.find(z => z.id === r.productoId);
            return `<div class="ha-irow"><label class="hx-m" style="font-size:12px;display:grid;gap:3px">Producto<input list="haProd2" data-p="${k}" value="${esc(p ? prodName(p) : r.nombre || '')}"></label>
              <label class="hx-m" style="font-size:12px;display:grid;gap:3px">Cantidad<input inputmode="decimal" data-c="${k}" value="${esc(r.cantidad)}"></label>
              <label class="cu hx-m" style="font-size:12px;display:grid;gap:3px">Costo unit. USD<input inputmode="decimal" data-u="${k}" value="${esc(r.costo == null ? '' : r.costo)}"></label>
              <button class="hx-b" data-rm="${k}" aria-label="Quitar">✕</button></div>`; }).join('');
          box.querySelectorAll('[data-p]').forEach(i => i.onchange = () => { const r = rows[+i.dataset.p], p = find(i.value); r.productoId = p ? p.id : ''; r.nombre = p ? p.nombre : i.value; r.codigo = p ? p.codigo : ''; if (p && (r.costo === '' || r.costo == null)) r.costo = HL.num(p.costo) || ''; setTimeout(draw, 0); });
          box.querySelectorAll('[data-c]').forEach(i => i.oninput = () => { rows[+i.dataset.c].cantidad = i.value; });
          box.querySelectorAll('[data-u]').forEach(i => i.oninput = () => { rows[+i.dataset.u].costo = i.value; });
          box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { rows.splice(+b.dataset.rm, 1); if (!rows.length) rows.push({ productoId: '', cantidad: '', costo: '' }); draw(); });
        };
        draw();
        d.querySelector('[data-more]').onclick = () => { rows.push({ productoId: '', cantidad: '', costo: '' }); draw(); };
        d.querySelector('[data-x]').onclick = close;
        const cn = d.querySelector('[data-cancel]'); if (cn) cn.onclick = async () => { if (!(await A().confirm('¿Cancelar el pedido?', 'Sale del calendario.', 'Cancelar pedido', true))) return; await A().store().patchDoc('pedidos', ped.id, { estado: 'cancelado' }); close(); };
        d.querySelector('[data-ok]').onclick = async () => {
          const v = k => d.querySelector(`[data-f="${k}"]`).value.trim(), uid = v('asig');
          const items = rows.filter(r => r.productoId && HL.num(r.cantidad) > 0).map(r => ({ productoId: r.productoId, codigo: r.codigo || '', nombre: r.nombre || '', cantidad: HL.num(r.cantidad), costo: r.costo === '' || r.costo == null ? null : HL.num(r.costo) }));
          const o = { proveedor: v('proveedor'), fecha: v('fecha'), hora: v('hora'), asignado: uid, asignadoName: uid ? whoName(uid) : '', notas: v('notas'), items, estado: (ped && ped.estado) || 'pendiente' };
          if (!o.proveedor || !o.fecha) { d.querySelector('[data-er]').textContent = 'Falta el proveedor y la fecha en que llega'; return; }
          if (!items.length) { d.querySelector('[data-er]').textContent = 'Agregá al menos un producto del stock con su cantidad'; return; }
          try { if (ped) await A().store().patchDoc('pedidos', ped.id, o); else await A().store().addDoc('pedidos', o); close(); A().toast('Pedido guardado');
            if (!ped || ped.fecha !== o.fecha) avisar({ tipo: 'proveedor', titulo: 'Pedido · ' + o.proveedor, fecha: o.fecha, hora: o.hora, asignadoName: o.asignadoName });
          } catch (x) { d.querySelector('[data-er]').textContent = A().errMsg(x); }
        };
      });
  }
  async function recibirPedido(p) {
    if (!p || p.estado !== 'pendiente') return;
    A().modal(`<div class="hx hx-dlg"><h3>Llegó el pedido de ${esc(p.proveedor)}</h3><p class="hx-help">Se carga como compra y se suma al stock:</p>
      <div class="ha-co">${(p.items || []).map(i => `<div class="ln" style="grid-template-columns:minmax(0,1fr) auto"><b>${esc(i.nombre)}</b><span>${esc(HL.fmtQty(i.cantidad))}${i.costo != null ? ' × USD ' + esc(HL.fmtQty(i.costo)) : ''}</span></div>`).join('')}</div>
      <div class="hx-row"><label>N° factura / remito<input data-fac></label><label>Fecha<input type="date" data-fec value="${HL.todayISO()}"></label></div><div class="hx-err" data-er></div></div>`,
      `<button class="${A().btn.pri}" data-ok>Cargar al stock</button><button class="${A().btn.sec}" data-x>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-x]').onclick = close;
        d.querySelector('[data-ok]').onclick = async () => {
          const b = d.querySelector('[data-ok]'); b.disabled = true;
          try {
            for (const i of p.items || []) await A().store().addMovement(i.productoId, { tipo: 'compra', fecha: d.querySelector('[data-fec]').value || HL.todayISO(), cantidad: HL.num(i.cantidad), precioUnit: i.costo == null ? 0 : HL.num(i.costo), proveedor: p.proveedor || '', factura: d.querySelector('[data-fac]').value.trim(), nota: 'Pedido recibido' });
            await A().store().patchDoc('pedidos', p.id, { estado: 'recibido', recibidoAt: Date.now(), recibidoBy: me().uid, recibidoByName: me().name || '' });
            close(); A().toast('Compra cargada · stock actualizado');
          } catch (x) { d.querySelector('[data-er]').textContent = A().errMsg(x); b.disabled = false; }
        };
      });
  }

  /* ================= Novedades: punto rojo por sección y resaltado de lo nuevo ================= */
  const NV = { prev: {}, timer: null };
  const seenKey = () => 'hx-seen-' + (me().uid || '');
  function seenMap() {
    let m = I.LS.get(seenKey(), null);
    if (!m || !m._init) { const now = Date.now(); m = Object.assign({}, m || {}, { _init: now }); Object.keys(SECS).forEach(k => { if (!m[k]) m[k] = now; }); I.LS.set(seenKey(), m); }
    return m;
  }
  const SECS = {
    cotizaciones: () => (A().quotes ? A().quotes() : []).map(d => [d.createdBy, d.createdAt]),
    remitos: () => (A().remitos ? A().remitos() : []).map(d => [d.createdBy, d.createdAt]),
    produccion: () => (A().jobs ? A().jobs() : []).map(d => [d.createdBy, d.createdAt]),
    servicios: () => D.servicios.map(d => [d.createdBy, d.createdAt]),
    calendario: () => items().map(i => [i.by, i.at]),
    compras: () => D.pedidos.map(d => [d.createdBy, d.createdAt]),
    clientes: () => (A().clientes ? A().clientes() : []).map(d => [d.createdBy, d.createdAt])
  };
  function novCounts() {
    const u = me().uid; if (!u) return {};
    const m = seenMap();
    const out = {}; Object.entries(SECS).forEach(([k, f]) => { const t = m[k] || 0; out[k] = f().filter(([by, at]) => by && by !== u && (at || 0) > t).length; });
    return out;
  }
  function novRefresh() { if (A() && A().onNovedades && me().uid) A().onNovedades(novCounts()); }
  // Se llama al abrir una sección: devuelve desde cuándo resaltar, y la marca como vista
  function novSeen(sec) {
    const m = seenMap(); NV.prev[sec] = m[sec] || 0; m[sec] = Date.now(); I.LS.set(seenKey(), m);
    clearTimeout(NV.timer); NV.timer = setTimeout(() => { NV.prev[sec] = null; }, 4000);
    novRefresh(); return NV.prev[sec];
  }
  const novPrev = sec => NV.prev[sec] == null ? null : NV.prev[sec];
  const isNew = (sec, d) => { const t = novPrev(sec); return t != null && d && d.createdBy && d.createdBy !== me().uid && (d.createdAt || 0) > t; };
  setInterval(() => { if (!document.hidden) try { novRefresh(); } catch (e) {} }, 60000);

  /* ================= Preferencias de cada usuario (Ajustes) ================= */
  const PF = { el: null };
  function myPrefs() { const u = D.users.find(x => x.id === me().uid) || {}; return { receipts: u.receipts !== false, avisoNuevo: u.avisoNuevo !== false, rem: Object.assign({}, HL.REM_DEFAULT, u.rem || {}) }; }
  function prefsMount(el) { css(); PF.el = el; renderPrefs(); }
  function renderPrefs() {
    const el = PF.el; if (!el) return; const p = myPrefs();
    el.innerHTML = `<div class="ha ha-pref"><label class="ck"><input type="checkbox" data-pr="receipts" ${p.receipts ? 'checked' : ''} style="width:auto;min-height:0"> Confirmaciones de lectura en el chat <span class="hx-m">(si las apagás, nadie ve si leíste y vos tampoco ves si leyeron)</span></label>
      <label class="ck"><input type="checkbox" data-pr="avisoNuevo" ${p.avisoNuevo ? 'checked' : ''} style="width:auto;min-height:0"> Avisarme cuando otro agrega algo al calendario</label>
      <div class="hx-h">RECORDATORIOS DEL CALENDARIO (a vos, cuando sos el responsable o no hay responsable)</div>
      ${Object.entries(T).map(([k, t]) => { const cus = (p.rem[k] || []).filter(o => !HL.REM_OPTS.some(x => x[0] === o));
        return `<div class="tp"><b><i class="ha-tag" style="background:${t.color};padding:0 6px">&nbsp;</i> ${esc(t.label)}</b>${HL.REM_OPTS.map(([o, l]) => `<label class="ck"><input type="checkbox" data-rem="${k}:${o}" ${(p.rem[k] || []).includes(o) ? 'checked' : ''} style="width:auto;min-height:0"> ${esc(l)}</label>`).join('')}
        ${cus.length ? `<div class="hx-chips">${cus.map(o => `<span class="hx-chip">${esc(HL.remOptLabel(o))} <button type="button" class="hx-b" data-rmx="${k}|${esc(o)}" aria-label="Quitar aviso" style="min-height:0;padding:0 6px">✕</button></span>`).join('')}</div>` : ''}
        <div class="hx-row" style="align-items:center;gap:6px"><select data-am="${k}" aria-label="Cuándo" style="flex:1 1 150px">${[0, 1, 2, 3, 4, 5, 7].map(n => `<option value="D${n}">${n === 0 ? 'El mismo día' : n === 1 ? 'El día anterior' : n + ' días antes'}</option>`).join('')}<option value="H">Horas antes del horario</option></select>
          <input type="time" data-at="${k}" value="07:30" aria-label="Hora" style="flex:0 1 110px"><input data-ah="${k}" inputmode="numeric" placeholder="horas" aria-label="Horas antes" style="flex:0 1 80px;display:none">
          <button type="button" class="hx-b" data-aa="${k}">+ Agregar aviso</button></div></div>`; }).join('')}
      <p class="hx-help">Los recordatorios llegan al celular como notificación aunque la app esté cerrada. Podés sumar los que quieras (por ejemplo, 2 días antes a las 7:30, o 3 horas antes).</p></div>`;
    const saveRem = rem => A().store().setMine({ rem }).then(() => A().toast('Guardado')).catch(x => A().toast(A().errMsg(x)));
    const curRem = () => { const r = {}; Object.keys(T).forEach(k => { r[k] = (myPrefs().rem[k] || []).slice(); }); return r; };
    el.querySelectorAll('[data-pr]').forEach(c => c.onchange = () => A().store().setMine({ [c.dataset.pr]: c.checked }).then(() => A().toast('Guardado')).catch(x => A().toast(A().errMsg(x))));
    el.querySelectorAll('[data-rem]').forEach(c => c.onchange = () => {
      const rem = curRem(); Object.keys(T).forEach(k => { const cus = rem[k].filter(o => !HL.REM_OPTS.some(x => x[0] === o)); rem[k] = HL.REM_OPTS.map(([o]) => o).filter(o => el.querySelector(`[data-rem="${k}:${o}"]`).checked).concat(cus); });
      saveRem(rem);
    });
    el.querySelectorAll('[data-am]').forEach(sel => sel.onchange = () => { const k = sel.dataset.am, h = sel.value === 'H'; el.querySelector(`[data-at="${k}"]`).style.display = h ? 'none' : ''; el.querySelector(`[data-ah="${k}"]`).style.display = h ? '' : 'none'; });
    el.querySelectorAll('[data-aa]').forEach(b => b.onclick = async () => {
      const k = b.dataset.aa, m = el.querySelector(`[data-am="${k}"]`).value; let o;
      if (m === 'H') { const n = parseInt(el.querySelector(`[data-ah="${k}"]`).value, 10); if (!(n > 0 && n < 1000)) { A().toast('Poné cuántas horas antes'); return; } o = 'H' + n; }
      else { const t = el.querySelector(`[data-at="${k}"]`).value; if (!/^\d{2}:\d{2}$/.test(t)) { A().toast('Poné la hora'); return; } o = m + '@' + t; }
      const rem = curRem(); if (rem[k].includes(o)) { A().toast('Ese aviso ya está'); return; } rem[k].push(o);
      await saveRem(rem); setTimeout(renderPrefs, 300);
    });
    el.querySelectorAll('[data-rmx]').forEach(b => b.onclick = async () => { const [k, o] = b.dataset.rmx.split('|'), rem = curRem(); rem[k] = rem[k].filter(x => x !== o); await saveRem(rem); setTimeout(renderPrefs, 300); });
  }
  // Al iniciar sesión: crea mi ficha de usuario (para asignar responsables y para las confirmaciones de lectura)
  function ensureMe() { const u = me(); if (!u.uid) return; const mine = D.users.find(x => x.id === u.uid); if (!mine || mine.name !== u.name) A().store().setMine({}).catch(() => {}); }

  root.HA = { GV, sugerir, sesionLugar, lugar, google: () => !!GKEY(), geocode, geoCliente, buscarDir, cliDir, PROVINCIAS, leaflet, set, items, calMount, renderCal, srvMount, srvBack, openServicio, pedMount, quoteExtra, jobDatesMount, jobDatesDialog, agendar, reservas, resHtml, resClick, bindRes,
    novSeen, isNew, novRefresh, novCounts, prefsMount, ensureMe, checkPending, team, refresh: refreshViews,
    reset() { D.servicios = []; D.pedidos = []; D.eventos = []; D.users = []; NC.seen = null; SV.id = null; CO.skip = new Set(); } };
})(this);
