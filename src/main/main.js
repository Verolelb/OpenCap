const {
  app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, desktopCapturer, screen,
  nativeImage, clipboard, ClipboardItem, dialog, shell, Notification
} = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { autoUpdater } = require('electron-updater');
const { loadSettings, getSettings, setSettings, addRecentColor, DEFAULT_HOTKEYS } = require('./settings');
const i18n = require('../shared/i18n');
const ocr = require('./ocr');
const t = i18n.t;

// Current interface language code (see i18n.LANGS). 'auto' follows the Windows language.
function refreshLang() {
  const s = getSettings();
  const pref = (s && s.language) || 'auto';
  let locale = '';
  try { locale = app.getLocale(); } catch (_) { /* not ready yet */ }
  const lang = pref === 'auto' ? i18n.detect(locale) : pref;
  return i18n.setLang(lang);
}

const ROOT = path.join(__dirname, '..', '..');
const PRELOAD = path.join(__dirname, '..', 'preload', 'preload.js');
const RENDERER = path.join(__dirname, '..', 'renderer', 'index.html');
const ICON = path.join(ROOT, 'assets', 'icon.png');
const TRAY_ICON = path.join(ROOT, 'assets', 'tray-32.png');

let tray = null;
let homeWindow = null;
let editorWindow = null;
let pickerWindow = null;
let measureWindow = null;
let magnifierWindow = null;
let whiteboardWindow = null;
let settingsWindow = null;
let recorderWindow = null;
let recSession = null;
let countdownWindow = null;
let countdownTimer = null;
let recorderTarget = null;
let webcamWindow = null;
let frameWindow = null;
let audioWindow = null;
let audioSession = null;

let overlayWindows = [];
let pendingScreens = null;
let pendingScreensPromise = null;
let overlayShowFallback = null;
let pickerSources = null;
let pendingEditorImage = null;
let editorCurrentPath = null;
let hotkeyConflicts = {};
let magBounds = null;
let magLastGrab = { key: '', time: 0, dataURL: '', size: null, displayId: null };
let toolReturn = null;
let colorPickerActive = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// Packaged builds own the public id. Dev runs use their own id so a dev
// notification shortcut can never hijack the installed app in the taskbar.
const AUMID = app.isPackaged ? 'com.opencap.app' : 'com.opencap.app.dev';
app.setAppUserModelId(AUMID);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function debugLog(...args) {
  if (!process.env.OPENCAP_DEBUG) return;
  try {
    const line = `[${new Date().toISOString()}] ${args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')}\n`;
    fs.appendFileSync(path.join(require('os').tmpdir(), 'opencap-debug.log'), line);
  } catch (_) { /* ignore */ }
}

function dataURLToBuffer(dataURL) {
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataURL || '');
  if (!m) return null;
  return { mime: m[1], buffer: Buffer.from(m[2], 'base64') };
}

async function copyImageToClipboard(dataURL) {
  const img = nativeImage.createFromDataURL(dataURL);
  if (img.isEmpty()) throw new Error('Image vide');
  const png = img.toPNG();
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
}

async function clipboardHasImage() {
  const items = await clipboard.read();
  return items.some((item) => item.types.includes('image/png'));
}

function stamp() {
  const d = new Date();
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

function applyTaskbarIdentity(win) {
  try {
    const devIcon = path.join(ROOT, 'assets', 'icon.ico');
    const relaunch = app.isPackaged
      ? `"${process.execPath}"`
      : `"${process.execPath}" "${app.getAppPath()}"`;
    win.setAppDetails({
      appId: AUMID,
      relaunchCommand: relaunch,
      relaunchDisplayName: 'OpenCap',
      appIconPath: app.isPackaged ? process.execPath : devIcon,
      appIconIndex: 0
    });
  } catch (err) {
    debugLog('setAppDetails failed', String(err));
  }
}

// Remove Start Menu shortcuts left by the dev Electron binary that carry our AppUserModelID.
// Windows uses them to resolve the taskbar icon and name, so a stale one shows the Electron icon.
function cleanupStaleShortcuts() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try {
    const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    if (!fs.existsSync(dir)) return;
    let removed = false;
    for (const name of fs.readdirSync(dir)) {
      if (!name.toLowerCase().endsWith('.lnk')) continue;
      const file = path.join(dir, name);
      let buf;
      try {
        buf = fs.readFileSync(file);
      } catch (_) { continue; }
      const text = (buf.toString('utf16le') + '|' + buf.toString('latin1')).toLowerCase();
      const hasOurId = /com\.opencap\.app(?!\.dev)/.test(text);
      const pointsToDevElectron = text.includes('electron.exe') || text.includes('node_modules');
      const isOurExe = text.includes(process.execPath.toLowerCase());
      if (hasOurId && pointsToDevElectron && !isOurExe) {
        try {
          fs.unlinkSync(file);
          removed = true;
          debugLog('removed stale shortcut', name);
        } catch (_) { /* ignore */ }
      }
    }
    if (removed) {
      // Refresh the Windows icon / shortcut cache so the taskbar updates now.
      try {
        const { spawn } = require('child_process');
        const child = spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'ie4uinit.exe'), ['-show'], { detached: true, windowsHide: true, stdio: 'ignore' });
        child.unref();
      } catch (_) { /* ignore */ }
    }
  } catch (err) {
    debugLog('shortcut cleanup failed', String(err));
  }
}

function attachDebug(win, label) {
  if (!process.env.OPENCAP_DEBUG) return;
  win.webContents.on('console-message', (...args) => {
    let d;
    if (args.length >= 2 && typeof args[1] === 'object' && args[1] !== null) {
      d = args[1];
    } else if (args[0] && args[0].level !== undefined) {
      d = args[0];
    } else {
      d = { level: args[1], message: args[2], lineNumber: args[3], sourceId: args[4] };
    }
    debugLog(`[renderer:${label}] ${d.level} ${d.message} (${d.sourceId || ''}:${d.lineNumber || ''})`);
  });
  win.webContents.on('did-fail-load', (_e, code, desc, url) => {
    debugLog(`[fail:${label}] ${code} ${desc} ${url}`);
  });
}

function createWindow(file, options = {}, query = {}) {
  const win = new BrowserWindow({
    show: false,
    backgroundColor: '#0f1117',
    icon: ICON,
    autoHideMenuBar: true,
    ...options,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      ...(options.webPreferences || {})
    }
  });
  win.setMenuBarVisibility(false);
  applyTaskbarIdentity(win);
  attachDebug(win, file);
  win.loadFile(RENDERER, { query: { page: file, ...query } });
  win.once('ready-to-show', () => {
    if (!win.__manualShow) win.show();
  });
  win.on('maximize', () => { if (!win.isDestroyed()) win.webContents.send('win:maximized', true); });
  win.on('unmaximize', () => { if (!win.isDestroyed()) win.webContents.send('win:maximized', false); });
  return win;
}

function notify(title, body, onClick) {
  try {
    if (Notification.isSupported()) {
      const n = new Notification({ title, body, icon: ICON, silent: true });
      if (onClick) n.on('click', onClick);
      n.show();
    }
  } catch (_) { /* ignore */ }
}

/* ------------------------------------------------------------------ */
/* Home window                                                         */
/* ------------------------------------------------------------------ */

let hideHintShown = false;

function onWindowHiddenToTray() {
  sendTrayIconToGroup();
  if (hideHintShown || !tray) return;
  hideHintShown = true;
  try {
    if (process.platform === 'win32' && typeof tray.displayBalloon === 'function') {
      tray.displayBalloon({
        icon: ICON,
        iconType: 'info',
        title: t('OpenCap reste ouvert'),
        content: t('Cliquez sur l\'icône OpenCap dans la zone de notification pour rouvrir la fenêtre. Clic droit pour le menu.')
      });
    }
  } catch (err) {
    debugLog('balloon failed', String(err));
  }
}

function hideToTray(win) {
  if (!win || win.isDestroyed()) return;
  win.hide();
  onWindowHiddenToTray();
}

// Closing a main window (X button, Alt+F4, taskbar "Close") keeps OpenCap alive in the tray.
function keepInTrayOnClose(win) {
  win.on('close', (e) => {
    if (app.isQuitting) return;
    e.preventDefault();
    hideToTray(win);
  });
}

function showHome() {
  if (!homeWindow || homeWindow.isDestroyed()) {
    homeWindow = createWindow('home', {
      width: 1000,
      height: 770,
      minWidth: 880,
      minHeight: 660,
      frame: false,
      title: 'OpenCap'
    });
    homeWindow.__manualShow = true;
    keepInTrayOnClose(homeWindow);
    homeWindow.once('ready-to-show', async () => {
      homeWindow.show();
      homeWindow.focus();
      sendState();
      sendUpdateState();
      checkUpdatesAtOpen(false);
    });
    homeWindow.on('closed', () => { homeWindow = null; });
  } else {
    homeWindow.show();
    homeWindow.focus();
    sendState();
    sendUpdateState();
    checkUpdatesAtOpen(false);
  }
}

function sendState() {
  const targets = [homeWindow, settingsWindow];
  for (const w of targets) {
    if (w && !w.isDestroyed()) {
      w.webContents.send('state:changed', {
        settings: getSettings(),
        conflicts: hotkeyConflicts,
        autoStart: getAutoStart(),
        lang: i18n.getLang()
      });
    }
  }
  rebuildTrayMenu();
}

/* ------------------------------------------------------------------ */
/* Auto start                                                          */
/* ------------------------------------------------------------------ */

function loginItemOptions() {
  const args = app.isPackaged ? ['--hidden'] : [app.getAppPath(), '--hidden'];
  // Do not pass `name`: Electron reads the entry back under its default name (AppUserModelId).
  return { path: process.execPath, args };
}

function getAutoStart() {
  if (process.platform !== 'win32') return false;
  try {
    // Windows keeps one entry per path + args + name, so read it back with the same options.
    return !!app.getLoginItemSettings(loginItemOptions()).openAtLogin;
  } catch (_) {
    return false;
  }
}

function applyAutoStart(enabled) {
  if (process.platform !== 'win32') return;
  try {
    app.setLoginItemSettings({ openAtLogin: enabled, ...loginItemOptions() });
    debugLog('autostart set', enabled, 'now=', getAutoStart());
  } catch (err) {
    debugLog('autostart failed', String(err));
  }
}

/* ------------------------------------------------------------------ */
/* Tray                                                               */
/* ------------------------------------------------------------------ */

function hotkeyLabel(text) {
  return (text || '')
    .replace(/CommandOrControl|CmdOrCtrl/g, 'Ctrl')
    .replace(/PrintScreen/g, 'Impr. écran');
}

function rebuildTrayMenu() {
  if (!tray) return;
  const s = getSettings();
  const hk = s.hotkeys || {};
  const item = (label, key, fn) => ({
    label: t(label),
    accelerator: hk[key] || undefined,
    registerAccelerator: false,
    click: fn
  });
  const menu = Menu.buildFromTemplate([
    { label: t('Ouvrir OpenCap'), click: () => showHome() },
    { type: 'separator' },
    item('Capturer une région', 'region', () => runTool('region')),
    item('Plein écran', 'fullscreen', () => runTool('fullscreen')),
    item('Fenêtre…', 'window', () => runTool('window')),
    item('Région fixe', 'fixed', () => runTool('fixed')),
    item('Main levée', 'freehand', () => runTool('freehand')),
    item('Répéter la dernière capture', 'repeat', () => runTool('repeat')),
    item('Enregistrer une vidéo', 'video', () => runTool('video')),
    item('Vidéo en région fixe', 'videofixed', () => runTool('videofixed')),
    { label: t("Capturer le son de l'écran"), click: () => runTool('audio') },
    { type: 'separator' },
    { label: t('Éditeur d\'images'), click: () => openEditor() },
    item('Pipette de couleur', 'colorpicker', () => runTool('colorpicker')),
    item('Loupe', 'magnifier', () => toggleMagnifier()),
    item('Règle / repères', 'ruler', () => runTool('ruler')),
    item('Tableau blanc', 'whiteboard', () => runTool('whiteboard')),
    { type: 'separator' },
    { label: t('Paramètres…'), click: () => openSettings() },
    {
      label: t('Démarrer avec Windows'),
      type: 'checkbox',
      checked: getAutoStart(),
      click: (mi) => {
        applyAutoStart(mi.checked);
        setSettings({ autoStart: mi.checked });
        sendState();
      }
    },
    { label: t('Dossier des captures'), click: () => shell.openPath(getSettings().saveDir) },
    { type: 'separator' },
    { label: t('Quitter'), click: () => { app.isQuitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  tray = new Tray(TRAY_ICON);
  tray.setToolTip(t('OpenCap — capture d\'écran'));
  tray.on('click', () => showHome());
  tray.on('double-click', () => runTool('region'));
  rebuildTrayMenu();
  // The user wants the OpenCap icon inside the Windows 11 app icons group (the
  // panel opened by the chevron in the bottom-right corner). IsPromoted = 0 puts
  // the icon in that group (HKCU\Control Panel\NotifyIconSettings).
  for (const delay of [1200, 4000, 10000]) setTimeout(sendTrayIconToGroup, delay);
}

function sendTrayIconToGroup() {
  if (process.platform !== 'win32') return;
  try {
    const targets = [process.execPath];
    if (process.env.PORTABLE_EXECUTABLE_FILE) targets.push(process.env.PORTABLE_EXECUTABLE_FILE);
    const quoted = targets.map((p) => `'${String(p).replace(/'/g, "''")}'`).join(',');
    const script = [
      `$targets = @(${quoted}) | ForEach-Object { $_.ToLower() }`,
      "Get-ChildItem 'HKCU:\\Control Panel\\NotifyIconSettings' -ErrorAction SilentlyContinue | ForEach-Object {",
      "  $v = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue",
      "  if ($v.ExecutablePath -and ($targets -contains $v.ExecutablePath.ToLower())) {",
      "    Set-ItemProperty -Path $_.PSPath -Name IsPromoted -Value 0 -Type DWord -ErrorAction SilentlyContinue",
      "  }",
      "}"
    ].join('; ');
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script], { windowsHide: true }, (err) => {
      if (err) debugLog('tray group failed', String(err.message || err));
      else debugLog('tray group done');
    });
  } catch (err) {
    debugLog('tray group error', String(err));
  }
}

/* ------------------------------------------------------------------ */
/* Auto update                                                         */
/* ------------------------------------------------------------------ */

const UPDATE_CHECK_INTERVAL = 6 * 60 * 60 * 1000;
const UPDATE_OPEN_MIN_GAP = 30 * 60 * 1000;
let updateState = { status: 'idle', version: null, percent: 0, portable: false };
let lastUpdateCheckAt = 0;
let updateCheckQuiet = false;
let upToDateResetTimer = null;

function sendUpdateState() {
  for (const w of [homeWindow, settingsWindow]) {
    if (w && !w.isDestroyed()) w.webContents.send('update:state', updateState);
  }
}

function setUpdateState(patch) {
  const next = { ...updateState, ...patch };
  if (next.status === updateState.status && next.version === updateState.version && next.percent === updateState.percent) return;
  updateState = next;
  debugLog('[updater] state', updateState.status, updateState.version || '', updateState.percent || 0);
  sendUpdateState();
}

// Silent check when OpenCap opens: no dialog, no focus change. A newer version
// only shows as a small dismissible banner on the home window.
function checkUpdatesAtOpen(force, quiet) {
  if (!app.isPackaged) return;
  if (!force && Date.now() - lastUpdateCheckAt < UPDATE_OPEN_MIN_GAP) return;
  if (updateState.status === 'downloading' || updateState.status === 'downloaded') return;
  lastUpdateCheckAt = Date.now();
  updateCheckQuiet = !!quiet;
  if (!quiet) setUpdateState({ status: 'checking', version: null, percent: 0 });
  autoUpdater.checkForUpdates().catch((err) => {
    debugLog('[updater] check failed', String(err && err.message ? err.message : err));
    if (!quiet && updateState.status === 'checking') setUpdateState({ status: 'idle' });
  });
}

function restartToUpdate() {
  if (updateState.status === 'downloaded') {
    app.isQuitting = true;
    setImmediate(() => autoUpdater.quitAndInstall());
    return;
  }
  if (updateState.status === 'available' && updateState.portable) {
    shell.openExternal('https://github.com/Verolelb/OpenCap/releases/latest');
    return;
  }
  if (updateState.status === 'available') {
    autoUpdater.downloadUpdate().catch((err) => debugLog('[updater] download failed', String(err && err.message ? err.message : err)));
  }
}

function isPortableRun() {
  return !!(process.env.PORTABLE_EXECUTABLE_DIR || process.env.PORTABLE_EXECUTABLE_FILE);
}

function setupAutoUpdater() {
  if (!app.isPackaged) {
    debugLog('[updater] skipped in dev');
    return;
  }
  const portable = isPortableRun();
  updateState = { status: 'idle', version: null, percent: 0, portable };
  autoUpdater.autoDownload = !portable;
  autoUpdater.autoInstallOnAppQuit = !portable;
  autoUpdater.logger = {
    info: (...a) => debugLog('[updater]', ...a),
    warn: (...a) => debugLog('[updater]', ...a),
    error: (...a) => debugLog('[updater]', ...a),
    debug: () => {}
  };

  autoUpdater.on('update-available', (info) => {
    debugLog('[updater] update available', info && info.version);
    setUpdateState({ status: 'available', version: info && info.version ? info.version : null, percent: 0 });
    if (portable) {
      const n = new Notification({
        title: t('Mise à jour disponible'),
        body: t('OpenCap {v} est disponible. Cliquez ici pour ouvrir la page de téléchargement.', { v: info.version }),
        icon: ICON
      });
      n.on('click', () => shell.openExternal('https://github.com/Verolelb/OpenCap/releases/latest'));
      n.show();
    }
  });

  autoUpdater.on('checking-for-update', () => {
    if (!updateCheckQuiet) setUpdateState({ status: 'checking', version: null, percent: 0 });
  });

  autoUpdater.on('update-not-available', () => {
    debugLog('[updater] up to date');
    if (updateCheckQuiet) return;
    setUpdateState({ status: 'uptodate', version: null, percent: 0 });
    // Show the "up to date" note only once, at startup, then clear it.
    if (upToDateResetTimer) clearTimeout(upToDateResetTimer);
    upToDateResetTimer = setTimeout(() => {
      upToDateResetTimer = null;
      if (updateState.status === 'uptodate') setUpdateState({ status: 'idle' });
    }, 3500);
  });

  autoUpdater.on('download-progress', (p) => {
    const percent = Math.max(0, Math.min(100, Math.round((p && p.percent) || 0)));
    setUpdateState({ status: 'downloading', percent });
  });

  autoUpdater.on('update-downloaded', (info) => {
    debugLog('[updater] downloaded', info && info.version);
    if (portable) return;
    setUpdateState({ status: 'downloaded', version: info && info.version ? info.version : updateState.version, percent: 100 });
  });

  autoUpdater.on('error', (err) => {
    debugLog('[updater] error', String(err && err.message ? err.message : err));
    if (updateState.status === 'checking' || updateState.status === 'available') setUpdateState({ status: 'idle', percent: 0 });
  });

  // First check shortly after opening (shows "up to date" once), then every 6 hours quietly.
  setTimeout(() => checkUpdatesAtOpen(true, false), 1500);
  setInterval(() => checkUpdatesAtOpen(true, true), UPDATE_CHECK_INTERVAL);
}

/* ------------------------------------------------------------------ */
/* Hotkeys                                                             */
/* ------------------------------------------------------------------ */

const TOOL_ACTIONS = {
  region: () => runTool('region'),
  fullscreen: () => runTool('fullscreen'),
  window: () => runTool('window'),
  fixed: () => runTool('fixed'),
  freehand: () => runTool('freehand'),
  repeat: () => runTool('repeat'),
  video: () => runTool('video'),
  videofixed: () => runTool('videofixed'),
  colorpicker: () => runTool('colorpicker'),
  magnifier: () => toggleMagnifier(),
  ruler: () => runTool('ruler'),
  whiteboard: () => runTool('whiteboard'),
  home: () => showHome()
};

function registerHotkeys() {
  globalShortcut.unregisterAll();
  hotkeyConflicts = {};
  const hk = getSettings().hotkeys || {};
  for (const key of Object.keys(TOOL_ACTIONS)) {
    const accel = (hk[key] || '').trim();
    if (!accel) continue;
    let ok = false;
    try {
      ok = globalShortcut.register(accel, TOOL_ACTIONS[key]);
    } catch (_) {
      ok = false;
    }
    if (!ok) hotkeyConflicts[key] = true;
    debugLog('hotkey', key, accel, ok ? 'OK' : 'CONFLICT');
  }
  debugLog('hotkeys registered, conflicts=', hotkeyConflicts);
  sendState();
}

/* ------------------------------------------------------------------ */
/* Screen capture                                                      */
/* ------------------------------------------------------------------ */

async function grabScreens(opts = {}) {
  const raw = !!opts.raw;
  const displays = screen.getAllDisplays();
  let maxW = 0;
  let maxH = 0;
  for (const d of displays) {
    maxW = Math.max(maxW, Math.round(d.size.width * d.scaleFactor));
    maxH = Math.max(maxH, Math.round(d.size.height * d.scaleFactor));
  }
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: maxW, height: maxH },
    fetchWindowIcons: false
  });
  const result = [];
  for (const d of displays) {
    const source =
      sources.find((s) => String(s.display_id) === String(d.id)) ||
      (displayCursorOn(d) ? sources[0] : null) ||
      sources[0];
    if (!source || source.thumbnail.isEmpty()) continue;
    const img = source.thumbnail;
    const size = img.getSize();
    const item = {
      displayId: String(d.id),
      displayBounds: d.bounds,
      displaySize: { width: d.size.width, height: d.size.height },
      scaleFactor: d.scaleFactor,
      width: size.width,
      height: size.height
    };
    if (raw) {
      // Raw pixels avoid the slow PNG encode/decode. On Windows nativeImage gives BGRA; swap to RGBA.
      const bmp = img.toBitmap();
      if (process.platform === 'win32') {
        const u32 = new Uint32Array(bmp.buffer, bmp.byteOffset, bmp.length >>> 2);
        for (let i = 0; i < u32.length; i++) {
          const v = u32[i];
          u32[i] = (v & 0xff00ff00) | ((v & 0xff) << 16) | ((v >>> 16) & 0xff);
        }
      }
      item.bitmap = bmp;
    } else {
      item.dataURL = img.toDataURL();
    }
    result.push(item);
  }
  return result;
}

function displayCursorOn(d) {
  const c = screen.getCursorScreenPoint();
  return (
    c.x >= d.bounds.x && c.x < d.bounds.x + d.bounds.width &&
    c.y >= d.bounds.y && c.y < d.bounds.y + d.bounds.height
  );
}

function displayAtCursor() {
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
}

function closeOverlays() {
  colorPickerActive = false;
  closeCountdown();
  for (const w of overlayWindows) {
    if (w && !w.isDestroyed()) w.destroy();
  }
  overlayWindows = [];
  pendingScreens = null;
  pendingScreensPromise = null;
  if (overlayShowFallback) { clearTimeout(overlayShowFallback); overlayShowFallback = null; }
  if (pickerSources) {
    pickerSources = null;
    if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.close();
  }
}

async function startRegionLike(mode) {
  const s = getSettings();
  // Grab the screens and build the overlay windows at the same time to stay instant.
  const screensPromise = grabScreens({ raw: true });
  pendingScreensPromise = screensPromise;
  screensPromise.then((list) => { pendingScreens = list; }).catch(() => { pendingScreens = []; });
  const extra = (mode === 'fixed' || mode === 'videofixed') ? { fw: s.fixedWidth, fh: s.fixedHeight } : {};
  overlayWindows = [];
  for (const d of screen.getAllDisplays()) {
    const sc = { displayId: String(d.id), displayBounds: d.bounds };
    const bounds = d.bounds;
    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      transparent: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      backgroundColor: '#000000',
      show: false,
      enableLargerThanScreen: true,
      webPreferences: {
        preload: PRELOAD,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        backgroundThrottling: false
      }
    });
    win.setMenuBarVisibility(false);
    attachDebug(win, 'overlay');
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setBounds(bounds);
    win.loadFile(RENDERER, { query: { page: 'overlay', mode, displayId: sc.displayId, ...extra } });
    win.__manualShow = true;
    win.on('closed', () => {
      overlayWindows = overlayWindows.filter((w) => w !== win);
    });
    overlayWindows.push(win);
  }
  screensPromise.then((screens) => {
    if (!screens.length) {
      closeOverlays();
      notify('OpenCap', t('Impossible de capturer l\'écran.'));
    }
  });
  // Safety net: if a renderer never sends overlay:ready, still show the overlays.
  overlayShowFallback = setTimeout(() => {
    overlayShowFallback = null;
    for (const w of overlayWindows) {
      if (w && !w.isDestroyed() && !w.isVisible()) { w.show(); w.focus(); }
    }
  }, 2500);
}

async function startWindowPicker() {
  const displays = screen.getAllDisplays();
  let maxW = 0;
  let maxH = 0;
  for (const d of displays) {
    maxW = Math.max(maxW, Math.round(d.size.width * d.scaleFactor));
    maxH = Math.max(maxH, Math.round(d.size.height * d.scaleFactor));
  }
  const ownIds = new Set(BrowserWindow.getAllWindows().map((w) => w.getMediaSourceId()));
  const sources = await desktopCapturer.getSources({
    types: ['window'],
    thumbnailSize: { width: maxW, height: maxH },
    fetchWindowIcons: true
  });
  const list = [];
  for (const src of sources) {
    if (!src.name || ownIds.has(src.id)) continue;
    if (src.thumbnail.isEmpty()) continue;
    const size = src.thumbnail.getSize();
    if (size.width < 30 || size.height < 30) continue;
    list.push({
      id: src.id,
      name: src.name,
      dataURL: src.thumbnail.toDataURL(),
      icon: src.appIcon && !src.appIcon.isEmpty() ? src.appIcon.resize({ width: 24, height: 24 }).toDataURL() : null
    });
  }
  pickerSources = list;
  const cursorDisplay = displayAtCursor();
  const w = Math.min(1040, cursorDisplay.workAreaSize.width - 80);
  const h = Math.min(680, cursorDisplay.workAreaSize.height - 80);
  pickerWindow = createWindow('windowpicker', {
    width: w,
    height: h,
    frame: false,
    resizable: true,
    minWidth: 640,
    minHeight: 420,
    backgroundColor: '#0f1117',
    title: t('Choisir une fenêtre')
  });
  pickerWindow.__manualShow = true;
  pickerWindow.once('ready-to-show', () => {
    pickerWindow.center();
    pickerWindow.show();
    pickerWindow.focus();
  });
  pickerWindow.on('closed', () => {
    pickerWindow = null;
    pickerSources = null;
  });
}

async function cropFromDataURL(dataURL, rect) {
  const img = nativeImage.createFromDataURL(dataURL);
  const size = img.getSize();
  const r = {
    x: Math.max(0, Math.round(rect.x)),
    y: Math.max(0, Math.round(rect.y)),
    width: Math.max(1, Math.round(rect.width)),
    height: Math.max(1, Math.round(rect.height))
  };
  r.width = Math.min(r.width, size.width - r.x);
  r.height = Math.min(r.height, size.height - r.y);
  const cropped = img.crop(r);
  return cropped.toDataURL();
}

async function runTool(tool) {
  // These open a normal window: keep the home window open underneath.
  if (tool === 'home') return showHome();
  if (tool === 'settings') return openSettings();
  if (tool === 'editor') return openEditor();
  if (tool === 'audio') return toggleAudio();

  if (tool === 'magnifier' || tool === 'ruler' || tool === 'colorpicker') {
    toolReturn = homeWindow && !homeWindow.isDestroyed() && homeWindow.isVisible() ? 'home'
      : editorWindow && !editorWindow.isDestroyed() && editorWindow.isVisible() ? 'editor'
      : settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isVisible() ? 'settings'
      : null;
  }
  const hid = closeHomeForCapture();
  if (hid) await sleep(60);
  const s = getSettings();

  if (tool === 'window') return startWindowPicker();
  if (tool === 'magnifier') return toggleMagnifier();
  if (tool === 'whiteboard') return openWhiteboard();
  if (tool === 'ruler') return openMeasure();

  if (tool === 'repeat') {
    const last = s.recentCapture;
    if (!last) {
      notify('OpenCap', t('Aucune capture précédente. Faites d\'abord une capture.'));
      return showHome();
    }
    if (s.delay > 0) await sleep(s.delay * 1000);
    if (last.mode === 'freehand') return startRegionLike('freehand');
    const screens = await grabScreens();
    const sc = screens.find((x) => x.displayId === String(last.displayId)) || screens[0];
    if (!sc) return;
    if (last.rect) {
      const url = await cropFromDataURL(sc.dataURL, last.rect);
      deliverCapture(url, { mode: 'region' });
    } else {
      deliverCapture(sc.dataURL, { mode: 'fullscreen' });
    }
    return;
  }

  if (s.delay > 0) await sleep(s.delay * 1000);

  if (tool === 'fullscreen') {
    const screens = await grabScreens();
    const current = displayAtCursor();
    const sc = screens.find((x) => x.displayId === String(current.id)) || screens[0];
    if (sc) {
      setSettings({ recentCapture: { mode: 'fullscreen', displayId: sc.displayId } });
      deliverCapture(sc.dataURL, { mode: 'fullscreen' });
    }
    return;
  }

  if (tool === 'video' || tool === 'videofixed') {
    if (recorderWindow && !recorderWindow.isDestroyed()) {
      recorderWindow.show();
      recorderWindow.focus();
      return;
    }
    return startRegionLike(tool);
  }

  if (tool === 'colorpicker') return startColorPicker();
  if (['region', 'freehand', 'fixed'].includes(tool)) return startRegionLike(tool);
}

function closeHomeForCapture() {
  closeCountdown();
  closeWebcamPreview();
  let hid = false;
  if (homeWindow && !homeWindow.isDestroyed() && homeWindow.isVisible()) { homeWindow.hide(); hid = true; }
  if (editorWindow && !editorWindow.isDestroyed() && editorWindow.isVisible()) { editorWindow.hide(); hid = true; }
  if (settingsWindow && !settingsWindow.isDestroyed() && settingsWindow.isVisible()) { settingsWindow.hide(); hid = true; }
  return hid;
}

// Bring back the window the user came from when a standalone tool closes.
function restoreToolReturn() {
  const target = toolReturn;
  toolReturn = null;
  if (target === 'home') showHome();
  else if (target === 'editor' && editorWindow && !editorWindow.isDestroyed()) {
    editorWindow.show();
    editorWindow.focus();
  } else if (target === 'settings' && settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
  }
}

async function startColorPicker() {
  const screens = await grabScreens();
  if (!screens.length) return;
  colorPickerActive = true;
  pendingScreens = screens;
  overlayWindows = [];
  for (const sc of screens) {
    const d = screen.getAllDisplays().find((dd) => String(dd.id) === sc.displayId);
    const bounds = d ? d.bounds : sc.displayBounds;
    const win = new BrowserWindow({
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      frame: false,
      transparent: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      backgroundColor: '#000000',
      show: false,
      enableLargerThanScreen: true,
      webPreferences: {
        preload: PRELOAD,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        backgroundThrottling: false
      }
    });
    win.setMenuBarVisibility(false);
    attachDebug(win, 'dropper');
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setBounds(bounds);
    win.loadFile(RENDERER, { query: { page: 'dropper', displayId: sc.displayId } });
    win.__manualShow = true;
    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        win.setBounds(bounds);
        win.show();
        win.focus();
      }
    });
    win.on('closed', () => {
      overlayWindows = overlayWindows.filter((w) => w !== win);
    });
    overlayWindows.push(win);
  }
}

/* ------------------------------------------------------------------ */
/* Deliver capture to output                                           */
/* ------------------------------------------------------------------ */

function autoSaveCapture(dataURL) {
  const s = getSettings();
  const ext = s.format === 'jpg' ? 'jpg' : 'png';
  let data = dataURL;
  if (ext === 'jpg') {
    const img = nativeImage.createFromDataURL(dataURL);
    data = 'data:image/jpeg;base64,' + img.toJPEG(92).toString('base64');
  }
  const parsed = dataURLToBuffer(data);
  if (!parsed) return null;
  fs.mkdirSync(s.saveDir, { recursive: true });
  let file = path.join(s.saveDir, `Capture_${stamp()}.${ext}`);
  let i = 1;
  while (fs.existsSync(file)) {
    file = path.join(s.saveDir, `Capture_${stamp()}_${i++}.${ext}`);
  }
  fs.writeFileSync(file, parsed.buffer);
  return file;
}

async function deliverCapture(dataURL, meta = {}) {
  if (!dataURL) return;
  const s = getSettings();
  const out = s.output;
  const bringHome = s.afterCaptureWindow === 'show';
  try {
    if (out === 'editor') {
      // Show the main window first so the editor comes on top of it, not behind.
      if (bringHome) showHome();
      openEditor(dataURL);
    } else {
      if (out === 'clipboard') {
        await copyImageToClipboard(dataURL);
        notify('OpenCap', t('Capture copiée dans le presse-papiers.'));
      } else if (out === 'save') {
        const file = autoSaveCapture(dataURL);
        if (file) notify(t('Capture enregistrée'), path.basename(file));
      } else if (out === 'both') {
        const file = autoSaveCapture(dataURL);
        await copyImageToClipboard(dataURL);
        if (file) notify(t('Capture enregistrée et copiée'), path.basename(file));
      }
      // Bring the main window back on screen if the user chose so.
      if (bringHome) showHome();
    }
  } catch (err) {
    debugLog('deliverCapture error', String(err && err.message ? err.message : err));
    notify('OpenCap', t('Capture n\'a pas pu être envoyée.'));
  }
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

function openEditor(dataURL) {
  pendingEditorImage = dataURL || null;
  editorCurrentPath = null;
  if (!editorWindow || editorWindow.isDestroyed()) {
    editorWindow = createWindow('editor', {
      width: 1200,
      height: 800,
      minWidth: 900,
      minHeight: 600,
      frame: false,
      backgroundColor: '#0f1117',
      title: t('OpenCap — Éditeur')
    });
    editorWindow.__manualShow = true;
    keepInTrayOnClose(editorWindow);
    editorWindow.once('ready-to-show', () => {
      editorWindow.show();
      editorWindow.focus();
      if (typeof editorWindow.moveTop === 'function') editorWindow.moveTop();
    });
    editorWindow.on('closed', () => { editorWindow = null; });
  } else {
    editorWindow.show();
    editorWindow.focus();
    if (typeof editorWindow.moveTop === 'function') editorWindow.moveTop();
    if (dataURL) {
      pendingEditorImage = null;
      editorWindow.webContents.send('editor:load', { dataURL });
    }
  }
}

/* ------------------------------------------------------------------ */
/* Video recording                                                     */
/* ------------------------------------------------------------------ */

function abortRecSession() {
  const sess = recSession;
  recSession = null;
  if (!sess) return;
  try { sess.stream.destroy(); } catch (_) { /* ignore */ }
  try { fs.unlinkSync(sess.file); } catch (_) { /* ignore */ }
}

function closeCountdown() {
  if (countdownTimer) {
    clearTimeout(countdownTimer);
    countdownTimer = null;
  }
  if (countdownWindow && !countdownWindow.isDestroyed()) {
    const w = countdownWindow;
    countdownWindow = null;
    w.destroy();
  }
  countdownWindow = null;
}

// Show a 3-2-1 countdown over the selected area, then call onDone.
function startVideoCountdown(displayId, rect, onDone) {
  const d = screen.getAllDisplays().find((dd) => String(dd.id) === String(displayId)) || displayAtCursor();
  const k = d.scaleFactor || 1;
  const db = d.bounds;
  const r = {
    x: Math.max(0, Math.round((rect && rect.x) || 0)),
    y: Math.max(0, Math.round((rect && rect.y) || 0)),
    width: Math.max(2, Math.round((rect && rect.width) || 0)),
    height: Math.max(2, Math.round((rect && rect.height) || 0))
  };
  let x = Math.round(db.x + r.x / k);
  let y = Math.round(db.y + r.y / k);
  let w = Math.round(r.width / k);
  let h = Math.round(r.height / k);
  const minW = 210;
  const minH = 190;
  if (w < minW) { x -= Math.round((minW - w) / 2); w = minW; }
  if (h < minH) { y -= Math.round((minH - h) / 2); h = minH; }
  x = Math.max(db.x, Math.min(db.x + db.width - w, x));
  y = Math.max(db.y, Math.min(db.y + db.height - h, y));
  closeCountdown();
  countdownWindow = new BrowserWindow({
    x, y, width: w, height: h,
    frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: false,
    alwaysOnTop: true, focusable: false, show: false, enableLargerThanScreen: true,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  countdownWindow.setAlwaysOnTop(true, 'screen-saver');
  try { countdownWindow.setIgnoreMouseEvents(true); } catch (_) { /* ignore */ }
  try { countdownWindow.setContentProtection(true); } catch (_) { /* ignore */ }
  attachDebug(countdownWindow, 'countdown');
  countdownWindow.loadFile(RENDERER, { query: { page: 'countdown' } });
  countdownWindow.once('ready-to-show', () => {
    if (countdownWindow && !countdownWindow.isDestroyed()) countdownWindow.showInactive();
  });
  setTimeout(() => {
    if (countdownWindow && !countdownWindow.isDestroyed() && !countdownWindow.isVisible()) countdownWindow.showInactive();
  }, 600);
  countdownWindow.on('closed', () => { countdownWindow = null; });
  countdownTimer = setTimeout(() => {
    countdownTimer = null;
    closeCountdown();
    if (typeof onDone === 'function') onDone();
    else startVideoRecording(displayId, rect);
  }, 3000);
}

function closeWebcamPreview() {
  const w = webcamWindow;
  webcamWindow = null;
  if (w && !w.isDestroyed()) {
    saveWebcamPos(w);
    w.destroy();
  }
}

function webcamRegionDip() {
  if (!recorderTarget) return null;
  const d = screen.getAllDisplays().find((dd) => String(dd.id) === String(recorderTarget.displayId)) || displayAtCursor();
  const k = d.scaleFactor || 1;
  const r = recorderTarget.rect;
  return {
    x: d.bounds.x + r.x / k,
    y: d.bounds.y + r.y / k,
    w: r.width / k,
    h: r.height / k,
    display: d
  };
}

function saveWebcamPos(win) {
  const w = win || webcamWindow;
  if (!w || w.isDestroyed()) return;
  const reg = webcamRegionDip();
  if (!reg || reg.w < 2 || reg.h < 2) return;
  const b = w.getBounds();
  setSettings({
    webcamPos: {
      x: Math.max(0, Math.min(1, (b.x - reg.x) / reg.w)),
      y: Math.max(0, Math.min(1, (b.y - reg.y) / reg.h)),
      w: Math.max(0.05, Math.min(1, b.width / reg.w))
    }
  });
}

// Free-floating webcam preview: the user drags it anywhere before recording.
function openWebcamPreview() {
  if (webcamWindow && !webcamWindow.isDestroyed()) return true;
  const reg = webcamRegionDip();
  if (!reg) return false;
  let w = Math.round(Math.min(240, Math.max(120, reg.w * 0.22)));
  let x = reg.x + reg.w * 0.025;
  let y = reg.y + reg.h - w * 0.75 - reg.h * 0.025;
  const saved = getSettings().webcamPos;
  if (saved && typeof saved.x === 'number' && typeof saved.y === 'number' && typeof saved.w === 'number' && saved.w > 0) {
    w = Math.round(Math.max(60, Math.min(reg.w, saved.w * reg.w)));
    x = reg.x + saved.x * reg.w;
    y = reg.y + saved.y * reg.h;
  }
  const h = Math.round(w * 0.75);
  x = Math.max(reg.x, Math.min(reg.x + reg.w - w, x));
  y = Math.max(reg.y, Math.min(reg.y + reg.h - h, y));
  const win = new BrowserWindow({
    x: Math.round(x), y: Math.round(y), width: w, height: h,
    frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: true, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: false,
    alwaysOnTop: true, focusable: false, show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  webcamWindow = win;
  win.setMenuBarVisibility(false);
  win.setAlwaysOnTop(true, 'screen-saver');
  // The preview stays on screen during recording. Exclude it from the screen
  // capture so it is not recorded a second time: the webcam is added to the
  // video by the recorder itself, at this window's position and size.
  try { win.setContentProtection(true); } catch (_) { /* ignore */ }
  attachDebug(win, 'webcam');
  const camDev = getSettings().webcamDevice || '';
  win.loadFile(RENDERER, { query: { page: 'webcam', camId: camDev } });
  win.once('ready-to-show', () => {
    if (webcamWindow === win && !win.isDestroyed()) win.showInactive();
  });
  let posTimer = null;
  const queueSave = () => {
    if (posTimer) clearTimeout(posTimer);
    posTimer = setTimeout(() => { posTimer = null; saveWebcamPos(win); }, 250);
  };
  win.on('move', queueSave);
  win.on('moved', queueSave);
  win.on('closed', () => {
    if (posTimer) clearTimeout(posTimer);
    if (webcamWindow === win) webcamWindow = null;
  });
  return true;
}

function webcamRectNorm() {
  const w = webcamWindow;
  const reg = webcamRegionDip();
  if (!w || w.isDestroyed() || !reg || reg.w < 2 || reg.h < 2) return null;
  const b = w.getBounds();
  return {
    x: Math.max(0, Math.min(1, (b.x - reg.x) / reg.w)),
    y: Math.max(0, Math.min(1, (b.y - reg.y) / reg.h)),
    w: Math.max(0.05, Math.min(1, b.width / reg.w)),
    h: Math.max(0.05, Math.min(1, b.height / reg.h))
  };
}

/* Area frame: marks the recorded zone before and during recording.
   Click-through and excluded from capture so it never appears in the video. */
function closeFrame() {
  const w = frameWindow;
  frameWindow = null;
  if (w && !w.isDestroyed()) w.destroy();
}

function frameState(state) {
  const w = frameWindow;
  if (w && !w.isDestroyed()) {
    try { w.webContents.send('frame:state', state); } catch (_) { /* ignore */ }
  }
}

function openFrame() {
  closeFrame();
  const reg = webcamRegionDip();
  if (!reg) return;
  const pad = 6;
  const win = new BrowserWindow({
    x: Math.round(reg.x - pad), y: Math.round(reg.y - pad),
    width: Math.round(reg.w + pad * 2), height: Math.round(reg.h + pad * 2),
    frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: false, minimizable: false, maximizable: false,
    fullscreenable: false, skipTaskbar: true, focusable: false, hasShadow: false,
    alwaysOnTop: true, show: false, enableLargerThanScreen: true,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  frameWindow = win;
  win.setMenuBarVisibility(false);
  win.setAlwaysOnTop(true, 'screen-saver');
  try { win.setIgnoreMouseEvents(true); } catch (_) { /* ignore */ }
  try { win.setContentProtection(true); } catch (_) { /* ignore */ }
  attachDebug(win, 'frame');
  const pw = Math.round(recorderTarget.rect.width);
  const ph = Math.round(recorderTarget.rect.height);
  win.loadFile(RENDERER, { query: { page: 'frame', pad, w: pw, h: ph } });
  win.once('ready-to-show', () => {
    if (frameWindow === win && !win.isDestroyed()) win.showInactive();
  });
  win.on('closed', () => { if (frameWindow === win) frameWindow = null; });
}

function startVideoRecording(displayId, rect) {
  const d = screen.getAllDisplays().find((dd) => String(dd.id) === String(displayId)) || displayAtCursor();
  const wa = d.workArea;
  const barW = 518;
  const barH = 56;
  const x = Math.round(wa.x + (wa.width - barW) / 2);
  const y = Math.round(wa.y + 16);
  const r = {
    x: Math.max(0, Math.round((rect && rect.x) || 0)),
    y: Math.max(0, Math.round((rect && rect.y) || 0)),
    width: Math.max(2, Math.round((rect && rect.width) || 0)),
    height: Math.max(2, Math.round((rect && rect.height) || 0))
  };
  closeWebcamPreview();
  if (recorderWindow && !recorderWindow.isDestroyed()) {
    recorderWindow.close();
    recorderWindow = null;
  }
  recorderTarget = { displayId: String(d.id), rect: r };
  recorderWindow = new BrowserWindow({
    x, y, width: barW, height: barH,
    frame: false, resizable: false, movable: true, minimizable: false,
    maximizable: false, fullscreenable: false, alwaysOnTop: true,
    skipTaskbar: false, show: false, backgroundColor: '#121624',
    title: t('Enregistrement vidéo'),
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  recorderWindow.setMenuBarVisibility(false);
  recorderWindow.setAlwaysOnTop(true, 'screen-saver');
  try { recorderWindow.setContentProtection(true); } catch (_) { /* ignore */ }
  applyTaskbarIdentity(recorderWindow);
  attachDebug(recorderWindow, 'recorder');
  recorderWindow.__manualShow = true;
  const fmt = getSettings().videoFormat === 'webm' ? 'webm' : 'mp4';
  const srec = getSettings();
  const cam = srec.webcamOverlay ? '1' : '0';
  const mic = srec.audioMic !== false ? '1' : '0';
  const sys = srec.audioSound !== false ? '1' : '0';
  const camId = srec.webcamDevice || '';
  const micId = srec.micDevice || '';
  recorderWindow.loadFile(RENDERER, { query: { page: 'recorder', displayId: String(d.id), x: r.x, y: r.y, w: r.width, h: r.height, fmt, cam, mic, sys, camId, micId } });
  recorderWindow.once('ready-to-show', () => {
    if (recorderWindow && !recorderWindow.isDestroyed()) {
      recorderWindow.show();
      recorderWindow.focus();
    }
  });
  recorderWindow.on('closed', () => {
    closeFrame();
    closeWebcamPreview();
    abortRecSession();
    recorderTarget = null;
    recorderWindow = null;
  });
  openFrame();
  if (cam === '1') openWebcamPreview();
}

/* ------------------------------------------------------------------ */
/* Audio capture (computer sound)                                      */
/* ------------------------------------------------------------------ */

function toggleAudio() {
  if (audioWindow && !audioWindow.isDestroyed()) {
    audioWindow.show();
    audioWindow.focus();
    return;
  }
  const wa = displayAtCursor().workArea;
  const w = 560;
  const h = 56;
  audioWindow = new BrowserWindow({
    x: Math.round(wa.x + (wa.width - w) / 2),
    y: Math.round(wa.y + 16),
    width: w,
    height: h,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    show: false,
    backgroundColor: '#121624',
    title: t('Capture audio'),
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  audioWindow.setMenuBarVisibility(false);
  audioWindow.setAlwaysOnTop(true, 'screen-saver');
  applyTaskbarIdentity(audioWindow);
  attachDebug(audioWindow, 'audio');
  const sa = getSettings();
  const fmt = sa.audioFormat === 'mp3' ? 'mp3' : 'wav';
  const mic = sa.audioBarMic ? '1' : '0';
  const sys = sa.audioBarSound !== false ? '1' : '0';
  const micId = sa.micDevice || '';
  audioWindow.loadFile(RENDERER, { query: { page: 'audio', fmt, mic, sys, micId } });
  audioWindow.once('ready-to-show', () => {
    if (audioWindow && !audioWindow.isDestroyed()) {
      audioWindow.show();
      audioWindow.focus();
    }
  });
  audioWindow.on('closed', () => {
    audioWindow = null;
    abortAudioSession();
  });
}

// 44-byte PCM WAV header (16-bit, little endian).
function wavHeader(sampleRate, channels, dataSize) {
  const h = Buffer.alloc(44);
  const ch = channels === 1 ? 1 : 2;
  const sr = Math.max(8000, Math.round(sampleRate) || 48000);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + dataSize, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(ch, 22);
  h.writeUInt32LE(sr, 24);
  h.writeUInt32LE(sr * ch * 2, 28);
  h.writeUInt16LE(ch * 2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(dataSize, 40);
  return h;
}

function abortAudioSession() {
  const s = audioSession;
  audioSession = null;
  if (!s) return;
  try { fs.closeSync(s.fd); } catch (_) { /* ignore */ }
  try { fs.unlinkSync(s.file); } catch (_) { /* ignore */ }
}

/* ------------------------------------------------------------------ */
/* Magnifier                                                           */
/* ------------------------------------------------------------------ */

function closeMagnifier(restore) {
  if (magnifierWindow && !magnifierWindow.isDestroyed()) magnifierWindow.close();
  magnifierWindow = null;
  if (restore) restoreToolReturn();
  else toolReturn = null;
}

function toggleMagnifier() {
  if (magnifierWindow && !magnifierWindow.isDestroyed()) {
    closeMagnifier();
    return;
  }
  const c = screen.getCursorScreenPoint();
  const d = screen.getDisplayNearestPoint(c);
  magBounds = { width: 260, height: 300 };
  magnifierWindow = new BrowserWindow({
    x: d.bounds.x + 100,
    y: d.bounds.y + 100,
    width: magBounds.width,
    height: magBounds.height,
    frame: false,
    resizable: false,
    movable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#0f1117',
    hasShadow: true,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  magnifierWindow.setAlwaysOnTop(true, 'screen-saver');
  magnifierWindow.setContentProtection(true);
  attachDebug(magnifierWindow, 'magnifier');
  magnifierWindow.loadFile(RENDERER, { query: { page: 'magnifier' } });
  magnifierWindow.once('ready-to-show', () => {
    if (magnifierWindow) {
      magnifierWindow.showInactive();
      if (typeof magnifierWindow.setIgnoreMouseEvents === 'function') {
        magnifierWindow.setIgnoreMouseEvents(false);
      }
    }
  });
  magnifierWindow.on('closed', () => { magnifierWindow = null; });
}

function positionMagnifier() {
  if (!magnifierWindow || magnifierWindow.isDestroyed() || !magBounds) return;
  const c = screen.getCursorScreenPoint();
  // Let the user reach the close button: stay put while the pointer is over the window.
  const b = magnifierWindow.getBounds();
  if (c.x >= b.x && c.x <= b.x + b.width && c.y >= b.y && c.y <= b.y + b.height) return;
  const d = screen.getDisplayNearestPoint(c);
  const wa = d.workArea;
  const gap = 20;
  let x = c.x + gap;
  let y = c.y + gap;
  if (x + magBounds.width > wa.x + wa.width) x = c.x - gap - magBounds.width;
  if (y + magBounds.height > wa.y + wa.height) y = c.y - gap - magBounds.height;
  x = Math.max(wa.x, x);
  y = Math.max(wa.y, y);
  magnifierWindow.setBounds({ x: Math.round(x), y: Math.round(y), width: magBounds.width, height: magBounds.height });
}

/* ------------------------------------------------------------------ */
/* Measure / ruler                                                     */
/* ------------------------------------------------------------------ */

function openMeasure() {
  if (measureWindow && !measureWindow.isDestroyed()) {
    measureWindow.close();
    measureWindow = null;
    toolReturn = null;
    return;
  }
  const d = displayAtCursor();
  const bounds = d.bounds;
  measureWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    enableLargerThanScreen: true,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  measureWindow.setAlwaysOnTop(true, 'screen-saver');
  attachDebug(measureWindow, 'measure');
  measureWindow.loadFile(RENDERER, { query: { page: 'measure' } });
  measureWindow.once('ready-to-show', () => {
    if (measureWindow) {
      measureWindow.setBounds(bounds);
      measureWindow.show();
      measureWindow.focus();
    }
  });
  measureWindow.on('closed', () => { measureWindow = null; });
}

/* ------------------------------------------------------------------ */
/* Whiteboard                                                          */
/* ------------------------------------------------------------------ */

function openWhiteboard() {
  if (whiteboardWindow && !whiteboardWindow.isDestroyed()) {
    whiteboardWindow.close();
    whiteboardWindow = null;
    return;
  }
  const d = displayAtCursor();
  const bounds = d.bounds;
  whiteboardWindow = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    enableLargerThanScreen: true,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  whiteboardWindow.setAlwaysOnTop(true, 'screen-saver');
  attachDebug(whiteboardWindow, 'whiteboard');
  whiteboardWindow.loadFile(RENDERER, { query: { page: 'whiteboard' } });
  whiteboardWindow.once('ready-to-show', () => {
    if (whiteboardWindow) {
      whiteboardWindow.setBounds(bounds);
      whiteboardWindow.show();
      whiteboardWindow.focus();
    }
  });
  whiteboardWindow.on('closed', () => { whiteboardWindow = null; });
}

/* ------------------------------------------------------------------ */
/* Settings window                                                     */
/* ------------------------------------------------------------------ */

function openSettings() {
  if (!settingsWindow || settingsWindow.isDestroyed()) {
    settingsWindow = createWindow('settings', {
      width: 720,
      height: 760,
      minWidth: 640,
      minHeight: 560,
      frame: false,
      backgroundColor: '#0f1117',
      title: t('OpenCap — Paramètres')
    });
    settingsWindow.__manualShow = true;
    keepInTrayOnClose(settingsWindow);
    settingsWindow.once('ready-to-show', () => {
      settingsWindow.show();
      settingsWindow.focus();
      sendState();
    });
    settingsWindow.on('closed', () => { settingsWindow = null; });
  } else {
    settingsWindow.show();
    settingsWindow.focus();
    sendState();
  }
}

/* ------------------------------------------------------------------ */
/* IPC                                                                 */
/* ------------------------------------------------------------------ */

function registerIpc() {
  ipcMain.on('link:open', (_e, url) => {
    if (typeof url === 'string' && (/^https:\/\/github\.com\/Verolelb\/OpenCap/.test(url) || url === 'https://ko-fi.com/Y1S32DARR7')) {
      shell.openExternal(url);
    }
  });

  ipcMain.on('lang:get', (e) => {
    e.returnValue = i18n.getLang();
  });

  ipcMain.handle('state:get', () => ({
    settings: getSettings(),
    conflicts: hotkeyConflicts,
    autoStart: getAutoStart(),
    version: app.getVersion(),
    lang: i18n.getLang()
  }));

  ipcMain.handle('state:set', (_e, patch) => {
    const before = getSettings();
    const next = setSettings(patch);
    if (patch.hotkeys) registerHotkeys();
    if (typeof patch.autoStart === 'boolean' && patch.autoStart !== before.autoStart) {
      applyAutoStart(patch.autoStart);
    }
    if (patch.language !== undefined) refreshLang();
    sendState();
    return { settings: next, conflicts: hotkeyConflicts, autoStart: getAutoStart(), lang: i18n.getLang() };
  });

  ipcMain.handle('state:resetHotkeys', () => {
    const next = setSettings({ hotkeys: { ...DEFAULT_HOTKEYS } });
    registerHotkeys();
    sendState();
    return { settings: next, conflicts: hotkeyConflicts, autoStart: getAutoStart(), lang: i18n.getLang() };
  });

  ipcMain.handle('color:add', (_e, color) => {
    addRecentColor(color);
    sendState();
    return getSettings().recentColors;
  });

  ipcMain.handle('color:copy', async (_e, color) => {
    await clipboard.writeText(color);
    addRecentColor(color);
    sendState();
    return true;
  });

  ipcMain.handle('tool:run', (_e, tool) => {
    runTool(tool);
    return true;
  });

  ipcMain.handle('update:get', () => ({
    state: updateState,
    currentVersion: app.getVersion(),
    packaged: app.isPackaged
  }));

  ipcMain.handle('update:restart', () => {
    restartToUpdate();
    return true;
  });

  ipcMain.handle('update:dismiss', (_e, version) => {
    if (typeof version === 'string' && version) setSettings({ dismissedUpdateVersion: version });
    sendState();
    return true;
  });

  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      return { message: t('La mise à jour automatique fonctionne seulement dans la version installée.') };
    }
    try {
      updateCheckQuiet = true;
      const result = await autoUpdater.checkForUpdates();
      const latest = result && result.updateInfo ? result.updateInfo.version : null;
      if (!latest || latest === app.getVersion()) {
        return { message: t('OpenCap {v} est à jour.', { v: app.getVersion() }) };
      }
      if (isPortableRun()) {
        return { message: t('OpenCap {v} est disponible. Ouvrez la page GitHub pour télécharger la nouvelle version portable.', { v: latest }), url: 'https://github.com/Verolelb/OpenCap/releases/latest' };
      }
      return { message: t('OpenCap {v} est disponible. Le téléchargement démarre en arrière-plan.', { v: latest }) };
    } catch (err) {
      return { message: t('Impossible de vérifier les mises à jour pour le moment.') };
    }
  });

  ipcMain.handle('dir:choose', async (_e, current) => {
    const res = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: current || getSettings().saveDir
    });
    if (res.canceled || !res.filePaths[0]) return null;
    return res.filePaths[0];
  });

  ipcMain.handle('dir:open', async (_e, dir) => {
    fs.mkdirSync(dir, { recursive: true });
    return shell.openPath(dir);
  });

  // Window controls
  ipcMain.on('win:minimize', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (w) w.minimize();
  });
  ipcMain.on('win:toggleMax', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (!w || !w.isMaximizable()) return;
    if (w.isMaximized()) w.unmaximize();
    else w.maximize();
  });
  ipcMain.on('win:isMax', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    e.returnValue = !!(w && w.isMaximized());
  });
  ipcMain.on('win:close', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (!w) return;
    const isMeasure = w === measureWindow;
    w.close();
    if (isMeasure) restoreToolReturn();
  });
  ipcMain.on('win:hide', (e) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    hideToTray(w);
  });

  // Capture flow
  ipcMain.handle('capture:screens', async () => {
    if (!pendingScreens && pendingScreensPromise) {
      try { pendingScreens = await pendingScreensPromise; } catch (_) { pendingScreens = []; }
    }
    return pendingScreens || [];
  });

  // The overlay tells the main process when the screenshot is painted, then it is shown.
  ipcMain.on('overlay:ready', (e) => {
    if (overlayShowFallback) { clearTimeout(overlayShowFallback); overlayShowFallback = null; }
    const w = BrowserWindow.fromWebContents(e.sender);
    if (w && !w.isDestroyed() && overlayWindows.includes(w)) {
      w.show();
      w.focus();
    }
  });

  ipcMain.on('capture:complete', (_e, payload) => {
    if (!payload || !payload.dataURL) {
      debugLog('capture complete without data');
      closeOverlays();
      return;
    }
    const meta = payload.meta || {};
    debugLog('capture complete', meta, 'dataLen', payload.dataURL.length);
    if (meta.mode === 'region' || meta.mode === 'fixed') {
      setSettings({ recentCapture: { mode: meta.mode, displayId: meta.displayId, rect: meta.rect } });
    } else if (meta.mode === 'freehand') {
      setSettings({ recentCapture: { mode: 'freehand', displayId: meta.displayId } });
    }
    closeOverlays();
    deliverCapture(payload.dataURL, meta);
  });

  ipcMain.on('capture:cancel', () => {
    const wasPicker = colorPickerActive;
    closeOverlays();
    if (wasPicker) restoreToolReturn();
  });

  ipcMain.on('capture:colorPicked', async (_e, color) => {
    closeOverlays();
    restoreToolReturn();
    if (color) {
      try {
        await clipboard.writeText(color);
      } catch (err) {
        debugLog('color copy failed', String(err));
      }
      addRecentColor(color);
      sendState();
      notify(t('Couleur copiée'), color);
    }
  });

  // Video recording
  ipcMain.on('video:select', (_e, payload) => {
    closeOverlays();
    if (payload && payload.rect) startVideoRecording(payload.displayId, payload.rect);
  });

  // The user pressed the record button on the recorder bar: show the 3-2-1
  // countdown over the area, then tell the recorder to start.
  ipcMain.handle('video:countdown', (_e, payload) => {
    if (!payload || !payload.rect) return false;
    startVideoCountdown(payload.displayId, payload.rect, () => {
      if (recorderWindow && !recorderWindow.isDestroyed()) recorderWindow.webContents.send('recorder:start');
      frameState('recording');
    });
    return true;
  });

  // Optional webcam overlay
  ipcMain.handle('webcam:open', () => openWebcamPreview());
  ipcMain.handle('webcam:close', () => {
    closeWebcamPreview();
    return true;
  });
  ipcMain.handle('webcam:rect', () => webcamRectNorm());
  ipcMain.handle('webcam:movable', (_e, on) => {
    if (webcamWindow && !webcamWindow.isDestroyed()) webcamWindow.setMovable(!!on);
    return true;
  });
  ipcMain.handle('video:frameState', (_e, state) => {
    frameState(state === 'paused' ? 'paused' : state === 'recording' ? 'recording' : 'ready');
    return true;
  });

  ipcMain.handle('video:source', async (_e, displayId) => {
    const d = screen.getAllDisplays().find((dd) => String(dd.id) === String(displayId)) || displayAtCursor();
    const size = {
      width: Math.round(d.size.width * d.scaleFactor),
      height: Math.round(d.size.height * d.scaleFactor)
    };
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 0, height: 0 },
      fetchWindowIcons: false
    });
    const src = sources.find((s) => String(s.display_id) === String(d.id)) || sources[0];
    if (!src) return null;
    return { id: src.id, displayId: String(d.id), size };
  });

  ipcMain.handle('video:begin', (_e, opts) => {
    abortRecSession();
    const s = getSettings();
    const ext = opts && opts.ext === 'mp4' ? 'mp4' : 'webm';
    fs.mkdirSync(s.saveDir, { recursive: true });
    let file = path.join(s.saveDir, `Video_${stamp()}.${ext}`);
    let i = 1;
    while (fs.existsSync(file)) {
      file = path.join(s.saveDir, `Video_${stamp()}_${i++}.${ext}`);
    }
    const stream = fs.createWriteStream(file);
    stream.on('error', (err) => debugLog('video stream error', String(err && err.message ? err.message : err)));
    recSession = { file, stream };
    return { file };
  });

  ipcMain.handle('video:chunk', (_e, chunk) => {
    if (!recSession) return false;
    try {
      recSession.stream.write(Buffer.from(chunk));
    } catch (err) {
      debugLog('video chunk error', String(err && err.message ? err.message : err));
      return false;
    }
    return true;
  });

  ipcMain.handle('video:finish', async () => {
    const sess = recSession;
    recSession = null;
    if (!sess) return { error: 'no session' };
    await new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; resolve(); } };
      try { sess.stream.end(finish); } catch (_) { finish(); }
      setTimeout(finish, 4000);
    });
    const file = sess.file;
    debugLog('video saved', file);
    if (recorderWindow && !recorderWindow.isDestroyed()) recorderWindow.close();
    notify(t('Vidéo enregistrée'), `${path.basename(file)} — ${t('Cliquez pour afficher le fichier.')}`, () => shell.showItemInFolder(file));
    if (getSettings().afterCaptureWindow === 'show') showHome();
    return { file };
  });

  ipcMain.handle('video:cancel', () => {
    closeCountdown();
    abortRecSession();
    if (recorderWindow && !recorderWindow.isDestroyed()) recorderWindow.close();
    return true;
  });

  // Audio capture (computer sound): the renderer sends the sound piece by piece
  // and the main process writes it straight to the file.
  ipcMain.handle('audio:begin', (_e, opts) => {
    abortAudioSession();
    const s = getSettings();
    const ext = opts && opts.ext === 'mp3' ? 'mp3' : 'wav';
    fs.mkdirSync(s.saveDir, { recursive: true });
    let file = path.join(s.saveDir, `Audio_${stamp()}.${ext}`);
    let i = 1;
    while (fs.existsSync(file)) {
      file = path.join(s.saveDir, `Audio_${stamp()}_${i++}.${ext}`);
    }
    try {
      const fd = fs.openSync(file, 'w');
      const session = {
        file,
        fd,
        ext,
        sampleRate: (opts && opts.sampleRate) || 48000,
        channels: 2,
        dataSize: 0,
        pos: 0
      };
      if (ext === 'wav') {
        fs.writeSync(fd, wavHeader(session.sampleRate, session.channels, 0), 0, 44, 0);
        session.pos = 44;
      }
      audioSession = session;
      return { file };
    } catch (err) {
      debugLog('audio begin error', String(err && err.message ? err.message : err));
      return { error: String(err && err.message ? err.message : err) };
    }
  });

  ipcMain.handle('audio:chunk', (_e, chunk) => {
    const s = audioSession;
    if (!s) return false;
    try {
      const buf = Buffer.from(chunk);
      if (!buf.length) return true;
      fs.writeSync(s.fd, buf, 0, buf.length, s.pos);
      s.pos += buf.length;
      s.dataSize += buf.length;
      return true;
    } catch (err) {
      debugLog('audio chunk error', String(err && err.message ? err.message : err));
      return false;
    }
  });

  ipcMain.handle('audio:finish', async () => {
    const s = audioSession;
    audioSession = null;
    if (!s) return { error: 'no session' };
    try {
      if (s.ext === 'wav') fs.writeSync(s.fd, wavHeader(s.sampleRate, s.channels, s.dataSize), 0, 44, 0);
      fs.closeSync(s.fd);
    } catch (err) {
      debugLog('audio finish error', String(err && err.message ? err.message : err));
    }
    const file = s.file;
    debugLog('audio saved', file);
    if (audioWindow && !audioWindow.isDestroyed()) audioWindow.close();
    notify(t('Audio enregistré'), `${path.basename(file)} — ${t('Cliquez pour afficher le fichier.')}`, () => shell.showItemInFolder(file));
    if (getSettings().afterCaptureWindow === 'show') showHome();
    return { file };
  });

  ipcMain.handle('audio:cancel', () => {
    abortAudioSession();
    if (audioWindow && !audioWindow.isDestroyed()) audioWindow.close();
    return true;
  });

  // Window picker
  ipcMain.handle('windows:list', () => pickerSources || []);
  ipcMain.on('window:pick', (_e, id) => {
    const src = (pickerSources || []).find((s) => s.id === id);
    if (pickerWindow && !pickerWindow.isDestroyed()) pickerWindow.close();
    pickerWindow = null;
    pickerSources = null;
    if (src) {
      setSettings({ recentCapture: null });
      deliverCapture(src.dataURL, { mode: 'window' });
    }
  });

  // Editor context menu (right click)
  ipcMain.handle('editor:contextMenu', (e, opts = {}) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win) return;
    const send = (action) => { if (!win.isDestroyed()) win.webContents.send('editor:action', action); };
    const menu = Menu.buildFromTemplate([
      { label: t("Copier l'image"), click: () => send('copy') },
      { label: t('Reconnaître le texte (OCR)'), click: () => send('ocr') },
      { label: t('Enregistrer'), click: () => send('save') },
      { label: t('Enregistrer sous'), click: () => send('saveAs') },
      { type: 'separator' },
      { label: t('Ouvrir…'), click: () => send('open') },
      { type: 'separator' },
      { label: t('Annuler'), enabled: !!opts.canUndo, click: () => send('undo') },
      { label: t('Rétablir'), enabled: !!opts.canRedo, click: () => send('redo') },
      { type: 'separator' },
      { label: t('Ajuster à la fenêtre'), click: () => send('fit') },
      { type: 'separator' },
      { label: t('Fermer toutes les captures'), enabled: (opts.tabCount || 0) > 0, click: () => send('closeAll') }
    ]);
    menu.popup({ window: win });
  });

  // Editor tab context menu (right click on a tab)
  ipcMain.handle('editor:tabMenu', (e, opts = {}) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win) return;
    const send = (action) => { if (!win.isDestroyed()) win.webContents.send('editor:action', action); };
    const menu = Menu.buildFromTemplate([
      { label: t("Fermer l'onglet"), click: () => send(`closeTab:${opts.tabId}`) },
      { label: t('Fermer toutes les captures'), enabled: (opts.tabCount || 0) > 0, click: () => send('closeAll') }
    ]);
    menu.popup({ window: win });
  });

  // Editor
  ipcMain.handle('editor:pending', () => {
    const data = pendingEditorImage;
    pendingEditorImage = null;
    return data;
  });

  ipcMain.handle('editor:save', async (e, { dataURL, saveAs, suggestedName, file: tabFile }) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const s = getSettings();
    // Each tab keeps its own file: never reuse another tab's saved path.
    let file = typeof tabFile === 'string' && tabFile ? tabFile : null;
    if (!file || saveAs) {
      const ext = 'png';
      const defaultPath = path.join(s.saveDir, suggestedName || `Capture_${stamp()}.${ext}`);
      const res = await dialog.showSaveDialog(win, {
        title: t('Enregistrer l\'image'),
        defaultPath,
        filters: [
          { name: t('Image PNG'), extensions: ['png'] },
          { name: t('Image JPEG'), extensions: ['jpg', 'jpeg'] }
        ]
      });
      if (res.canceled || !res.filePath) return { canceled: true };
      file = res.filePath;
    }
    const parsed = dataURLToBuffer(dataURL);
    if (!parsed) return { error: t('Données invalides') };
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, parsed.buffer);
      editorCurrentPath = file;
      return { file };
    } catch (err) {
      return { error: String(err.message || err) };
    }
  });

  ipcMain.handle('editor:copy', async (_e, dataURL) => {
    await copyImageToClipboard(dataURL);
    return true;
  });

  ipcMain.handle('editor:ocr', async (_e, dataURL) => {
    return ocr.recognizeDataURL(dataURL, i18n.getLang());
  });

  ipcMain.handle('editor:copyText', async (_e, text) => {
    await clipboard.writeText(String(text || ''));
    return true;
  });

  ipcMain.handle('editor:openFile', async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const res = await dialog.showOpenDialog(win, {
      title: t('Ouvrir une image'),
      properties: ['openFile'],
      filters: [{ name: t('Images'), extensions: ['png', 'jpg', 'jpeg', 'bmp', 'gif', 'webp'] }]
    });
    if (res.canceled || !res.filePaths[0]) return null;
    const file = res.filePaths[0];
    const ext = path.extname(file).slice(1).toLowerCase();
    const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : ext === 'bmp' ? 'image/bmp' : 'image/png';
    const buf = fs.readFileSync(file);
    editorCurrentPath = file;
    return { dataURL: `data:${mime};base64,${buf.toString('base64')}`, file };
  });

  ipcMain.handle('editor:showInFolder', (_e, file) => {
    if (file) shell.showItemInFolder(file);
  });


  // Magnifier
  ipcMain.handle('magnifier:tick', async () => {
    if (!magnifierWindow || magnifierWindow.isDestroyed()) return null;
    positionMagnifier();
    const cursor = screen.getCursorScreenPoint();
    const d = screen.getDisplayNearestPoint(cursor);
    const now = Date.now();
    const key = String(d.id);
    if (magLastGrab.key !== key || now - magLastGrab.time > 150) {
      try {
        const maxW = Math.round(d.size.width * d.scaleFactor);
        const maxH = Math.round(d.size.height * d.scaleFactor);
        const sources = await desktopCapturer.getSources({
          types: ['screen'],
          thumbnailSize: { width: maxW, height: maxH },
          fetchWindowIcons: false
        });
        const src = sources.find((s) => String(s.display_id) === String(d.id)) || sources[0];
        if (src && !src.thumbnail.isEmpty()) {
          magLastGrab = {
            key,
            time: now,
            dataURL: src.thumbnail.toDataURL(),
            size: src.thumbnail.getSize(),
            displayId: key
          };
        }
      } catch (_) { /* ignore */ }
    }
    return {
      dataURL: magLastGrab.dataURL,
      imgSize: magLastGrab.size,
      cursor: { x: cursor.x - d.bounds.x, y: cursor.y - d.bounds.y },
      displaySize: { width: d.size.width, height: d.size.height },
      displayBounds: d.bounds
    };
  });

  ipcMain.on('magnifier:close', () => closeMagnifier(true));
}

/* App lifecycle                                                       */
/* ------------------------------------------------------------------ */

app.on('second-instance', () => {
  showHome();
});

app.whenReady().then(() => {
  loadSettings();
  refreshLang();
  cleanupStaleShortcuts();
  registerIpc();
  createTray();
  applyAutoStart(getSettings().autoStart);
  registerHotkeys();
  setupAutoUpdater();
  const hidden = process.argv.includes('--hidden');
  if (!hidden && gotLock) showHome();
});

app.on('window-all-closed', (e) => {
  // Stay alive in the notification area.
  e.preventDefault();
});

app.on('before-quit', () => {
  app.isQuitting = true;
  globalShortcut.unregisterAll();
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
