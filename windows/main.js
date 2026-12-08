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

// Guardar PDF con el cuadro "Guardar como" de Windows y abrirlo
ipcMain.handle('save-pdf', async (event, name, b64) => {
  if (!win || !isOurs(event.senderFrame.url)) return null;
  const safe = String(name || 'documento.pdf').replace(/[\\/:*?"<>|]/g, '_').slice(0, 150);
  const r = await dialog.showSaveDialog(win, { title: 'Guardar PDF', defaultPath: path.join(app.getPath('documents'), safe.endsWith('.pdf') ? safe : safe + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, Buffer.from(String(b64), 'base64'));
  shell.openPath(r.filePath);
  return r.filePath;
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
