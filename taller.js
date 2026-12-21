// Ferrox Hornero — módulo compartido por la app de PC y la de celular:
//  - Producción: etapas en curso (inicio + horas estimadas), notas por etapa, detalle del trabajo
//  - Stock de chapa: chapas enteras y recortes dibujables, vista miniatura, detalle con medidas y DXF
(function (root) {
  const HL = root.HL;
  let A = null; // adaptador de cada app (modal, toast, store, etc.)
  const prodUser = () => !!(root.HP && !root.HP.has('prod_crear'));
  const may = p => !root.HP || root.HP.has(p);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtT = t => t ? new Date(t).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
  const fmtH = t => t ? new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const fmtEnd = t => !t ? '' : sameDay(t, Date.now()) ? 'hoy ' + fmtH(t) : fmtT(t);
  const mm = v => HL.fmtQty(HL.round2(v));
  const hrs = v => HL.fmtQty(HL.round2(v)) + ' h';

  const CSS = `
.hx{--hl:var(--stroke,var(--line));--hm:var(--ink2,var(--mute));--hc:var(--card);--hf:var(--field);--ha:var(--acc,var(--red));--hy:#e2a614;--hr:#e5534b;--hg:var(--ok)}
.hx-ic{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:7px;border:1.5px solid var(--hl);font-weight:800;font-size:16px;flex:0 0 auto;color:#fff;background:transparent;line-height:1}
.hx-ic.done{background:var(--hg);border-color:var(--hg)}
.hx-ic.curso{background:transparent;border-color:var(--hy);color:var(--hy);font-size:22px}
.hx-ic.late{background:transparent;border-color:var(--hr);color:var(--hr);font-size:22px}
.hx-ic.off{border-style:dashed;color:var(--hm);font-weight:400;opacity:.6}
.hx-ic.pend{background:transparent}
.hx-y{color:var(--hy)}.hx-r{color:var(--hr)}.hx-g{color:var(--hg)}.hx-m{color:var(--hm)}
.hx-dlg{display:grid;gap:12px}
.hx-dlg h3{margin:0}
.hx-st{display:flex;gap:12px;align-items:center;border:1px solid var(--hl);border-radius:9px;padding:10px 12px}
.hx-st b{display:block}.hx-st small{display:block;color:var(--hm);font-size:13px}
.hx-kv{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;font-size:14px}.hx-kv span{color:var(--hm)}
.hx-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}
.hx-row label{display:grid;gap:4px;font-size:13px;color:var(--hm);flex:1;min-width:120px}
.hx-row input,.hx-row select,.hx-ta{min-height:40px;border:1px solid var(--hl);border-radius:7px;background:var(--hf);padding:6px 10px;color:inherit;font:inherit;width:100%}
.hx-ta{min-height:64px;resize:vertical}
.hx-b{min-height:40px;border-radius:8px;border:1px solid var(--hl);background:var(--hf);color:inherit;padding:0 14px;cursor:pointer;font-weight:600;font:inherit;font-weight:600}
.hx-b.hxpri{background:var(--accbg,var(--brand));border-color:transparent;color:#fff}
.hx-b.hxok{background:var(--hg);border-color:transparent;color:#fff}
.hx-b.hxwarn{border-color:var(--hy);color:var(--hy);background:transparent}
.hx-b.hxdn{color:var(--hr);background:transparent}
.hx-b:disabled{opacity:.5;cursor:default}
.hx-notes{display:grid;gap:6px;max-height:260px;overflow:auto}
.hx-note{border-left:3px solid var(--hl);padding:4px 10px;font-size:14px}
.hx-note small{display:flex;gap:8px;color:var(--hm);font-size:12px}.hx-note small button{margin-left:auto;border:0;background:none;color:var(--hr);cursor:pointer;font-size:12px;padding:0}
.hx-note p{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.hx-h{font-size:12px;letter-spacing:.08em;font-weight:700;color:var(--hm);margin:4px 0 -4px}
/* detalle del trabajo */
.hx-jd{display:grid;gap:14px;max-width:980px}
.hx-jh{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}
.hx-jh .t{flex:1;min-width:200px}.hx-jh h2{margin:0;font-size:24px;line-height:1.15}.hx-jh p{margin:4px 0 0;color:var(--hm)}
.hx-card{border:1px solid var(--hl);background:var(--hc);border-radius:10px;padding:12px 14px}
.hx-pb{height:10px;border-radius:99px;background:var(--hl);overflow:hidden}.hx-pb i{display:block;height:100%;background:var(--ha)}.hx-pb.fin i{background:var(--hg)}
.hx-stages{display:grid;gap:10px}
.hx-sc{border:1px solid var(--hl);background:var(--hc);border-radius:10px;padding:12px 14px;display:grid;gap:8px;cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}
.hx-sc:hover{border-color:var(--ha)}
.hx-sc.curso{border-left:4px solid var(--hy)}.hx-sc.late{border-left:4px solid var(--hr)}.hx-sc.done{border-left:4px solid var(--hg)}.hx-sc.off{opacity:.55}
.hx-sc .hx-sct{display:flex;gap:12px;align-items:center}.hx-sc .hx-sct b{font-size:17px}.hx-sc .hx-sct .s{margin-left:auto;font-size:13px;text-align:right}
.hx-sc .info{font-size:13px;color:var(--hm);display:flex;flex-wrap:wrap;gap:2px 14px}
.hx-chips{display:flex;gap:6px;flex-wrap:wrap}
.hx-chip{border:1px solid var(--hl);border-radius:99px;padding:2px 10px;font-size:13px}
/* stock de chapa */
.hx-ch{display:grid;gap:12px}
.hx-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.hx-tools input[type=search]{flex:1;min-width:180px;min-height:40px;border:1px solid var(--hl);border-radius:8px;background:var(--hf);padding:6px 12px;color:inherit;font:inherit}
.hx .hx-tools select{min-height:40px;border:1px solid var(--hl);border-radius:8px;background:var(--hf);padding:4px 8px;color:inherit;font:inherit;width:auto;flex:0 1 240px}
.hx .hx-tools input[type=search]{width:auto}
.hx-seg{display:flex;gap:4px;flex-wrap:wrap}.hx-seg button{min-height:34px;border:1px solid var(--hl);border-radius:99px;background:none;color:inherit;padding:0 12px;cursor:pointer;font:inherit;font-size:14px}.hx-seg button.on{background:var(--ink);color:var(--hc);border-color:var(--ink)}
.hx-list{display:grid;gap:8px}
.hx-it{display:grid;grid-template-columns:72px 1fr auto;gap:4px 14px;align-items:center;border:1px solid var(--hl);background:var(--hc);border-radius:10px;padding:8px 12px;cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}
.hx-it:hover{border-color:var(--ha)}
.hx-it .th{grid-row:span 2;width:72px;height:56px;display:grid;place-items:center;background:var(--hf);border-radius:6px;color:var(--ink)}
.hx-it .th svg{max-width:66px;max-height:50px}
.hx-it .nm b{margin-right:6px}.hx-it .nm .cod{color:var(--ha);font-weight:700;margin-right:6px}
.hx-it .mt{font-size:13px;color:var(--hm);grid-column:2/4}
.hx-it .q{text-align:right;font-weight:700;font-size:18px}.hx-it .q small{display:block;font-size:12px;font-weight:400;color:var(--hm)}
.hx-it.used{opacity:.5}
.hx-tag{display:inline-block;font-size:11px;font-weight:700;border-radius:99px;padding:1px 8px;margin-right:6px;vertical-align:middle;background:var(--hf);border:1px solid var(--hl)}
.hx-tag.r{border-color:var(--hy);color:var(--hy)}
.hx-big{background:var(--hf);border:1px solid var(--hl);border-radius:10px;padding:10px;display:grid;place-items:center;color:var(--ink)}
.hx-big svg{width:100%;max-height:60vh}
.hx-ed{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px}
.hx-ed .cv{color:var(--ink);background:var(--hf);border:1px solid var(--hl);border-radius:10px;touch-action:none;user-select:none}
.hx-ed .cv svg{width:100%;height:min(56vh,520px);display:block;cursor:crosshair}
.hx-ed .side{display:grid;gap:10px;align-content:start;max-height:min(64vh,620px);overflow:auto;padding-right:4px}
.hx-ed .side .hx-vt{max-height:none;overflow:visible}
.hx-vt{max-height:220px;overflow:auto;display:grid;gap:4px}
.hx-vt div{display:grid;grid-template-columns:28px 1fr 1fr 30px;gap:4px;align-items:center;font-size:13px}
.hx-vt div.sel{outline:2px solid var(--ha);border-radius:6px}
.hx-vt input{min-height:32px;border:1px solid var(--hl);border-radius:6px;background:var(--hc);padding:2px 6px;color:inherit;font:inherit;width:100%}
.hx-vt button{border:0;background:none;color:var(--hr);cursor:pointer;font-size:15px}
.hx-err{color:var(--hr);font-size:14px;min-height:1em}
.hx-help{font-size:13px;color:var(--hm);margin:0}
@media (max-width:760px){.hx-ed .side{max-height:none;overflow:visible}.hx-ed .side .hx-vt{max-height:220px;overflow:auto}.hx-ed{grid-template-columns:1fr}.hx-ed .cv svg{height:46vh}.hx-it{grid-template-columns:64px 1fr auto}.hx-it .th{width:64px}}
`;
  function injectCss() { if (document.getElementById('hx-css')) return; const st = document.createElement('style'); st.id = 'hx-css'; st.textContent = CSS + CSS2 + CSS3 + CSS3b + CSS4; document.head.appendChild(st); }

  /* ================= Producción ================= */
  function stageInfo(e, now) {
    now = now || Date.now();
    const st = HL.stageState(e, now), end = HL.stageEnd(e);
    if (st === 'off') return { st, icon: '–', sub: 'no corresponde', title: 'No corresponde' };
    if (st === 'done') return { st, icon: '✓', sub: `${e.byName || ''}${e.at ? ' · ' + fmtT(e.at) : ''}`, title: 'Terminada' };
    if (st === 'curso') return { st, icon: '—', sub: end ? `termina ${fmtEnd(end)}` : `en curso · ${e.startByName || ''}`, title: 'En curso' };
    if (st === 'late') return { st, icon: '—', sub: `atrasada ${HL.fmtDur(now - end)}`, title: 'Atrasada' };
    return { st, icon: '', sub: 'pendiente', title: 'Pendiente' };
  }
  const icon = (e, extra) => { const i = stageInfo(e); return `<span class="hx-ic ${i.st} ${extra || ''}" aria-hidden="true">${i.icon}</span>`; };

  let openStage = null; // { id, key, el }
  function stageBody(j, k) {
    const e = (j.etapas || {})[k] || { on: false }, i = stageInfo(e), end = HL.stageEnd(e), now = Date.now(), notes = HL.stageNotes(e), me = A.me();
    const kv = [];
    if (e.start) kv.push(['Inició', `${esc(e.startByName || '')} · ${esc(fmtT(e.start))}`]);
    if (e.start && e.estH) kv.push(['Estimado', `${esc(hrs(e.estH))} → termina ${esc(fmtEnd(end))}`]);
    if (e.done) kv.push(['Terminó', `${esc(e.byName || '')} · ${esc(fmtT(e.at))}`]);
    if (e.done && e.start && e.at) kv.push(['Tardó', esc(HL.fmtDur(e.at - e.start)) + (e.estH ? ` (estimado ${esc(hrs(e.estH))})` : '')]);
    if (!e.done && e.start) kv.push(['Lleva', esc(HL.fmtDur(now - e.start))]);
    let acts = '';
    if (i.st === 'off') acts = `<button class="hx-b" data-hx="on">Esta etapa sí corresponde</button>`;
    else if (i.st === 'pend') acts = `<div class="hx-row"><label>¿Cuántas horas estimás?<input data-hx-est inputmode="decimal" placeholder="Ej: 5"></label><button class="hx-b hxwarn" data-hx="start">Iniciar etapa</button></div>
      <div class="hx-row"><button class="hx-b hxok" data-hx="done">Marcar terminada</button><button class="hx-b hxdn" data-hx="off">No corresponde</button></div>`;
    else if (i.st === 'curso' || i.st === 'late') acts = `<div class="hx-row"><button class="hx-b hxok" data-hx="done">Terminar etapa</button><button class="hx-b hxdn" data-hx="cancel">Cancelar inicio</button></div>
      <div class="hx-row"><label>Cambiar estimado (horas desde el inicio)<input data-hx-est inputmode="decimal" value="${e.estH ? esc(String(e.estH).replace('.', ',')) : ''}"></label><button class="hx-b" data-hx="est">Actualizar</button></div>`;
    else acts = `<div class="hx-row"><button class="hx-b" data-hx="undo">Volver a pendiente</button></div>`;
    return `<h3>${esc(HL.stageLabel(k))} · ${esc(j.cliente || j.titulo || '')}</h3>
      <div class="hx-st">${icon(e)}<div><b class="${i.st === 'curso' ? 'hx-y' : i.st === 'late' ? 'hx-r' : i.st === 'done' ? 'hx-g' : ''}">${esc(i.title)}</b><small>${esc(i.sub)}</small></div></div>
      ${kv.length ? `<div class="hx-kv">${kv.map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('')}</div>` : ''}
      ${acts}
      <div class="hx-h">NOTAS DE ${esc(HL.stageLabel(k).toUpperCase())} (${notes.length})</div>
      <div class="hx-notes">${notes.map(n => `<div class="hx-note"><small><b>${esc(n.byName || '')}</b> ${esc(fmtT(n.at))}${me && n.by === me.uid ? `<button data-hx-del="${esc(n.id)}">borrar</button>` : ''}</small><p>${esc(n.t)}</p></div>`).join('') || '<p class="hx-help">Sin notas todavía.</p>'}</div>
      <textarea class="hx-ta" data-hx-note placeholder="Escribí una nota para el equipo (ej: falta material, se rompió una matriz…)"></textarea>
      <div class="hx-row"><button class="hx-b hxpri" data-hx="note">Agregar nota</button></div>
      <div class="hx-err" data-hx-err></div>`;
  }
  function stageDialog(j, k) {
    if (!may('prod_editar')) { A.toast('Tu usuario puede ver la producción pero no marcar etapas'); return; }
    const close = A.modal(`<div class="hx hx-dlg" data-hx-stage></div>`, `<button class="${A.btn.sec}" data-hx-close>Cerrar</button>`, (d, cl) => {
      d.style.width = 'min(560px,100%)';
      const el = d.querySelector('[data-hx-stage]'); openStage = { id: j.id, key: k, el };
      el.innerHTML = stageBody(j, k);
      d.querySelector('[data-hx-close]').onclick = () => { openStage = null; cl(); };
      el.addEventListener('click', async ev => {
        const del = ev.target.closest('[data-hx-del]');
        const b = ev.target.closest('[data-hx]'); if (!b && !del) return;
        const err = el.querySelector('[data-hx-err]'); err.textContent = '';
        const st = A.store(), id = openStage.id, key = openStage.key, cur = (A.jobs().find(x => x.id === id) || {}).etapas || {}, e = cur[key] || {};
        try {
          if (del) { if (await A.confirm('¿Borrar la nota?', 'Se borra para los 3.', 'Borrar', true)) await st.delStageNote(id, key, del.dataset.hxDel); return; }
          const a = b.dataset.hx, est = el.querySelector('[data-hx-est]');
          if (a === 'start') { const h = HL.num(est && est.value); if (!(h > 0)) { err.textContent = 'Poné cuántas horas estimás (ej: 5 o 1,5)'; est && est.focus(); return; } await st.startStage(id, key, h); A.toast(`${HL.stageLabel(key)} en curso · termina ${fmtEnd(Date.now() + h * 3600000)}`); }
          if (a === 'est') { const h = HL.num(est && est.value); if (!(h > 0)) { err.textContent = 'Poné las horas estimadas'; return; } await st.setStageEst(id, key, h); A.toast('Estimado actualizado'); }
          if (a === 'done') { await st.setStage(id, key, { done: true }); A.toast(`${HL.stageLabel(key)} ✓`); }
          if (a === 'undo') { if (!(await A.confirm('¿Volver a pendiente?', `${HL.stageLabel(key)} deja de estar terminada.`, 'Volver a pendiente'))) return; await st.setStage(id, key, { done: false }); if (e.start) await st.cancelStart(id, key); }
          if (a === 'cancel') { await st.cancelStart(id, key); A.toast('Inicio cancelado'); }
          if (a === 'off') await st.setStage(id, key, { on: false });
          if (a === 'on') await st.setStage(id, key, { on: true });
          if (a === 'note') { const ta = el.querySelector('[data-hx-note]'), t = ta.value.trim(); if (!t) { ta.focus(); return; } await st.addStageNote(id, key, t); ta.value = ''; A.toast('Nota agregada'); }
        } catch (x) { err.textContent = A.errMsg(x); }
        refreshStage();
      });
    });
    return close;
  }
  function refreshStage() {
    if (!openStage || !openStage.el.isConnected) { openStage = null; return; }
    const j = A.jobs().find(x => x.id === openStage.id); if (!j) return;
    const el = openStage.el, ta = el.querySelector('[data-hx-note]'), est = el.querySelector('[data-hx-est]');
    const keep = { t: ta ? ta.value : '', e: est ? est.value : null, f: document.activeElement === ta ? 'ta' : document.activeElement === est ? 'est' : '' };
    el.innerHTML = stageBody(j, openStage.key);
    const ta2 = el.querySelector('[data-hx-note]'), est2 = el.querySelector('[data-hx-est]');
    if (ta2) ta2.value = keep.t; if (est2 && keep.e != null && keep.e !== '') est2.value = keep.e;
    if (keep.f === 'ta' && ta2) ta2.focus(); if (keep.f === 'est' && est2) est2.focus();
  }

  // Detalle del trabajo (pantalla completa dentro de la sección que da la app)
  let jd = null; // { el, id }
  function jobDetail(el, id) { jd = { el, id }; renderJobDetail(); }
  function renderJobDetail() {
    if (!jd || !jd.el.isConnected) return;
    const j = A.jobs().find(x => x.id === jd.id); if (!j) { jd.el.innerHTML = '<p>Ese trabajo ya no existe.</p>'; return; }
    const p = HL.jobProgress(j), now = Date.now(), q = j.cotId && A.quote(j.cotId), pz = (q && HL.quotePieces(q)) || j.piezas;
    const cards = HL.STAGES.map(([k, l]) => {
      const e = (j.etapas || {})[k] || { on: false }, i = stageInfo(e, now), notes = HL.stageNotes(e), end = HL.stageEnd(e);
      const info = [];
      if (e.start) info.push(`Inició ${esc(e.startByName || '')} ${esc(fmtT(e.start))}`);
      if (e.start && e.estH) info.push(`Estimado ${esc(hrs(e.estH))} → ${esc(fmtEnd(end))}`);
      if (e.done) info.push(`Terminó ${esc(e.byName || '')} ${esc(fmtT(e.at))}`);
      if (e.done && e.start && e.at) info.push(`Tardó ${esc(HL.fmtDur(e.at - e.start))}`);
      return `<button type="button" class="hx-sc ${i.st}" data-hx-st="${k}"><span class="hx-sct">${icon(e)}<b>${esc(l)}</b><span class="s ${i.st === 'curso' ? 'hx-y' : i.st === 'late' ? 'hx-r' : 'hx-m'}">${esc(i.title)}<br><small>${esc(i.st === 'done' || i.st === 'off' || i.st === 'pend' ? '' : i.sub)}</small></span></span>
        ${info.length ? `<span class="info">${info.map(x => `<span>${x}</span>`).join('')}</span>` : ''}
        ${notes.length ? `<span class="hx-notes" style="max-height:none">${notes.slice(-3).map(n => `<span class="hx-note"><small><b>${esc(n.byName || '')}</b> ${esc(fmtT(n.at))}</small><p>${esc(n.t)}</p></span>`).join('')}${notes.length > 3 ? `<small class="hx-m">+ ${notes.length - 3} notas más</small>` : ''}</span>` : ''}</button>`;
    }).join('');
    jd.el.innerHTML = `<div class="hx hx-jd">
      <div class="hx-jh"><button class="hx-b" data-hx-back aria-label="Volver">← Volver</button><div class="t"><h2>${esc(j.cotNumero ? HL.cotLabel(j.cotNumero) + ' · ' : '')}${esc(j.cliente || '(sin cliente)')}</h2>
        <p>${esc(j.titulo || '')}${j.entrega ? ' · ' + esc(j.entrega) : ''}</p></div>
        ${j.cotId && q && may('cot_ver') ? `<button class="hx-b" data-hx-quote>Ver cotización</button>` : ''}<button class="hx-b" data-hx-chat>Comentar en el chat</button>${prodUser() ? '' : `<button class="hx-b" data-hx-edit>Editar</button>${j.deleted ? '' : '<button class="hx-b" data-hx-quitar>Quitar de producción</button>'}`}</div>
      <div class="hx-card" style="display:grid;gap:8px">
        <div class="hx-pb ${p.finished ? 'fin' : ''}"><i style="width:${p.pct}%"></i></div>
        <div>${p.finished ? '<b class="hx-g">Terminado</b>' : `<b>${p.done} de ${p.total} etapas</b>${p.curso.length ? ` · <span class="${p.curso.some(c => c.late) ? 'hx-r' : 'hx-y'}">en curso: ${esc(p.curso.map(c => c.label).join(', '))}</span>` : ''}${p.next ? ` · sigue ${esc(p.next.label)}` : ''}`}</div>
        ${pz && HL.piezasText(pz) ? `<div class="hx-chips">${HL.piezasText(pz).split(' · ').map(t => `<span class="hx-chip">${esc(t)}</span>`).join('')}</div>` : ''}
        ${j.nota ? `<div><span class="hx-m">Nota:</span> ${esc(j.nota)}</div>` : ''}
        <div class="hx-m" style="font-size:13px">Creado por ${esc(j.createdByName || '')} · ${esc(fmtT(j.createdAt))} · última novedad ${esc(j.updatedByName || '')} ${esc(HL.ago(j.updatedAt))}</div>
      </div>
      <div data-hx-dates></div>
      <p class="hx-help">Tocá una etapa para iniciarla (con horas estimadas), terminarla o dejar notas. Amarillo = en curso · rojo = pasó el tiempo estimado · verde = terminada.</p>
      <div class="hx-stages">${cards}</div>
      <div class="hx-h" style="margin-top:16px">PLANOS</div><div class="hx-card" data-hx-planos></div></div>`;
    jd.el.querySelector('[data-hx-back]').onclick = () => A.jobBack();
    const eb = jd.el.querySelector('[data-hx-edit]'); if (eb) eb.onclick = () => A.editJob(j);
    const qb2 = jd.el.querySelector('[data-hx-quitar]'); if (qb2) qb2.onclick = async () => { if (await root.HP.quitarProd(q || null, j, null)) A.jobBack(); };
    if (root.HP) root.HP.planosMount(jd.el.querySelector('[data-hx-planos]'), { jobId: j.id, cotId: j.cotId || '', label: jobLabel(j) });
    const qb = jd.el.querySelector('[data-hx-quote]'); if (qb) qb.onclick = () => A.openQuote(j.cotId);
    jd.el.querySelector('[data-hx-chat]').onclick = () => chatWith(jobRef(j));
    jd.el.querySelectorAll('[data-hx-st]').forEach(b => b.onclick = () => stageDialog(j, b.dataset.hxSt));
    if (root.HA) root.HA.jobDatesMount(jd.el.querySelector('[data-hx-dates]'), j);
  }
  function jobsChanged() { refreshStage(); if (jd && jd.el.isConnected && !jd.el.closest('.hide')) renderJobDetail(); }
  function closeJobDetail() { jd = null; }

  /* ================= Stock de chapa ================= */
  const CH = { list: [], el: null, view: 'list', id: null, f: 'disp', tipo: 'todos', mat: '', esp: '', q: '' };
  // SVG del contorno: Y hacia arriba en los datos, hacia abajo en pantalla
  function svg(pts, o) {
    o = o || {}; if (!pts.length) return '<svg viewBox="0 0 10 10"></svg>';
    const b = HL.polyBox(pts), big = Math.max(b.w, b.h, 1), pad = o.dims ? big * 0.12 : big * 0.04;
    const X = x => x - b.x, Y = y => b.y + b.h - y, d = 'M' + pts.map(([x, y]) => `${HL.round2(X(x))} ${HL.round2(Y(y))}`).join(' L') + ' Z';
    let s = `<svg viewBox="${-pad} ${-pad} ${b.w + 2 * pad} ${b.h + 2 * pad}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Contorno ${mm(b.w)} × ${mm(b.h)} mm">`;
    s += `<path d="${d}" fill="${o.fill || 'rgba(160,170,185,.35)'}" stroke="${o.stroke || 'currentColor'}" stroke-width="${o.sw || 1.6}" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
    if (o.dims) {
      const fs = big * 0.032; let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
      const ccw = area > 0;
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); if (len < big * 0.02) return;
        let nx = (q[1] - p[1]) / len, ny = -(q[0] - p[0]) / len; if (!ccw) { nx = -nx; ny = -ny; }
        const mx = (p[0] + q[0]) / 2 + nx * fs * 1.1, my = (p[1] + q[1]) / 2 + ny * fs * 1.1;
        s += `<text x="${HL.round2(X(mx))}" y="${HL.round2(Y(my))}" font-size="${HL.round2(fs)}" text-anchor="middle" dominant-baseline="middle" fill="currentColor" font-family="system-ui,sans-serif" font-weight="600">${mm(len)}</text>`;
      });
      s += `<text x="${HL.round2(b.w / 2)}" y="${HL.round2(b.h + pad * 0.75)}" font-size="${HL.round2(fs * 0.85)}" text-anchor="middle" fill="currentColor" opacity=".6" font-family="system-ui,sans-serif">total ${mm(b.w)} × ${mm(b.h)} mm</text>`;
    }
    return s + '</svg>';
  }
  const chShape = c => HL.chapaShape(c);
  const chDims = c => { const b = HL.polyBox(chShape(c)); return `${mm(b.w)} × ${mm(b.h)} mm`; };
  const isUsed = c => c.estado === 'usado' || c.estado === 'baja' || (c.tipo === 'entera' && HL.num(c.cantidad) <= 0);
  function chapasSet(list) { CH.list = list; if (CH.el && CH.el.isConnected && !CH.el.closest('.hide')) renderChapas(); }
  function chapasMount(el) { CH.el = el; CH.view = 'list'; CH.id = null; renderChapas(); }
  function chapasBack() { if (CH.view === 'detail') { CH.view = 'list'; CH.id = null; renderChapas(); return true; } return false; }
  function renderChapas() {
    const el = CH.el; if (!el) return;
    if (CH.view === 'detail') return renderChapa();
    const mats = [...new Set(CH.list.map(c => c.material).filter(Boolean))].sort();
    const esps = [...new Set(CH.list.map(c => HL.num(c.espesor)).filter(Boolean))].sort((a, b) => a - b);
    const q = CH.q.trim().toLowerCase();
    const rows = CH.list.filter(c => CH.f === 'disp' ? !isUsed(c) : CH.f === 'usadas' ? isUsed(c) : true)
      .filter(c => CH.tipo === 'todos' || c.tipo === CH.tipo).filter(c => !CH.mat || c.material === CH.mat).filter(c => !CH.esp || HL.num(c.espesor) === HL.num(CH.esp))
      .filter(c => !q || [c.codigo, c.material, c.ubicacion, c.nota, mm(c.espesor)].some(x => String(x || '').toLowerCase().includes(q)))
      .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'entera' ? -1 : 1) || HL.num(a.espesor) - HL.num(b.espesor) || String(a.codigo).localeCompare(String(b.codigo), 'es', { numeric: true }));
    const disp = CH.list.filter(c => !isUsed(c)), enteras = disp.filter(c => c.tipo === 'entera').reduce((a, c) => a + HL.num(c.cantidad), 0), rec = disp.filter(c => c.tipo === 'recorte').length;
    const kg = disp.reduce((a, c) => a + HL.chapaKg(c) * (c.tipo === 'entera' ? HL.num(c.cantidad) : 1), 0);
    el.innerHTML = `<div class="hx hx-ch">
      <div class="hx-tools"><button class="hx-b hxpri" data-ch-new="entera">+ Chapa entera</button><button class="hx-b hxpri" data-ch-new="recorte">+ Recorte</button>
        <span class="hx-m" style="margin-left:auto;font-size:14px">${enteras} chapas enteras · ${rec} recortes · ${mm(kg)} kg disponibles</span></div>
      <div class="hx-tools"><input type="search" data-ch-q placeholder="Buscar código, material, ubicación…" value="${esc(CH.q)}" aria-label="Buscar chapa">
        <select data-ch-mat aria-label="Material"><option value="">Todos los materiales</option>${mats.map(m => `<option ${m === CH.mat ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
        <select data-ch-esp aria-label="Espesor"><option value="">Todos los espesores</option>${esps.map(e => `<option value="${e}" ${String(e) === String(CH.esp) ? 'selected' : ''}>${mm(e)} mm</option>`).join('')}</select></div>
      <div class="hx-tools"><div class="hx-seg">${[['todos', 'Todo'], ['entera', 'Enteras'], ['recorte', 'Recortes']].map(([k, l]) => `<button class="${CH.tipo === k ? 'on' : ''}" data-ch-t="${k}">${l}</button>`).join('')}</div>
        <div class="hx-seg">${[['disp', 'Disponibles'], ['usadas', 'Usadas'], ['todas', 'Todas']].map(([k, l]) => `<button class="${CH.f === k ? 'on' : ''}" data-ch-f="${k}">${l}</button>`).join('')}</div></div>
      <div class="hx-list">${rows.map(c => `<button type="button" class="hx-it ${isUsed(c) ? 'used' : ''}" data-ch-id="${esc(c.id)}">
        <span class="th">${svg(chShape(c), { sw: 1.4 })}</span>
        <span class="nm"><span class="cod">${esc(c.codigo || '')}</span><span class="hx-tag ${c.tipo === 'recorte' ? 'r' : ''}">${c.tipo === 'recorte' ? 'RECORTE' : 'ENTERA'}</span><b>${esc(c.material || '')} ${esc(mm(c.espesor))} mm</b></span>
        <span class="q">${c.tipo === 'entera' ? `${esc(mm(c.cantidad))}<small>chapas</small>` : `${esc(mm(HL.chapaM2(c)))}<small>m²</small>`}</span>
        <span class="mt">${esc(chDims(c))} · ${esc(mm(HL.chapaKg(c)))} kg${c.tipo === 'entera' ? ' c/u' : ''}${c.ubicacion ? ' · ' + esc(c.ubicacion) : ''}${isUsed(c) ? ' · usada' : ''}${c.nota ? ' · ' + esc(c.nota) : ''}</span></button>`).join('')
        || `<p class="hx-help">${CH.list.length ? 'Nada coincide con el filtro.' : 'Todavía no hay chapas cargadas. Empezá con “+ Chapa entera” o “+ Recorte”.'}</p>`}</div></div>`;
    el.querySelectorAll('[data-ch-new]').forEach(b => b.onclick = () => chapaEditor(null, b.dataset.chNew));
    el.querySelector('[data-ch-q]').oninput = e => { CH.q = e.target.value; const pos = e.target.selectionStart; renderChapas(); const i = CH.el.querySelector('[data-ch-q]'); i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} };
    el.querySelector('[data-ch-mat]').onchange = e => { CH.mat = e.target.value; renderChapas(); };
    el.querySelector('[data-ch-esp]').onchange = e => { CH.esp = e.target.value; renderChapas(); };
    el.querySelectorAll('[data-ch-t]').forEach(b => b.onclick = () => { CH.tipo = b.dataset.chT; renderChapas(); });
    el.querySelectorAll('[data-ch-f]').forEach(b => b.onclick = () => { CH.f = b.dataset.chF; renderChapas(); });
    el.querySelectorAll('[data-ch-id]').forEach(b => b.onclick = () => { CH.view = 'detail'; CH.id = b.dataset.chId; renderChapas(); window.scrollTo(0, 0); });
  }
  function renderChapa() {
    const el = CH.el, c = CH.list.find(x => x.id === CH.id); if (!c) { CH.view = 'list'; return renderChapas(); }
    const p = chShape(c), b = HL.polyBox(p), used = isUsed(c);
    const kv = [['Código', esc(c.codigo)], ['Tipo', c.tipo === 'recorte' ? 'Recorte' : 'Chapa entera'], ['Material', esc(c.material)], ['Espesor', esc(mm(c.espesor)) + ' mm'],
      ['Medidas totales', esc(chDims(c))], ['Superficie', esc(mm(HL.chapaM2(c))) + ' m²'], ['Peso aprox.', esc(mm(HL.chapaKg(c))) + ' kg' + (c.tipo === 'entera' ? ' por chapa' : '')]];
    if (c.tipo === 'entera') kv.push(['Cantidad', esc(mm(c.cantidad)) + ' chapas']);
    if (c.tipo === 'recorte') kv.push(['Lados', String(p.length)]);
    if (c.ubicacion) kv.push(['Ubicación', esc(c.ubicacion)]);
    if (c.nota) kv.push(['Nota', esc(c.nota)]);
    kv.push(['Cargado', `${esc(c.createdByName || '')} · ${esc(fmtT(c.createdAt))}`]);
    if (used) kv.push(['Estado', `<span class="hx-r">Usada${c.usadoByName ? ' por ' + esc(c.usadoByName) : ''}${c.usadoEn ? ' en ' + esc(c.usadoEn) : ''}</span>`]);
    el.innerHTML = `<div class="hx hx-ch">
      <div class="hx-jh"><button class="hx-b" data-ch-back>← Volver</button><div class="t"><h2>${esc(c.codigo)} · ${esc(c.material)} ${esc(mm(c.espesor))} mm</h2><p>${c.tipo === 'recorte' ? 'Recorte' : 'Chapa entera'} · ${esc(chDims(c))}</p></div></div>
      <div class="hx-big">${svg(p, { dims: true, sw: 2 })}</div>
      <div class="hx-tools"><button class="hx-b hxpri" data-ch-dxf>Descargar DXF</button><button class="hx-b" data-ch-edit>Editar</button>
        ${used ? '<button class="hx-b" data-ch-rest>Volver a disponible</button>' : c.tipo === 'entera' ? '<button class="hx-b hxwarn" data-ch-use>Usar 1 chapa</button>' : '<button class="hx-b hxwarn" data-ch-use>Marcar como usado</button>'}
        <button class="hx-b" data-ch-dup>Duplicar</button></div>
      <div class="hx-card"><div class="hx-kv">${kv.map(([a, v]) => `<span>${a}</span><b>${v}</b>`).join('')}</div></div>
      <p class="hx-help">El DXF sale en milímetros, con el contorno cerrado en la capa CONTORNO y la esquina inferior izquierda en 0,0: abrilo en tu programa de diseño y ubicá las piezas adentro.</p></div>`;
    el.querySelector('[data-ch-back]').onclick = chapasBack;
    el.querySelector('[data-ch-edit]').onclick = () => chapaEditor(c, c.tipo);
    el.querySelector('[data-ch-dup]').onclick = () => { const d = JSON.parse(JSON.stringify(c)); ['id', 'codigo', 'estado', 'usadoBy', 'usadoByName', 'usadoEn', 'usadoAt'].forEach(k => delete d[k]); chapaEditor(d, c.tipo, true); };
    el.querySelector('[data-ch-dxf]').onclick = () => {
      const name = `${c.codigo} ${c.material} ${mm(c.espesor)}mm ${mm(b.w)}x${mm(b.h)}`.replace(/[^\w .-]+/g, ' ').replace(/\s+/g, ' ').trim() + '.dxf';
      A.saveFile(new Blob([HL.chapaDxf(c)], { type: 'application/dxf' }), name, 'application/dxf');
    };
    const use = el.querySelector('[data-ch-use]');
    if (use) use.onclick = async () => {
      const ent = c.tipo === 'entera';
      const r = await A.prompt(ent ? 'Usar chapa' : 'Marcar recorte como usado', ent ? `Quedan ${mm(c.cantidad)}. ¿Para qué trabajo? (opcional)` : '¿En qué trabajo se usó? (opcional)', 'Ej: COT-315', ent ? 'Usar 1' : 'Marcar usado');
      if (r === null) return;
      try {
        if (ent) await A.store().updateChapa(c.id, { cantidad: Math.max(0, HL.num(c.cantidad) - 1), ultimoUso: r || '' });
        else await A.store().updateChapa(c.id, { estado: 'usado', usadoBy: A.me().uid, usadoByName: A.me().name, usadoEn: r || '', usadoAt: Date.now() });
        A.toast(ent ? `Queda${HL.num(c.cantidad) - 1 === 1 ? '' : 'n'} ${mm(HL.num(c.cantidad) - 1)}` : 'Recorte marcado como usado');
      } catch (x) { A.toast(A.errMsg(x)); }
    };
    const rest = el.querySelector('[data-ch-rest]');
    if (rest) rest.onclick = async () => {
      try {
        if (c.tipo === 'entera' && HL.num(c.cantidad) <= 0) { const r = await A.prompt('Volver a disponible', '¿Cuántas chapas hay?', '1', 'Guardar', '1'); if (r === null) return; await A.store().updateChapa(c.id, { cantidad: Math.max(1, HL.num(r)), estado: 'disponible' }); }
        else await A.store().updateChapa(c.id, { estado: 'disponible', usadoEn: '' });
        A.toast('Vuelve a estar disponible');
      } catch (x) { A.toast(A.errMsg(x)); }
    };
  }

  // Editor: chapa entera (medidas) o recorte (dibujo del contorno)
  function chapaEditor(c, tipo, dup) {
    const isNew = !c || dup; c = c || {}; const rec = tipo === 'recorte';
    let pts = rec ? (c.pts ? HL.ptsOf(c) : HL.rectPts(1000, 500)) : [];
    let sel = -1, snap = 10, drag = null, vb = null;
    const mats = HL.MATERIALES.includes(c.material) || !c.material ? HL.MATERIALES : [c.material, ...HL.MATERIALES];
    const datos = `<div class="hx-row"><label>Material<select data-e="material">${mats.map(m => `<option ${m === (c.material || HL.MATERIALES[0]) ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <label>Espesor (mm)<input data-e="espesor" inputmode="decimal" value="${c.espesor ? esc(String(c.espesor).replace('.', ',')) : ''}" placeholder="Ej: 2"></label></div>
      ${rec ? '' : `<div class="hx-row"><label>Largo (mm)<input data-e="largo" inputmode="decimal" value="${esc(c.largo || 3000)}"></label><label>Ancho (mm)<input data-e="ancho" inputmode="decimal" value="${esc(c.ancho || 1500)}"></label><label>Cantidad<input data-e="cantidad" inputmode="decimal" value="${esc(c.cantidad ?? 1)}"></label></div>`}
      <div class="hx-row"><label>Ubicación<input data-e="ubicacion" value="${esc(c.ubicacion || '')}" placeholder="Ej: Rack recortes"></label></div>
      <div class="hx-row"><label>Nota<input data-e="nota" value="${esc(c.nota || '')}" placeholder="Ej: sobró de COT-312"></label></div>`;
    const html = rec ? `<div class="hx hx-dlg"><h3>${isNew ? 'Nuevo recorte' : 'Editar ' + esc(c.codigo)}</h3>
      <div class="hx-ed"><div><div class="cv" data-cv></div>
        <p class="hx-help" style="margin-top:6px">Tocá un lugar vacío para agregar un punto al final · arrastrá un punto para moverlo · tocá un lado para insertar un punto en el medio. Las medidas son en mm.</p></div>
        <div class="side">
          <div class="hx-h">FORMA RÁPIDA</div>
          <div class="hx-row"><select data-pr style="flex:1;min-height:40px"><option value="rect">Rectángulo</option><option value="L">En L (esquina recortada)</option><option value="trap">Trapecio (un lado inclinado)</option><option value="tri">Triángulo</option></select></div>
          <div class="hx-row" data-prf></div>
          <div class="hx-row"><button class="hx-b" data-apply>Aplicar forma</button>
            <label style="min-width:90px;flex:0">Ajuste<select data-snap><option value="1">1 mm</option><option value="5">5 mm</option><option value="10" selected>10 mm</option><option value="50">50 mm</option></select></label></div>
          <div class="hx-h">PUNTOS (X, Y)</div><div class="hx-vt" data-vt></div>
          <div class="hx-row"><button class="hx-b" data-addpt>+ Punto</button><button class="hx-b" data-undo>Quitar último</button></div>
          <div data-stat class="hx-kv"></div>
          ${datos}
          <div class="hx-err" data-err></div></div></div></div>`
      : `<div class="hx hx-dlg"><h3>${isNew ? 'Nueva chapa entera' : 'Editar ' + esc(c.codigo)}</h3>${datos}<div class="hx-err" data-err></div></div>`;
    A.modal(html, `<button class="${A.btn.pri}" data-save>${isNew ? 'Guardar' : 'Guardar cambios'}</button><button class="${A.btn.sec}" data-no>Cancelar</button>`, (d, close) => {
      d.style.width = rec ? 'min(1100px,100%)' : 'min(560px,100%)';
      d.querySelector('[data-no]').onclick = close;
      const err = d.querySelector('[data-err]'), val = k => { const i = d.querySelector(`[data-e="${k}"]`); return i ? i.value.trim() : ''; };
      if (rec) {
        const cv = d.querySelector('[data-cv]'), vt = d.querySelector('[data-vt]'), stat = d.querySelector('[data-stat]'), prf = d.querySelector('[data-prf]'), pr = d.querySelector('[data-pr]');
        const PRF = { rect: [['A', 'Ancho', 1000], ['B', 'Alto', 500]], L: [['A', 'Ancho total', 1200], ['B', 'Alto total', 900], ['a', 'Ancho del recorte', 500], ['b', 'Alto del recorte', 450]],
          trap: [['A', 'Base', 1000], ['B', 'Alto', 500], ['C', 'Lado de arriba', 600]], tri: [['A', 'Base', 800], ['B', 'Alto', 600]] };
        const drawPrf = () => { prf.innerHTML = PRF[pr.value].map(([k, l, v]) => `<label>${l}<input data-pf="${k}" inputmode="decimal" value="${v}"></label>`).join(''); };
        pr.onchange = drawPrf; drawPrf();
        d.querySelector('[data-snap]').onchange = e => { snap = HL.num(e.target.value) || 1; };
        d.querySelector('[data-apply]').onclick = () => {
          const g = k => HL.num((prf.querySelector(`[data-pf="${k}"]`) || {}).value);
          const A_ = g('A'), B_ = g('B');
          if (!(A_ > 0 && B_ > 0)) { err.textContent = 'Poné medidas mayores a 0'; return; }
          if (pr.value === 'rect') pts = HL.rectPts(A_, B_);
          if (pr.value === 'L') { const a = g('a'), b = g('b'); if (!(a > 0 && b > 0 && a < A_ && b < B_)) { err.textContent = 'El recorte de la L tiene que ser más chico que la chapa'; return; } pts = [[0, 0], [A_, 0], [A_, B_ - b], [A_ - a, B_ - b], [A_ - a, B_], [0, B_]]; }
          if (pr.value === 'trap') { const C = g('C'); if (!(C > 0 && C <= A_)) { err.textContent = 'El lado de arriba tiene que ser entre 0 y la base'; return; } pts = [[0, 0], [A_, 0], [C, B_], [0, B_]]; }
          if (pr.value === 'tri') pts = [[0, 0], [A_, 0], [0, B_]];
          sel = -1; vb = null; err.textContent = ''; draw();
        };
        const fitVB = () => { const b = HL.polyBox(pts.length ? pts : [[0, 0], [1000, 500]]), big = Math.max(b.w, b.h, 300), pad = big * 0.15; vb = { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad }; };
        const sy = y => vb.y + vb.h - (y - vb.y); // dato (Y arriba) → pantalla
        function draw() {
          if (!vb) fitVB();
          const big = Math.max(vb.w, vb.h), r = big * 0.012, fs = big * 0.024, step = [10, 50, 100, 250, 500, 1000].find(s => vb.w / s < 30) || 1000;
          let g = '';
          for (let x = Math.ceil(vb.x / step) * step; x <= vb.x + vb.w; x += step) g += `<line x1="${x}" y1="${vb.y}" x2="${x}" y2="${vb.y + vb.h}" stroke="currentColor" stroke-opacity="${x === 0 ? .35 : .08}" vector-effect="non-scaling-stroke"/>`;
          for (let y = Math.ceil(vb.y / step) * step; y <= vb.y + vb.h; y += step) g += `<line x1="${vb.x}" y1="${sy(y)}" x2="${vb.x + vb.w}" y2="${sy(y)}" stroke="currentColor" stroke-opacity="${y === 0 ? .35 : .08}" vector-effect="non-scaling-stroke"/>`;
          const P = pts.map(([x, y]) => `${x},${sy(y)}`).join(' ');
          let segs = '', labels = '';
          pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (pts.length < 2) return; const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
            segs += `<line data-seg="${i}" x1="${p[0]}" y1="${sy(p[1])}" x2="${q[0]}" y2="${sy(q[1])}" stroke="transparent" stroke-width="${r * 2.2}" style="cursor:copy"/>`;
            if (len > big * 0.03) labels += `<text x="${(p[0] + q[0]) / 2}" y="${sy((p[1] + q[1]) / 2) - r * 1.2}" font-size="${fs}" text-anchor="middle" fill="currentColor" font-family="system-ui,sans-serif" font-weight="600" pointer-events="none">${mm(len)}</text>`; });
          const handles = pts.map(([x, y], i) => `<circle data-pt="${i}" cx="${x}" cy="${sy(y)}" r="${r}" fill="${i === sel ? '#e2a614' : i === 0 ? '#3fbf7f' : '#fff'}" stroke="#222" stroke-width="1" vector-effect="non-scaling-stroke" style="cursor:grab"/>`).join('');
          cv.innerHTML = `<svg viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" xmlns="http://www.w3.org/2000/svg">${g}
            ${pts.length >= 3 ? `<polygon points="${P}" fill="rgba(160,170,185,.30)" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>` : pts.length === 2 ? `<polyline points="${P}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/>` : ''}
            ${segs}${labels}${handles}</svg>`;
          vt.innerHTML = pts.map(([x, y], i) => `<div class="${i === sel ? 'sel' : ''}"><span class="hx-m">${i + 1}</span><input data-vx="${i}" inputmode="decimal" value="${mm(x)}" aria-label="X del punto ${i + 1}"><input data-vy="${i}" inputmode="decimal" value="${mm(y)}" aria-label="Y del punto ${i + 1}"><button data-vdel="${i}" aria-label="Quitar punto ${i + 1}">✕</button></div>`).join('');
          const e = HL.polyError(pts), b = HL.polyBox(pts), tmp = { tipo: 'recorte', pts: HL.flatPts(pts), espesor: HL.num(val('espesor')), material: val('material') };
          stat.innerHTML = `<span>Medidas</span><b>${mm(b.w)} × ${mm(b.h)} mm</b><span>Superficie</span><b>${e ? '—' : mm(HL.chapaM2(tmp)) + ' m²'}</b><span>Peso</span><b>${e || !tmp.espesor ? '—' : mm(HL.chapaKg(tmp)) + ' kg'}</b>`;
          err.textContent = e;
        }
        const toMM = ev => { const s = cv.querySelector('svg'), m = s.getScreenCTM().inverse(), pt = s.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const r = pt.matrixTransform(m); const sn = v => Math.round(v / snap) * snap; return [sn(r.x), sn(vb.y + vb.h - (r.y - vb.y))]; };
        cv.addEventListener('pointerdown', ev => {
          const h = ev.target.closest('[data-pt]'), sg = ev.target.closest('[data-seg]');
          if (h) { sel = +h.dataset.pt; drag = { i: sel, moved: false }; cv.setPointerCapture(ev.pointerId); draw(); return; }
          if (sg) { const i = +sg.dataset.seg; pts.splice(i + 1, 0, toMM(ev)); sel = i + 1; drag = { i: sel, moved: false }; cv.setPointerCapture(ev.pointerId); draw(); return; }
          if (!cv.querySelector('svg')) return;
          pts.push(toMM(ev)); sel = pts.length - 1; drag = { i: sel, moved: false }; cv.setPointerCapture(ev.pointerId); draw();
        });
        cv.addEventListener('pointermove', ev => { if (!drag) return; const p = toMM(ev); const o = pts[drag.i]; if (o[0] === p[0] && o[1] === p[1]) return; pts[drag.i] = p; drag.moved = true; draw(); });
        const end = () => { if (!drag) return; drag = null; const b = HL.polyBox(pts); if (vb && (b.x < vb.x || b.y < vb.y || b.x + b.w > vb.x + vb.w || b.y + b.h > vb.y + vb.h)) { vb = null; } draw(); };
        cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
        vt.addEventListener('change', ev => { const t = ev.target; const i = +(t.dataset.vx ?? t.dataset.vy); if (isNaN(i)) return; pts[i][t.dataset.vx != null ? 0 : 1] = HL.num(t.value); sel = i; vb = null; draw(); });
        vt.addEventListener('click', ev => { const b = ev.target.closest('[data-vdel]'); if (b) { pts.splice(+b.dataset.vdel, 1); sel = -1; draw(); } });
        vt.addEventListener('focusin', ev => { const t = ev.target, i = +(t.dataset.vx ?? t.dataset.vy); if (!isNaN(i) && i !== sel) { sel = i; cv.querySelectorAll('[data-pt]').forEach(c2 => c2.setAttribute('fill', +c2.dataset.pt === sel ? '#e2a614' : +c2.dataset.pt === 0 ? '#3fbf7f' : '#fff')); vt.querySelectorAll('div').forEach((r2, k) => r2.classList.toggle('sel', k === sel)); } });
        d.querySelector('[data-addpt]').onclick = () => { const l = pts[pts.length - 1] || [0, 0]; pts.push([l[0] + 100, l[1]]); sel = pts.length - 1; vb = null; draw(); };
        d.querySelector('[data-undo]').onclick = () => { pts.pop(); sel = -1; draw(); };
        d.querySelector('[data-e="espesor"]').addEventListener('input', draw); d.querySelector('[data-e="material"]').addEventListener('change', draw);
        draw();
      }
      d.querySelector('[data-save]').onclick = async () => {
        const o = { tipo, material: val('material'), espesor: HL.num(val('espesor')), ubicacion: val('ubicacion'), nota: val('nota') };
        if (!(o.espesor > 0)) { err.textContent = 'Poné el espesor en mm'; return; }
        if (rec) { const e = HL.polyError(pts); if (e) { err.textContent = e; return; } o.pts = HL.flatPts(HL.normPts(pts)); }
        else { o.largo = HL.num(val('largo')); o.ancho = HL.num(val('ancho')); o.cantidad = HL.num(val('cantidad')); o.pts = [];
          if (!(o.largo > 0 && o.ancho > 0)) { err.textContent = 'Poné largo y ancho en mm'; return; } if (o.cantidad < 0) { err.textContent = 'La cantidad no puede ser negativa'; return; } }
        try {
          if (isNew) { const r = await A.store().createChapa(o); A.toast(`${r.codigo} cargada`); CH.view = 'detail'; CH.id = r.id; }
          else { await A.store().updateChapa(c.id, o); A.toast('Cambios guardados'); }
          close(); renderChapas();
        } catch (x) { err.textContent = A.errMsg(x); }
      };
    });
  }

  /* ================= Fotos y Media ================= */
  const CSS2 = `
.hx-ph{display:grid;gap:8px}
.hx-ph img{width:100%;max-height:260px;object-fit:contain;background:var(--hf);border:1px solid var(--hl);border-radius:10px;cursor:zoom-in}
.hx-ph0{height:140px;display:grid;place-items:center;background:var(--hf);border:1px dashed var(--hl);border-radius:10px;color:var(--hm);font-size:14px}
.hx-prog{font-size:13px;color:var(--hm);min-height:1em}
.hx-pt{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:6px;background:var(--hf);border:1px solid var(--hl);overflow:hidden;vertical-align:middle;margin-right:8px;flex:0 0 auto}
.hx-pt img{width:100%;height:100%;object-fit:cover}
.hx-md{display:grid;gap:12px}
.hx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.hx-mt{position:relative;aspect-ratio:1;border:1px solid var(--hl);border-radius:10px;overflow:hidden;background:var(--hf);cursor:pointer;padding:0;color:#fff;font:inherit}
.hx-mt img{width:100%;height:100%;object-fit:cover;display:block}
.hx-mt .bdg{position:absolute;left:6px;top:6px;background:#000a;border-radius:99px;font-size:12px;padding:1px 8px}
.hx-mt .cap{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(transparent,#000c);font-size:12px;padding:16px 8px 6px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hx-mt .ck{position:absolute;right:6px;top:6px;width:26px;height:26px;border-radius:50%;border:2px solid #fff;background:#0006;display:grid;place-items:center;font-weight:800}
.hx-mt.sel{outline:3px solid var(--ha);outline-offset:-3px}.hx-mt.sel .ck{background:var(--ha);border-color:var(--ha)}
.hx-up{display:grid;gap:4px;font-size:13px}.hx-up div{display:flex;gap:8px;align-items:center}.hx-up i{flex:1;height:6px;border-radius:99px;background:var(--hl);overflow:hidden;display:block}.hx-up i b{display:block;height:100%;background:var(--ha)}
.hx-selbar{position:sticky;bottom:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:var(--hc);border:1px solid var(--ha);border-radius:10px;padding:8px 12px;z-index:5}
.hx-view img,.hx-view video{width:100%;max-height:62vh;object-fit:contain;background:#000;border-radius:8px;display:block}
`;
  function pickFiles(accept, capture, multiple) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (capture) i.setAttribute('capture', capture); if (multiple) i.multiple = true;
      i.style.display = 'none'; document.body.appendChild(i);
      i.onchange = () => { res([...i.files]); i.remove(); }; i.addEventListener('cancel', () => { res([]); i.remove(); }); i.click();
    });
  }
  function loadImg(file) { return new Promise((ok, ko) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => ok({ im, u }); im.onerror = () => { URL.revokeObjectURL(u); ko(new Error('No se pudo leer la imagen')); }; im.src = u; }); }
  async function shrink(file, max, q) {
    const { im, u } = await loadImg(file), k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    return new Promise(r => c.toBlob(b => r(b), 'image/jpeg', q));
  }
  function videoInfo(file) {
    return new Promise(res => {
      const v = document.createElement('video'), u = URL.createObjectURL(file); let fin = false;
      const done = (b, d) => { if (fin) return; fin = true; URL.revokeObjectURL(u); res({ thumb: b, dur: d || 0 }); };
      v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = u;
      v.onloadedmetadata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 2); } catch (e) { done(null, v.duration); } };
      v.onseeked = () => { try { const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.max(1, v.videoWidth * k); c.height = Math.max(1, v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); c.toBlob(b => done(b, v.duration), 'image/jpeg', .75); } catch (e) { done(null, v.duration); } };
      v.onerror = () => done(null, 0); setTimeout(() => done(null, v.duration), 10000);
    });
  }
  const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const pct = x => Math.round((x || 0) * 100) + ' %';
  const fmtSec = s => { s = Math.round(s || 0); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const fmtMB = b => (b / 1048576).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' MB';

  // Foto de referencia de un producto de stock
  const prodThumb = p => `<span class="hx-pt">${p && p.fotoThumb ? `<img src="${esc(p.fotoThumb)}" alt="" loading="lazy">` : ''}</span>`;
  function prodPhoto(el, p) {
    el.innerHTML = `<div class="hx hx-ph">${p.foto ? `<img src="${esc(p.foto)}" alt="Foto de ${esc(p.nombre)}" data-ph-view>` : '<div class="hx-ph0">Sin foto de referencia</div>'}
      <div class="hx-row"><button class="hx-b" data-ph="cam">Sacar foto</button><button class="hx-b" data-ph="gal">Elegir de la galería</button>${p.foto ? '<button class="hx-b hxdn" data-ph="del">Quitar</button>' : ''}</div>
      <div class="hx-prog" data-ph-st></div></div>`;
    const st = el.querySelector('[data-ph-st]');
    const v = el.querySelector('[data-ph-view]'); if (v) v.onclick = () => A.modal(`<div class="hx hx-view"><img src="${esc(p.foto)}" alt="Foto de ${esc(p.nombre)}"></div>`, `<button class="${A.btn.sec}" data-x>Cerrar</button>`, (d, cl) => { d.style.width = 'min(900px,100%)'; d.querySelector('[data-x]').onclick = cl; });
    el.querySelectorAll('[data-ph]').forEach(b => b.onclick = async () => {
      const a = b.dataset.ph, s = A.store();
      try {
        if (a === 'del') {
          if (!(await A.confirm('¿Quitar la foto?', `Se borra la foto de ${p.nombre} para los 3.`, 'Quitar', true))) return;
          await s.updateProduct(p.id, { foto: '', fotoThumb: '', fotoPath: '', fotoThumbPath: '' }, null);
          await s.deleteFile(p.fotoPath); await s.deleteFile(p.fotoThumbPath); A.toast('Foto quitada'); return;
        }
        const [f] = await pickFiles('image/*', a === 'cam' ? 'environment' : '', false); if (!f) return;
        st.textContent = 'Preparando la foto…';
        const big = await shrink(f, 1600, .82), th = await shrink(f, 360, .75), base = `productos/${p.id}/${rid()}`;
        const r1 = await s.uploadFile(base + '.jpg', big, x => { st.textContent = 'Subiendo… ' + pct(x * 0.9); });
        const r2 = await s.uploadFile(base + '-th.jpg', th, () => {});
        await s.updateProduct(p.id, { foto: r1.url, fotoPath: r1.path, fotoThumb: r2.url, fotoThumbPath: r2.path }, null);
        if (p.fotoPath) { s.deleteFile(p.fotoPath).catch(() => {}); s.deleteFile(p.fotoThumbPath).catch(() => {}); }
        st.textContent = ''; A.toast('Foto guardada');
      } catch (x) { st.textContent = A.errMsg(x); }
    });
  }

  // Media: fotos y videos de los trabajos (para armar contenido de Instagram)
  const MD = { list: [], el: null, f: 'todo', job: '', cli: '', sel: new Set(), up: [] };
  const jobLabel = j => `${j.cotNumero ? HL.cotLabel(j.cotNumero) + ' · ' : ''}${j.cliente || j.titulo || 'Trabajo'}`;
  function mediaSet(l) { MD.list = l; if (CL.view === 'detail') clientesRefresh(); if (MD.el && MD.el.isConnected && !MD.el.closest('.hide') && !(document.activeElement && MD.el.contains(document.activeElement) && document.activeElement.tagName === 'SELECT')) renderMedia(); }
  function mediaMount(el) { MD.el = el; renderMedia(); }
  function renderMedia() {
    if (CL.view === 'detail' && CL.el && CL.el.isConnected && !CL.el.closest('.hide')) clientesRefresh();
    const el = MD.el; if (!el) return;
    const jobs = A.jobs().filter(j => !j.deleted), withMedia = new Set(MD.list.map(m => m.jobId).filter(Boolean));
    const rows = MD.list.filter(m => MD.f === 'todo' || m.tipo === MD.f).filter(m => !MD.job || (MD.job === '-' ? !m.jobId : m.jobId === MD.job)).filter(m => !MD.cli || m.clienteId === MD.cli);
    const nF = MD.list.filter(m => m.tipo === 'foto').length, nV = MD.list.length - nF;
    const cliMedia = [...new Map(MD.list.filter(m => m.clienteId).map(m => [m.clienteId, m.clienteLabel || 'Cliente'])).entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'es'));
    el.innerHTML = `<div class="hx hx-md">
      <div class="hx-tools"><button class="hx-b hxpri" data-mu="foto">Sacar foto</button><button class="hx-b hxpri" data-mu="video">Grabar video</button><button class="hx-b" data-mu="gal">Subir desde la galería</button>
        <span class="hx-m" style="margin-left:auto;font-size:14px">${nF} fotos · ${nV} videos</span></div>
      <div class="hx-tools"><div class="hx-seg">${[['todo', 'Todo'], ['foto', 'Fotos'], ['video', 'Videos']].map(([k, l]) => `<button class="${MD.f === k ? 'on' : ''}" data-mf="${k}">${l}</button>`).join('')}</div>
        <select data-mj aria-label="Trabajo"><option value="">Todos los trabajos</option><option value="-" ${MD.job === '-' ? 'selected' : ''}>Sin trabajo asignado</option>${jobs.filter(j => withMedia.has(j.id)).map(j => `<option value="${esc(j.id)}" ${MD.job === j.id ? 'selected' : ''}>${esc(jobLabel(j))}</option>`).join('')}</select>
        ${cliMedia.length ? `<select data-mc aria-label="Cliente"><option value="">Todos los clientes</option>${cliMedia.map(([id, l]) => `<option value="${esc(id)}" ${MD.cli === id ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>` : ''}</div>
      ${MD.up.length ? `<div class="hx-up hx-card">${MD.up.map(u => `<div><span>${esc(u.name)}</span><i><b style="width:${Math.round(u.p * 100)}%"></b></i><span>${u.err ? `<span class="hx-r">${esc(u.err)}</span>` : u.p >= 1 ? 'listo' : pct(u.p)}</span></div>`).join('')}</div>` : ''}
      <div class="hx-grid">${rows.map(m => `<button type="button" class="hx-mt ${MD.sel.has(m.id) ? 'sel' : ''}" data-md="${esc(m.id)}">
        ${m.thumb ? `<img src="${esc(m.thumb)}" alt="${esc(m.nota || m.nombre || '')}" loading="lazy">` : `<span style="display:grid;place-items:center;height:100%;color:var(--hm)">${m.tipo === 'video' ? 'Video' : 'Foto'}</span>`}
        ${m.tipo === 'video' ? `<span class="bdg">▶ ${esc(fmtSec(m.dur))}</span>` : ''}<span class="ck" data-msel="${esc(m.id)}" role="checkbox" aria-checked="${MD.sel.has(m.id)}" aria-label="Seleccionar">${MD.sel.has(m.id) ? '✓' : ''}</span>
        <span class="cap">${esc(m.jobLabel || [m.clienteLabel, m.docLabel].filter(Boolean).join(' · ') || m.nota || m.byName || '')}</span></button>`).join('') || `<p class="hx-help">${MD.list.length ? 'Nada en este filtro.' : 'Todavía no hay fotos ni videos. Subí los de los trabajos terminados para armar el contenido de Instagram.'}</p>`}</div>
      ${MD.sel.size ? `<div class="hx-selbar"><b>${MD.sel.size} seleccionado${MD.sel.size > 1 ? 's' : ''}</b><button class="hx-b hxpri" data-mig>Copiar pedido para Instagram</button><button class="hx-b" data-mclr>Deseleccionar</button></div>` : ''}
    </div>`;
    el.querySelectorAll('[data-mu]').forEach(b => b.onclick = () => startUpload(b.dataset.mu));
    el.querySelectorAll('[data-mf]').forEach(b => b.onclick = () => { MD.f = b.dataset.mf; renderMedia(); });
    el.querySelector('[data-mj]').onchange = e => { MD.job = e.target.value; renderMedia(); };
    const mc = el.querySelector('[data-mc]'); if (mc) mc.onchange = e => { MD.cli = e.target.value; renderMedia(); };
    el.querySelectorAll('[data-md]').forEach(b => b.onclick = ev => {
      const id = b.dataset.md;
      if (ev.target.closest('[data-msel]') || MD.sel.size) { MD.sel.has(id) ? MD.sel.delete(id) : MD.sel.add(id); renderMedia(); return; }
      viewMedia(MD.list.find(m => m.id === id));
    });
    const ig = el.querySelector('[data-mig]'); if (ig) ig.onclick = () => igBrief(MD.list.filter(m => MD.sel.has(m.id)));
    const clr = el.querySelector('[data-mclr]'); if (clr) clr.onclick = () => { MD.sel.clear(); renderMedia(); };
  }
  async function startUpload(kind) {
    const files = kind === 'foto' ? await pickFiles('image/*', 'environment') : kind === 'video' ? await pickFiles('video/*', 'environment') : await pickFiles('image/*,video/*', '', true);
    if (!files.length) return;
    const big = files.filter(f => f.size > 500 * 1048576); if (big.length) { A.toast(`${big[0].name} pesa ${fmtMB(big[0].size)}: el máximo es 500 MB`); return; }
    const jobs = A.jobs().filter(j => !j.deleted).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    A.modal(`<div class="hx hx-dlg"><h3>Subir ${files.length} archivo${files.length > 1 ? 's' : ''}</h3>
      <p class="hx-help">${files.map(f => esc(f.name) + ' (' + fmtMB(f.size) + ')').slice(0, 6).join(' · ')}${files.length > 6 ? ' …' : ''}</p>
      <div class="hx-row"><label>¿De qué trabajo es?<select data-uj><option value="">— Sin trabajo —</option>${jobs.map(j => `<option value="${esc(j.id)}">${esc(jobLabel(j))}</option>`).join('')}</select></label></div>
      <textarea class="hx-ta" data-un placeholder="Nota para el contenido (qué se hizo, material, medidas, para quién…)"></textarea></div>`,
      `<button class="${A.btn.pri}" data-ok>Subir</button><button class="${A.btn.sec}" data-no>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-no]').onclick = close;
        d.querySelector('[data-ok]').onclick = () => {
          const jid = d.querySelector('[data-uj]').value, j = jobs.find(x => x.id === jid), nota = d.querySelector('[data-un]').value.trim();
          close(); uploadAll(files, { jobId: jid, jobLabel: j ? jobLabel(j) : '', cotId: j ? j.cotId || '' : '', nota });
        };
      });
  }
  async function uploadAll(files, meta) {
    const s = A.store();
    for (const f of files) {
      const u = { name: f.name, p: 0, err: '' }; MD.up.push(u); renderMedia();
      try {
        const isV = /^video\//.test(f.type), key = `media/${rid()}`, ext = (f.name.split('.').pop() || (isV ? 'mp4' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '');
        let main, th, extra = {};
        if (isV) { const info = await videoInfo(f); main = f; th = info.thumb; extra.dur = info.dur; }
        else { main = await shrink(f, 2048, .86); th = await shrink(f, 480, .72); }
        const r1 = await s.uploadFile(`${key}.${isV ? ext : 'jpg'}`, main, x => { u.p = x * 0.95; renderMedia(); });
        const r2 = th ? await s.uploadFile(`${key}-th.jpg`, th, () => {}) : { url: '', path: '' };
        await s.addMedia(Object.assign({ tipo: isV ? 'video' : 'foto', url: r1.url, path: r1.path, thumb: r2.url, thumbPath: r2.path, nombre: f.name, size: main.size }, extra, meta));
        u.p = 1;
      } catch (x) { u.err = A.errMsg(x); }
      renderMedia();
    }
    const ok = MD.up.filter(u => !u.err).length; A.toast(`${ok} archivo${ok === 1 ? '' : 's'} subido${ok === 1 ? '' : 's'}`);
    setTimeout(() => { MD.up = MD.up.filter(u => u.err); renderMedia(); }, 2500);
  }
  function viewMedia(m) {
    if (!m) return; const me = A.me();
    A.modal(`<div class="hx hx-dlg hx-view">${m.tipo === 'video' ? `<video src="${esc(m.url)}" controls playsinline preload="metadata" poster="${esc(m.thumb || '')}"></video>` : `<img src="${esc(m.url)}" alt="${esc(m.nota || m.nombre || '')}">`}
      <div class="hx-kv"><span>Trabajo</span><b>${esc(m.jobLabel || '—')}</b>${m.clienteLabel ? `<span>Cliente</span><b>${esc(m.clienteLabel)}${m.docLabel ? ' · ' + esc(m.docLabel) : ''}</b>` : ''}<span>Subido</span><b>${esc(m.byName || '')} · ${esc(fmtT(m.at))}</b>${m.tipo === 'video' ? `<span>Duración</span><b>${esc(fmtSec(m.dur))}</b>` : ''}<span>Tamaño</span><b>${esc(fmtMB(m.size || 0))}</b></div>
      <textarea class="hx-ta" data-vn placeholder="Nota para el contenido">${esc(m.nota || '')}</textarea><div class="hx-err" data-ve></div></div>`,
      `<button class="${A.btn.pri}" data-vs>Guardar nota</button><button class="${A.btn.sec}" data-vi>Copiar para Instagram</button><a class="${A.btn.sec}" href="${esc(m.url)}" target="_blank" rel="noopener" download="${esc(m.nombre || 'archivo')}" style="text-decoration:none;display:inline-grid;place-items:center">Abrir / bajar</a>${me && m.by === me.uid ? `<button class="${A.btn.sec}" data-vd style="color:#e5534b">Borrar</button>` : ''}<button class="${A.btn.sec}" data-vx>Cerrar</button>`, (d, close) => {
        d.style.width = 'min(860px,100%)';
        d.querySelector('[data-vx]').onclick = close;
        d.querySelector('[data-vs]').onclick = async () => { try { await A.store().updateMedia(m.id, { nota: d.querySelector('[data-vn]').value.trim() }); A.toast('Nota guardada'); close(); } catch (x) { d.querySelector('[data-ve]').textContent = A.errMsg(x); } };
        d.querySelector('[data-vi]').onclick = () => { close(); igBrief([Object.assign({}, m, { nota: d.querySelector('[data-vn]').value.trim() })]); };
        const del = d.querySelector('[data-vd]'); if (del) del.onclick = async () => { if (!(await A.confirm('¿Borrar este archivo?', 'Se borra para los 3 y no se puede recuperar.', 'Borrar', true))) return; try { await A.store().deleteMedia(m); A.toast('Archivo borrado'); } catch (x) { A.toast(A.errMsg(x)); } };
      });
  }
  // Pedido listo para pegar en el chat con Claude (equipo de contenido de Ferrox)
  function igBrief(items) {
    const byJob = {}; items.forEach(m => { const k = m.jobLabel || [m.clienteLabel, m.docLabel].filter(Boolean).join(' · ') || 'Sin trabajo asignado'; (byJob[k] = byJob[k] || []).push(m); });
    const txt = 'Armá contenido para el Instagram de Ferrox (posteo o reel con texto, hashtags y llamado a la acción) con estos trabajos y archivos:\n\n'
      + Object.entries(byJob).map(([k, ms]) => `• ${k}\n` + ms.map(m => `  - ${m.tipo === 'video' ? 'Video' : 'Foto'}${m.nota ? ' — ' + m.nota : ''}: ${m.url}`).join('\n')).join('\n\n');
    const done = () => A.toast('Pedido copiado: pegalo en el chat con Claude');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => show());
    else show();
    function show() { A.modal(`<div class="hx hx-dlg"><h3>Pedido para Instagram</h3><p class="hx-help">Copiá este texto y pegalo en el chat con Claude.</p><textarea class="hx-ta" style="min-height:220px" readonly>${esc(txt)}</textarea></div>`, `<button class="${A.btn.sec}" data-x>Cerrar</button>`, (d, cl) => { d.querySelector('[data-x]').onclick = cl; const t = d.querySelector('textarea'); t.focus(); t.select(); }); }
  }


  /* ================= Chat del equipo ================= */
  const CSS3 = `
.hx-chat{display:grid;grid-template-rows:minmax(0,1fr) auto;height:var(--hx-chat-h,70vh);min-height:320px;border:1px solid var(--hl);border-radius:12px;background:var(--hc);overflow:hidden}
.hx-cl{overflow:auto;padding:12px 12px 4px;display:flex;flex-direction:column;gap:6px;overscroll-behavior:contain}
.hx-day{align-self:center;font-size:12px;color:var(--hm);border:1px solid var(--hl);border-radius:99px;padding:1px 10px;margin:8px 0 2px}
.hx-msg{display:block;max-width:min(78%,560px);align-self:flex-start;background:var(--hf);border:1px solid var(--hl);border-radius:12px 12px 12px 3px;padding:6px 10px 5px}
.hx-msg.mine{align-self:flex-end;border-radius:12px 12px 3px 12px;background:color-mix(in srgb,var(--ha) 16%,var(--hc));border-color:color-mix(in srgb,var(--ha) 40%,var(--hl))}
.hx-msg .w{font-size:12px;font-weight:700;color:var(--ha);margin-bottom:1px}.hx-msg.mine .w{display:none}
.hx-msg p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;line-height:1.35}
.hx-msg .h{display:block;text-align:right;font-size:11px;color:var(--hm);margin-top:2px}
.hx-msg.sys{align-self:center;max-width:min(92%,620px);border-radius:10px;border-left:4px solid var(--hg);background:var(--hc)}
.hx-msg.sys .w{color:var(--hg)}
.hx-refs{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px}
.hx-ref{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--hl);background:var(--hc);color:inherit;border-radius:8px;padding:3px 9px;font:inherit;font-size:13px;cursor:pointer;text-align:left;max-width:100%}
.hx-ref:hover{border-color:var(--ha)}.hx-ref b{white-space:nowrap;flex:0 0 auto}.hx-ref span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:0 1 auto}.hx-ref .hx-qs{flex:0 0 auto}
.hx-ref .x{border:0;background:none;color:var(--hm);cursor:pointer;padding:0 0 0 4px;font-size:14px}
.hx-hash{border:0;background:none;padding:0;color:var(--ha);font:inherit;font-weight:700;cursor:pointer;text-decoration:underline}
.hx-cc{border-top:1px solid var(--hl);padding:8px;display:grid;gap:6px;background:var(--hc)}
.hx-cc .row{display:flex;gap:6px;align-items:flex-end}
.hx-cc textarea{flex:1;min-height:44px;max-height:140px;resize:none;border:1px solid var(--hl);border-radius:10px;background:var(--hf);padding:10px 12px;color:inherit;font:inherit;font-size:16px;width:auto}
.hx-cc .hx-b{min-height:44px;flex:0 0 auto}
.hx-pk{display:grid;gap:6px;max-height:52vh;overflow:auto}
.hx-pk button{display:flex;gap:10px;align-items:center;border:1px solid var(--hl);background:var(--hc);color:inherit;border-radius:9px;padding:8px 10px;font:inherit;text-align:left;cursor:pointer;width:100%}
.hx-pk button:hover{border-color:var(--ha)}.hx-pk small{color:var(--hm);display:block}
.hx-qs{font-weight:800;width:18px;text-align:center;flex:0 0 auto}
.hx-bdg[hidden]{display:none!important}.hx-bdg{display:inline-grid;place-items:center;min-width:18px;height:18px;border-radius:99px;background:var(--hr,#e5534b);color:#fff;font-size:11px;font-weight:800;padding:0 5px;line-height:1}
.hx-push[hidden]{display:none}.hx-push{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--hm);border-bottom:1px solid var(--hl);padding:6px 12px}
.hx-push .hx-b{min-height:32px;font-size:13px;padding:0 10px}
`;
  const CSS3b = `
.hx-cw{display:grid;grid-template-columns:300px minmax(0,1fr);gap:12px;height:var(--hx-chat-h,70vh);min-height:340px}
.hx-cw .hx-chat{height:100%}
.hx-th{display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:8px;border:1px solid var(--hl);border-radius:12px;background:var(--hc);padding:10px;min-height:0}
.hx-fl{display:flex;gap:6px;flex-wrap:wrap}
.hx-fl button{position:relative;border:1px solid var(--hl);background:var(--hf);color:inherit;border-radius:99px;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}
.hx-fl button.on{background:var(--ha);border-color:var(--ha);color:#fff}
.hx-dot[hidden]{display:none!important}.hx-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--hr,#e5534b);box-shadow:0 0 0 2px var(--hc)}
.hx-fl .hx-dot{position:absolute;top:-2px;right:-2px}
.hx-tl{overflow:auto;display:grid;align-content:start;gap:4px;min-height:0}
.hx-ti{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;border:1px solid transparent;background:none;color:inherit;border-radius:9px;padding:8px 10px;text-align:left;font:inherit;cursor:pointer;width:100%}
.hx-ti:hover{background:var(--hf)}.hx-ti.on{border-color:var(--ha);background:color-mix(in srgb,var(--ha) 10%,var(--hc))}
.hx-ti b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.hx-ti small{grid-column:1/2;color:var(--hm);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
.hx-ti .tm{font-size:11px;color:var(--hm);text-align:right}.hx-ti .hx-bdg{justify-self:end}
.hx-chh{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--hl);min-height:48px}
.hx-chh b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hx-chh .hx-b{min-height:34px;font-size:13px;padding:0 10px}
.hx-tk{font-size:12px;letter-spacing:-3px;margin-left:5px;color:var(--hm)}.hx-tk.rd{color:#34b7f1}.hx-tk.one{letter-spacing:0}
.hx-new{animation:hxNew 3.2s ease-out 1}
@keyframes hxNew{0%,35%{background-color:color-mix(in srgb,#3e9bff 28%,transparent);box-shadow:inset 3px 0 0 #3e9bff}100%{background-color:transparent;box-shadow:inset 3px 0 0 transparent}}
.hx-pop{position:fixed;z-index:9999;top:14px;right:14px;width:min(360px,calc(100vw - 28px));display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;background:#17171a;color:#f2f2f2;border:1px solid #333;border-radius:14px;padding:10px 12px;box-shadow:0 14px 40px #000a;cursor:pointer;animation:hxPop .28s ease-out}
.hx-pop img{width:44px;height:44px;border-radius:10px;background:#fff}.hx-pop b{display:block;font-size:14px}.hx-pop span{display:block;font-size:13px;color:#c9c9c9;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.hx-pop .x{border:0;background:none;color:#aaa;font-size:16px;cursor:pointer;align-self:start}
@keyframes hxPop{from{transform:translateY(-12px);opacity:0}to{transform:none;opacity:1}}
@media (max-width:760px){.hx-cw{grid-template-columns:1fr}.hx-cw.thr .hx-th{display:none}.hx-cw:not(.thr) .hx-chat{display:none}}
`;
  const CT = { list: [], el: null, refs: [], init: false, draft: '', seenIds: new Set(), hilo: 'g', filtro: 'todos', open: false };
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const myUid = () => (A.me() || {}).uid || '';
  const readKey = () => 'hx-chat-read2-' + myUid();
  const legacyRead = () => { try { return +localStorage.getItem('hx-chat-read-' + myUid()) || 0; } catch (e) { return 0; } };
  const USERS = { list: [] };
  const userDoc = uid => USERS.list.find(u => u.id === uid) || {};
  const receiptsOn = () => userDoc(myUid()).receipts !== false;
  function getReadH(h) { const loc = LS.get(readKey(), {}); return Math.max(loc[h] || 0, ((userDoc(myUid()).leido || {})[h]) || 0, legacyRead()); }
  function setReadH(h, t) {
    const loc = LS.get(readKey(), {}); if ((loc[h] || 0) >= t) return; loc[h] = t; LS.set(readKey(), loc);
    if (receiptsOn() && A.store().markRead) A.store().markRead(h, t).catch(() => {});
  }
  const qMark = d => { const e = (d && d.estado) || 'Pendiente'; return e === 'Aceptada' ? '<span class="hx-qs hx-g" title="Aceptada">✓</span>' : (e === 'Rechazada' || e === 'Cancelada') ? `<span class="hx-qs hx-r" title="${e}">✕</span>` : `<span class="hx-qs hx-y" title="${esc(e)}">–</span>`; };
  const cotRef = q => ({ tipo: 'cot', id: q.id, label: `${HL.cotLabel(q.numero)}${q.cliente && q.cliente.razon ? ' · ' + q.cliente.razon : ''}` });
  const jobRef = j => ({ tipo: 'job', id: j.id, label: jobLabel(j) });
  const hiloOfMsg = m => m.hilo || 'g';
  // Cada cotización tiene su chat; su trabajo de producción y su servicio comparten ese mismo chat
  function hiloOf(ref) {
    if (!ref) return 'g';
    if (ref.tipo === 'cot') return 'c_' + ref.id;
    if (ref.tipo === 'job') { const j = A.jobs().find(x => x.id === ref.id); return j && j.cotId ? 'c_' + j.cotId : 'j_' + ref.id; }
    if (ref.tipo === 'srv') { const v = (A.servicios ? A.servicios() : []).find(x => x.id === ref.id); return v && v.cotId ? 'c_' + v.cotId : 's_' + ref.id; }
    return 'g';
  }
  function hiloInfo(h) {
    if (h === 'g') return { id: 'g', label: 'Chat general', sub: 'Todo el equipo', estado: 'general' };
    const [t, id] = [h.slice(0, 1), h.slice(2)];
    const srvs = A.servicios ? A.servicios() : [];
    let label = '', estado = 'curso', q = null, job = null, srv = null;
    if (t === 'c') { q = A.quote(id); job = A.jobs().find(j => j.cotId === id && !j.deleted); srv = srvs.find(x => x.cotId === id && !x.deleted); label = q ? cotRef(q).label : (CT.list.find(m => m.hilo === h && m.hiloLabel) || {}).hiloLabel || 'Cotización'; }
    else if (t === 'j') { job = A.jobs().find(j => j.id === id); label = job ? jobLabel(job) : 'Trabajo'; }
    else if (t === 's') { srv = srvs.find(x => x.id === id); label = srv ? HL.srvLabel(srv.numero) + (srv.cliente ? ' · ' + srv.cliente : '') : 'Servicio'; }
    if ((job && HL.jobProgress(job).finished) || (srv && (srv.estado === 'hecho' || srv.estado === 'cancelado')) || (q && (q.estado === 'Rechazada' || q.estado === 'Cancelada'))) estado = 'fin';
    const sub = srv ? `Servicio ${HL.srvLabel(srv.numero)}${srv.estado === 'hecho' ? ' · terminado' : ''}` : job ? (HL.jobProgress(job).finished ? 'Producción terminada' : 'En producción') : q ? (q.estado || 'Pendiente') : '';
    return { id: h, label, sub, estado, q, job, srv };
  }
  function threads() {
    const by = {};
    CT.list.forEach(m => { const h = hiloOfMsg(m); const x = by[h] = by[h] || { id: h, last: null, unread: 0 }; x.last = m; });
    if (!by.g) by.g = { id: 'g', last: null, unread: 0 };
    (CT.extra || []).forEach(h => { if (!by[h]) by[h] = { id: h, last: null, unread: 0 }; });
    const me = myUid();
    Object.values(by).forEach(x => { const r = getReadH(x.id); x.unread = CT.list.filter(m => hiloOfMsg(m) === x.id && m.by !== me && (m.at || 0) > r).length; Object.assign(x, hiloInfo(x.id)); });
    return Object.values(by).sort((a, b) => (a.id === 'g' ? -1 : b.id === 'g' ? 1 : ((b.last && b.last.at) || 0) - ((a.last && a.last.at) || 0)));
  }
  function chatVisible() { return !!(CT.el && CT.el.isConnected && !CT.el.closest('.hide') && document.visibilityState === 'visible'); }
  function threadVisible() { return chatVisible() && (!A.mobile || CT.open); }
  function unreadCount() { return threads().reduce((a, t) => a + t.unread, 0); }
  function markRead() { if (!threadVisible()) return; const last = CT.list.filter(m => hiloOfMsg(m) === CT.hilo).reduce((a, m) => Math.max(a, m.at || 0), 0); if (last) setReadH(CT.hilo, last); }
  function updUnread() { A.onUnread && A.onUnread(unreadCount()); }
  function chatReset() { CT.list = []; CT.init = false; CT.t0 = 0; CT.seenIds = new Set(); CT.refs = []; CT.draft = ''; CT.hilo = 'g'; CT.open = false; CT.extra = []; }
  function usersSet(l) { USERS.list = l || []; if (chatVisible()) renderMsgs(); }
  function chatSet(list) {
    const me = myUid();
    if (!CT.t0) CT.t0 = Date.now();
    const nuevos = CT.init ? list.filter(m => !CT.seenIds.has(m.id) && m.by !== me && (m.at || 0) > Math.max(getReadH(hiloOfMsg(m)), CT.t0 - 120000)) : [];
    list.forEach(m => CT.seenIds.add(m.id));
    CT.list = list; CT.init = true;
    if (chatVisible()) { markRead(); renderChat(); }
    const otros = nuevos.filter(m => !(threadVisible() && hiloOfMsg(m) === CT.hilo));
    if (otros.length) alertNew(otros[otros.length - 1], otros.length);
    updUnread();
  }
  function snippet(m) { return String(m.t || '').replace(/\s+/g, ' ').slice(0, 140); }
  function beep() {
    try { const C = root.AudioContext || root.webkitAudioContext; if (!C) return; const c = CT.ac || (CT.ac = new C()); const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(880, c.currentTime); o.frequency.setValueAtTime(1320, c.currentTime + .09);
      g.gain.setValueAtTime(.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(.18, c.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + .32);
      o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + .34); } catch (e) {}
  }
  // Aviso emergente con el logo de Ferrox (dentro de la app) y notificación del sistema si la ventana no está a la vista
  function popup(title, body, onClick) {
    const old = document.querySelector('.hx-pop'); if (old) old.remove();
    const p = document.createElement('div'); p.className = 'hx-pop'; p.setAttribute('role', 'status');
    p.innerHTML = `<img src="${esc(A.logo || 'icon-192.png')}" alt="Ferrox"><div><b>${esc(title)}</b><span>${esc(body)}</span></div><button class="x" aria-label="Cerrar">✕</button>`;
    p.onclick = e => { p.remove(); if (!e.target.closest('.x') && onClick) onClick(); };
    document.body.appendChild(p); setTimeout(() => p.remove(), 7000);
    if (!A.nativePush) beep();
    if (document.visibilityState !== 'visible' || !document.hasFocus()) {
      try { if (!A.nativePush && root.Notification && Notification.permission === 'granted') { const nt = new Notification(title, { body, tag: 'ferrox', renotify: true, icon: A.logo || 'icon-192.png' }); nt.onclick = () => { try { root.focus(); } catch (e) {} onClick && onClick(); nt.close(); }; } } catch (e) {}
    }
  }
  function alertNew(m, n) {
    const h = hiloOfMsg(m), info = hiloInfo(h);
    const who = m.sys ? (m.title || 'Ferrox') : (m.byName || 'Alguien');
    popup(h === 'g' ? who : `${who} · ${info.label}`, `${n > 1 ? n + ' mensajes nuevos · ' : ''}${snippet(m).slice(0, 120)}`, () => openHilo(h));
  }
  function chatMount(el) {
    CT.el = el;
    el.innerHTML = `<div class="hx hx-cw ${CT.open ? 'thr' : ''}">
      <div class="hx-th"><div class="hx-fl" data-cf></div><button class="hx-b" data-cnew>+ Chat de una cotización</button><div class="hx-tl" data-ctl></div></div>
      <div class="hx-chat"><div style="display:grid;grid-template-rows:auto auto minmax(0,1fr);min-height:0"><div class="hx-chh" data-chd></div><div class="hx-push" data-cpush hidden></div><div class="hx-cl" data-cl style="height:100%"></div></div>
      <div class="hx-cc"><div class="hx-refs" data-crefs></div>
        <div class="row"><button class="hx-b" data-cpick title="Referenciar una cotización o un trabajo" aria-label="Referenciar">#</button>
        <textarea data-ct rows="1" placeholder="${A.mobile ? 'Mensaje…' : 'Escribí un mensaje… (#313 nombra la cotización 313)'}" aria-label="Mensaje"></textarea>
        <button class="hx-b hxpri" data-csend>Enviar</button></div></div></div></div>`;
    const ta = el.querySelector('[data-ct]');
    ta.value = CT.draft;
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight + 2) + 'px'; };
    ta.oninput = () => { CT.draft = ta.value; grow(); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !A.mobile) { e.preventDefault(); send(); } };
    el.querySelector('[data-csend]').onclick = send;
    el.querySelector('[data-cpick]').onclick = () => pickRef(r => { addRef(r); ta.focus(); });
    el.querySelector('[data-cnew]').onclick = () => pickRef(r => openHilo(hiloOf(r)), true);
    renderRefs(); renderChat(true); pushBar(); markRead(); updUnread(); grow();
    setTimeout(() => { if (!A.mobile && CT.open !== false) ta.focus(); }, 50);
  }
  function openHilo(h) {
    CT.hilo = h; CT.open = true; const t = hiloInfo(h);
    if (h !== 'g') { CT.extra = CT.extra || []; if (!CT.extra.includes(h)) CT.extra.push(h); if (CT.filtro !== 'todos' && CT.filtro !== 'general') CT.filtro = t.estado === 'fin' ? 'fin' : t.estado === 'general' ? 'general' : 'curso'; }
    if (!chatVisible()) { A.openChat(); return; }
    const w = CT.el.querySelector('.hx-cw'); if (w) w.classList.add('thr');
    markRead(); renderChat(true); updUnread();
    const ta = CT.el.querySelector('[data-ct]'); if (ta && !A.mobile) ta.focus();
  }
  function chatBack() { if (A.mobile && CT.open && chatVisible()) { CT.open = false; const w = CT.el.querySelector('.hx-cw'); if (w) w.classList.remove('thr'); renderChat(); return true; } return false; }
  function renderChat(force) { renderThreads(); renderMsgs(force); }
  function renderThreads() {
    const fl = CT.el && CT.el.querySelector('[data-cf]'), tl = CT.el && CT.el.querySelector('[data-ctl]'); if (!fl) return;
    const all = threads(), F = [['general', 'General'], ['curso', 'En curso'], ['fin', 'Finalizados'], ['todos', 'Todos']];
    const has = f => all.some(t => t.unread && (f === 'todos' || t.estado === f));
    fl.innerHTML = F.map(([k, l]) => `<button data-cfl="${k}" class="${CT.filtro === k ? 'on' : ''}">${l}${has(k) && k !== 'todos' ? '<span class="hx-dot"></span>' : ''}</button>`).join('');
    fl.querySelectorAll('[data-cfl]').forEach(b => b.onclick = () => { CT.filtro = b.dataset.cfl; renderThreads(); });
    const rows = all.filter(t => CT.filtro === 'todos' || t.estado === CT.filtro);
    tl.innerHTML = rows.map(t => `<button class="hx-ti ${t.id === CT.hilo && (CT.open || !A.mobile) ? 'on' : ''} ${t.unread && CT.flash ? 'hx-new' : ''}" data-hl="${esc(t.id)}"><b>${t.unread ? '<span class="hx-dot" style="margin-right:6px"></span>' : ''}${esc(t.label)}</b><span class="tm">${t.last ? esc(sameDay(t.last.at, Date.now()) ? fmtH(t.last.at) : new Date(t.last.at).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })) : ''}</span>
      <small>${t.last ? esc((t.last.sys ? '' : (t.last.by === myUid() ? 'Vos: ' : (t.last.byName || '') + ': ')) + snippet(t.last)) : esc(t.sub || 'Sin mensajes todavía')}</small>${t.unread ? `<span class="hx-bdg">${t.unread}</span>` : '<span></span>'}</button>`).join('')
      || `<p class="hx-help">${CT.filtro === 'fin' ? 'Cuando un trabajo o un servicio se termina, su chat pasa acá y se puede seguir escribiendo.' : 'Nada por acá.'}</p>`;
    tl.querySelectorAll('[data-hl]').forEach(b => b.onclick = () => openHilo(b.dataset.hl));
  }
  function pushBar() {
    const b = CT.el && CT.el.querySelector('[data-cpush]'); if (!b) return;
    const can = !A.nativePush && root.Notification && Notification.permission === 'default';
    b.hidden = !can; if (!can) return;
    b.innerHTML = `<span>Activá los avisos para enterarte de los mensajes aunque estés en otra ventana.</span><button class="hx-b" data-cpok>Activar avisos</button>`;
    b.querySelector('[data-cpok]').onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} pushBar(); };
  }
  function addRef(r) { if (!r || CT.refs.some(x => x.tipo === r.tipo && x.id === r.id)) return; CT.refs.push(r); renderRefs(); }
  function renderRefs() {
    const box = CT.el && CT.el.querySelector('[data-crefs]'); if (!box) return;
    box.innerHTML = CT.refs.map((r, i) => `<span class="hx-ref"><b>${r.tipo === 'cot' ? 'Cotización' : 'Trabajo'}</b><span>${esc(r.label)}</span><button class="x" data-crx="${i}" aria-label="Quitar">✕</button></span>`).join('');
    box.hidden = !CT.refs.length;
    box.querySelectorAll('[data-crx]').forEach(b => b.onclick = () => { CT.refs.splice(+b.dataset.crx, 1); renderRefs(); });
  }
  function quotes() { return (A.quotes ? A.quotes() : []).filter(d => !d.deleted && d.numero); }
  // Tildes como WhatsApp: ✓ enviado, ✓✓ gris lo leyó alguno, ✓✓ celeste lo leyeron todos
  function ticks(m) {
    if (m._pending) return '<span class="hx-tk one" title="Enviando">🕓</span>';
    if (!receiptsOn()) return '<span class="hx-tk one" title="Enviado">✓</span>';
    const me = myUid(), h = hiloOfMsg(m);
    const others = new Set(USERS.list.map(u => u.id).filter(id => id !== me)); CT.list.forEach(x => { if (x.by && x.by !== me && !x.sys) others.add(x.by); });
    const vis = [...others].filter(id => userDoc(id).receipts !== false);
    const read = vis.filter(id => (((userDoc(id).leido || {})[h]) || 0) >= (m.at || 0));
    if (!vis.length || !read.length) return '<span class="hx-tk one" title="Enviado">✓</span>';
    const names = read.map(id => userDoc(id).name || 'alguien').join(', ');
    return `<span class="hx-tk ${read.length === vis.length ? 'rd' : ''}" title="Leído por ${esc(names)}">✓✓</span>`;
  }
  function msgHtml(m, me, isNew) {
    const mine = m.by === me.uid;
    const body = esc(m.t || '').replace(/#(\d{1,6})\b/g, (all, n) => quotes().some(q => String(q.numero) === n) ? `<button class="hx-hash" data-cn="${n}">#${n}</button>` : all);
    const refs = (m.refs || []).map(r => { const q = r.tipo === 'cot' ? A.quote(r.id) : null;
      return `<button class="hx-ref" data-rt="${esc(r.tipo)}" data-ri="${esc(r.id)}">${q ? qMark(q) : r.tipo === 'job' ? '<span class="hx-qs hx-m">⚙</span>' : ''}<b>${r.tipo === 'cot' ? 'Cotización' : r.tipo === 'srv' ? 'Servicio' : 'Trabajo'}</b><span>${esc(r.label)}</span></button>`; }).join('');
    return `<div class="hx-msg ${m.sys ? 'sys' : mine ? 'mine' : ''} ${isNew ? 'hx-new' : ''}"><div class="w">${esc(m.sys ? (m.title || 'Aviso') : m.byName || '')}</div>${m.t ? `<p>${body}</p>` : ''}${refs ? `<div class="hx-refs">${refs}</div>` : ''}<span class="h">${m.sys && m.byName ? esc(m.byName) + ' · ' : ''}${esc(fmtH(m.at))}${mine && !m.sys ? ticks(m) : ''}</span></div>`;
  }
  function renderMsgs(force) {
    const cl = CT.el && CT.el.querySelector('[data-cl]'); if (!cl) return;
    const info = hiloInfo(CT.hilo), hd = CT.el.querySelector('[data-chd]');
    if (hd) {
      hd.innerHTML = `${A.mobile ? '<button class="hx-b" data-cbk aria-label="Volver">←</button>' : ''}<b>${esc(info.label)}</b>${info.estado === 'fin' ? '<span class="hx-m" style="font-size:12px">Finalizado</span>' : ''}${info.q ? '<button class="hx-b" data-cgo="cot">Cotización</button>' : ''}${info.job ? '<button class="hx-b" data-cgo="job">Producción</button>' : ''}${info.srv ? '<button class="hx-b" data-cgo="srv">Servicio</button>' : ''}`;
      const bk = hd.querySelector('[data-cbk]'); if (bk) bk.onclick = chatBack;
      hd.querySelectorAll('[data-cgo]').forEach(b => b.onclick = () => { const k = b.dataset.cgo; if (k === 'cot') A.openQuote(info.q.id); else if (k === 'job') A.openJob(info.job.id); else if (A.openServicio) A.openServicio(info.srv.id); });
    }
    const atBottom = force || cl.scrollHeight - cl.scrollTop - cl.clientHeight < 80, me = A.me() || {};
    const read0 = CT.readAtOpen && CT.readAtOpen.h === CT.hilo ? CT.readAtOpen.t : getReadH(CT.hilo);
    if (force || !CT.readAtOpen || CT.readAtOpen.h !== CT.hilo) CT.readAtOpen = { h: CT.hilo, t: read0 };
    let day = '', h = '';
    CT.list.filter(m => hiloOfMsg(m) === CT.hilo).forEach(m => { const d = new Date(m.at || Date.now()).toDateString(); if (d !== day) { day = d; h += `<div class="hx-day">${esc(sameDay(m.at || Date.now(), Date.now()) ? 'Hoy' : new Date(m.at).toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' }))}</div>`; } h += msgHtml(m, me, m.by !== me.uid && (m.at || 0) > CT.readAtOpen.t && !(CT.flashed && CT.flashed.has(m.id))); });
    CT.flashed = CT.flashed || new Set(); CT.list.forEach(m => { if ((m.at || 0) > CT.readAtOpen.t) CT.flashed.add(m.id); });
    cl.innerHTML = h || `<p class="hx-help" style="text-align:center;margin:auto">${CT.hilo === 'g' ? 'Chat general del equipo. Para hablar de una cotización en particular abrí su chat con “+ Chat de una cotización”.' : 'Todavía no hay mensajes en este chat. Lo que escribas acá queda guardado con la cotización, su producción y su servicio.'}</p>`;
    cl.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => openRef(b.dataset.rt, b.dataset.ri));
    cl.querySelectorAll('[data-cn]').forEach(b => b.onclick = () => { const q = quotes().find(x => String(x.numero) === b.dataset.cn); if (q) A.openQuote(q.id); });
    if (atBottom) cl.scrollTop = cl.scrollHeight;
  }
  function openRef(tipo, id) {
    if (tipo === 'cot') { if (A.quote(id)) A.openQuote(id); else A.toast('Esa cotización ya no está'); return; }
    if (tipo === 'srv') { if (A.openServicio) A.openServicio(id); return; }
    const j = A.jobs().find(x => x.id === id); if (j) A.openJob(id); else A.toast('Ese trabajo ya no está');
  }
  async function send() {
    const ta = CT.el && CT.el.querySelector('[data-ct]'); if (!ta) return;
    const t = ta.value.trim(); if (!t && !CT.refs.length) return;
    const refs = CT.refs.slice();
    (t.match(/#(\d{1,6})\b/g) || []).forEach(h => { const q = quotes().find(x => String(x.numero) === h.slice(1)); if (q && !refs.some(r => r.tipo === 'cot' && r.id === q.id)) refs.push(cotRef(q)); });
    const btn = CT.el.querySelector('[data-csend]'); btn.disabled = true;
    try { await A.store().sendChat({ t, refs, hilo: CT.hilo, hiloLabel: CT.hilo === 'g' ? '' : hiloInfo(CT.hilo).label }); ta.value = ''; CT.draft = ''; CT.refs = []; renderRefs(); ta.style.height = 'auto'; }
    catch (x) { A.toast(A.errMsg(x)); }
    btn.disabled = false; if (!A.mobile) ta.focus();
  }
  function pickRef(cb, soloCot) {
    const qs = quotes().sort((a, b) => b.numero - a.numero), js = A.jobs().filter(j => !j.deleted).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    let tab = 'cot';
    A.modal(`<div class="hx hx-dlg"><h3>${soloCot ? 'Abrir el chat de…' : 'Referenciar'}</h3>${soloCot ? '' : '<div class="hx-seg"><button class="on" data-pt="cot">Cotizaciones</button><button data-pt="job">Producción</button></div>'}
      <input type="search" class="hx-ta" style="min-height:42px" data-pq placeholder="Buscar por número o cliente"><div class="hx-pk" data-pl></div></div>`,
      `<button class="${A.btn.sec}" data-px>Cancelar</button>`, (d, close) => {
        const list = d.querySelector('[data-pl]'), inp = d.querySelector('[data-pq]');
        const draw = () => {
          const f = inp.value.trim().toLowerCase().replace(/^#/, '');
          const rows = tab === 'cot'
            ? qs.filter(q => !f || String(q.numero).includes(f) || String((q.cliente && q.cliente.razon) || '').toLowerCase().includes(f)).slice(0, 60)
              .map(q => `<button data-pc="${esc(q.id)}">${qMark(q)}<span><b>${esc(HL.cotLabel(q.numero))}</b> · ${esc((q.cliente && q.cliente.razon) || 'sin cliente')}<small>${esc(q.estado || 'Pendiente')}${q.fecha ? ' · ' + esc(q.fecha) : ''}</small></span></button>`)
            : js.filter(j => !f || jobLabel(j).toLowerCase().includes(f) || String(j.titulo || '').toLowerCase().includes(f)).slice(0, 60)
              .map(j => { const p = HL.jobProgress(j); return `<button data-pj="${esc(j.id)}"><span class="hx-qs ${p.finished ? 'hx-g' : 'hx-y'}">${p.finished ? '✓' : '⚙'}</span><span><b>${esc(jobLabel(j))}</b><small>${esc(j.titulo || '')} · ${p.finished ? 'terminado' : p.done + ' de ' + p.total + ' etapas'}</small></span></button>`; });
          list.innerHTML = rows.join('') || '<p class="hx-help">Nada con ese filtro.</p>';
          list.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => { close(); cb(cotRef(qs.find(q => q.id === b.dataset.pc))); });
          list.querySelectorAll('[data-pj]').forEach(b => b.onclick = () => { close(); cb(jobRef(js.find(j => j.id === b.dataset.pj))); });
        };
        d.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { tab = b.dataset.pt; d.querySelectorAll('[data-pt]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
        inp.oninput = draw; d.querySelector('[data-px]').onclick = close; draw(); if (!A.mobile) inp.focus();
      });
  }
  // Abre el chat propio de una cotización, trabajo o servicio
  function chatWith(ref) { openHilo(hiloOf(ref)); }
  function quoteChat(q) { if (q && q.id && q.numero) chatWith(cotRef(q)); }
  // Aviso automático en el chat de esa cotización (llega como push a los otros dos)
  function announce(title, t, refs, hilo) { const h = hilo || 'g'; return A.store().sendChat({ sys: true, title, t, refs: refs || [], hilo: h, hiloLabel: h === 'g' ? '' : hiloInfo(h).label }).catch(() => {}); }
  // Cotización aceptada: si es de servicio pasa a Servicios; si no, a producción. Avisa a todos.
  async function quoteAccepted(q) {
    if (!q || !q.id) return null;
    const me = A.me() || {}, cli = (q.cliente && q.cliente.razon) || '';
    if (q.tipo === 'servicio') {
      const ex = (A.servicios ? A.servicios() : []).find(x => x.cotId === q.id && !x.deleted);
      if (ex) return { id: ex.id, existed: true, srv: true };
      const insumos = (q.insumos || []).filter(i => i.productoId && HL.num(i.cantidad) > 0).map(i => ({ productoId: i.productoId, nombre: i.nombre || '', codigo: i.codigo || '', cantidad: HL.num(i.cantidad), estado: 'reservado' }));
      const titulo = (q.items || []).map(i => i.desc).filter(Boolean).join(', ').slice(0, 140);
      const r = await A.store().createServicio({ cotId: q.id, cotNumero: q.numero, cliente: cli, clienteId: q.clienteId || '', titulo, fecha: '', hora: '', asignado: '', asignadoName: '', estado: 'pendiente', insumos, notas: '' });
      announce(`${HL.cotLabel(q.numero)} aceptada`, `${me.name || ''} dio el OK${cli ? ' de ' + cli : ''}. Pasó a Servicios como ${HL.srvLabel(r.numero)}: hay que agendarlo y asignar quién lo hace.`, [cotRef(q), { tipo: 'srv', id: r.id, label: HL.srvLabel(r.numero) }], 'c_' + q.id);
      return { id: r.id, existed: false, srv: true, numero: r.numero };
    }
    const ex = A.jobs().find(j => j.cotId === q.id && !j.deleted);
    if (ex) return { id: ex.id, existed: true };
    const r = await A.store().createJob(HL.newJob(q, HL.stagesFromQuote(q), { entrega: A.defaultEntrega || 'Retira en planta' }));
    const j = { id: r.id, cotNumero: q.numero, cliente: cli };
    const pz = HL.piezasText(HL.quotePieces(q));
    announce(`${HL.cotLabel(q.numero)} aceptada`, `${me.name || ''} dio el OK${cli ? ' de ' + cli : ''}. Pasó a producción: hay que arrancar${pz ? ' (' + pz + ')' : ''}.`, [cotRef(q), jobRef(j)], 'c_' + q.id);
    return { id: r.id, existed: false };
  }
  function jobCreated(job, id) { const j = Object.assign({}, job, { id }); announce('Nuevo trabajo en producción', `${(A.me() || {}).name || ''} cargó ${jobLabel(job)}${job.titulo ? ': ' + job.titulo : ''}.`, [jobRef(j)], job.cotId ? 'c_' + job.cotId : 'g'); }
  document.addEventListener('visibilitychange', () => { if (chatVisible()) { markRead(); renderChat(); updUnread(); } });

  /* ================= Clientes ================= */
  const CSS4 = `
.hx-cli{display:grid;gap:12px}
.hx-cr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 14px;align-items:center;border:1px solid var(--hl);background:var(--hc);border-radius:10px;padding:10px 14px;cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}
.hx-cr:hover{border-color:var(--ha)}.hx-cr b{font-size:16px}.hx-cr small{color:var(--hm);font-size:13px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hx-cr .n{text-align:right;font-size:13px;color:var(--hm);white-space:nowrap}.hx-cr .n b{font-size:15px;color:inherit}
.hx-cd{display:grid;gap:14px;max-width:1000px}
.hx-cd .kv2{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px 18px}.hx-cd .kv2 span{display:block;font-size:12px;color:var(--hm)}.hx-cd .kv2 b{overflow-wrap:anywhere}
.hx-dl{display:grid;gap:6px}
.hx-dr{display:grid;grid-template-columns:22px 92px minmax(0,1fr) auto;gap:10px;align-items:center;border:1px solid var(--hl);background:var(--hc);border-radius:9px;padding:8px 12px;cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}
.hx-dr:hover{border-color:var(--ha)}.hx-dr small{color:var(--hm)}.hx-dr .t{text-align:right;font-weight:700;white-space:nowrap}
.hx-sug{position:fixed;z-index:80;background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--stroke,var(--line,#ccc));border-radius:10px;box-shadow:0 10px 30px #0005;overflow:auto;max-height:320px;padding:4px}
.hx-sug button{display:block;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;padding:8px 10px;border-radius:7px;cursor:pointer}
.hx-sug button.on,.hx-sug button:hover{background:var(--field,#0001)}.hx-sug small{display:block;color:var(--ink2,var(--mute,#777));font-size:12px}
.hx-sug .tag{font-size:11px;border:1px solid currentColor;border-radius:99px;padding:0 6px;margin-left:6px;opacity:.7}
@media (max-width:760px){.hx-dr{grid-template-columns:22px 80px minmax(0,1fr)}.hx-dr .t{grid-column:2/4;text-align:left}}
`;
  const CLF = [['razon', 'Empresa / Razón social'], ['cuit', 'CUIT'], ['contacto', 'Contacto'], ['tel', 'Tel / WhatsApp'], ['email', 'E-mail'], ['direccion', 'Calle y número'], ['localidad', 'Localidad'], ['provincia', 'Provincia'], ['cp', 'Código postal']];
  const DIRF = ['direccion', 'localidad', 'provincia', 'cp'];
  const norm = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const CL = { list: [], el: null, view: 'list', id: null, q: '', papelera: false };
  const clientes = () => CL.list.filter(c => !c.deleted).sort((a, b) => String(a.razon).localeCompare(String(b.razon), 'es'));
  const docsOf = (c, col) => (col === 'rem' ? (A.remitos ? A.remitos() : []) : (A.quotes ? A.quotes() : [])).filter(d => !d.deleted && (d.clienteId === c.id || (!!norm(c.razon) && norm(d.cliente && d.cliente.razon) === norm(c.razon)))).sort((a, b) => (b.numero || 0) - (a.numero || 0));
  const mediaOf = c => MD.list.filter(m => m.clienteId === c.id);
  const docTotal = d => d.historica ? HL.num(d.totalHist) : HL.quoteTotals(d, A.iva ? A.iva() : 21).total;
  const pickCli = c => { const o = {}; CLF.forEach(([k]) => { o[k] = String((c && c[k]) || '').trim(); }); return o; };
  // Clientes que están en cotizaciones/remitos pero todavía no en la base
  function pendingImport() {
    const have = new Set(CL.list.map(c => norm(c.razon))), out = {}; // los eliminados tampoco se vuelven a sugerir
    [...(A.quotes ? A.quotes() : []), ...(A.remitos ? A.remitos() : [])].filter(d => !d.deleted && d.cliente && norm(d.cliente.razon))
      .sort((a, b) => (a.updatedAt || a.createdAt || 0) - (b.updatedAt || b.createdAt || 0))
      .forEach(d => { const k = norm(d.cliente.razon); if (have.has(k)) return; const prev = out[k] || {}, nc = pickCli(d.cliente); CLF.forEach(([f]) => { if (!nc[f]) nc[f] = prev[f] || ''; }); out[k] = nc; });
    return Object.values(out);
  }
  async function eliminarCliente(c) {
    if (!c) return;
    if (!(await A.confirm('Eliminar cliente', `¿Eliminar a ${c.razon} de la lista de clientes? Sus cotizaciones, remitos y fotos no se borran. Se puede restaurar desde “Eliminados”.`, 'Eliminar', true))) return;
    try { await A.store().updateCliente(c.id, { deleted: true, deletedAt: Date.now(), deletedBy: A.me().uid, deletedByName: A.me().name || '' }); A.toast('Cliente eliminado'); if (CL.id === c.id) { CL.view = 'list'; CL.id = null; } if (CL.el && CL.el.isConnected) renderClientes(); }
    catch (e) { A.toast(A.errMsg(e)); }
  }
  function clientesSet(l) { CL.list = l; if (CL.el && CL.el.isConnected && !CL.el.closest('.hide') && !(document.activeElement && CL.el.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) renderClientes(); }
  function clientesRefresh() { if (CL.el && CL.el.isConnected && !CL.el.closest('.hide')) { if (CL.view === 'list') renderCliRows(); else renderClientes(); } }
  function clientesMount(el, id) { CL.el = el; CL.view = id ? 'detail' : 'list'; CL.id = id || null; renderClientes(); }
  function clientesBack() { if (CL.view === 'detail') { CL.view = 'list'; CL.id = null; renderClientes(); return true; } return false; }
  function renderClientes() {
    const el = CL.el; if (!el) return;
    if (CL.view === 'detail') return renderCliente();
    const pend = pendingImport().length;
    el.innerHTML = `<div class="hx hx-cli">
      <div class="hx-tools"><input type="search" data-clq placeholder="Buscar cliente por nombre, CUIT, contacto, teléfono o localidad" value="${esc(CL.q)}" aria-label="Buscar cliente">
        <button class="hx-b hxpri" data-cln>+ Nuevo cliente</button>${CL.list.some(c => c.deleted) ? `<button class="hx-b" data-clpap>${CL.papelera ? '← Volver a la lista' : `Eliminados (${CL.list.filter(c => c.deleted).length})`}</button>` : ''}</div>
      ${pend ? `<div class="hx-card" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1;min-width:200px">Hay <b>${pend}</b> cliente${pend > 1 ? 's' : ''} en cotizaciones y remitos que todavía no están en la base.</span><button class="hx-b" data-clim>Agregarlos a la base</button></div>` : ''}
      <div class="hx-list" data-clrows></div></div>`;
    const q = el.querySelector('[data-clq]'); q.oninput = () => { CL.q = q.value; renderCliRows(); };
    el.querySelector('[data-cln]').onclick = () => clienteDialog(null);
    const pap = el.querySelector('[data-clpap]'); if (pap) pap.onclick = () => { CL.papelera = !CL.papelera; renderClientes(); };
    const im = el.querySelector('[data-clim]'); if (im) im.onclick = async () => {
      const l = pendingImport(); im.disabled = true;
      try { const n = await A.store().importClientes(l); A.toast(`${n} cliente${n > 1 ? 's' : ''} agregado${n > 1 ? 's' : ''} a la base`); } catch (x) { A.toast(A.errMsg(x)); im.disabled = false; }
    };
    renderCliRows();
  }
  function renderCliRows() {
    const box = CL.el && CL.el.querySelector('[data-clrows]'); if (!box) return;
    const f = norm(CL.q), all = CL.papelera ? CL.list.filter(c => c.deleted).sort((a, b) => String(a.razon).localeCompare(String(b.razon), 'es')) : clientes();
    if (CL.papelera) {
      box.innerHTML = all.filter(c => !f || norm(c.razon).includes(f)).map(c => `<div class="hx-cr" style="cursor:default"><span><b>${esc(c.razon)}</b><small>Eliminado${c.deletedByName ? ' por ' + esc(c.deletedByName) : ''}${c.deletedAt ? ' · ' + esc(new Date(c.deletedAt).toLocaleDateString('es-AR')) : ''}</small></span><button class="hx-b" data-clres="${esc(c.id)}">Restaurar</button></div>`).join('') || '<p class="hx-help">No hay clientes eliminados.</p>';
      box.querySelectorAll('[data-clres]').forEach(b => b.onclick = async () => { try { await A.store().updateCliente(b.dataset.clres, { deleted: false }); A.toast('Cliente restaurado'); } catch (e) { A.toast(A.errMsg(e)); } });
      return;
    }
    const rows = all.filter(c => !f || CLF.some(([k]) => norm(c[k]).includes(f)) || norm(c.notas).includes(f)).slice(0, 300);
    box.innerHTML = rows.map(c => { const nq = docsOf(c, 'cot').length, nr = docsOf(c, 'rem').length, nf = mediaOf(c).length;
      return `<button class="hx-cr" data-cl="${esc(c.id)}"><span><b>${esc(c.razon)}</b><small>${esc([c.cuit && 'CUIT ' + c.cuit, c.localidad, c.contacto, c.tel].filter(Boolean).join(' · ') || 'sin datos de contacto')}</small></span>
        <span class="n"><b>${nq}</b> cot · <b>${nr}</b> rem${nf ? ` · <b>${nf}</b> fotos` : ''}</span></button>`; }).join('')
      || `<p class="hx-help">${all.length ? 'Ningún cliente coincide con la búsqueda.' : 'Todavía no hay clientes en la base. Cargá uno con “+ Nuevo cliente”' + (pendingImport().length ? ' o agregá los de las cotizaciones.' : '.')}</p>`;
    box.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { CL.view = 'detail'; CL.id = b.dataset.cl; renderClientes(); A.onClienteOpen && A.onClienteOpen(); });
  }
  function renderCliente() {
    const el = CL.el, c = CL.list.find(x => x.id === CL.id);
    if (!c) { CL.view = 'list'; return renderClientes(); }
    const cots = docsOf(c, 'cot'), rems = docsOf(c, 'rem'), fotos = mediaOf(c), acc = cots.filter(d => d.estado === 'Aceptada');
    const tel = String(c.tel || '').replace(/[^\d]/g, ''), wa = tel ? 'https://wa.me/' + (tel.startsWith('54') ? tel : '549' + tel.replace(/^0/, '')) : '';
    el.innerHTML = `<div class="hx hx-cd">
      <div class="hx-jh"><button class="hx-b" data-clb>← Clientes</button><div class="t"><h2>${esc(c.razon)}</h2><p>${cots.length} cotizaci${cots.length === 1 ? 'ón' : 'ones'} · ${acc.length} aceptada${acc.length === 1 ? '' : 's'} · ${rems.length} remito${rems.length === 1 ? '' : 's'}</p></div>
        <button class="hx-b" data-cle>Editar</button>${root.HP ? '<button class="hx-b" data-clmap>Ubicar en el mapa</button>' : ''}<button class="hx-b" data-cldel>Eliminar</button></div>
      <div class="hx-tools"><button class="hx-b hxpri" data-clnq>+ Nueva cotización</button><button class="hx-b" data-clnr>+ Nuevo remito</button><button class="hx-b" data-clph>Agregar fotos</button>${wa ? `<a class="hx-b" style="display:inline-grid;place-items:center;text-decoration:none" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${c.email ? `<a class="hx-b" style="display:inline-grid;place-items:center;text-decoration:none" href="mailto:${esc(c.email)}">E-mail</a>` : ''}</div>
      <div class="hx-card"><div class="kv2">${CLF.slice(1).map(([k, l]) => `<div><span>${esc(l)}</span><b>${esc(c[k] || '—')}</b></div>`).join('')}</div>${c.notas ? `<p style="margin:10px 0 0;white-space:pre-wrap"><span class="hx-m">Notas:</span> ${esc(c.notas)}</p>` : ''}</div>
      <div class="hx-h">COTIZACIONES (${cots.length})</div>
      <div class="hx-dl">${cots.map(d => `<button class="hx-dr" data-clq="${esc(d.id)}">${qMark(d)}<b>${esc(HL.cotLabel(d.numero))}</b><small>${esc(d.fecha || (d.createdAt ? new Date(d.createdAt).toLocaleDateString('es-AR') : ''))} · ${esc(d.estado || 'Pendiente')}${A.jobs().some(j => j.cotId === d.id && !j.deleted) ? ' · en producción' : ''}</small><span class="t">${esc(HL.money(docTotal(d), d.moneda))}</span></button>`).join('') || '<p class="hx-help">Sin cotizaciones.</p>'}</div>
      <div class="hx-h">REMITOS (${rems.length})</div>
      <div class="hx-dl">${rems.map(d => `<button class="hx-dr" data-clr="${esc(d.id)}"><span class="hx-qs hx-m">▤</span><b>R ${esc(HL.remLabel(d.numero))}</b><small>${esc(d.fecha || '')}${d.cotRef ? ' · ' + esc(d.cotRef) : ''}</small><span class="t">${(d.items || []).length} ítem${(d.items || []).length === 1 ? '' : 's'}</span></button>`).join('') || '<p class="hx-help">Sin remitos.</p>'}</div>
      <div class="hx-h">FOTOS Y VIDEOS (${fotos.length})</div>
      <div class="hx-grid">${fotos.map(m => `<button type="button" class="hx-mt" data-clm="${esc(m.id)}">${m.thumb ? `<img src="${esc(m.thumb)}" alt="${esc(m.nota || m.nombre || '')}" loading="lazy">` : `<span style="display:grid;place-items:center;height:100%;color:var(--hm)">${m.tipo === 'video' ? 'Video' : 'Foto'}</span>`}${m.tipo === 'video' ? `<span class="bdg">▶ ${esc(fmtSec(m.dur))}</span>` : ''}<span class="cap">${esc(m.docLabel || m.nota || '')}</span></button>`).join('') || '<p class="hx-help">Sin fotos. Con “Agregar fotos” las sumás con referencia a una cotización o remito; también aparecen en Media.</p>'}</div>
      ${MD.up.length ? `<div class="hx-up hx-card">${MD.up.map(u => `<div><span>${esc(u.name)}</span><i><b style="width:${Math.round(u.p * 100)}%"></b></i><span>${u.err ? `<span class="hx-r">${esc(u.err)}</span>` : u.p >= 1 ? 'listo' : pct(u.p)}</span></div>`).join('')}</div>` : ''}
    </div>`;
    el.querySelector('[data-clb]').onclick = () => { clientesBack(); };
    el.querySelector('[data-cle]').onclick = () => clienteDialog(c);
    const um = el.querySelector('[data-clmap]'); if (um) um.onclick = () => root.HP.ubicarCliente(c);
    el.querySelector('[data-cldel]').onclick = () => eliminarCliente(c);
    el.querySelector('[data-clnq]').onclick = () => A.newDocFor('cotizaciones', c);
    el.querySelector('[data-clnr]').onclick = () => A.newDocFor('remitos', c);
    el.querySelector('[data-clph]').onclick = () => clientePhotos(c);
    el.querySelectorAll('[data-clq]').forEach(b => b.onclick = () => A.openQuote(b.dataset.clq));
    el.querySelectorAll('[data-clr]').forEach(b => b.onclick = () => A.openRemito(b.dataset.clr));
    el.querySelectorAll('[data-clm]').forEach(b => b.onclick = () => viewMedia(MD.list.find(m => m.id === b.dataset.clm)));
  }
  function clienteDialog(c, preset, after) {
    const v = Object.assign({}, preset || {}, c || {});
    A.modal(`<div class="hx hx-dlg"><h3>${c ? 'Editar cliente' : 'Nuevo cliente'}</h3>
      <div class="hx-row">${CLF.filter(([k]) => !DIRF.includes(k)).map(([k, l]) => `<label style="${k === 'razon' || k === 'direccion' ? 'flex-basis:100%' : ''}">${esc(l)}${k === 'razon' ? ' *' : ''}<input data-cf="${k}" value="${esc(v[k] || '')}" ${k === 'tel' ? 'type="tel"' : k === 'email' ? 'type="email"' : ''}></label>`).join('')}</div>
      <div class="hx-h" style="margin:10px 0 4px">DIRECCIÓN (para el mapa y los viajes)</div>
      <div class="hx-row"><label style="flex:2 1 260px;position:relative">Calle y número<input data-cf="direccion" value="${esc(v.direccion || '')}" placeholder="${root.HA && root.HA.google() ? 'Escribí la dirección y elegí de la lista' : 'Ej: Av. Ricardo Balbín 4520'}" autocomplete="off"><div data-csug style="position:absolute;left:0;right:0;top:100%;z-index:50;display:none;background:var(--card,#1d2128);border:1px solid var(--hl,#3a4250);border-radius:8px;box-shadow:0 8px 24px #0006;overflow:hidden"></div></label>
        <label style="flex:1 1 180px">Localidad<input data-cf="localidad" value="${esc(v.localidad || '')}" placeholder="Ej: San Martín, Mar del Plata"></label></div>
      <div class="hx-row"><label style="flex:1 1 200px">Provincia<select data-cf="provincia"><option value="">— Elegí la provincia —</option>${(root.HA ? root.HA.PROVINCIAS : []).map(p => `<option ${norm(p) === norm(v.provincia) || (norm(v.provincia) === 'caba' && /autónoma/.test(p)) ? 'selected' : ''}>${esc(p)}</option>`).join('')}${v.provincia && !(root.HA ? root.HA.PROVINCIAS : []).some(p => norm(p) === norm(v.provincia)) ? `<option selected>${esc(v.provincia)}</option>` : ''}</select></label>
        <label style="flex:0 1 130px">Código postal<input data-cf="cp" value="${esc(v.cp || '')}" placeholder="Ej: 1650" inputmode="numeric"></label>
        <button type="button" class="hx-b" data-cbus style="align-self:end">Buscar en el mapa</button></div>
      <div data-cgeo></div>
      <label class="hx-m" style="display:grid;gap:4px;font-size:13px">Notas<textarea class="hx-ta" data-cf="notas" placeholder="Condiciones de pago, horario de entrega, a quién preguntar…">${esc(v.notas || '')}</textarea></label>
      <div class="hx-err" data-ce></div></div>`,
      `<button class="${A.btn.pri}" data-ok>${c ? 'Guardar' : 'Crear cliente'}</button><button class="${A.btn.sec}" data-no>Cancelar</button>${c ? `<button class="${A.btn.sec}" data-cdel style="color:#e5484d">Eliminar cliente</button>` : ''}`, (d, close) => {
        const del = d.querySelector('[data-cdel]'); if (del) del.onclick = () => { close(); eliminarCliente(c); };
        d.style.width = 'min(680px,100%)';
        // Ubicación confirmada a mano en esta ventana (gana sobre la búsqueda automática)
        let pin = c && c.lat && c.lng ? { lat: c.lat, lng: c.lng, ok: !!c.geoManual } : null, gmap = null, gmk = null;
        const gbox = d.querySelector('[data-cgeo]'), val = k => d.querySelector(`[data-cf="${k}"]`).value.trim();
        const showMap = async (lat, lng) => {
          if (!root.HA) return; let L; try { L = await root.HA.leaflet(); } catch (e) { return; }
          let mm = gbox.querySelector('[data-cmm]');
          if (!mm) { gbox.insertAdjacentHTML('beforeend', '<div data-cmm style="height:240px;border-radius:8px;overflow:hidden;margin-top:8px"></div><p class="hx-help" data-cst style="margin:6px 0 0"></p>'); mm = gbox.querySelector('[data-cmm]'); }
          if (!gmap) { gmap = L.map(mm).setView([lat, lng], 16); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(gmap);
            gmap.on('click', e => { pin = { lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6), ok: true }; gmk.setLatLng([pin.lat, pin.lng]); st(); }); }
          else gmap.setView([lat, lng], 16);
          if (gmk) gmk.setLatLng([lat, lng]); else gmk = L.circleMarker([lat, lng], { radius: 10, color: '#fff', weight: 3, fillColor: '#e5484d', fillOpacity: 1 }).addTo(gmap);
          setTimeout(() => gmap.invalidateSize(), 120); st();
        };
        const st = () => { const e = gbox.querySelector('[data-cst]'); if (e) e.innerHTML = pin && pin.ok ? '<b class="hx-g">✓ Ubicación confirmada.</b> Si no es exacta, tocá el lugar correcto en el mapa.' : 'Tocá el lugar exacto en el mapa para confirmarlo.'; };
        d.querySelector('[data-cbus]').onclick = async () => {
          if (!root.HA) return; const q = { direccion: val('direccion'), localidad: val('localidad'), provincia: val('provincia'), cp: val('cp') };
          if (!q.direccion && !q.localidad) { gbox.innerHTML = '<p class="hx-r">Poné al menos la calle o la localidad.</p>'; return; }
          gmap = null; gmk = null; gbox.innerHTML = '<p class="hx-help">Buscando…</p>';
          const L = await root.HA.buscarDir(q, 5);
          if (!L.length) { gbox.innerHTML = '<p class="hx-r">No la encontré. Revisá la calle, la localidad y la provincia, o marcá el lugar a mano en el mapa.</p>'; const b = await root.HA.geocode(q.provincia || 'Buenos Aires', { amba: !q.provincia }); showMap(b ? b.lat : -34.6, b ? b.lng : -58.45); pin = null; return; }
          gbox.innerHTML = `<p class="hx-help" style="margin:6px 0">Elegí la correcta:</p><div style="display:grid;gap:4px">${L.map((x, i) => `<button type="button" class="hx-b" data-cpick="${i}" style="text-align:left;white-space:normal;min-height:0;padding:6px 10px">${x.exacto ? '📍 ' : ''}${esc(x.nombre)}</button>`).join('')}</div>`;
          gbox.querySelectorAll('[data-cpick]').forEach(b => b.onclick = () => {
            const x = L[+b.dataset.cpick]; pin = { lat: x.lat, lng: x.lng, ok: true };
            if (x.localidad) d.querySelector('[data-cf=localidad]').value = x.localidad;
            if (x.provincia) { const sel = d.querySelector('[data-cf=provincia]'), pr = (root.HA.PROVINCIAS.find(p => norm(p) === norm(x.provincia)) || (/autónoma|ciudad de buenos aires/i.test(x.provincia) ? 'Ciudad Autónoma de Buenos Aires' : '')); if (pr) sel.value = pr; }
            if (x.cp && !val('cp')) d.querySelector('[data-cf=cp]').value = x.cp.replace(/^[A-Z]/, '').replace(/[A-Z]+$/, '');
            gbox.querySelectorAll('[data-cpick]').forEach(z => z.style.outline = z === b ? '2px solid #22c55e' : ''); showMap(x.lat, x.lng);
          });
        };
        if (pin) showMap(pin.lat, pin.lng);
        // Sugerencias de Google mientras se escribe
        const elegir = x => {
          pin = { lat: x.lat, lng: x.lng, ok: true };
          if (x.calle) d.querySelector('[data-cf=direccion]').value = x.calle;
          if (x.localidad) d.querySelector('[data-cf=localidad]').value = x.localidad;
          if (x.provincia) { const sel = d.querySelector('[data-cf=provincia]'), pr = (root.HA.PROVINCIAS.find(p => norm(p) === norm(x.provincia)) || (/autónoma|ciudad de buenos aires/i.test(x.provincia) ? 'Ciudad Autónoma de Buenos Aires' : '')); if (pr) sel.value = pr; }
          if (x.cp) d.querySelector('[data-cf=cp]').value = x.cp.replace(/^[A-Z]/, '').replace(/[A-Z]+$/, '');
          gbox.innerHTML = `<p class="hx-help" style="margin:6px 0 0">${x.exacto ? '📍 ' : ''}${esc(x.nombre || '')}</p>`; gmap = null; gmk = null; showMap(x.lat, x.lng);
        };
        if (root.HA && root.HA.google()) {
          const di = d.querySelector('[data-cf=direccion]'), sug = d.querySelector('[data-csug]'); let tm = null, tok = null, seq = 0;
          root.HA.sesionLugar().then(t => { tok = t; });
          di.addEventListener('input', () => { clearTimeout(tm); const q = di.value.trim(); if (q.length < 4) { sug.style.display = 'none'; return; }
            tm = setTimeout(async () => { const my = ++seq, extra = [val('localidad'), val('provincia')].filter(Boolean).join(', '); const L = await root.HA.sugerir(q + (extra && !q.includes(',') ? ', ' + extra : ''), tok); if (my !== seq) return;
              if (!L.length) { sug.style.display = 'none'; return; }
              sug.innerHTML = L.map((x, i) => `<button type="button" data-sg="${i}" style="display:block;width:100%;text-align:left;border:0;background:transparent;color:inherit;padding:9px 12px;font:inherit;font-size:14px;cursor:pointer;border-bottom:1px solid var(--hl,#3a4250)">📍 ${esc(x.texto)}</button>`).join('') + '<div style="text-align:right;font-size:10px;opacity:.6;padding:2px 8px">Google</div>';
              sug.style.display = 'block';
              sug.querySelectorAll('[data-sg]').forEach(b => b.onpointerdown = async ev => { ev.preventDefault(); sug.style.display = 'none'; try { elegir(await root.HA.lugar(L[+b.dataset.sg].pred)); root.HA.sesionLugar().then(t => { tok = t; }); } catch (e) { A.toast('No pude traer esa dirección'); } });
            }, 350); });
          di.addEventListener('blur', () => setTimeout(() => { sug.style.display = 'none'; }, 200));
        }
        d.querySelector('[data-no]').onclick = close;
        if (!A.mobile) setTimeout(() => { const f = d.querySelector('[data-cf=razon]'); if (f && !d.contains(document.activeElement)) f.focus(); }, 30);
        d.querySelector('[data-ok]').onclick = async () => {
          const o = {}; d.querySelectorAll('[data-cf]').forEach(i => { o[i.dataset.cf] = i.value.trim(); });
          const err = d.querySelector('[data-ce]');
          if (!o.razon) { err.textContent = 'Falta la razón social'; return; }
          const dup = clientes().find(x => norm(x.razon) === norm(o.razon) && (!c || x.id !== c.id));
          if (dup) { err.textContent = `Ya existe “${dup.razon}” en la base`; return; }
          try {
            const dk = x => DIRF.map(k => String((x && x[k]) || '').trim().toLowerCase()).join('|');
            const dirCambio = !c || dk(o) !== dk(c), tieneDir = !!(o.direccion || o.localidad || o.provincia);
            if (c && dirCambio) { o.lat = null; o.lng = null; o.geoFail = false; o.geoV = 0; o.geoAprox = false; o.geoManual = false; }
            const pinOk = pin && pin.ok && (dirCambio || !c || !c.geoManual || pin.lat !== c.lat || pin.lng !== c.lng);
            if (pinOk) Object.assign(o, { lat: pin.lat, lng: pin.lng, geoV: root.HA ? root.HA.GV() : 4, geoManual: true, geoAprox: false, geoFail: false });
            const geo = id => { if (!pinOk && tieneDir && dirCambio && root.HA && root.HA.geoCliente) root.HA.geoCliente(o).then(g => A.store().updateCliente(id, g ? { lat: g.lat, lng: g.lng, geoAprox: !!g.aprox, geoV: root.HA.GV(), geoFail: false } : { geoV: root.HA.GV(), geoFail: true }).then(() => { if (!g) A.toast('No encontré la dirección en el mapa: marcala a mano con “Ubicar en el mapa”'); else if (g.aprox) A.toast('Quedó ubicado de forma aproximada: confirmalo con “Buscar en el mapa” al editar'); }).catch(() => {})); };
            if (c) { await A.store().updateCliente(c.id, o); geo(c.id); A.toast('Cliente guardado'); close(); after && after(c.id); }
            else { const r = await A.store().createCliente(o); geo(r.id); A.toast('Cliente creado'); close(); if (after) after(r.id); else if (CL.el && CL.el.isConnected && !CL.el.closest('.hide')) { CL.view = 'detail'; CL.id = r.id; setTimeout(renderClientes, 50); } }
          } catch (x) { err.textContent = A.errMsg(x); }
        };
      });
  }
  async function clientePhotos(c) {
    const files = await pickFiles('image/*,video/*', '', true); if (!files.length) return;
    const big = files.filter(f => f.size > 500 * 1048576); if (big.length) { A.toast(`${big[0].name} pesa ${fmtMB(big[0].size)}: el máximo es 500 MB`); return; }
    const cots = docsOf(c, 'cot'), rems = docsOf(c, 'rem');
    A.modal(`<div class="hx hx-dlg"><h3>Fotos de ${esc(c.razon)}</h3><p class="hx-help">${files.length} archivo${files.length > 1 ? 's' : ''}: ${files.map(f => esc(f.name)).slice(0, 4).join(' · ')}${files.length > 4 ? ' …' : ''}</p>
      <div class="hx-row"><label>¿De qué cotización o remito es?<select data-cd><option value="">— General del cliente —</option>
        ${cots.length ? `<optgroup label="Cotizaciones">${cots.map(d => `<option value="cot|${esc(d.id)}">${esc(HL.cotLabel(d.numero))} · ${esc(d.estado || 'Pendiente')}</option>`).join('')}</optgroup>` : ''}
        ${rems.length ? `<optgroup label="Remitos">${rems.map(d => `<option value="rem|${esc(d.id)}">Remito ${esc(HL.remLabel(d.numero))}${d.fecha ? ' · ' + esc(d.fecha) : ''}</option>`).join('')}</optgroup>` : ''}</select></label></div>
      <textarea class="hx-ta" data-cn placeholder="Nota (qué se ve, pieza, medidas…)"></textarea></div>`,
      `<button class="${A.btn.pri}" data-ok>Subir</button><button class="${A.btn.sec}" data-no>Cancelar</button>`, (d, close) => {
        d.querySelector('[data-no]').onclick = close;
        d.querySelector('[data-ok]').onclick = () => {
          const [tipo, id] = (d.querySelector('[data-cd]').value || '|').split('|'), nota = d.querySelector('[data-cn]').value.trim();
          const doc = tipo === 'cot' ? cots.find(x => x.id === id) : tipo === 'rem' ? rems.find(x => x.id === id) : null;
          const job = doc && tipo === 'cot' ? A.jobs().find(j => j.cotId === doc.id && !j.deleted) : null;
          const meta = { clienteId: c.id, clienteLabel: c.razon, docTipo: doc ? tipo : '', docId: doc ? doc.id : '', docLabel: doc ? (tipo === 'cot' ? HL.cotLabel(doc.numero) : 'Remito ' + HL.remLabel(doc.numero)) : '',
            cotId: doc && tipo === 'cot' ? doc.id : '', jobId: job ? job.id : '', jobLabel: job ? jobLabel(job) : '', nota };
          close(); A.toast('Subiendo fotos…'); uploadAll(files, meta);
        };
      });
  }
  // Autocompletar cliente en cotizaciones y remitos: sugerencias al escribir la razón social
  const SG = { box: null, inp: null, items: [], i: -1, onPick: null };
  function sugItems(q) {
    const f = norm(q); if (!f) return [];
    const base = clientes().map(c => Object.assign(pickCli(c), { id: c.id, _db: true }));
    const seen = new Set(base.map(c => norm(c.razon)));
    pendingImport().forEach(c => { if (!seen.has(norm(c.razon))) { seen.add(norm(c.razon)); base.push(c); } });
    const sc = c => { const n = norm(c.razon); return n.startsWith(f) ? 0 : n.split(' ').some(w => w.startsWith(f)) ? 1 : n.includes(f) ? 2 : CLF.some(([k]) => k !== 'razon' && norm(c[k]).includes(f)) ? 3 : 9; };
    return base.map(c => [sc(c), c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || String(a[1].razon).localeCompare(String(b[1].razon), 'es')).slice(0, 8).map(x => x[1]);
  }
  function sugHide() { if (SG.box) SG.box.remove(); SG.box = null; SG.items = []; SG.i = -1; }
  function sugShow(inp) {
    SG.inp = inp; SG.items = sugItems(inp.value); SG.i = -1;
    if (!SG.items.length || (SG.items.length === 1 && norm(SG.items[0].razon) === norm(inp.value) && SG.chosen === norm(inp.value))) { sugHide(); return; }
    if (!SG.box) { SG.box = document.createElement('div'); SG.box.className = 'hx-sug'; SG.box.setAttribute('role', 'listbox'); document.body.appendChild(SG.box);
      SG.box.addEventListener('mousedown', e => { e.preventDefault(); const b = e.target.closest('[data-si]'); if (b) sugPick(+b.dataset.si); }); }
    const r = inp.getBoundingClientRect();
    Object.assign(SG.box.style, { left: r.left + 'px', top: (r.bottom + 4) + 'px', width: Math.max(r.width, 280) + 'px', maxHeight: Math.max(160, Math.min(320, innerHeight - r.bottom - 16)) + 'px' });
    SG.box.innerHTML = SG.items.map((c, i) => `<button type="button" data-si="${i}" role="option"><b>${esc(c.razon)}</b>${c._db ? '' : '<span class="tag">de cotizaciones</span>'}<small>${esc([c.cuit && 'CUIT ' + c.cuit, c.localidad, c.contacto, c.tel].filter(Boolean).join(' · ') || ' ')}</small></button>`).join('');
  }
  function sugPick(i) { const c = SG.items[i]; if (!c || !SG.onPick) return; SG.chosen = norm(c.razon); const inp = SG.inp; sugHide(); SG.onPick(c, inp); }
  function enableClientSuggest(container, onPick) {
    SG.onPick = onPick;
    const isRz = t => t && t.matches && t.matches('input[data-p="cliente.razon"]') && t.closest(container);
    document.addEventListener('input', e => { if (isRz(e.target)) { SG.chosen = ''; sugShow(e.target); } }, true);
    document.addEventListener('focusin', e => { if (isRz(e.target) && e.target.value.trim().length >= 1 && !SG.chosen) sugShow(e.target); });
    document.addEventListener('focusout', e => { if (isRz(e.target)) setTimeout(sugHide, 150); });
    document.addEventListener('keydown', e => {
      if (!SG.box || !isRz(e.target)) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); SG.i = (SG.i + (e.key === 'ArrowDown' ? 1 : -1) + SG.items.length) % SG.items.length; SG.box.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === SG.i)); }
      else if (e.key === 'Enter' && SG.i >= 0) { e.preventDefault(); sugPick(SG.i); }
      else if (e.key === 'Escape') sugHide();
    }, true);
    addEventListener('scroll', () => { if (SG.box && SG.inp) sugShow(SG.inp); }, true);
  }
  // Al generar una cotización o remito con un cliente nuevo, lo suma a la base
  async function ensureClient(cli) {
    const c = pickCli(cli); if (!c.razon) return null;
    const ex = clientes().find(x => norm(x.razon) === norm(c.razon)); if (ex) return ex.id;
    try { const r = await A.store().createCliente(c); return r.id; } catch (e) { return null; }
  }
  const findCliente = name => clientes().find(x => norm(x.razon) === norm(name)) || null;

  root.HT = {
    init(adapter) { A = adapter; injectCss(); },
    _i: { A: () => A, esc, fmtH, sameDay, jobLabel, qMark, cotRef, jobRef, LS, popup, announce, hiloOf, openHilo, pickFiles: (...a) => pickFiles(...a) },
    stageInfo, icon, stageDialog, jobDetail, renderJobDetail, jobsChanged, closeJobDetail,
    chapasSet, chapasMount, chapasBack, renderChapas, svg,
    pickFiles, shrink, prodThumb, prodPhoto, mediaSet, mediaMount, renderMedia,
    clientesSet, clientesMount, clientesBack, clientesRefresh, clienteDialog, enableClientSuggest, ensureClient, findCliente, clienteNorm: norm,
    chatSet, chatReset, chatMount, chatBack, usersSet, openHilo, popup, hiloOf, receiptsOn, chatWith, quoteChat, quoteAccepted, jobCreated, announce, unreadCount, chatSeen: () => { if (chatVisible()) { markRead(); renderMsgs(); updUnread(); } },
    get jobDetailId() { return jd && jd.el && jd.el.isConnected ? jd.id : null }
  };
})(this);
