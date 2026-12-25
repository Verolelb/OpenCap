const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULT_HOTKEYS = {
  region: 'CommandOrControl+Alt+A',
  fullscreen: 'CommandOrControl+Alt+F',
  window: 'CommandOrControl+Alt+W',
  fixed: 'CommandOrControl+Alt+X',
  freehand: 'CommandOrControl+Alt+G',
  repeat: 'CommandOrControl+Alt+R',
  video: 'CommandOrControl+Alt+V',
  videofixed: 'CommandOrControl+Alt+Shift+V',
  colorpicker: 'CommandOrControl+Alt+C',
  magnifier: 'CommandOrControl+Alt+M',
  ruler: 'CommandOrControl+Alt+L',
  whiteboard: 'CommandOrControl+Alt+B',
  home: 'CommandOrControl+Alt+H'
};

const DEFAULTS = {
  hotkeys: { ...DEFAULT_HOTKEYS },
  output: 'editor', // editor | clipboard | save | both
  afterCaptureWindow: 'show', // tray | show — home window after a capture
  afterCaptureWindowExplicit: false, // true once the user chose the option
  format: 'png', // png | jpg
  videoFormat: 'mp4', // mp4 | webm
  audioFormat: 'wav', // wav | mp3
  webcamOverlay: false,
  webcamPos: null,
  audioMic: true,
  audioSound: true,
  audioBarMic: false, // audio capture bar: microphone
  audioBarSound: true, // audio capture bar: computer sound
  webcamDevice: '',
  micDevice: '',
  saveDir: '',
  delay: 0,
  fixedWidth: 400,
  fixedHeight: 300,
  autoStart: true,
  language: 'auto', // auto | fr | en | de | es | it | pt | nl | pl | ru | zh | ja
  recentColors: [],
  lastColor: '#6366F1',
  dismissedUpdateVersion: '',
  recentCapture: null
};

let settings = null;
let filePath = null;

function getFilePath() {
  if (!filePath) filePath = path.join(app.getPath('userData'), 'settings.json');
  return filePath;
}

function loadSettings() {
  settings = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const raw = fs.readFileSync(getFilePath(), 'utf8');
    const data = JSON.parse(raw);
    settings = { ...settings, ...data, hotkeys: { ...DEFAULT_HOTKEYS, ...(data.hotkeys || {}) } };
  } catch (_) {
    /* first launch */
  }
  if (!settings.saveDir) settings.saveDir = path.join(app.getPath('pictures'), 'OpenCap');
  // v1.7.0 saved 'tray' as its default; move those values to the new default 'show' unless chosen explicitly.
  if (!settings.afterCaptureWindowExplicit && settings.afterCaptureWindow === 'tray') settings.afterCaptureWindow = 'show';
  return settings;
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(getFilePath()), { recursive: true });
    fs.writeFileSync(getFilePath(), JSON.stringify(settings, null, 2), 'utf8');
  } catch (err) {
    console.error('Save settings failed', err);
  }
}

function getSettings() {
  return settings;
}

function setSettings(patch) {
  if (!patch || typeof patch !== 'object') return settings;
  const next = { ...settings, ...patch };
  if (patch.afterCaptureWindow !== undefined) next.afterCaptureWindowExplicit = true;
  if (patch.hotkeys) next.hotkeys = { ...settings.hotkeys, ...patch.hotkeys };
  settings = next;
  saveSettings();
  return settings;
}

function addRecentColor(color) {
  if (!color) return;
  const list = [color, ...(settings.recentColors || []).filter((c) => c.toLowerCase() !== color.toLowerCase())];
  settings.recentColors = list.slice(0, 16);
  settings.lastColor = color;
  saveSettings();
}

module.exports = { loadSettings, saveSettings, getSettings, setSettings, addRecentColor, DEFAULT_HOTKEYS, DEFAULTS };
