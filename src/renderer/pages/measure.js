window.PAGES = window.PAGES || {};

window.PAGES.measure = function (root, params) {
  root.innerHTML = `
    <canvas class="measure-canvas" id="ms-canvas"></canvas>
    <div class="measure-hint">
      <span>${t('Clic : poser un point de mesure <span style="opacity:.5">·</span> Clic droit / Échap : fermer')}</span>
      <button class="tool-close-btn" id="ms-close"><span aria-hidden="true">✕</span> ${t('Fermer')}</button>
    </div>
  `;
  const cv = root.querySelector('#ms-canvas');
  root.querySelector('#ms-close').addEventListener('click', (e) => {
    e.stopPropagation();
    window.opencap.send('win:close');
  });
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.scale(dpr, dpr);

  const RULER = 24;
  let cursor = { x: Math.round(W / 2), y: Math.round(H / 2) };
  let anchor = null;

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function cm(px) {
    return (px / 96 * 2.54).toFixed(1).replace('.', ',');
  }

  function drawRulers() {
    ctx.save();
    // Top ruler
    ctx.fillStyle = 'rgba(15, 17, 26, 0.9)';
    ctx.fillRect(0, 0, W, RULER);
    // Left ruler
    ctx.fillRect(0, 0, RULER, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER + 0.5); ctx.lineTo(W, RULER + 0.5);
    ctx.moveTo(RULER + 0.5, 0); ctx.lineTo(RULER + 0.5, H);
    ctx.stroke();

    ctx.fillStyle = 'rgba(200, 208, 228, 0.8)';
    ctx.font = '600 9.5px "Cascadia Mono", Consolas, monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'center';
    for (let x = 0; x <= W; x += 10) {
      const major = x % 100 === 0;
      const mid = x % 50 === 0;
      const len = major ? 12 : mid ? 8 : 4;
      ctx.strokeStyle = major ? 'rgba(165,180,252,0.85)' : 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(x + 0.5, RULER - len);
      ctx.lineTo(x + 0.5, RULER);
      ctx.stroke();
      if (major && x > 0 && x < W - 14) ctx.fillText(String(x), x, 2);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let y = 0; y <= H; y += 10) {
      const major = y % 100 === 0;
      const mid = y % 50 === 0;
      const len = major ? 12 : mid ? 8 : 4;
      ctx.strokeStyle = major ? 'rgba(165,180,252,0.85)' : 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(RULER - len, y + 0.5);
      ctx.lineTo(RULER, y + 0.5);
      ctx.stroke();
      if (major && y > RULER + 4 && y < H - 4) {
        ctx.save();
        ctx.translate(3, y);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(String(y), 0, -8);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // Slight tint so the window receives mouse events everywhere.
    ctx.fillStyle = 'rgba(8, 10, 18, 0.16)';
    ctx.fillRect(0, 0, W, H);

    drawRulers();

    // Cursor lines
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cursor.y + 0.5); ctx.lineTo(W, cursor.y + 0.5);
    ctx.moveTo(cursor.x + 0.5, 0); ctx.lineTo(cursor.x + 0.5, H);
    ctx.stroke();
    ctx.restore();

    const fx = Math.round(cursor.x);
    const fy = Math.round(cursor.y);

    // Cursor position marker on rulers
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(Math.round(cursor.x) - 1, 0, 2, RULER);
    ctx.fillRect(0, Math.round(cursor.y) - 1, RULER, 2);

    // Measurement rectangle
    let lines = [`X ${fx} px  ·  Y ${fy} px`];
    if (anchor) {
      const dx = Math.abs(fx - anchor.x);
      const dy = Math.abs(fy - anchor.y);
      const dist = Math.round(Math.hypot(dx, dy));
      ctx.save();
      ctx.fillStyle = 'rgba(99, 102, 241, 0.16)';
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.9)';
      ctx.lineWidth = 1.4;
      const rx = Math.min(anchor.x, cursor.x);
      const ry = Math.min(anchor.y, cursor.y);
      ctx.fillRect(rx, ry, dx, dy);
      ctx.strokeRect(rx + 0.5, ry + 0.5, dx, dy);
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(anchor.x, anchor.y);
      ctx.lineTo(cursor.x, cursor.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // Anchor dot
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      lines = [
        `${dx} × ${dy} px  (${cm(dx)} × ${cm(dy)} cm)`,
        `${t('Diagonale {dist} px', { dist })}  ·  X ${fx}  Y ${fy}`
      ];
    }

    // Badge near cursor
    ctx.save();
    ctx.font = '600 12px "Cascadia Mono", Consolas, monospace';
    const widths = lines.map((l) => ctx.measureText(l).width);
    const bw = Math.max(...widths) + 22;
    const bh = lines.length * 18 + 12;
    let bx = cursor.x + 18;
    let by = cursor.y + 18;
    if (bx + bw > W - 8) bx = cursor.x - 18 - bw;
    if (by + bh > H - 60) by = cursor.y - 18 - bh;
    bx = Math.max(RULER + 8, bx);
    by = Math.max(RULER + 8, by);
    roundRect(ctx, bx, by, bw, bh, 9);
    ctx.fillStyle = 'rgba(15, 17, 26, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#eef1f8';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    lines.forEach((l, i) => ctx.fillText(l, bx + 11, by + 15 + i * 18));
    ctx.restore();
  }

  window.addEventListener('mousemove', (e) => {
    cursor = { x: e.clientX, y: e.clientY };
    draw();
  });

  window.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('.measure-hint')) return;
    if (anchor) anchor = null;
    else anchor = { x: cursor.x, y: cursor.y };
    draw();
  });

  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    window.opencap.send('win:close');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.opencap.send('win:close');
  });

  draw();
};
