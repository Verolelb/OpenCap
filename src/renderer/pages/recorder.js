window.PAGES = window.PAGES || {};

window.PAGES.recorder = async function (root, params) {
  const displayId = params.get('displayId') || '';
  const wantFmt = (params.get('fmt') || 'mp4').toLowerCase() === 'webm' ? 'webm' : 'mp4';
  const rect = {
    x: Math.max(0, parseInt(params.get('x'), 10) || 0),
    y: Math.max(0, parseInt(params.get('y'), 10) || 0),
    width: Math.max(2, parseInt(params.get('w'), 10) || 2),
    height: Math.max(2, parseInt(params.get('h'), 10) || 2)
  };

  let webcamOn = params.get('cam') === '1';
  let micOn = params.get('mic') !== '0';
  let soundOn = params.get('sys') !== '0';
  const camId = params.get('camId') || '';
  const micId = params.get('micId') || '';

  root.innerHTML = `
    <div class="rec-root idle" id="rec-root">
      <span class="rec-dot"></span>
      <span class="rec-time" id="rec-time">00:00</span>
      <span class="rec-state" id="rec-state">${t('Prêt à enregistrer')}</span>
      <button class="rec-btn audio${micOn ? ' active' : ''}" id="rec-mic" title="${t('Enregistrer le micro')}">${icon('mic')}</button>
      <button class="rec-btn audio${soundOn ? ' active' : ''}" id="rec-sound" title="${t("Enregistrer le son de l'ordinateur")}">${icon('sound')}</button>
      <button class="rec-btn cam${webcamOn ? ' active' : ''}" id="rec-cam" title="${t('Superposer la webcam')}">${icon('webcam')}</button>
      <button class="rec-btn record" id="rec-record" title="${t("Lancer l'enregistrement")}">${icon('record')}</button>
      <button class="rec-btn" id="rec-pause" title="${t('Mettre en pause')}" hidden>${icon('pause')}</button>
      <button class="rec-btn stop" id="rec-stop" title="${t('Arrêter et enregistrer')}" hidden>${icon('stop')}</button>
      <button class="rec-btn cancel" id="rec-cancel" title="${t("Abandonner l'enregistrement")}">${icon('close')}</button>
    </div>
  `;

  const rootEl = root.querySelector('#rec-root');
  const timeEl = root.querySelector('#rec-time');
  const stateEl = root.querySelector('#rec-state');
  const micBtn = root.querySelector('#rec-mic');
  const soundBtn = root.querySelector('#rec-sound');
  const camBtn = root.querySelector('#rec-cam');
  const recordBtn = root.querySelector('#rec-record');
  const pauseBtn = root.querySelector('#rec-pause');
  const stopBtn = root.querySelector('#rec-stop');
  const cancelBtn = root.querySelector('#rec-cancel');

  let uiState = 'ready'; // ready | countdown | recording | paused
  let webcamRect = null;
  let webcamStream = null;
  let webcamVideo = null;
  let micStream = null;
  let audioCtx = null;
  let mediaStream = null;
  let canvasStream = null;
  let recorder = null;
  let chunksChain = Promise.resolve();
  let finishing = false;
  let paused = false;
  let elapsed = 0;
  let runStart = 0;
  let drawAlive = false;
  let drawTimer = null;
  let cdTimer = null;

  function fmtTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  }

  function currentElapsed() {
    return elapsed + (paused ? 0 : performance.now() - runStart);
  }

  const timerId = setInterval(() => {
    if (uiState === 'recording' || uiState === 'paused') {
      timeEl.textContent = fmtTime(currentElapsed());
    }
  }, 200);

  function stopTracks() {
    drawAlive = false;
    if (drawTimer) { clearTimeout(drawTimer); drawTimer = null; }
    try { if (canvasStream) canvasStream.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    try { if (mediaStream) mediaStream.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    try { if (webcamStream) webcamStream.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    try { if (micStream) micStream.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    try { if (audioCtx) { audioCtx.close(); audioCtx = null; } } catch (_) { /* ignore */ }
  }

  function roundRectPath(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  // Draw the webcam (mirrored, rounded, with a light border) over the screen frame.
  function drawWebcam(ctx, cw, ch) {
    if (!webcamVideo || !webcamRect || webcamVideo.readyState < 2 || !webcamVideo.videoWidth) return;
    const vw = webcamVideo.videoWidth;
    const vh = webcamVideo.videoHeight;
    let ww = Math.round(webcamRect.w * cw);
    ww = Math.max(48, Math.min(cw, ww));
    let wh = Math.round((ww * vh) / vw);
    if (wh > ch) { wh = ch; ww = Math.round((wh * vw) / vh); }
    const wx = Math.max(0, Math.min(cw - ww, Math.round(webcamRect.x * cw)));
    const wy = Math.max(0, Math.min(ch - wh, Math.round(webcamRect.y * ch)));
    const rad = Math.max(8, Math.round(ww * 0.06));
    ctx.save();
    roundRectPath(ctx, wx, wy, ww, wh, rad);
    ctx.clip();
    ctx.translate(wx + ww, wy);
    ctx.scale(-1, 1);
    ctx.drawImage(webcamVideo, 0, 0, ww, wh);
    ctx.restore();
    ctx.save();
    roundRectPath(ctx, wx, wy, ww, wh, rad);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(2, Math.round(ww * 0.012));
    ctx.stroke();
    ctx.restore();
  }

  async function abort() {
    if (finishing) return;
    finishing = true;
    clearInterval(timerId);
    if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
    try {
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
    } catch (_) { /* ignore */ }
    stopTracks();
    try { await window.opencap.invoke('video:cancel'); } catch (_) { /* ignore */ }
  }

  async function save() {
    if (finishing || !recorder) return;
    finishing = true;
    clearInterval(timerId);
    const finalize = async () => {
      try { await chunksChain; } catch (_) { /* ignore */ }
      stopTracks();
      try { await window.opencap.invoke('video:finish'); } catch (_) { /* ignore */ }
    };
    if (recorder.state === 'inactive') {
      finalize();
      return;
    }
    recorder.onstop = () => { finalize(); };
    try {
      recorder.stop();
    } catch (_) {
      finalize();
    }
  }

  pauseBtn.addEventListener('click', () => {
    if (finishing || !recorder) return;
    if (!paused) {
      paused = true;
      uiState = 'paused';
      elapsed += performance.now() - runStart;
      try { recorder.pause(); } catch (_) { /* ignore */ }
      window.opencap.invoke('video:frameState', 'paused').catch(() => {});
      rootEl.classList.add('paused');
      pauseBtn.innerHTML = icon('play');
      pauseBtn.title = t("Reprendre l'enregistrement");
      stateEl.textContent = t('En pause');
      timeEl.textContent = fmtTime(elapsed);
    } else {
      paused = false;
      uiState = 'recording';
      runStart = performance.now();
      try { recorder.resume(); } catch (_) { /* ignore */ }
      window.opencap.invoke('video:frameState', 'recording').catch(() => {});
      rootEl.classList.remove('paused');
      pauseBtn.innerHTML = icon('pause');
      pauseBtn.title = t('Mettre en pause');
      stateEl.textContent = t('Enregistrement…');
    }
  });
  stopBtn.addEventListener('click', () => save());
  cancelBtn.addEventListener('click', () => abort());

  micBtn.addEventListener('click', () => {
    if (uiState !== 'ready' || finishing) return;
    micOn = !micOn;
    micBtn.classList.toggle('active', micOn);
  });

  soundBtn.addEventListener('click', () => {
    if (uiState !== 'ready' || finishing) return;
    soundOn = !soundOn;
    soundBtn.classList.toggle('active', soundOn);
  });

  camBtn.addEventListener('click', async () => {
    if (uiState !== 'ready' || finishing) return;
    if (!webcamOn) {
      const ok = await window.opencap.invoke('webcam:open');
      if (ok) {
        webcamOn = true;
        camBtn.classList.add('active');
      }
    } else {
      webcamOn = false;
      camBtn.classList.remove('active');
      try { await window.opencap.invoke('webcam:close'); } catch (_) { /* ignore */ }
    }
  });

  // The user asks to start: show the 3-second countdown over the area.
  recordBtn.addEventListener('click', async () => {
    if (uiState !== 'ready' || finishing) return;
    uiState = 'countdown';
    recordBtn.disabled = true;
    camBtn.disabled = true;
    micBtn.disabled = true;
    soundBtn.disabled = true;
    // Remember where the webcam preview sits, then hide it so it is not captured.
    if (webcamOn) {
      try {
        webcamRect = await window.opencap.invoke('webcam:rect');
        await window.opencap.invoke('webcam:close');
      } catch (_) { webcamRect = null; }
    }
    rootEl.classList.remove('idle');
    rootEl.classList.add('counting');
    stateEl.textContent = t('Enregistrement…');
    let n = 3;
    timeEl.textContent = String(n);
    cdTimer = setInterval(() => {
      n -= 1;
      if (n >= 1) timeEl.textContent = String(n);
    }, 1000);
    try {
      await window.opencap.invoke('video:countdown', { displayId, rect });
    } catch (_) { /* ignore */ }
  });

  // Main sends this when the countdown is over.
  window.opencap.on('recorder:start', () => {
    if (uiState !== 'countdown') return;
    if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
    uiState = 'recording';
    elapsed = 0;
    paused = false;
    runStart = performance.now();
    rootEl.classList.remove('counting');
    camBtn.hidden = true;
    micBtn.hidden = true;
    soundBtn.hidden = true;
    recordBtn.hidden = true;
    pauseBtn.hidden = false;
    stopBtn.hidden = false;
    timeEl.textContent = '00:00';
    stateEl.textContent = t('Enregistrement…');
    boot();
  });

  async function boot() {
    try {
      const src = await window.opencap.invoke('video:source', displayId);
      if (!src || !src.id) throw new Error('no screen source');

      const videoConstraints = {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: src.id,
          maxWidth: src.size.width,
          maxHeight: src.size.height,
          maxFrameRate: 30
        }
      };
      // Computer sound (Windows loopback): captured together with the screen.
      mediaStream = null;
      if (soundOn) {
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            audio: { mandatory: { chromeMediaSource: 'desktop' } },
            video: videoConstraints
          });
        } catch (_) {
          mediaStream = null;
        }
      }
      if (!mediaStream) {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: videoConstraints });
      }

      const video = document.createElement('video');
      video.muted = true;
      video.srcObject = mediaStream;
      await video.play();
      for (let i = 0; i < 120 && !video.videoWidth; i++) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }

      const vw = video.videoWidth || src.size.width;
      const vh = video.videoHeight || src.size.height;
      const kx = vw / src.size.width;
      const ky = vh / src.size.height;
      let cx = Math.max(0, Math.min(vw - 2, Math.round(rect.x * kx)));
      let cy = Math.max(0, Math.min(vh - 2, Math.round(rect.y * ky)));
      let cw = Math.min(Math.max(2, Math.round(rect.width * kx)), vw - cx);
      let ch = Math.min(Math.max(2, Math.round(rect.height * ky)), vh - cy);
      cw -= cw % 2;
      ch -= ch % 2;
      if (cw < 2) cw = 2;
      if (ch < 2) ch = 2;

      // Optional audio: microphone (voice) and computer sound, mixed together.
      const audioTracks = [];
      try {
        const audioSources = [];
        if (soundOn) {
          const sysTrack = mediaStream.getAudioTracks()[0];
          if (sysTrack) audioSources.push(new MediaStream([sysTrack]));
        }
        if (micOn) {
          try {
            const micOpts = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
            if (micId) micOpts.deviceId = { exact: micId };
            try {
              micStream = await navigator.mediaDevices.getUserMedia({ audio: micOpts, video: false });
            } catch (_) {
              if (!micId) throw _;
              // Saved microphone is missing: fall back to the default microphone.
              micStream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
                video: false
              });
            }
            if (micStream.getAudioTracks().length) audioSources.push(micStream);
            else { micStream = null; }
          } catch (_) {
            micStream = null;
          }
        }
        if (audioSources.length) {
          const AC = window.AudioContext || window.webkitAudioContext;
          audioCtx = new AC();
          try { await audioCtx.resume(); } catch (_) { /* ignore */ }
          const dest = audioCtx.createMediaStreamDestination();
          for (const st of audioSources) {
            const node = audioCtx.createMediaStreamSource(st);
            const gain = audioCtx.createGain();
            gain.gain.value = 1;
            node.connect(gain);
            gain.connect(dest);
          }
          dest.stream.getAudioTracks().forEach((tr) => audioTracks.push(tr));
        }
      } catch (_) { /* record video only if audio fails */ }

      // Optional webcam stream, drawn over the screen frame.
      if (webcamOn && webcamRect) {
        try {
          const camOpts = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
          if (camId) camOpts.deviceId = { exact: camId };
          try {
            webcamStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: camOpts });
          } catch (_) {
            if (!camId) throw _;
            // Saved camera is missing: fall back to the default camera.
            webcamStream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }
            });
          }
          webcamVideo = document.createElement('video');
          webcamVideo.muted = true;
          webcamVideo.srcObject = webcamStream;
          await webcamVideo.play();
          for (let i = 0; i < 100 && !webcamVideo.videoWidth; i++) {
            await new Promise((resolve) => setTimeout(resolve, 25));
          }
          if (!webcamVideo.videoWidth) { webcamVideo = null; webcamStream = null; }
        } catch (_) {
          webcamVideo = null;
          webcamStream = null;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      drawAlive = true;
      // Let the browser capture the canvas by itself: it sends a frame each
      // time the picture changes, up to 30 fps. The manual requestFrame() call
      // used before stopped delivering frames after a while on long recordings,
      // which cut the video off while the sound kept going.
      canvasStream = canvas.captureStream(30);

      // Draw at a steady 30 fps, independent of the screen frame rate. The screen
      // capture only sends frames when the image changes, so tying the webcam to
      // it froze the webcam on a still area.
      const frameMs = 1000 / 30;
      let nextDraw = performance.now() + frameMs;
      let tick = 0;
      // Change 2 pixels in the bottom-right corner so the capture still sees a
      // new picture when nothing moves (still screen or stopped camera).
      const nudge = () => {
        tick++;
        ctx.save();
        ctx.fillStyle = tick % 2 ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)';
        ctx.fillRect(cw - 2, ch - 2, 2, 2);
        ctx.restore();
      };
      const drawNow = (force) => {
        if (!drawAlive) return;
        try {
          ctx.drawImage(video, cx, cy, cw, ch, 0, 0, cw, ch);
          drawWebcam(ctx, cw, ch);
          if (force) nudge();
        } catch (_) { /* ignore */ }
      };
      // With a webcam overlay, draw once per webcam frame: the picture then
      // follows the camera cadence. Some cameras send fewer than 30 frames per
      // second (for example 20 fps in low light), so a fixed 30 fps grid made
      // the webcam jump from 33 to 67 ms between pictures.
      let camDriven = false;
      let lastCamDraw = 0;
      if (webcamVideo && typeof webcamVideo.requestVideoFrameCallback === 'function') {
        const onCamFrame = () => {
          if (!drawAlive) return;
          lastCamDraw = performance.now();
          drawNow(false);
          try { webcamVideo.requestVideoFrameCallback(onCamFrame); } catch (_) { /* ignore */ }
        };
        try {
          webcamVideo.requestVideoFrameCallback(onCamFrame);
          camDriven = true;
        } catch (_) { camDriven = false; }
      }
      if (camDriven) {
        // Safety net: keep recording the screen if the camera stops sending frames.
        const watchdog = () => {
          if (!drawAlive) return;
          if (performance.now() - lastCamDraw > 200) drawNow(true);
          drawTimer = setTimeout(watchdog, 33);
        };
        drawTimer = setTimeout(watchdog, 33);
      } else {
        const draw = () => {
          if (!drawAlive) return;
          drawNow(true);
          const now = performance.now();
          nextDraw += frameMs;
          if (nextDraw < now - frameMs * 2) nextDraw = now + frameMs;
          drawTimer = setTimeout(draw, Math.max(0, nextDraw - now));
        };
        draw();
      }

      for (const tr of audioTracks) {
        try { canvasStream.addTrack(tr); } catch (_) { /* ignore */ }
      }
      const hasAudio = audioTracks.length > 0;
      const mp4Mimes = hasAudio
        ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4']
        : ['video/mp4;codecs=avc1', 'video/mp4'];
      const webmMimes = hasAudio
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const supported = (list) => list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
      let ext = wantFmt;
      let mime = supported(ext === 'mp4' ? mp4Mimes : webmMimes);
      if (!mime && ext === 'mp4') {
        // MP4 is not available on this machine: fall back to WebM.
        ext = 'webm';
        mime = supported(webmMimes);
      }
      recorder = mime
        ? new MediaRecorder(canvasStream, { mimeType: mime, videoBitsPerSecond: 5000000 })
        : new MediaRecorder(canvasStream);

      await window.opencap.invoke('video:begin', { ext });

      recorder.ondataavailable = (e) => {
        if (!e.data || !e.data.size) return;
        const blob = e.data;
        chunksChain = chunksChain
          .then(async () => {
            const buf = await blob.arrayBuffer();
            await window.opencap.invoke('video:chunk', new Uint8Array(buf));
          })
          .catch(() => {});
      };
      recorder.onerror = () => { abort(); };
      recorder.start(1000);

      runStart = performance.now();
    } catch (err) {
      stateEl.textContent = t("La vidéo n'a pas pu être enregistrée.");
      stopTracks();
      setTimeout(() => { abort(); }, 1500);
    }
  }

  window.addEventListener('beforeunload', () => {
    clearInterval(timerId);
    if (cdTimer) clearInterval(cdTimer);
    stopTracks();
  });
};
