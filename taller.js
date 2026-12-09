// Ferrox Hornero — módulo compartido por la app de PC y la de celular:
//  - Producción: etapas en curso (inicio + horas estimadas), notas por etapa, detalle del trabajo
//  - Stock de chapa: chapas enteras y recortes dibujables, vista miniatura, detalle con medidas y DXF
(function (root) {
  const HL = root.HL;
  let A = null; // adaptador de cada app (modal, toast, store, etc.)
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
.hx-sc .top{display:flex;gap:12px;align-items:center}.hx-sc .top b{font-size:17px}.hx-sc .top .s{margin-left:auto;font-size:13px;text-align:right}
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
  function injectCss() { if (document.getElementById('hx-css')) return; const st = document.createElement('style'); st.id = 'hx-css'; st.textContent = CSS; document.head.appendChild(st); }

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
      return `<button type="button" class="hx-sc ${i.st}" data-hx-st="${k}"><span class="top">${icon(e)}<b>${esc(l)}</b><span class="s ${i.st === 'curso' ? 'hx-y' : i.st === 'late' ? 'hx-r' : 'hx-m'}">${esc(i.title)}<br><small>${esc(i.st === 'done' || i.st === 'off' || i.st === 'pend' ? '' : i.sub)}</small></span></span>
        ${info.length ? `<span class="info">${info.map(x => `<span>${x}</span>`).join('')}</span>` : ''}
        ${notes.length ? `<span class="hx-notes" style="max-height:none">${notes.slice(-3).map(n => `<span class="hx-note"><small><b>${esc(n.byName || '')}</b> ${esc(fmtT(n.at))}</small><p>${esc(n.t)}</p></span>`).join('')}${notes.length > 3 ? `<small class="hx-m">+ ${notes.length - 3} notas más</small>` : ''}</span>` : ''}</button>`;
    }).join('');
    jd.el.innerHTML = `<div class="hx hx-jd">
      <div class="hx-jh"><button class="hx-b" data-hx-back aria-label="Volver">← Volver</button><div class="t"><h2>${esc(j.cotNumero ? HL.cotLabel(j.cotNumero) + ' · ' : '')}${esc(j.cliente || '(sin cliente)')}</h2>
        <p>${esc(j.titulo || '')}${j.entrega ? ' · ' + esc(j.entrega) : ''}</p></div>
        ${j.cotId && q ? `<button class="hx-b" data-hx-quote>Ver cotización</button>` : ''}<button class="hx-b" data-hx-edit>Editar</button></div>
      <div class="hx-card" style="display:grid;gap:8px">
        <div class="hx-pb ${p.finished ? 'fin' : ''}"><i style="width:${p.pct}%"></i></div>
        <div>${p.finished ? '<b class="hx-g">Terminado</b>' : `<b>${p.done} de ${p.total} etapas</b>${p.curso.length ? ` · <span class="${p.curso.some(c => c.late) ? 'hx-r' : 'hx-y'}">en curso: ${esc(p.curso.map(c => c.label).join(', '))}</span>` : ''}${p.next ? ` · sigue ${esc(p.next.label)}` : ''}`}</div>
        ${pz && HL.piezasText(pz) ? `<div class="hx-chips">${HL.piezasText(pz).split(' · ').map(t => `<span class="hx-chip">${esc(t)}</span>`).join('')}</div>` : ''}
        ${j.nota ? `<div><span class="hx-m">Nota:</span> ${esc(j.nota)}</div>` : ''}
        <div class="hx-m" style="font-size:13px">Creado por ${esc(j.createdByName || '')} · ${esc(fmtT(j.createdAt))} · última novedad ${esc(j.updatedByName || '')} ${esc(HL.ago(j.updatedAt))}</div>
      </div>
      <p class="hx-help">Tocá una etapa para iniciarla (con horas estimadas), terminarla o dejar notas. Amarillo = en curso · rojo = pasó el tiempo estimado · verde = terminada.</p>
      <div class="hx-stages">${cards}</div></div>`;
    jd.el.querySelector('[data-hx-back]').onclick = () => A.jobBack();
    jd.el.querySelector('[data-hx-edit]').onclick = () => A.editJob(j);
    const qb = jd.el.querySelector('[data-hx-quote]'); if (qb) qb.onclick = () => A.openQuote(j.cotId);
    jd.el.querySelectorAll('[data-hx-st]').forEach(b => b.onclick = () => stageDialog(j, b.dataset.hxSt));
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

  root.HT = {
    init(adapter) { A = adapter; injectCss(); },
    stageInfo, icon, stageDialog, jobDetail, renderJobDetail, jobsChanged, closeJobDetail,
    chapasSet, chapasMount, chapasBack, renderChapas, svg,
    get jobDetailId() { return jd && jd.el && jd.el.isConnected ? jd.id : null }
  };
})(this);
