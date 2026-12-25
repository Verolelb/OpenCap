window.PAGES = window.PAGES || {};

window.PAGES.audio = function (root, params) {
  let fmt = (params.get('fmt') || 'wav').toLowerCase() === 'mp3' ? 'mp3' : 'wav';
  let micOn = params.get('mic') === '1';
  let sysOn = params.get('sys') !== '0';
  const micId = params.get('micId') || '';

  root.innerHTML = `
    <div class="rec-root idle" id="aud-root">
      <span class="rec-dot"></span>
      <span class="rec-time" id="aud-time">00:00</span>
      <span class="rec-state" id="aud-state">${t('Prêt à enregistrer')}</span>
      <button class="rec-btn audio${micOn ? ' active' : ''}" id="aud-mic" title="${t('Enregistrer le micro')}">${icon('mic')}</button>
      <button class="rec-btn audio${sysOn ? ' active' : ''}" id="aud-sound" title="${t("Enregistrer le son de l'ordinateur")}">${icon('sound')}</button>
      <div class="aud-fmt" id="aud-fmt">
        <button data-fmt="wav" class="${fmt === 'wav' ? 'active' : ''}" title="${t('Enregistrer en WAV')}">WAV</button>
        <button data-fmt="mp3" class="${fmt === 'mp3' ? 'active' : ''}" title="${t('Enregistrer en MP3')}">MP3</button>
      </div>
      <button class="rec-btn record" id="aud-record" title="${t("Lancer l'enregistrement")}">${icon('record')}</button>
      <button class="rec-btn stop" id="aud-stop" title="${t('Arrêter et enregistrer')}" hidden>${icon('stop')}</button>
      <button class="rec-btn cancel" id="aud-close" title="${t('Fermer')}">${icon('close')}</button>
    </div>
  `;

  const rootEl = root.querySelector('#aud-root');
  const timeEl = root.querySelector('#aud-time');
  const stateEl = root.querySelector('#aud-state');
  const micBtn = root.querySelector('#aud-mic');
  const soundBtn = root.querySelector('#aud-sound');
  const fmtWrap = root.querySelector('#aud-fmt');
  const recordBtn = root.querySelector('#aud-record');
  const stopBtn = root.querySelector('#aud-stop');
  const closeBtn = root.querySelector('#aud-close');

  let uiState = 'ready'; // ready | starting | recording | saving
  let finishing = false;
  let capturing = false;
  let streams = [];
  let audioCtx = null;
  let sources = [];
  let processor = null;
  let encoder = null;
  let chain = Promise.resolve();
  let runStart = 0;

  function fmtTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
  }

  const timerId = setInterval(() => {
    if (uiState === 'recording') timeEl.textContent = fmtTime(performance.now() - runStart);
  }, 200);

  function clamp16(x) {
    const v = Math.max(-1, Math.min(1, x));
    return v < 0 ? Math.round(v * 32768) : Math.round(v * 32767);
  }

  // Send one piece of PCM or MP3 data to the main process, in order.
  function sendChunk(u8) {
    const copy = new Uint8Array(u8);
    chain = chain
      .then(async () => {
        try { await window.opencap.invoke('audio:chunk', copy); } catch (_) { /* ignore */ }
      })
      .catch(() => {});
  }

  function loadLame() {
    return new Promise((resolve, reject) => {
      if (window.lamejs) return resolve();
      const s = document.createElement('script');
      s.src = 'vendor/lame.min.js';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('encoder'));
      document.head.appendChild(s);
    });
  }

  // Loopback of what the computer plays (Windows). Electron needs a desktop
  // screen source together with the sound: an audio-only desktop request makes
  // the renderer crash, so ask for both (like the video recorder) and keep only
  // the sound track.
  async function getLoopback() {
    const src = await window.opencap.invoke('video:source', '');
    if (!src || !src.id) throw new Error('no source');
    const s = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: { chromeMediaSource: 'desktop' } },
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: src.id } }
    });
    s.getVideoTracks().forEach((tr) => tr.stop());
    return new MediaStream(s.getAudioTracks());
  }

  async function getMic() {
    const opts = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (micId) opts.deviceId = { exact: micId };
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: opts, video: false });
    } catch (err) {
      if (!micId) throw err;
      // Saved microphone is missing: fall back to the default microphone.
      return navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
    }
  }

  function releaseCapture() {
    capturing = false;
    try { if (processor) { processor.onaudioprocess = null; processor.disconnect(); } } catch (_) { /* ignore */ }
    for (const src of sources) {
      try { src.disconnect(); } catch (_) { /* ignore */ }
    }
    for (const st of streams) {
      try { st.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    }
    try { if (audioCtx) audioCtx.close(); } catch (_) { /* ignore */ }
    streams = [];
    sources = [];
    processor = null;
    audioCtx = null;
  }

  function fail() {
    clearInterval(timerId);
    releaseCapture();
    stateEl.textContent = t("Le son n'a pas pu être capturé.");
    setTimeout(() => { try { window.opencap.invoke('audio:cancel'); } catch (_) { /* ignore */ } }, 1800);
  }

  async function start() {
    if (uiState !== 'ready' || finishing) return;
    uiState = 'starting';
    recordBtn.disabled = true;
    stateEl.textContent = t('Démarrage…');
    try {
      if (fmt === 'mp3') await loadLame();

      // Capture each chosen source on its own: a source that is unavailable is
      // skipped, and the other one still records.
      const captured = [];
      if (sysOn) {
        try {
          const loop = await getLoopback();
          if (loop.getAudioTracks().length) captured.push(loop);
        } catch (_) { /* computer sound unavailable */ }
      }
      if (micOn) {
        try {
          const mic = await getMic();
          if (mic.getAudioTracks().length) captured.push(mic);
          else mic.getTracks().forEach((tr) => tr.stop());
        } catch (_) { /* microphone unavailable */ }
      }
      streams = captured;
      if (!streams.length) throw new Error('no audio track');

      const AC = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AC();
      try { await audioCtx.resume(); } catch (_) { /* ignore */ }
      const sampleRate = audioCtx.sampleRate || 48000;

      // All chosen sources feed the same processor, so Web Audio mixes them
      // together in one signal.
      processor = audioCtx.createScriptProcessor(4096, 2, 2);
      // Keep the graph running without playing the sound back (gain 0).
      const silent = audioCtx.createGain();
      silent.gain.value = 0;
      for (const st of streams) {
        const node = audioCtx.createMediaStreamSource(new MediaStream(st.getAudioTracks()));
        node.connect(processor);
        sources.push(node);
      }
      processor.connect(silent);
      silent.connect(audioCtx.destination);

      if (fmt === 'mp3') {
        if (!window.lamejs || !window.lamejs.Mp3Encoder) throw new Error('encoder');
        encoder = new window.lamejs.Mp3Encoder(2, sampleRate, 192);
      }

      processor.onaudioprocess = (e) => {
        if (!capturing) return;
        const ib = e.inputBuffer;
        const n = ib.length;
        const l = ib.getChannelData(0);
        const r = ib.numberOfChannels > 1 ? ib.getChannelData(1) : l;
        try {
          if (fmt === 'mp3') {
            if (!encoder) return;
            const li = new Int16Array(n);
            const ri = new Int16Array(n);
            for (let i = 0; i < n; i++) { li[i] = clamp16(l[i]); ri[i] = clamp16(r[i]); }
            const out = encoder.encodeBuffer(li, ri);
            if (out && out.length) sendChunk(new Uint8Array(out.buffer, out.byteOffset, out.byteLength));
          } else {
            const inter = new Int16Array(n * 2);
            for (let i = 0; i < n; i++) {
              inter[i * 2] = clamp16(l[i]);
              inter[i * 2 + 1] = clamp16(r[i]);
            }
            sendChunk(new Uint8Array(inter.buffer));
          }
        } catch (_) { /* ignore */ }
      };

      await window.opencap.invoke('audio:begin', { ext: fmt, sampleRate });

      uiState = 'recording';
      capturing = true;
      runStart = performance.now();
      rootEl.classList.remove('idle');
      timeEl.textContent = '00:00';
      stateEl.textContent = t('Enregistrement…');
      recordBtn.hidden = true;
      stopBtn.hidden = false;
      micBtn.hidden = true;
      soundBtn.hidden = true;
      fmtWrap.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    } catch (err) {
      fail();
    }
  }

  async function stop() {
    if (uiState !== 'recording' || finishing) return;
    finishing = true;
    uiState = 'saving';
    clearInterval(timerId);
    stateEl.textContent = t('Enregistrement du fichier…');
    stopBtn.disabled = true;
    capturing = false;
    try { if (processor) { processor.onaudioprocess = null; processor.disconnect(); } } catch (_) { /* ignore */ }
    for (const src of sources) {
      try { src.disconnect(); } catch (_) { /* ignore */ }
    }
    for (const st of streams) {
      try { st.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    }
    if (fmt === 'mp3' && encoder) {
      try {
        const out = encoder.flush();
        if (out && out.length) sendChunk(new Uint8Array(out.buffer, out.byteOffset, out.byteLength));
      } catch (_) { /* ignore */ }
    }
    try { await chain; } catch (_) { /* ignore */ }
    try { if (audioCtx) await audioCtx.close(); } catch (_) { /* ignore */ }
    audioCtx = null;
    try { await window.opencap.invoke('audio:finish', {}); } catch (_) { /* ignore */ }
  }

  function abort() {
    clearInterval(timerId);
    releaseCapture();
    try { window.opencap.invoke('audio:cancel'); } catch (_) { /* ignore */ }
  }

  recordBtn.addEventListener('click', () => start());
  stopBtn.addEventListener('click', () => stop());
  closeBtn.addEventListener('click', () => abort());

  // Source buttons: computer sound, microphone, or both. Keep at least one on.
  micBtn.addEventListener('click', () => {
    if (uiState !== 'ready' || finishing) return;
    if (micOn && !sysOn) return;
    micOn = !micOn;
    micBtn.classList.toggle('active', micOn);
    window.opencap.invoke('state:set', { audioBarMic: micOn }).catch(() => {});
  });

  soundBtn.addEventListener('click', () => {
    if (uiState !== 'ready' || finishing) return;
    if (sysOn && !micOn) return;
    sysOn = !sysOn;
    soundBtn.classList.toggle('active', sysOn);
    window.opencap.invoke('state:set', { audioBarSound: sysOn }).catch(() => {});
  });

  fmtWrap.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-fmt]');
    if (!b || uiState !== 'ready') return;
    fmt = b.dataset.fmt === 'mp3' ? 'mp3' : 'wav';
    fmtWrap.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x.dataset.fmt === fmt));
    window.opencap.invoke('state:set', { audioFormat: fmt }).catch(() => {});
  });

  window.addEventListener('beforeunload', () => {
    clearInterval(timerId);
    releaseCapture();
  });
};
