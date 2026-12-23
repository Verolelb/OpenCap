window.PAGES = window.PAGES || {};

window.PAGES.whiteboard = function (root, params) {
  const colors = ['#ffffff', '#f43f5e', '#f59e0b', '#22c55e', '#22d3ee', '#6366f1', '#f472b6', '#0f1117'];
  const sizes = [3, 7, 14];

  root.innerHTML = `
    <canvas class="board-canvas" id="wb-canvas"></canvas>
    <div class="board-toolbar">
      <div style="display:flex; gap:6px; align-items:center;">
        ${colors.map((c, i) => `<button class="color-dot ${i === 0 ? 'active' : ''}" data-color="${c}" style="background:${c}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.25);" title="${c}"></button>`).join('')}
      </div>
      <div class="sep"></div>
      <div style="display:flex; gap:4px; align-items:center;">
        ${sizes.map((s, i) => `<button class="size-btn ${i === 1 ? 'active' : ''}" data-size="${s}" title="${s} px"><i style="width:${s + 2}px; height:${s + 2}px;"></i></button>`).join('')}
      </div>
      <div class="sep"></div>
      <button class="btn sm ghost" id="wb-undo" title="${t('Annuler le dernier trait')}">${icon('undo')} ${t('Annuler')}</button>
      <button class="btn sm ghost" id="wb-clear" title="${t('Tout effacer')}">${icon('trash')} ${t('Effacer')}</button>
      <div class="sep"></div>
      <button class="btn sm primary" id="wb-close">${icon('check')} ${t('Terminer')}</button>
    </div>
  `;

  const cv = root.querySelector('#wb-canvas');
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.scale(dpr, dpr);

  let color = colors[0];
  let size = sizes[1];
  let strokes = [];
  let drawing = null;

  function redraw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(8, 10, 18, 0.34)';
    ctx.fillRect(0, 0, W, H);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const all = drawing ? [...strokes, drawing] : strokes;
    for (const s of all) {
      if (!s.points.length) continue;
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.size;
      if (s.points.length === 1) {
        ctx.beginPath();
        ctx.arc(s.points[0].x, s.points[0].y, s.size / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length - 1; i++) {
        const mx = (s.points[i].x + s.points[i + 1].x) / 2;
        const my = (s.points[i].y + s.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(s.points[i].x, s.points[i].y, mx, my);
      }
      const last = s.points[s.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  }

  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    try { cv.setPointerCapture(e.pointerId); } catch (_) { /* synthetic events */ }
    drawing = { color, size, points: [{ x: e.clientX, y: e.clientY }] };
    redraw();
  });

  cv.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const last = drawing.points[drawing.points.length - 1];
    if (Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 1.5) {
      drawing.points.push({ x: e.clientX, y: e.clientY });
      redraw();
    }
  });

  const endStroke = () => {
    if (!drawing) return;
    strokes.push(drawing);
    drawing = null;
    redraw();
  };
  cv.addEventListener('pointerup', endStroke);
  cv.addEventListener('pointercancel', endStroke);

  // Keep toolbar clicks from starting a stroke on the canvas.
  const toolbar = root.querySelector('.board-toolbar');
  toolbar.addEventListener('pointerdown', (e) => e.stopPropagation());
  toolbar.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); });

  toolbar.addEventListener('click', (e) => {
    const c = e.target.closest('[data-color]');
    if (c) {
      color = c.dataset.color;
      toolbar.querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('active', b === c));
      return;
    }
    const s = e.target.closest('[data-size]');
    if (s) {
      size = parseInt(s.dataset.size, 10);
      toolbar.querySelectorAll('[data-size]').forEach((b) => b.classList.toggle('active', b === s));
      return;
    }
    if (e.target.closest('#wb-undo')) {
      strokes.pop();
      redraw();
      return;
    }
    if (e.target.closest('#wb-clear')) {
      strokes = [];
      redraw();
      return;
    }
    if (e.target.closest('#wb-close')) {
      window.opencap.send('win:close');
    }
  });

  window.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.opencap.send('win:close');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      strokes.pop();
      redraw();
    }
  });

  redraw();
};
