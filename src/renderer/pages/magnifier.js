window.PAGES = window.PAGES || {};

window.PAGES.magnifier = function (root, params) {
  root.innerHTML = `
    <div class="mag-root">
      <canvas class="mag-canvas" id="mag-canvas" width="240" height="240"></canvas>
      <button class="mag-close" id="mag-close" title="${t('Fermer')}" aria-label="${t('Fermer')}">✕</button>
      <div class="mag-info">
        <div class="mag-chip" id="mag-chip"></div>
        <div class="mag-text">
          <div class="mag-hex" id="mag-hex">—</div>
          <div class="mag-rgb" id="mag-rgb">${t('Clic droit : fermer')}</div>
        </div>
      </div>
    </div>
  `;

  const cv = root.querySelector('#mag-canvas');
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const chip = root.querySelector('#mag-chip');
  const hexEl = root.querySelector('#mag-hex');
  const rgbEl = root.querySelector('#mag-rgb');

  const ZOOM = 10;
  const SAMPLES = 24;
  const SIZE = 240;

  let alive = true;
  let sampleCanvas = null;
  let sampleCtx = null;
  let sampleSrc = '';
  let img = new Image();
  let imgReady = false;
  let imgLoading = false;
  let imgW = 0;
  let imgH = 0;

  function draw(tick) {
    const { dataURL, imgSize, cursor, displaySize } = tick;
    if (!dataURL || !imgSize) return;
    if (dataURL !== sampleSrc && !imgLoading) {
      sampleSrc = dataURL;
      imgLoading = true;
      const next = new Image();
      next.onload = () => {
        img = next;
        imgW = img.naturalWidth;
        imgH = img.naturalHeight;
        if (!sampleCanvas) {
          sampleCanvas = document.createElement('canvas');
          sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
        }
        sampleCanvas.width = imgW;
        sampleCanvas.height = imgH;
        sampleCtx.drawImage(img, 0, 0);
        imgReady = true;
        imgLoading = false;
      };
      next.onerror = () => {
        imgLoading = false;
      };
      next.src = dataURL;
    }
    if (!imgReady) return;

    const nx = (cursor.x / displaySize.width) * imgW;
    const ny = (cursor.y / displaySize.height) * imgH;
    const cx = Math.max(0, Math.min(imgW - 1, Math.floor(nx)));
    const cy = Math.max(0, Math.min(imgH - 1, Math.floor(ny)));

    const half = Math.floor(SAMPLES / 2);
    const ox = Math.max(0, Math.min(imgW - SAMPLES, cx - half));
    const oy = Math.max(0, Math.min(imgH - SAMPLES, cy - half));

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0f1117';
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, ox, oy, SAMPLES, SAMPLES, 0, 0, SIZE, SIZE);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i++) {
      const p = i * ZOOM + 0.5;
      ctx.moveTo(p, 0); ctx.lineTo(p, SIZE);
      ctx.moveTo(0, p); ctx.lineTo(SIZE, p);
    }
    ctx.stroke();

    // Target pixel
    const tx = (cx - ox) * ZOOM;
    const ty = (cy - oy) * ZOOM;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx + 1, ty + 1, ZOOM - 2, ZOOM - 2);
    ctx.beginPath();
    ctx.moveTo(0, ty + ZOOM / 2); ctx.lineTo(SIZE, ty + ZOOM / 2);
    ctx.moveTo(tx + ZOOM / 2, 0); ctx.lineTo(tx + ZOOM / 2, SIZE);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Color
    const d = sampleCtx.getImageData(cx, cy, 1, 1).data;
    const hex = rgbToHex(d[0], d[1], d[2]);
    chip.style.background = hex;
    hexEl.textContent = hex;
    rgbEl.textContent = `rgb(${d[0]}, ${d[1]}, ${d[2]})  ·  ${Math.round(nx)} × ${Math.round(ny)} px`;
  }

  async function loop() {
    if (!alive) return;
    try {
      const tick = await window.opencap.invoke('magnifier:tick');
      if (tick) draw(tick);
    } catch (_) { /* ignore */ }
    if (alive) setTimeout(loop, 110);
  }

  root.querySelector('#mag-close').addEventListener('click', (e) => {
    e.stopPropagation();
    alive = false;
    window.opencap.send('magnifier:close');
  });

  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    alive = false;
    window.opencap.send('magnifier:close');
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      alive = false;
      window.opencap.send('magnifier:close');
    }
  });

  window.addEventListener('beforeunload', () => { alive = false; });

  loop();
};
