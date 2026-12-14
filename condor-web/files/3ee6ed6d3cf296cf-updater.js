// Cóndor CAD — actualización automática de la app (sin reinstalar el APK).
// Al abrir, mira si hay una versión nueva publicada; baja solo los archivos que cambiaron,
// y la deja lista para la próxima vez que se abra (o al tocar "Actualizar ahora").
// Si la versión nueva necesita un APK nuevo (cambios de Android), avisa con el link en vez de instalarla.
import { WEB_VERSION } from './version.js';

const DEFAULT_URL = 'https://agustingullini-bot.github.io/ferrox-app/condor-web/version.json';
const cap = window.Capacitor;
const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
const U = native ? cap.Plugins.CapacitorUpdater : null;
const H = native ? cap.Plugins.CapacitorHttp : null;
const st = { state: native ? 'iniciando' : 'web', version: WEB_VERSION, next: null, error: '' };
window.CondorUpdate = st;
window.CondorUpdateCheck = o => checkUpdate(o);

// "0.9.1765720000" > "0.9.1765000000"
function cmp(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0 ? 1 : -1; }
  return 0;
}
const mm = v => String(v).split('.').slice(0, 2).join('.');
const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };

function banner(text, btnText, onClick) {
  let b = document.getElementById('updBanner');
  if (!b) {
    b = document.createElement('div'); b.id = 'updBanner';
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:9000;display:flex;gap:10px;align-items:center;background:#141a20;color:#fff;border:1px solid #ff5a1f;border-radius:12px;padding:10px 12px;box-shadow:0 8px 24px #0008;font:14px/1.3 system-ui,sans-serif';
    document.body.appendChild(b);
  }
  b.innerHTML = '';
  const t = document.createElement('span'); t.style.flex = '1'; t.textContent = text; b.appendChild(t);
  if (btnText) { const x = document.createElement('button'); x.textContent = btnText; x.style.cssText = 'border:0;border-radius:9px;background:#ff5a1f;color:#fff;font:600 14px system-ui,sans-serif;padding:9px 12px;min-height:40px'; x.onclick = onClick; b.appendChild(x); }
  const c = document.createElement('button'); c.textContent = '✕'; c.setAttribute('aria-label', 'Cerrar'); c.style.cssText = 'border:0;background:none;color:#aaa;font-size:16px;min-width:32px;min-height:40px'; c.onclick = () => b.remove(); b.appendChild(c);
}

async function cleanup(keep) {
  try {
    const { bundles } = await U.list();
    for (const b of bundles || []) if (!keep.includes(b.id) && b.id !== 'builtin' && b.status !== 'downloading') await U.delete({ id: b.id }).catch(() => {});
  } catch {}
}

export async function checkUpdate({ quiet = true } = {}) {
  if (!native || !U || !H) return st;
  try {
    st.state = 'buscando'; st.error = '';
    const url = lsGet('condor-update-url') || DEFAULT_URL;
    const r = await H.get({ url: url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), responseType: 'json', connectTimeout: 15000, readTimeout: 20000 });
    if (r.status !== 200) throw new Error('sin respuesta (' + r.status + ')');
    const v = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    const cur = await U.current();
    const curV = cur.bundle && cur.bundle.version && cur.bundle.version !== 'builtin' ? cur.bundle.version : WEB_VERSION;
    st.version = curV;
    if (!v || !v.version || cmp(v.version, curV) <= 0) { st.state = 'al día'; return st; }
    // ¿La versión nueva necesita un APK más nuevo que el instalado?
    if (v.minNative && cmp(mm(cur.native), v.minNative) < 0) {
      st.state = 'necesita APK';
      banner('Hay una versión nueva de Cóndor que necesita reinstalar la app.', 'Bajar', () => window.open(v.apkUrl || 'https://github.com/agustingullini-bot/condor-cad/releases/latest', '_system'));
      return st;
    }
    const pend = await U.getNextBundle().catch(() => null);
    if (pend && pend.version === v.version) { st.state = 'lista'; st.next = pend.id; offer(pend.id, v.version); return st; }
    st.state = 'bajando';
    const b = await U.download({ url, version: v.version, manifest: v.manifest });
    await U.next({ id: b.id });
    st.state = 'lista'; st.next = b.id;
    await cleanup([b.id, cur.bundle && cur.bundle.id]);
    offer(b.id, v.version);
  } catch (e) {
    st.state = 'error'; st.error = String(e && e.message || e);
    if (!quiet) banner('No se pudo buscar actualizaciones: ' + st.error);
  }
  return st;
}
function offer(id, ver) {
  banner('Actualización de Cóndor lista. Se aplica sola la próxima vez que abras la app.', 'Actualizar ahora', async () => {
    const busy = document.querySelector('.modal.on, dialog[open]');
    if (busy && !confirm('Se va a recargar la app. ¿Seguimos?')) return;
    try { await U.set({ id }); } catch (e) { banner('No se pudo actualizar: ' + (e.message || e)); }
  });
  st.offered = ver;
}

if (native && U) {
  U.notifyAppReady().catch(() => {}); // confirma que esta versión arrancó bien (si no, vuelve sola a la anterior)
  Promise.all([U.current(), U.getNextBundle().catch(() => null)]).then(([c, n]) => cleanup([c.bundle && c.bundle.id, n && n.id])).catch(() => {});
  setTimeout(() => checkUpdate(), 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.state !== 'bajando' && st.state !== 'lista') checkUpdate(); });
}
