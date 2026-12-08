// Ferrox para Windows: ventana propia que abre la app de cotizaciones y remitos.
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

const HOST = 'agustingullini-bot.github.io';
const START = 'https://agustingullini-bot.github.io/ferrox-app/desktop.html';
let win = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

const isOurs = url => { try { const u = new URL(url); return u.protocol === 'https:' && u.host === HOST; } catch (e) { return false; } };
const openOutside = url => { try { if (/^https?:\/\//.test(url)) shell.openExternal(url); } catch (e) {} };

const OFFLINE = 'data:text/html;charset=utf-8,' + encodeURIComponent(`<!DOCTYPE html><html lang="es"><meta charset="utf-8"><title>Ferrox</title>
<body style="margin:0;height:100vh;display:grid;place-items:center;font:15px 'Segoe UI',sans-serif;background:#f3f3f3;color:#1b1b1b">
<div style="text-align:center;max-width:420px"><h2 style="font-weight:600">Sin conexión</h2>
<p>Ferrox necesita internet para cargar las cotizaciones. Revisá la conexión y probá de nuevo.</p>
<button onclick="location.href='${START}'" style="height:34px;padding:0 18px;border:0;border-radius:5px;background:#8a1d2e;color:#fff;font:inherit;cursor:pointer">Reintentar</button></div></body></html>`);

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 880, minWidth: 820, minHeight: 520,
    title: 'Ferrox', backgroundColor: '#f3f3f3', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadURL(START);

  // Links externos (PDF original en Drive, etc.) se abren en el navegador
  win.webContents.setWindowOpenHandler(({ url }) => { openOutside(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!isOurs(url) && !url.startsWith('data:')) { e.preventDefault(); openOutside(url); } });
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => { if (isMain && code !== -3) win.loadURL(OFFLINE); });

  // Si hay cambios sin guardar, preguntar antes de cerrar
  win.webContents.on('will-prevent-unload', e => {
    const r = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Salir sin guardar', 'Cancelar'], defaultId: 1, cancelId: 1, title: 'Ferrox', message: 'Hay cambios sin guardar.', detail: '¿Querés cerrar igual?' });
    if (r === 0) e.preventDefault();
  });
  win.on('closed', () => { win = null; });
}

// ---- Configuración de esta PC (carpeta de guardado) ----
const SETTINGS = () => path.join(app.getPath('userData'), 'ajustes.json');
const DEFAULTS = { folder: '', ask: false, subfolders: true, openAfter: true };
function readSettings() { try { return Object.assign({}, DEFAULTS, JSON.parse(fs.readFileSync(SETTINGS(), 'utf8'))); } catch (e) { return Object.assign({}, DEFAULTS); } }
function writeSettings(st) { fs.mkdirSync(path.dirname(SETTINGS()), { recursive: true }); fs.writeFileSync(SETTINGS(), JSON.stringify(st, null, 2)); }
const fromApp = event => win && isOurs(event.senderFrame.url);

ipcMain.handle('get-settings', event => fromApp(event) ? readSettings() : null);
ipcMain.handle('set-settings', (event, patch) => {
  if (!fromApp(event) || !patch || typeof patch !== 'object') return null;
  const st = readSettings();
  if (typeof patch.folder === 'string' && (patch.folder === '' || fs.existsSync(patch.folder))) st.folder = patch.folder;
  ['ask', 'subfolders', 'openAfter'].forEach(k => { if (typeof patch[k] === 'boolean') st[k] = patch[k]; });
  writeSettings(st); return st;
});
ipcMain.handle('choose-folder', async event => {
  if (!fromApp(event)) return null;
  const cur = readSettings().folder;
  const r = await dialog.showOpenDialog(win, { title: 'Elegí la carpeta para guardar los PDF', defaultPath: cur || app.getPath('documents'), properties: ['openDirectory', 'createDirectory', 'promptToCreate'] });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
});
ipcMain.handle('open-folder', event => { if (!fromApp(event)) return; const f = readSettings().folder; if (f) shell.openPath(f); });

// Nombre libre en la carpeta: "COT-314_Cliente.pdf", "COT-314_Cliente (2).pdf"...
function freeName(dir, file) {
  const ext = path.extname(file), base = file.slice(0, -ext.length || undefined);
  let p = path.join(dir, file), n = 2;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${n++})${ext}`);
  return p;
}

// Guardar PDF: en la carpeta elegida, o con el cuadro "Guardar como" de Windows
ipcMain.handle('save-pdf', async (event, name, b64) => {
  if (!fromApp(event)) return null;
  let safe = String(name || 'documento.pdf').replace(/[\\/:*?"<>|]/g, '_').slice(0, 150);
  if (!safe.toLowerCase().endsWith('.pdf')) safe += '.pdf';
  const st = readSettings();
  let target = null;
  if (st.folder && !st.ask && fs.existsSync(st.folder)) {
    const dir = st.subfolders ? path.join(st.folder, /^COT-/i.test(safe) ? 'Cotizaciones' : 'Remitos') : st.folder;
    fs.mkdirSync(dir, { recursive: true });
    target = freeName(dir, safe);
  } else {
    const r = await dialog.showSaveDialog(win, { title: 'Guardar PDF', defaultPath: path.join(st.folder && fs.existsSync(st.folder) ? st.folder : app.getPath('documents'), safe), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return null;
    target = r.filePath;
  }
  fs.writeFileSync(target, Buffer.from(String(b64), 'base64'));
  if (st.openAfter) shell.openPath(target);
  return target;
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
