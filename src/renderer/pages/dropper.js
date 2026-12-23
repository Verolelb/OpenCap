window.PAGES = window.PAGES || {};

window.PAGES.dropper = async function (root, params) {
  const displayId = params.get('displayId');
  const screens = await window.opencap.invoke('capture:screens');
  const sc = screens.find((s) => s.displayId === displayId) || screens[0];
  if (!sc) {
    window.opencap.send('capture:cancel');
    return;
  }

  root.innerHTML = `
    <canvas class="dropper-canvas" id="dp-canvas"></canvas>
    <div class="overlay-hint-bar">
      <span>${t("<b>Pipette</b> Cliquez pour copier la couleur <span class=\"dot\"></span> Échap : annuler")}</span>
      <button class="tool-close-btn" id="dp-close"><span aria-hidden="true">✕</span> ${t('Fermer')}</button>
    </div>
  `;

  const cv = root.querySelector('#dp-canvas');
  root.querySelector('#dp-close').addEventListener('click', (e) => {
    e.stopPropagation();
    if (done) return;
    done = true;
    window.opencap.send('capture:cancel');
  });
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.scale(dpr, dpr);

  const img = new Image();
  img.src = sc.dataURL;
  try {
    await img.decode();
  } catch (_) {
    window.opencap.send('capture:cancel');
    return;
  }
  const IW = img.naturalWidth;
  const IH = img.naturalHeight;
  const sx = IW / W;
  const sy = IH / H;

  // Static base at CSS resolution.
  const base = document.createElement('canvas');
  base.width = Math.round(W * dpr);
  base.height = Math.round(H * dpr);
  const bctx = base.getContext('2d');
  bctx.scale(dpr, dpr);
  bctx.drawImage(img, 0, 0, W, H);
  bctx.fillStyle = 'rgba(8, 10, 18, 0.12)';
  bctx.fillRect(0, 0, W, H);

  // Pixel sampling canvas.
  const sample = document.createElement('canvas');
  sample.width = IW;
  sample.height = IH;
  const sctx = sample.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0);

  let cursor = { x: Math.round(W / 2), y: Math.round(H / 2) };
  let current = { hex: '#000000', r: 0, g: 0, b: 0 };
  let done = false;

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function pick() {
    const px = Math.max(0, Math.min(IW - 1, Math.floor(cursor.x * sx)));
    const py = Math.max(0, Math.min(IH - 1, Math.floor(cursor.y * sy)));
    const d = sctx.getImageData(px, py, 1, 1).data;
    current = { hex: rgbToHex(d[0], d[1], d[2]), r: d[0], g: d[1], b: d[2], px, py };
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(base, 0, 0, W, H);

    // Crosshair guides
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, cursor.y + 0.5); ctx.lineTo(W, cursor.y + 0.5);
    ctx.moveTo(cursor.x + 0.5, 0); ctx.lineTo(cursor.x + 0.5, H);
    ctx.stroke();
    ctx.restore();

    // Magnifier
    const N = 15;
    const zoom = 12;
    const size = N * zoom;
    let mx = cursor.x + 24;
    let my = cursor.y + 24;
    if (mx + size + 12 > W) mx = cursor.x - 24 - size;
    if (my + size + 44 > H) my = cursor.y - 24 - size;
    mx = Math.max(8, mx);
    my = Math.max(8, my);

    ctx.save();
    roundRect(ctx, mx - 4, my - 4, size + 8, size + 8, 12);
    ctx.fillStyle = 'rgba(15, 17, 26, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const ox = cursor.px - Math.floor(N / 2);
    const oy = cursor.py - Math.floor(N / 2);
    ctx.save();
    roundRect(ctx, mx, my, size, size, 8);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, ox, oy, N, N, mx, my, size, size);
    ctx.restore();

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      ctx.moveTo(mx + i * zoom + 0.5, my);
      ctx.lineTo(mx + i * zoom + 0.5, my + size);
      ctx.moveTo(mx, my + i * zoom + 0.5);
      ctx.lineTo(mx + size, my + i * zoom + 0.5);
    }
    ctx.stroke();

    // Center cell
    const cxi = mx + Math.floor(N / 2) * zoom;
    const cyi = my + Math.floor(N / 2) * zoom;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(cxi + 1, cyi + 1, zoom - 2, zoom - 2);
    ctx.restore();

    // Color readout
    const label = `${current.hex}  ·  rgb(${current.r}, ${current.g}, ${current.b})`;
    ctx.save();
    ctx.font = '600 12.5px "Cascadia Mono", Consolas, monospace';
    const tw = ctx.measureText(label).width;
    const bw = tw + 44;
    const bh = 30;
    let lx = mx;
    let ly = my + size + 10;
    if (lx + bw > W - 8) lx = W - bw - 8;
    roundRect(ctx, lx, ly, bw, bh, 9);
    ctx.fillStyle = 'rgba(15, 17, 26, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    roundRect(ctx, lx + 8, ly + 6, 18, 18, 5);
    ctx.fillStyle = current.hex;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.stroke();
    ctx.fillStyle = '#eef1f8';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + 34, ly + bh / 2 + 0.5);
    ctx.restore();
  }

  cv.addEventListener('mousemove', (e) => {
    cursor = { x: e.clientX, y: e.clientY };
    pick();
    draw();
  });

  cv.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || done) return;
    done = true;
    pick();
    window.opencap.send('capture:colorPicked', current.hex);
  });

  cv.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (done) return;
    done = true;
    window.opencap.send('capture:cancel');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (done) return;
      done = true;
      window.opencap.send('capture:cancel');
    }
  });

  pick();
  draw();
};
