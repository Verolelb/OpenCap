window.PAGES = window.PAGES || {};

window.PAGES.overlay = async function (root, params) {
  const mode = params.get('mode') || 'region';
  const displayId = params.get('displayId');
  const fw = Math.max(20, parseInt(params.get('fw'), 10) || 400);
  const fh = Math.max(20, parseInt(params.get('fh'), 10) || 300);

  const screensPromise = window.opencap.invoke('capture:screens');

  const hints = {
    region: t('<b>Région</b> Glissez pour entourer la zone <span class="dot"></span> Clic simple : tout l\'écran <span class="dot"></span> Échap : annuler'),
    freehand: t('<b>Main levée</b> Dessinez une forme autour de la zone <span class="dot"></span> Échap : annuler'),
    fixed: t('<b>Région fixe</b> {fw} × {fh} px — déplacez puis cliquez <span class="dot"></span> Échap : annuler', { fw, fh }),
    video: t('<b>Vidéo</b> Glissez pour entourer la zone à filmer <span class="dot"></span> Clic simple : tout l\'écran <span class="dot"></span> Échap : annuler'),
    videofixed: t('<b>Vidéo (région fixe)</b> {fw} × {fh} px — déplacez puis cliquez <span class="dot"></span> Échap : annuler', { fw, fh })
  };

  root.innerHTML = `
    <canvas class="overlay-canvas" id="ov-canvas"></canvas>
    <div class="overlay-hint-bar">${hints[mode] || hints.region}</div>
  `;

  const cv = root.querySelector('#ov-canvas');
  const ctx = cv.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const W = window.innerWidth;
  const H = window.innerHeight;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  ctx.scale(dpr, dpr);

  const screens = await screensPromise;
  const sc = (screens || []).find((s) => s.displayId === displayId) || (screens || [])[0];
  if (!sc) {
    window.opencap.send('capture:cancel');
    return;
  }

  // Source image as a canvas: raw RGBA bitmap (fast path) or PNG data URL.
  const IW = sc.width;
  const IH = sc.height;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = IW;
  srcCanvas.height = IH;
  const sctx = srcCanvas.getContext('2d');
  if (sc.bitmap) {
    const bytes = sc.bitmap instanceof Uint8Array
      ? new Uint8ClampedArray(sc.bitmap.buffer, sc.bitmap.byteOffset, sc.bitmap.byteLength)
      : new Uint8ClampedArray(sc.bitmap);
    sctx.putImageData(new ImageData(bytes, IW, IH), 0, 0);
  } else {
    const img = new Image();
    img.src = sc.dataURL;
    try {
      await img.decode();
    } catch (_) {
      window.opencap.send('capture:cancel');
      return;
    }
    sctx.drawImage(img, 0, 0, IW, IH);
  }

  const sx = IW / W;
  const sy = IH / H;

  let done = false;
  let pointer = { x: Math.round(W / 2), y: Math.round(H / 2) };
  let dragging = false;
  let start = null;
  let cur = null;
  let points = [];
  let fixedRect = null;

  function rectFrom(a, b) {
    const x = Math.max(0, Math.min(a.x, b.x));
    const y = Math.max(0, Math.min(a.y, b.y));
    const x2 = Math.min(W, Math.max(a.x, b.x));
    const y2 = Math.min(H, Math.max(a.y, b.y));
    return { x, y, w: x2 - x, h: y2 - y };
  }

  function revealRect(r) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();
    ctx.drawImage(srcCanvas, 0, 0, W, H);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawLabel(text, cx, cy) {
    ctx.save();
    ctx.font = '600 12px "Segoe UI", sans-serif';
    const tw = ctx.measureText(text).width;
    const bw = tw + 18;
    const bh = 24;
    let x = cx - bw / 2;
    let y = cy - bh - 10;
    if (y < 8) y = cy + 10;
    x = Math.max(8, Math.min(W - bw - 8, x));
    y = Math.max(8, Math.min(H - bh - 8, y));
    roundRect(x, y, bw, bh, 8);
    ctx.fillStyle = 'rgba(15, 17, 26, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#eef1f8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + bw / 2, y + bh / 2 + 0.5);
    ctx.restore();
  }

  function drawRectSelection(r, showHandles) {
    revealRect(r);
    // Guides
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, r.y); ctx.lineTo(W, r.y);
    ctx.moveTo(0, r.y + r.h); ctx.lineTo(W, r.y + r.h);
    ctx.moveTo(r.x, 0); ctx.lineTo(r.x, H);
    ctx.moveTo(r.x + r.w, 0); ctx.lineTo(r.x + r.w, H);
    ctx.stroke();
    ctx.restore();

    // Border
    ctx.save();
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, Math.max(0, r.w - 1), Math.max(0, r.h - 1));
    if (showHandles) {
      const hs = 6;
      const corners = [
        [r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]
      ];
      for (const [cx, cy] of corners) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#6366f1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.rect(cx - hs / 2, cy - hs / 2, hs, hs);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    const nw = Math.round(r.w * sx);
    const nh = Math.round(r.h * sy);
    drawLabel(`${nw} × ${nh} px`, r.x + r.w / 2, r.y + Math.min(r.h / 2, 40));
  }

  function tracePath(c, pts, ox, oy, kx, ky) {
    c.beginPath();
    pts.forEach((p, i) => {
      const x = (p.x - ox) * kx;
      const y = (p.y - oy) * ky;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    });
    c.closePath();
  }

  function drawFreehand() {
    if (points.length < 2) return;
    const kx = sx;
    const ky = sy;
    // Reveal inside polygon (in CSS coords on screen)
    ctx.save();
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(srcCanvas, 0, 0, W, H);
    ctx.restore();

    // Outline
    ctx.save();
    ctx.beginPath();
    points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.8;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Bounding box label
    const box = bbox(points);
    const nw = Math.round((box.x2 - box.x1) * kx);
    const nh = Math.round((box.y2 - box.y1) * ky);
    drawLabel(`${nw} × ${nh} px`, (box.x1 + box.x2) / 2, box.y1);
  }

  function bbox(pts) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const p of pts) {
      x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y);
      x2 = Math.max(x2, p.x); y2 = Math.max(y2, p.y);
    }
    x1 = Math.max(0, x1); y1 = Math.max(0, y1);
    x2 = Math.min(W, x2); y2 = Math.min(H, y2);
    return { x1, y1, x2, y2 };
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(srcCanvas, 0, 0, W, H);
    ctx.fillStyle = 'rgba(8, 10, 18, 0.56)';
    ctx.fillRect(0, 0, W, H);

    if ((mode === 'region' || mode === 'video') && dragging && start && cur) {
      const r = rectFrom(start, cur);
      if (r.w > 1 && r.h > 1) drawRectSelection(r, true);
    } else if (mode === 'freehand') {
      if (points.length >= 2) drawFreehand();
    } else if ((mode === 'fixed' || mode === 'videofixed') && fixedRect) {
      drawRectSelection(fixedRect, true);
    }
  }

  function updateFixedRect() {
    let x = Math.round(pointer.x - fw / 2);
    let y = Math.round(pointer.y - fh / 2);
    x = Math.max(0, Math.min(Math.max(0, W - fw), x));
    y = Math.max(0, Math.min(Math.max(0, H - fh), y));
    fixedRect = { x, y, w: Math.min(fw, W), h: Math.min(fh, H) };
  }

  function finishRegion(r) {
    if (done) return;
    done = true;
    const rect = { x: r.x * sx, y: r.y * sy, width: r.w * sx, height: r.h * sy };
    const nw = Math.max(1, Math.round(rect.width));
    const nh = Math.max(1, Math.round(rect.height));
    const out = document.createElement('canvas');
    out.width = nw;
    out.height = nh;
    const octx = out.getContext('2d');
    octx.drawImage(srcCanvas, rect.x, rect.y, rect.width, rect.height, 0, 0, nw, nh);
    const dataURL = out.toDataURL('image/png');
    const cx = Math.round(r.x + r.w / 2);
    const cy = Math.round(r.y + r.h / 2);
    window.opencap.send('capture:complete', {
      dataURL,
      meta: { mode: mode === 'fixed' ? 'fixed' : 'region', displayId: sc.displayId, rect: { x: Math.round(rect.x), y: Math.round(rect.y), width: nw, height: nh }, cursor: { x: cx, y: cy } }
    });
  }

  function finishFull() {
    if (done) return;
    done = true;
    window.opencap.send('capture:complete', {
      dataURL: srcCanvas.toDataURL('image/png'),
      meta: { mode: 'region', displayId: sc.displayId, rect: { x: 0, y: 0, width: IW, height: IH } }
    });
  }

  function finishFreehand() {
    if (done) return;
    if (points.length < 3) {
      cancel();
      return;
    }
    done = true;
    const box = bbox(points);
    const bx = box.x1 * sx;
    const by = box.y1 * sy;
    const nw = Math.max(1, Math.round((box.x2 - box.x1) * sx));
    const nh = Math.max(1, Math.round((box.y2 - box.y1) * sy));
    const out = document.createElement('canvas');
    out.width = nw;
    out.height = nh;
    const octx = out.getContext('2d');
    octx.save();
    tracePath(octx, points, box.x1, box.y1, sx, sy);
    octx.clip();
    octx.drawImage(srcCanvas, -bx, -by, IW, IH);
    octx.restore();
    const dataURL = out.toDataURL('image/png');
    window.opencap.send('capture:complete', {
      dataURL,
      meta: { mode: 'freehand', displayId: sc.displayId, rect: { x: Math.round(bx), y: Math.round(by), width: nw, height: nh } }
    });
  }

  function finishVideo(r, full) {
    if (done) return;
    done = true;
    const rect = full
      ? { x: 0, y: 0, width: IW, height: IH }
      : {
          x: Math.round(r.x * sx),
          y: Math.round(r.y * sy),
          width: Math.max(2, Math.round(r.w * sx)),
          height: Math.max(2, Math.round(r.h * sy))
        };
    window.opencap.send('video:select', { displayId: sc.displayId, rect });
  }

  function cancel() {
    if (done) return;
    done = true;
    window.opencap.send('capture:cancel');
  }

  cv.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (mode === 'region' || mode === 'video') {
      dragging = true;
      start = { x: e.clientX, y: e.clientY };
      cur = { ...start };
      draw();
    } else if (mode === 'freehand') {
      dragging = true;
      points = [{ x: e.clientX, y: e.clientY }];
      draw();
    }
  });

  cv.addEventListener('mousemove', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    if ((mode === 'region' || mode === 'video') && dragging) {
      cur = { x: e.clientX, y: e.clientY };
      draw();
    } else if (mode === 'freehand' && dragging) {
      const last = points[points.length - 1];
      if (Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 2.5) {
        points.push({ x: e.clientX, y: e.clientY });
        draw();
      }
    } else if (mode === 'fixed' || mode === 'videofixed') {
      updateFixedRect();
      draw();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button !== 0) return;
    if ((mode === 'region' || mode === 'video') && dragging) {
      dragging = false;
      const r = rectFrom(start, { x: e.clientX, y: e.clientY });
      if (mode === 'video') {
        if (r.w < 4 || r.h < 4) finishVideo(null, true);
        else finishVideo(r, false);
      } else if (r.w < 4 || r.h < 4) {
        finishFull();
      } else {
        finishRegion(r);
      }
    } else if (mode === 'freehand' && dragging) {
      dragging = false;
      finishFreehand();
    }
  });

  cv.addEventListener('click', (e) => {
    if (mode === 'fixed') {
      if (!fixedRect) updateFixedRect();
      finishRegion(fixedRect);
    } else if (mode === 'videofixed') {
      if (!fixedRect) updateFixedRect();
      finishVideo(fixedRect, false);
    }
  });

  cv.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    cancel();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    } else if (e.key === 'Enter' && mode === 'fixed' && fixedRect) {
      finishRegion(fixedRect);
    } else if (e.key === 'Enter' && mode === 'videofixed' && fixedRect) {
      finishVideo(fixedRect, false);
    }
  });

  if (mode === 'fixed' || mode === 'videofixed') {
    updateFixedRect();
  }
  draw();

  // Repaint once layout settles, then tell the main process the overlay is ready to show.
  requestAnimationFrame(() => {
    draw();
    window.opencap.send('overlay:ready');
  });
};
