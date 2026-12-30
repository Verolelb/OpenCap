window.PAGES = window.PAGES || {};

window.PAGES.editor = function (root, params) {
  const TOOLS = [
    { id: 'select', icon: 'cursor', title: 'Sélectionner et déplacer' },
    { id: 'pen', icon: 'pen', title: 'Crayon' },
    { id: 'marker', icon: 'marker', title: 'Marqueur (surligneur)' },
    { id: 'line', icon: 'line', title: 'Ligne' },
    { id: 'arrow', icon: 'arrow', title: 'Flèche' },
    { id: 'rect', icon: 'rect', title: 'Rectangle' },
    { id: 'ellipse', icon: 'ellipse', title: 'Ellipse' },
    { id: 'text', icon: 'text', title: 'Texte' },
    { id: 'number', icon: 'number', title: 'Numéro d\'étape' },
    { id: 'mosaic', icon: 'mosaic', title: 'Mosaïque (masquer une zone)' },
    { id: 'blur', icon: 'blur', title: 'Flou (masquer une zone)' },
    { id: 'crop', icon: 'crop', title: 'Recadrer' }
  ];

  const PALETTE = ['#f43f5e', '#f59e0b', '#22c55e', '#22d3ee', '#6366f1', '#f472b6', '#ffffff', '#0f1117'];

  const FONTS = [
    'Segoe UI', 'Arial', 'Calibri', 'Verdana', 'Tahoma', 'Trebuchet MS',
    'Georgia', 'Times New Roman', 'Courier New', 'Consolas', 'Comic Sans MS', 'Impact'
  ];

  root.innerHTML = `
    <div class="app-shell" data-page="editor">
      <header class="titlebar">
        <div class="brand">${icon('logo')} OpenCap <span class="title">${t('— Éditeur')}</span></div>
        <div class="spacer"></div>
        <button class="btn sm ghost" id="ed-open">${icon('open')} ${t('Ouvrir')}</button>
        <button class="btn sm ghost" id="ed-copy">${icon('copy')} ${t('Copier')}</button>
        <button class="btn sm ghost" id="ed-ocr">${icon('ocr')} ${t('Texte (OCR)')}</button>
        <button class="btn sm" id="ed-saveas">${icon('saveAs')} ${t('Enregistrer sous')}</button>
        <button class="btn sm primary" id="ed-save">${icon('save')} ${t('Enregistrer')}</button>
        <div style="width:6px"></div>
        <button class="win-btn" id="btn-min" title="${t('Réduire')}">${icon('minimize')}</button>
        <button class="win-btn" id="btn-max" title="${t('Agrandir')}">${icon('maximize')}</button>
        <button class="win-btn danger" id="btn-close" title="${t('Fermer')}">${icon('close')}</button>
      </header>

      <div class="ed-tabs" id="ed-tabs"></div>

      <div class="ed-toolbar">
        <div class="tb-group">
          <button class="tool-btn" id="ed-undo" title="${t('Annuler (Ctrl+Z)')}">${icon('undo')}</button>
          <button class="tool-btn" id="ed-redo" title="${t('Rétablir (Ctrl+Y)')}">${icon('redo')}</button>
        </div>
        <div class="tb-group" id="ed-tools">
          ${TOOLS.map((tl) => `<button class="tool-btn" data-tool="${tl.id}" title="${t(tl.title)}">${icon(tl.icon)}</button>`).join('')}
        </div>
        <div class="tb-group">
          <button class="tool-btn" data-act="rotL" title="${t('Pivoter 90° à gauche')}">${icon('rotateL')}</button>
          <button class="tool-btn" data-act="rotR" title="${t('Pivoter 90° à droite')}">${icon('rotateR')}</button>
          <button class="tool-btn" data-act="flipH" title="${t('Miroir horizontal')}">${icon('flipH')}</button>
          <button class="tool-btn" data-act="flipV" title="${t('Miroir vertical')}">${icon('flipV')}</button>
          <button class="tool-btn" data-act="gray" title="${t('Niveaux de gris')}">${icon('grayscale')}</button>
          <button class="tool-btn" data-act="invert" title="${t('Inverser les couleurs')}">${icon('invert')}</button>
        </div>
        <div class="tb-spacer"></div>
        <div class="tb-colors" id="ed-palette">
          <div class="color-current-wrap" title="${t('Couleur personnalisée')}">
            <input type="color" id="ed-color-input" value="#f43f5e" />
          </div>
          ${PALETTE.map((c) => `<button class="color-dot" data-color="${c}" style="background:${c}" title="${c}"></button>`).join('')}
        </div>
        <div class="tb-size">
          <span>${t('Épaisseur')}</span>
          <input type="range" id="ed-size" min="1" max="24" value="4" />
          <span id="ed-size-val" style="width:22px; text-align:right">4</span>
        </div>
        <div class="tb-fill" id="ed-fill-group" style="display:none">
          <button class="chip-btn" id="ed-fill-toggle" title="${t("Remplir l'intérieur")}">${t('Rempli')}</button>
          <label class="fill-color-wrap" title="${t('Couleur de remplissage')}">
            <input type="color" id="ed-fill-color" value="#f43f5e" />
          </label>
        </div>
        <div class="tb-text" id="ed-text-group" style="display:none">
          <span>${t('Police')}</span>
          <select class="select tb-font" id="ed-font" title="${t('Police')}">
            ${FONTS.map((f) => `<option value="${f}" style="font-family:'${f}'">${f}</option>`).join('')}
          </select>
          <span>${t('Taille')}</span>
          <input class="num-input tb-font-size" id="ed-font-size" type="number" min="6" max="300" step="1" value="20" title="${t('Taille')}" />
        </div>
      </div>

      <div class="ed-main">
        <div class="ed-stage" id="ed-stage">
          <div class="canvas-wrap" id="canvas-wrap">
            <canvas id="ed-canvas"></canvas>
            <textarea id="ed-text-input" rows="1" spellcheck="false"></textarea>
          </div>
        </div>
        <div class="ed-hint" id="ed-hint"></div>
        <div class="zoom-bar">
          <button id="zoom-out" title="${t('Réduire')}">−</button>
          <div class="zoom-val" id="zoom-val">100 %</div>
          <button id="zoom-in" title="${t('Agrandir')}">+</button>
          <button id="zoom-fit" title="${t('Ajuster à la fenêtre')}">${icon('fit')}</button>
        </div>
        <div class="ed-toast" id="ed-toast"></div>
      </div>

      <div class="ed-ocr-modal" id="ed-ocr-modal">
        <div class="ed-ocr-box">
          <div class="ed-ocr-head">
            <span class="ed-ocr-title">${icon('ocr')} ${t('Texte reconnu')}</span>
            <div class="spacer"></div>
            <button class="win-btn" id="ed-ocr-x" title="${t('Fermer')}">${icon('close')}</button>
          </div>
          <div class="ed-ocr-status" id="ed-ocr-status"></div>
          <textarea id="ed-ocr-text" readonly spellcheck="false"></textarea>
          <div class="ed-ocr-foot">
            <button class="btn sm primary" id="ed-ocr-copy">${icon('copy')} ${t('Copier le texte')}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const $ = (sel) => root.querySelector(sel);
  const canvas = $('#ed-canvas');
  const ctx = canvas.getContext('2d');
  const wrap = $('#canvas-wrap');
  const stage = $('#ed-stage');
  const textInput = $('#ed-text-input');
  const toastEl = $('#ed-toast');

  let base = document.createElement('canvas');
  let baseCtx = base.getContext('2d');
  let objects = [];
  let undoStack = [];
  let redoStack = [];
  let tool = 'pen';
  let color = '#f43f5e';
  let fillEnabled = false;
  let fillColor = '#f43f5e';
  let textFont = FONTS[0];
  let textSize = 20;
  let size = 4;
  let zoom = 1;
  let drawing = null;
  let cropRect = null;
  let numberNext = 1;
  let currentFile = null;
  let pendingText = null;
  let selected = null;
  let dragInfo = null;
  let tempMosaic = document.createElement('canvas');
  // Each capture lives in its own tab. The working state above belongs to the active tab.
  let tabs = [];
  let activeTabId = null;
  let tabSeq = 0;

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  const TOOL_HINTS = {
    select: 'Sélectionner — cliquez sur un élément pour le sélectionner, glissez-le pour le déplacer.',
    pen: 'Crayon — cliquez et glissez pour dessiner.',
    marker: 'Marqueur — surlignez une zone en glissant.',
    line: 'Ligne — glissez pour tracer un trait.',
    arrow: 'Flèche — glissez de la queue vers la pointe.',
    rect: 'Rectangle — glissez pour dessiner un cadre.',
    ellipse: 'Ellipse — glissez pour dessiner un ovale.',
    text: 'Texte — cliquez sur l\'image puis tapez. Entrée valide, Échap annule.',
    number: 'Numéro — cliquez pour poser une pastille numérotée.',
    mosaic: 'Mosaïque — glissez sur la zone à masquer.',
    blur: 'Flou — glissez sur la zone à flouter.',
    crop: 'Recadrer — glissez pour garder seulement la zone choisie.'
  };

  /* ---------------- Selection (each object is its own layer) ---------------- */

  function objectBounds(o) {
    if (o.type === 'pen' || o.type === 'marker') {
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      for (const p of o.points || []) {
        x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y);
        x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y);
      }
      if (!Number.isFinite(x1)) return { x: 0, y: 0, w: 0, h: 0 };
      const pad = o.size / 2;
      return { x: x1 - pad, y: y1 - pad, w: x2 - x1 + pad * 2, h: y2 - y1 + pad * 2 };
    }
    if (o.type === 'line' || o.type === 'arrow') {
      const pad = o.type === 'arrow' ? Math.max(o.size / 2, Math.max(10, o.size * 4 + 4)) : o.size / 2;
      const x1 = Math.min(o.x1, o.x2), x2 = Math.max(o.x1, o.x2);
      const y1 = Math.min(o.y1, o.y2), y2 = Math.max(o.y1, o.y2);
      return { x: x1 - pad, y: y1 - pad, w: x2 - x1 + pad * 2, h: y2 - y1 + pad * 2 };
    }
    if (o.type === 'text') {
      const lines = String(o.text).split('\n');
      ctx.save();
      ctx.font = `600 ${o.size}px "${o.font || FONTS[0]}", system-ui, sans-serif`;
      let w = 1;
      for (const ln of lines) w = Math.max(w, ctx.measureText(ln).width);
      ctx.restore();
      return { x: o.x, y: o.y, w, h: lines.length * o.size * 1.28 };
    }
    if (o.type === 'number') {
      const r = Math.max(12, o.size * 2 + 8);
      return { x: o.x - r, y: o.y - r, w: r * 2, h: r * 2 };
    }
    const x = Math.min(o.x, o.x + o.w);
    const y = Math.min(o.y, o.y + o.h);
    return { x, y, w: Math.abs(o.w), h: Math.abs(o.h) };
  }

  function distToSegment(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  function hitTest(p) {
    const tol = 8 / Math.max(zoom, 0.05);
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      if (o.type === 'pen' || o.type === 'marker') {
        const lim = Math.max(tol, o.size / 2 + 2);
        const pts = o.points || [];
        if (pts.length === 1) {
          if (Math.hypot(p.x - pts[0].x, p.y - pts[0].y) <= lim) return o;
          continue;
        }
        for (let k = 1; k < pts.length; k++) {
          if (distToSegment(p, pts[k - 1], pts[k]) <= lim) return o;
        }
      } else if (o.type === 'line' || o.type === 'arrow') {
        const b = objectBounds(o);
        const pad = 2;
        if (p.x >= b.x - tol - pad && p.x <= b.x + b.w + tol + pad && p.y >= b.y - tol - pad && p.y <= b.y + b.h + tol + pad) {
          if (distToSegment(p, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }) <= Math.max(tol, o.size / 2 + 3)) return o;
        }
      } else if (o.type === 'ellipse') {
        const b = objectBounds(o);
        const rx = b.w / 2, ry = b.h / 2;
        if (rx < 0.5 || ry < 0.5) continue;
        const cx = b.x + rx, cy = b.y + ry;
        const fx = (p.x - cx) / (rx + (o.fill ? 0 : tol));
        const fy = (p.y - cy) / (ry + (o.fill ? 0 : tol));
        if (fx * fx + fy * fy <= 1) return o;
      } else {
        const b = objectBounds(o);
        const pad = o.type === 'rect' && o.fill ? 0 : tol;
        if (p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad) return o;
      }
    }
    return null;
  }

  function moveObject(o, orig, dx, dy) {
    if (o.type === 'pen' || o.type === 'marker') {
      o.points = orig.points.map((q) => ({ x: q.x + dx, y: q.y + dy }));
    } else if (o.type === 'line' || o.type === 'arrow') {
      o.x1 = orig.x1 + dx; o.y1 = orig.y1 + dy;
      o.x2 = orig.x2 + dx; o.y2 = orig.y2 + dy;
    } else {
      o.x = orig.x + dx; o.y = orig.y + dy;
    }
  }

  function clearSelection() {
    selected = null;
    dragInfo = null;
  }

  /* ---------------- Rendering ---------------- */

  function drawObject(c, o, forFlatten) {
    c.save();
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (o.type === 'pen' || o.type === 'marker') {
      if (!o.points.length) { c.restore(); return; }
      c.globalAlpha = o.type === 'marker' ? 0.38 : 1;
      c.strokeStyle = o.color;
      c.fillStyle = o.color;
      c.lineWidth = o.size;
      if (o.points.length === 1) {
        c.beginPath();
        c.arc(o.points[0].x, o.points[0].y, o.size / 2, 0, Math.PI * 2);
        c.fill();
      } else {
        c.beginPath();
        c.moveTo(o.points[0].x, o.points[0].y);
        for (let i = 1; i < o.points.length; i++) c.lineTo(o.points[i].x, o.points[i].y);
        c.stroke();
      }
    } else if (o.type === 'line') {
      c.strokeStyle = o.color;
      c.lineWidth = o.size;
      c.beginPath();
      c.moveTo(o.x1, o.y1);
      c.lineTo(o.x2, o.y2);
      c.stroke();
    } else if (o.type === 'arrow') {
      c.strokeStyle = o.color;
      c.fillStyle = o.color;
      c.lineWidth = o.size;
      const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
      const head = Math.max(10, o.size * 4 + 4);
      c.beginPath();
      c.moveTo(o.x1, o.y1);
      c.lineTo(o.x2, o.y2);
      c.stroke();
      c.beginPath();
      c.moveTo(o.x2, o.y2);
      c.lineTo(o.x2 - head * Math.cos(ang - Math.PI / 7), o.y2 - head * Math.sin(ang - Math.PI / 7));
      c.lineTo(o.x2 - head * Math.cos(ang + Math.PI / 7), o.y2 - head * Math.sin(ang + Math.PI / 7));
      c.closePath();
      c.fill();
    } else if (o.type === 'rect') {
      if (o.fill) {
        c.fillStyle = o.fillColor || o.color;
        c.fillRect(o.x, o.y, o.w, o.h);
      }
      c.strokeStyle = o.color;
      c.lineWidth = o.size;
      c.strokeRect(o.x, o.y, o.w, o.h);
    } else if (o.type === 'ellipse') {
      const rx = Math.abs(o.w) / 2;
      const ry = Math.abs(o.h) / 2;
      if (rx < 0.5 || ry < 0.5) { c.restore(); return; }
      c.beginPath();
      c.ellipse(o.x + o.w / 2, o.y + o.h / 2, rx, ry, 0, 0, Math.PI * 2);
      if (o.fill) {
        c.fillStyle = o.fillColor || o.color;
        c.fill();
      }
      c.strokeStyle = o.color;
      c.lineWidth = o.size;
      c.stroke();
    } else if (o.type === 'text') {
      c.fillStyle = o.color;
      c.font = `600 ${o.size}px "${o.font || FONTS[0]}", system-ui, sans-serif`;
      c.textBaseline = 'top';
      const lines = String(o.text).split('\n');
      lines.forEach((ln, i) => c.fillText(ln, o.x, o.y + i * o.size * 1.28));
    } else if (o.type === 'number') {
      const r = Math.max(12, o.size * 2 + 8);
      c.fillStyle = o.color;
      c.beginPath();
      c.arc(o.x, o.y, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = `700 ${Math.round(r * 1.15)}px "Segoe UI", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(o.n), o.x, o.y + 1);
    } else if (o.type === 'mosaic') {
      const w = Math.max(1, Math.round(o.w));
      const h = Math.max(1, Math.round(o.h));
      const block = o.block || 14;
      const sw = Math.max(1, Math.round(w / block));
      const sh = Math.max(1, Math.round(h / block));
      tempMosaic.width = sw;
      tempMosaic.height = sh;
      const tctx = tempMosaic.getContext('2d');
      tctx.imageSmoothingEnabled = true;
      tctx.drawImage(base, o.x, o.y, w, h, 0, 0, sw, sh);
      c.imageSmoothingEnabled = false;
      c.drawImage(tempMosaic, 0, 0, sw, sh, o.x, o.y, w, h);
      c.imageSmoothingEnabled = true;
    } else if (o.type === 'blur') {
      c.beginPath();
      c.rect(o.x, o.y, o.w, o.h);
      c.clip();
      c.filter = `blur(${o.radius || 10}px)`;
      c.drawImage(base, 0, 0);
      c.filter = 'none';
    }
    c.restore();
  }

  function redraw() {
    canvas.width = base.width;
    canvas.height = base.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    for (const o of objects) drawObject(ctx, o);
    if (drawing) drawObject(ctx, drawing);
    if (selected && tool === 'select' && objects.includes(selected)) {
      const b = objectBounds(selected);
      const pad = 4 / Math.max(zoom, 0.05);
      ctx.save();
      ctx.fillStyle = 'rgba(129, 140, 248, 0.12)';
      ctx.fillRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.95)';
      ctx.lineWidth = 1.5 / Math.max(zoom, 0.05);
      ctx.setLineDash([6 / Math.max(zoom, 0.05), 4 / Math.max(zoom, 0.05)]);
      ctx.strokeRect(b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2);
      ctx.restore();
    }
    if (cropRect && tool === 'crop') {
      const r = normRect(cropRect);
      ctx.save();
      ctx.fillStyle = 'rgba(8,10,18,0.55)';
      ctx.fillRect(0, 0, canvas.width, r.y);
      ctx.fillRect(0, r.y + r.h, canvas.width, canvas.height - r.y - r.h);
      ctx.fillRect(0, r.y, r.x, r.h);
      ctx.fillRect(r.x + r.w, r.y, canvas.width - r.x - r.w, r.h);
      ctx.strokeStyle = '#818cf8';
      ctx.lineWidth = 2 / zoom;
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
      ctx.restore();
    }
    applyZoomStyles();
    updateTitle();
  }

  function applyZoomStyles() {
    canvas.style.width = Math.round(base.width * zoom) + 'px';
    canvas.style.height = Math.round(base.height * zoom) + 'px';
    $('#zoom-val').textContent = Math.round(zoom * 100) + ' %';
  }

  function updateTitle() {
    document.title = t('OpenCap — Éditeur ({w} × {h})', { w: base.width, h: base.height });
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    $('#ed-undo').disabled = undoStack.length === 0;
    $('#ed-redo').disabled = redoStack.length === 0;
  }

  function snapshot() {
    return {
      data: base.toDataURL('image/png'),
      objects: JSON.parse(JSON.stringify(objects)),
      numberNext
    };
  }

  function pushUndo() {
    undoStack.push(snapshot());
    if (undoStack.length > 25) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }

  function loadToBase(dataURL) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        base = document.createElement('canvas');
        base.width = Math.max(1, img.naturalWidth);
        base.height = Math.max(1, img.naturalHeight);
        baseCtx = base.getContext('2d');
        baseCtx.drawImage(img, 0, 0);
        resolve();
      };
      img.onerror = reject;
      img.src = dataURL;
    });
  }

  async function restore(snap) {
    await loadToBase(snap.data);
    objects = JSON.parse(JSON.stringify(snap.objects));
    numberNext = snap.numberNext || 1;
    clearSelection();
    redraw();
  }

  async function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    const snap = undoStack.pop();
    await restore(snap);
  }

  async function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    const snap = redoStack.pop();
    await restore(snap);
  }

  function fitZoom() {
    const availW = Math.max(100, stage.clientWidth - 64);
    const availH = Math.max(100, stage.clientHeight - 64);
    zoom = Math.min(1, availW / base.width, availH / base.height);
    zoom = Math.max(0.05, zoom);
  }

  function flatten() {
    const out = document.createElement('canvas');
    out.width = base.width;
    out.height = base.height;
    const octx = out.getContext('2d');
    octx.drawImage(base, 0, 0);
    for (const o of objects) drawObject(octx, o, true);
    return out;
  }

  /* ---------------- Tabs (one tab per capture) ---------------- */

  function escHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function currentTab() {
    return tabs.find((x) => x.id === activeTabId) || null;
  }

  function storeCurrentTab() {
    const tab = currentTab();
    if (!tab) return;
    tab.base = base;
    tab.objects = objects;
    tab.undoStack = undoStack;
    tab.redoStack = redoStack;
    tab.numberNext = numberNext;
    tab.currentFile = currentFile;
    tab.zoom = zoom;
  }

  function renderTabs() {
    const bar = $('#ed-tabs');
    if (!bar) return;
    bar.innerHTML = tabs.map((tab) => `
      <div class="ed-tab${tab.id === activeTabId ? ' active' : ''}" data-tab="${tab.id}" title="${escHtml(tab.name)}">
        <span class="ed-tab-label">${escHtml(tab.name)}</span>
        <button class="ed-tab-close" data-close="${tab.id}" title="${t("Fermer l'onglet")}">${icon('close')}</button>
      </div>`).join('');
    bar.querySelectorAll('.ed-tab').forEach((el) => {
      el.addEventListener('click', (e) => {
        const closeBtn = e.target.closest('.ed-tab-close');
        if (closeBtn) {
          closeTab(Number(closeBtn.dataset.close));
          return;
        }
        activateTab(Number(el.dataset.tab));
      });
      el.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        e.stopPropagation();
        window.opencap.invoke('editor:tabMenu', { tabId: Number(el.dataset.tab), tabCount: tabs.length });
      });
    });
    const activeEl = bar.querySelector('.ed-tab.active');
    if (activeEl && activeEl.scrollIntoView) activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  async function addTab(dataURL, file) {
    if (pendingText) hideTextInput(false);
    storeCurrentTab();
    try {
      await loadToBase(dataURL);
    } catch (_) {
      toast(t('Impossible de charger cette image.'));
      return;
    }
    baseCtx = base.getContext('2d');
    const id = ++tabSeq;
    const name = file ? file.split(/[\\/]/).pop() : t('Capture {n}', { n: id });
    const tab = {
      id, name, base, objects: [], undoStack: [], redoStack: [],
      numberNext: 1, currentFile: file || null, zoom: null
    };
    tabs.push(tab);
    activeTabId = id;
    objects = tab.objects;
    undoStack = tab.undoStack;
    redoStack = tab.redoStack;
    numberNext = 1;
    currentFile = tab.currentFile;
    drawing = null;
    cropRect = null;
    clearSelection();
    hideTextInput(true);
    applyTool(tool);
    fitZoom();
    tab.zoom = zoom;
    redraw();
    renderTabs();
  }

  async function createBlankTab() {
    const blank = document.createElement('canvas');
    blank.width = 1280;
    blank.height = 720;
    const bctx = blank.getContext('2d');
    bctx.fillStyle = '#ffffff';
    bctx.fillRect(0, 0, blank.width, blank.height);
    await addTab(blank.toDataURL('image/png'), null);
  }

  function activateTab(id) {
    if (id === activeTabId) return;
    const next = tabs.find((x) => x.id === id);
    if (!next || !next.base) return;
    if (pendingText) hideTextInput(false);
    storeCurrentTab();
    activeTabId = id;
    base = next.base;
    baseCtx = base.getContext('2d');
    objects = next.objects;
    undoStack = next.undoStack;
    redoStack = next.redoStack;
    numberNext = next.numberNext;
    currentFile = next.currentFile;
    drawing = null;
    cropRect = null;
    clearSelection();
    hideTextInput(true);
    if (next.zoom) zoom = next.zoom; else fitZoom();
    applyTool(tool);
    redraw();
    renderTabs();
  }

  function closeAllTabs() {
    if (pendingText) hideTextInput(true);
    tabs = [];
    activeTabId = null;
    drawing = null;
    cropRect = null;
    clearSelection();
    createBlankTab();
  }

  function closeTab(id) {
    const idx = tabs.findIndex((x) => x.id === id);
    if (idx < 0) return;
    if (id === activeTabId) {
      if (pendingText) hideTextInput(true);
    }
    tabs.splice(idx, 1);
    if (id !== activeTabId) {
      renderTabs();
      return;
    }
    activeTabId = null;
    if (!tabs.length) {
      createBlankTab();
      return;
    }
    const next = tabs[Math.min(idx, tabs.length - 1)];
    activateTab(next.id);
  }

  /* ---------------- Tools ---------------- */

  function normRect(r) {
    const x = Math.max(0, Math.min(r.x, r.x + r.w));
    const y = Math.max(0, Math.min(r.y, r.y + r.h));
    const x2 = Math.min(base.width, Math.max(r.x, r.x + r.w));
    const y2 = Math.min(base.height, Math.max(r.y, r.y + r.h));
    return { x, y, w: x2 - x, h: y2 - y };
  }

  function applyTool(id) {
    tool = id;
    if (id !== 'select') clearSelection();
    root.querySelectorAll('#ed-tools .tool-btn').forEach((b) => b.classList.toggle('active', b.dataset.tool === id));
    canvas.classList.toggle('tool-crop', id === 'crop');
    $('#ed-hint').textContent = t(TOOL_HINTS[id] || '');
    canvas.style.cursor = id === 'text' ? 'text' : id === 'crop' ? 'cell' : id === 'select' ? 'default' : 'crosshair';
    const fillGroup = $('#ed-fill-group');
    if (fillGroup) fillGroup.style.display = (id === 'rect' || id === 'ellipse') ? 'flex' : 'none';
    const textGroup = $('#ed-text-group');
    if (textGroup) textGroup.style.display = id === 'text' ? 'flex' : 'none';
    const sizeGroup = root.querySelector('.tb-size');
    if (sizeGroup) sizeGroup.style.display = (id === 'text' || id === 'select') ? 'none' : 'flex';
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width * base.width,
      y: (e.clientY - rect.top) / rect.height * base.height
    };
  }

  function hideTextInput(cancel) {
    if (!pendingText) return;
    const p = pendingText;
    pendingText = null;
    textInput.style.display = 'none';
    textInput.removeEventListener('blur', onTextBlur);
    if (cancel) return;
    const text = textInput.value.replace(/\s+$/, '');
    if (text.trim()) {
      pushUndo();
      objects.push({ type: 'text', x: p.x, y: p.y, text, color: p.color, size: p.size, font: p.font });
      redraw();
    }
  }

  function onTextBlur() {
    hideTextInput(false);
  }

  function fontCss(font, px) {
    return `600 ${px}px "${font || FONTS[0]}", system-ui, sans-serif`;
  }

  function applyPendingTextStyle() {
    if (!pendingText) return;
    textInput.style.fontFamily = `"${textFont}", system-ui, sans-serif`;
    textInput.style.fontSize = Math.round(pendingText.size * zoom) + 'px';
    textInput.style.height = Math.round(pendingText.size * zoom * 1.5) + 'px';
    autoGrowText();
  }

  function openTextInput(pos) {
    hideTextInput(false);
    pendingText = { x: pos.x, y: pos.y, color, size: textSize, font: textFont };
    textInput.value = '';
    textInput.style.display = 'block';
    textInput.style.left = Math.round(pos.x * zoom) + 'px';
    textInput.style.top = Math.round(pos.y * zoom) + 'px';
    textInput.style.color = color;
    textInput.style.fontFamily = `"${textFont}", system-ui, sans-serif`;
    textInput.style.fontSize = Math.round(textSize * zoom) + 'px';
    textInput.style.fontWeight = '600';
    textInput.style.width = Math.round(120 * zoom) + 'px';
    textInput.style.height = Math.round(textSize * zoom * 1.5) + 'px';
    setTimeout(() => textInput.focus(), 0);
    textInput.addEventListener('blur', onTextBlur);
  }

  function autoGrowText() {
    if (!pendingText) return;
    const lines = textInput.value.split('\n');
    const scale = zoom;
    ctx.save();
    ctx.font = fontCss(pendingText.font, pendingText.size);
    let maxW = 60;
    for (const l of lines) maxW = Math.max(maxW, ctx.measureText(l).width);
    ctx.restore();
    textInput.style.width = Math.round((maxW + 24) * scale + 12) + 'px';
    textInput.style.height = Math.round(lines.length * pendingText.size * 1.28 * scale + 10) + 'px';
  }

  function applyCrop(r) {
    const nr = {
      x: Math.round(Math.max(0, r.x)),
      y: Math.round(Math.max(0, r.y)),
      w: Math.round(Math.min(base.width, r.x + r.w) - Math.max(0, r.x)),
      h: Math.round(Math.min(base.height, r.y + r.h) - Math.max(0, r.y))
    };
    if (nr.w < 4 || nr.h < 4) {
      undoStack.pop();
      updateHistoryButtons();
      return;
    }
    const out = document.createElement('canvas');
    out.width = nr.w;
    out.height = nr.h;
    out.getContext('2d').drawImage(base, nr.x, nr.y, nr.w, nr.h, 0, 0, nr.w, nr.h);
    base = out;
    baseCtx = base.getContext('2d');
    objects = [];
    clearSelection();
    fitZoom();
    redraw();
    toast(t('Image recadrée'));
  }

  /* ---------------- Pointer events ---------------- */

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (pendingText) {
      hideTextInput(false);
    }
    const pos = getPos(e);
    try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events */ }

    if (tool === 'select') {
      const hit = hitTest(pos);
      selected = hit;
      dragInfo = null;
      if (hit) {
        const orig = JSON.parse(JSON.stringify(hit));
        dragInfo = { obj: hit, start: pos, orig, bounds: objectBounds(hit), moved: false };
      }
      redraw();
      return;
    }
    if (tool === 'text') {
      openTextInput(pos);
      return;
    }
    if (tool === 'crop') {
      pushUndo();
      cropRect = { x: pos.x, y: pos.y, w: 0, h: 0 };
      cropRect._sx = pos.x;
      cropRect._sy = pos.y;
      redraw();
      return;
    }
    if (tool === 'number') {
      pushUndo();
      objects.push({ type: 'number', x: pos.x, y: pos.y, n: numberNext++, color, size });
      redraw();
      return;
    }

    pushUndo();
    if (tool === 'pen' || tool === 'marker') {
      drawing = { type: tool, points: [pos], color, size: tool === 'marker' ? size * 3.5 : size };
    } else if (tool === 'line' || tool === 'arrow') {
      drawing = { type: tool, x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y, color, size };
    } else if (tool === 'rect' || tool === 'ellipse') {
      drawing = { type: tool, x: pos.x, y: pos.y, w: 0, h: 0, color, size, fill: fillEnabled, fillColor };
    } else if (tool === 'mosaic') {
      drawing = { type: 'mosaic', x: pos.x, y: pos.y, w: 0, h: 0, block: 14 };
    } else if (tool === 'blur') {
      drawing = { type: 'blur', x: pos.x, y: pos.y, w: 0, h: 0, radius: 10 };
    }
    redraw();
  });

  canvas.addEventListener('pointermove', (e) => {
    const pos = getPos(e);
    if (tool === 'select') {
      if (!dragInfo) return;
      let dx = pos.x - dragInfo.start.x;
      let dy = pos.y - dragInfo.start.y;
      if (e.shiftKey) {
        if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0;
      }
      // Keep the element inside the image.
      const b = dragInfo.bounds;
      const loX = -b.x, hiX = base.width - (b.x + b.w);
      const loY = -b.y, hiY = base.height - (b.y + b.h);
      dx = loX > hiX ? 0 : Math.max(loX, Math.min(hiX, dx));
      dy = loY > hiY ? 0 : Math.max(loY, Math.min(hiY, dy));
      if (!dragInfo.moved) {
        if (Math.hypot(dx, dy) * zoom < 2) return;
        pushUndo();
        dragInfo.moved = true;
      }
      moveObject(dragInfo.obj, dragInfo.orig, dx, dy);
      redraw();
      return;
    }
    if (tool === 'crop' && cropRect) {
      cropRect.w = pos.x - cropRect._sx;
      cropRect.h = pos.y - cropRect._sy;
      redraw();
      return;
    }
    if (!drawing) return;
    if (drawing.type === 'pen' || drawing.type === 'marker') {
      const last = drawing.points[drawing.points.length - 1];
      if (Math.hypot(pos.x - last.x, pos.y - last.y) >= 1) drawing.points.push(pos);
    } else if (drawing.type === 'line' || drawing.type === 'arrow') {
      drawing.x2 = pos.x;
      drawing.y2 = pos.y;
      if (e.shiftKey) {
        // Snap angle to 45 degrees.
        const dx = pos.x - drawing.x1;
        const dy = pos.y - drawing.y1;
        const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        const len = Math.hypot(dx, dy);
        drawing.x2 = drawing.x1 + Math.cos(ang) * len;
        drawing.y2 = drawing.y1 + Math.sin(ang) * len;
      }
    } else if (drawing.type === 'rect' || drawing.type === 'ellipse' || drawing.type === 'mosaic' || drawing.type === 'blur') {
      const w = pos.x - drawing.x;
      const h = pos.y - drawing.y;
      if (e.shiftKey && drawing.type !== 'mosaic' && drawing.type !== 'blur') {
        const m = Math.max(Math.abs(w), Math.abs(h));
        drawing.w = Math.sign(w) * m;
        drawing.h = Math.sign(h) * m;
      } else {
        drawing.w = w;
        drawing.h = h;
      }
    }
    redraw();
  });

  function endDrawing(e) {
    if (tool === 'select') {
      dragInfo = null;
      return;
    }
    if (tool === 'crop' && cropRect) {
      const r = normRect(cropRect);
      cropRect = null;
      if (r.w >= 4 && r.h >= 4) applyCrop(r);
      else {
        undoStack.pop();
        updateHistoryButtons();
        redraw();
      }
      return;
    }
    if (!drawing) return;
    const o = drawing;
    drawing = null;
    let ok = true;
    if (o.type === 'rect' || o.type === 'ellipse' || o.type === 'mosaic' || o.type === 'blur') {
      let x = Math.min(o.x, o.x + o.w);
      let y = Math.min(o.y, o.y + o.h);
      let w = Math.abs(o.w);
      let h = Math.abs(o.h);
      x = Math.max(0, x);
      y = Math.max(0, y);
      w = Math.min(base.width - x, w);
      h = Math.min(base.height - y, h);
      o.x = x; o.y = y; o.w = w; o.h = h;
      if (w < 6 || h < 6) ok = false;
    }
    if ((o.type === 'line' || o.type === 'arrow') && Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 3) ok = false;
    if (ok) {
      objects.push(o);
    } else {
      undoStack.pop();
      updateHistoryButtons();
    }
    redraw();
  }

  canvas.addEventListener('pointerup', endDrawing);
  canvas.addEventListener('pointercancel', endDrawing);
  stage.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (pendingText) hideTextInput(false);
    window.opencap.invoke('editor:contextMenu', {
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      tabCount: tabs.length
    });
  });
  window.opencap.on('editor:action', (action) => {
    if (action === 'copy') copyImage();
    else if (action === 'save') saveImage(false);
    else if (action === 'saveAs') saveImage(true);
    else if (action === 'open') openFile();
    else if (action === 'undo') undo();
    else if (action === 'redo') redo();
    else if (action === 'fit') { fitZoom(); redraw(); }
    else if (action === 'ocr') runOcr();
    else if (action === 'closeAll') closeAllTabs();
    else if (typeof action === 'string' && action.startsWith('closeTab:')) closeTab(Number(action.slice(9)));
  });

  /* ---------------- Transforms ---------------- */

  function transform(kind) {
    pushUndo();
    const flat = flatten();
    const out = document.createElement('canvas');
    const W = base.width;
    const H = base.height;
    if (kind === 'rotL' || kind === 'rotR') {
      out.width = H;
      out.height = W;
      const c = out.getContext('2d');
      c.translate(out.width / 2, out.height / 2);
      c.rotate(kind === 'rotR' ? Math.PI / 2 : -Math.PI / 2);
      c.drawImage(flat, -W / 2, -H / 2);
    } else if (kind === 'flipH' || kind === 'flipV') {
      out.width = W;
      out.height = H;
      const c = out.getContext('2d');
      c.translate(kind === 'flipH' ? W : 0, kind === 'flipV' ? H : 0);
      c.scale(kind === 'flipH' ? -1 : 1, kind === 'flipV' ? -1 : 1);
      c.drawImage(flat, 0, 0);
    } else if (kind === 'gray') {
      out.width = W;
      out.height = H;
      const c = out.getContext('2d');
      c.drawImage(flat, 0, 0);
      const id = c.getImageData(0, 0, W, H);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        d[i] = d[i + 1] = d[i + 2] = g;
      }
      c.putImageData(id, 0, 0);
    } else if (kind === 'invert') {
      out.width = W;
      out.height = H;
      const c = out.getContext('2d');
      c.drawImage(flat, 0, 0);
      const id = c.getImageData(0, 0, W, H);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 - d[i];
        d[i + 1] = 255 - d[i + 1];
        d[i + 2] = 255 - d[i + 2];
      }
      c.putImageData(id, 0, 0);
    }
    base = out;
    baseCtx = base.getContext('2d');
    objects = [];
    clearSelection();
    zoom = Math.min(zoom, 1);
    fitZoom();
    redraw();
  }

  /* ---------------- File actions ---------------- */

  async function copyImage() {
    const flat = flatten();
    await window.opencap.invoke('editor:copy', flat.toDataURL('image/png'));
    toast(t('Image copiée dans le presse-papiers'));
  }

  async function saveImage(saveAs) {
    if (pendingText) hideTextInput(false);
    const flat = flatten();
    const res = await window.opencap.invoke('editor:save', {
      dataURL: flat.toDataURL('image/png'),
      saveAs: !!saveAs,
      file: currentFile,
      suggestedName: `Capture_${Date.now()}.png`
    });
    if (res && res.file) {
      currentFile = res.file;
      const tab = currentTab();
      if (tab) {
        tab.currentFile = res.file;
        tab.name = res.file.split(/[\\/]/).pop();
        renderTabs();
      }
      toast(t('Enregistré : {name}', { name: res.file.split(/[\\/]/).pop() }));
    } else if (res && res.error) {
      toast(t('Erreur : {msg}', { msg: res.error }));
    }
  }

  async function openFile() {
    const res = await window.opencap.invoke('editor:openFile');
    if (res && res.dataURL) {
      await addTab(res.dataURL, res.file);
    }
  }

  /* ---------------- OCR (recognize text) ---------------- */

  const ocrModal = $('#ed-ocr-modal');
  const ocrTextBox = $('#ed-ocr-text');
  const ocrStatus = $('#ed-ocr-status');
  const ocrCopyBtn = $('#ed-ocr-copy');
  let ocrBusy = false;

  function closeOcr() {
    ocrModal.classList.remove('open');
  }

  async function runOcr() {
    if (ocrBusy) return;
    if (pendingText) hideTextInput(false);
    const flat = flatten();
    let src = flat;
    const MAX_SIDE = 4000;
    if (flat.width > MAX_SIDE || flat.height > MAX_SIDE) {
      const k = Math.min(MAX_SIDE / flat.width, MAX_SIDE / flat.height);
      src = document.createElement('canvas');
      src.width = Math.max(1, Math.round(flat.width * k));
      src.height = Math.max(1, Math.round(flat.height * k));
      src.getContext('2d').drawImage(flat, 0, 0, src.width, src.height);
    }
    ocrBusy = true;
    const btn = $('#ed-ocr');
    btn.disabled = true;
    ocrTextBox.value = '';
    ocrTextBox.placeholder = t('Reconnaissance du texte en cours…');
    ocrStatus.textContent = t('Reconnaissance du texte en cours…');
    ocrCopyBtn.disabled = true;
    ocrModal.classList.add('open');
    try {
      const res = await window.opencap.invoke('editor:ocr', src.toDataURL('image/png'));
      ocrStatus.textContent = '';
      if (res && res.ok) {
        const text = String(res.text || '').trim();
        if (text) {
          ocrTextBox.value = text;
          ocrTextBox.placeholder = '';
          ocrCopyBtn.disabled = false;
        } else {
          ocrTextBox.placeholder = t('Aucun texte reconnu dans cette image.');
        }
      } else if (res && res.error === 'NO_OCR_ENGINE') {
        ocrStatus.textContent = t("La reconnaissance de texte n'est pas disponible. Installez une langue OCR dans Windows (Paramètres > Langue).");
      } else {
        ocrStatus.textContent = t('La reconnaissance de texte a échoué.');
      }
    } catch (_) {
      ocrStatus.textContent = t('La reconnaissance de texte a échoué.');
    } finally {
      ocrBusy = false;
      btn.disabled = false;
    }
  }

  ocrCopyBtn.addEventListener('click', async () => {
    const text = ocrTextBox.value;
    if (!text) return;
    await window.opencap.invoke('editor:copyText', text);
    toast(t('Texte copié dans le presse-papiers'));
  });
  $('#ed-ocr-x').addEventListener('click', closeOcr);
  ocrModal.addEventListener('pointerdown', (e) => { if (e.target === ocrModal) closeOcr(); });
  $('#ed-ocr').addEventListener('click', runOcr);

  /* ---------------- UI bindings ---------------- */

  root.querySelectorAll('#ed-tools .tool-btn').forEach((b) => {
    b.addEventListener('click', () => {
      if (pendingText) hideTextInput(false);
      applyTool(b.dataset.tool);
    });
  });

  root.querySelectorAll('[data-act]').forEach((b) => {
    b.addEventListener('click', () => {
      if (pendingText) hideTextInput(false);
      transform(b.dataset.act);
    });
  });

  root.querySelectorAll('#ed-palette .color-dot').forEach((b) => {
    b.addEventListener('click', () => {
      color = b.dataset.color;
      $('#ed-color-input').value = color;
      root.querySelectorAll('#ed-palette .color-dot').forEach((d) => d.classList.toggle('active', d === b));
    });
  });

  $('#ed-color-input').addEventListener('input', (e) => {
    color = e.target.value;
    root.querySelectorAll('#ed-palette .color-dot').forEach((d) => d.classList.remove('active'));
  });

  $('#ed-size').addEventListener('input', (e) => {
    size = parseInt(e.target.value, 10);
    $('#ed-size-val').textContent = size;
  });

  const fillToggle = $('#ed-fill-toggle');
  const fillInput = $('#ed-fill-color');
  // Most recent rectangle or ellipse already drawn.
  function lastFillable() {
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i];
      if (o.type === 'rect' || o.type === 'ellipse') return o;
    }
    return null;
  }
  fillToggle.addEventListener('click', () => {
    fillEnabled = !fillEnabled;
    fillToggle.classList.toggle('active', fillEnabled);
    // Apply to the last drawn rectangle/ellipse: filled when on, empty when off.
    const last = lastFillable();
    if (last && !!last.fill !== fillEnabled) {
      pushUndo();
      last.fill = fillEnabled;
      if (fillEnabled) last.fillColor = fillColor;
      redraw();
    }
  });
  fillInput.addEventListener('input', (e) => {
    fillColor = e.target.value;
  });
  fillInput.addEventListener('change', (e) => {
    fillColor = e.target.value;
    // Recolor the last drawn shape when it is filled.
    const last = lastFillable();
    if (last && last.fill && last.fillColor !== fillColor) {
      pushUndo();
      last.fillColor = fillColor;
      redraw();
    }
  });
  if (fillColor) fillInput.value = fillColor;

  const fontSelect = $('#ed-font');
  const fontSizeInput = $('#ed-font-size');
  fontSelect.value = textFont;
  fontSizeInput.value = String(textSize);
  let sizeEditPushed = false;

  // Most recent text already placed on the image.
  function lastTextObject() {
    for (let i = objects.length - 1; i >= 0; i--) {
      if (objects[i].type === 'text') return objects[i];
    }
    return null;
  }

  function applyTextFont(font) {
    textFont = font;
    // Text being typed: update it live. Otherwise update the last placed text.
    if (pendingText) {
      pendingText.font = font;
      applyPendingTextStyle();
      return;
    }
    const last = lastTextObject();
    if (!last || (last.font || FONTS[0]) === font) return;
    pushUndo();
    last.font = font;
    redraw();
  }

  function applyTextSize(v) {
    textSize = Math.max(6, Math.min(300, v));
    // Text being typed: update it live. Otherwise update the last placed text.
    if (pendingText) {
      pendingText.size = textSize;
      applyPendingTextStyle();
      return;
    }
    const last = lastTextObject();
    if (!last || last.size === textSize) return;
    if (!sizeEditPushed) {
      pushUndo();
      sizeEditPushed = true;
    }
    last.size = textSize;
    redraw();
  }

  fontSelect.addEventListener('change', () => applyTextFont(fontSelect.value));
  fontSizeInput.addEventListener('focus', () => { sizeEditPushed = false; });
  fontSizeInput.addEventListener('blur', () => { sizeEditPushed = false; });
  fontSizeInput.addEventListener('input', () => {
    const n = parseInt(fontSizeInput.value, 10);
    if (!Number.isFinite(n) || n < 6) return;
    applyTextSize(n);
  });
  fontSizeInput.addEventListener('change', () => {
    const n = parseInt(fontSizeInput.value, 10);
    applyTextSize(Number.isFinite(n) ? n : textSize);
    fontSizeInput.value = String(textSize);
  });

  $('#ed-undo').addEventListener('click', undo);
  $('#ed-redo').addEventListener('click', redo);
  $('#ed-copy').addEventListener('click', copyImage);
  $('#ed-save').addEventListener('click', () => saveImage(false));
  $('#ed-saveas').addEventListener('click', () => saveImage(true));
  $('#ed-open').addEventListener('click', openFile);
  $('#btn-min').addEventListener('click', () => window.opencap.send('win:minimize'));
  const btnMax = $('#btn-max');
  function updateMaxBtn(isMax) {
    btnMax.innerHTML = icon(isMax ? 'restore' : 'maximize');
    btnMax.title = t(isMax ? 'Restaurer' : 'Agrandir');
  }
  updateMaxBtn(!!window.opencap.isMaximized());
  btnMax.addEventListener('click', () => window.opencap.send('win:toggleMax'));
  window.opencap.on('win:maximized', updateMaxBtn);
  $('#btn-close').addEventListener('click', () => window.opencap.send('win:close'));

  $('#zoom-in').addEventListener('click', () => { zoom = Math.min(4, zoom * 1.25); redraw(); });
  $('#zoom-out').addEventListener('click', () => { zoom = Math.max(0.05, zoom / 1.25); redraw(); });
  $('#zoom-fit').addEventListener('click', () => { fitZoom(); redraw(); });

  textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      hideTextInput(true);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      hideTextInput(false);
    }
  });
  textInput.addEventListener('input', autoGrowText);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ocrModal.classList.contains('open')) {
      e.preventDefault();
      closeOcr();
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (mod && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
      e.preventDefault();
      redo();
    } else if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveImage(e.shiftKey);
    } else if (mod && e.key.toLowerCase() === 'c' && document.activeElement !== textInput) {
      e.preventDefault();
      copyImage();
    } else if (mod && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      openFile();
    } else if (e.key === 'Escape' && !pendingText) {
      if (drawing) { drawing = null; redraw(); }
    }
  });

  // Wheel zoom with Ctrl.
  stage.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    zoom = Math.min(4, Math.max(0.05, zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
    redraw();
  }, { passive: false });

  window.opencap.on('editor:load', async ({ dataURL }) => {
    await addTab(dataURL, null);
  });

  window.addEventListener('resize', () => {
    // Keep current zoom; nothing to do.
  });

  /* ---------------- Initial load ---------------- */

  (async function init() {
    applyTool('pen');
    const pending = await window.opencap.invoke('editor:pending');
    if (pending) {
      await addTab(pending, null);
    } else {
      await createBlankTab();
    }
  })();
};
