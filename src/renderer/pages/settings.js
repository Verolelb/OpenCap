window.PAGES = window.PAGES || {};

window.PAGES.settings = function (root, params) {
  const hotkeyRows = [
    { key: 'region', icon: 'region', label: 'Capturer une région' },
    { key: 'fullscreen', icon: 'fullscreen', label: 'Plein écran' },
    { key: 'window', icon: 'window', label: 'Fenêtre' },
    { key: 'fixed', icon: 'fixed', label: 'Région fixe' },
    { key: 'freehand', icon: 'freehand', label: 'Main levée' },
    { key: 'repeat', icon: 'repeat', label: 'Répéter la dernière capture' },
    { key: 'video', icon: 'video', label: 'Enregistrer une vidéo' },
    { key: 'videofixed', icon: 'video', label: 'Vidéo en région fixe' },
    { key: 'colorpicker', icon: 'eyedropper', label: 'Pipette de couleur' },
    { key: 'magnifier', icon: 'magnifier', label: 'Loupe' },
    { key: 'ruler', icon: 'ruler', label: 'Règle / repères' },
    { key: 'whiteboard', icon: 'whiteboard', label: 'Tableau blanc' },
    { key: 'home', icon: 'star', label: 'Ouvrir OpenCap' }
  ];

  root.innerHTML = `
    <div class="app-shell">
      <header class="titlebar">
        <div class="brand">${icon('logo')} OpenCap <span class="title">${t('— Paramètres')}</span></div>
        <div class="spacer"></div>
        <button class="win-btn danger" id="btn-close" title="${t('Fermer')}">${icon('close')}</button>
      </header>
      <div class="settings-scroll">
        <section class="panel">
          <h2>${t('Raccourcis clavier')}</h2>
          <p class="sub">${t('Cliquez sur un raccourci puis appuyez sur la combinaison de votre choix. Échap annule, Retour arrière efface.')}</p>
          <div class="hotkey-grid">
            ${hotkeyRows.map((r) => `
              <div class="hotkey-row">
                <div class="hl">${icon(r.icon)}<span>${t(r.label)}</span></div>
                <div class="hr"><button class="hk-btn" data-key="${r.key}"></button></div>
              </div>`).join('')}
          </div>
          <div class="hk-conflict-note" id="conflict-note" style="display:none"></div>
          <div style="margin-top:12px; display:flex; gap:8px;">
            <button class="btn sm" id="reset-hotkeys">${t('Réinitialiser les raccourcis')}</button>
          </div>
        </section>

        <section class="panel">
          <h2>${t('Capture')}</h2>
          <p class="sub">${t('Choisissez ce qui se passe après chaque capture.')}</p>
          <div class="field-row">
            <div class="fl">${t('Action après capture')}<small>${t("Ouvrir l'éditeur, copier, enregistrer, ou les deux.")}</small></div>
            <div class="fr">
              <select class="select" id="sel-output">
                <option value="editor">${t("Ouvrir dans l'éditeur")}</option>
                <option value="clipboard">${t('Copier dans le presse-papiers')}</option>
                <option value="save">${t('Enregistrer un fichier')}</option>
                <option value="both">${t('Enregistrer + copier')}</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Fenêtre après la capture')}<small>${t("Fenêtre principale d'OpenCap une fois la capture terminée.")}</small></div>
            <div class="fr">
              <select class="select" id="sel-after-capture">
                <option value="tray">${t('Rester dans la barre de notifications')}</option>
                <option value="show">${t('Revenir à l\'écran')}</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t("Format d'enregistrement")}<small>${t("Utilisé pour l'enregistrement automatique.")}</small></div>
            <div class="fr">
              <select class="select" id="sel-format">
                <option value="png">${t('PNG (sans perte)')}</option>
                <option value="jpg">${t('JPEG (plus léger)')}</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Format vidéo')}<small>${t("Utilisé pour l'enregistrement vidéo.")}</small></div>
            <div class="fr">
              <select class="select" id="sel-video-format">
                <option value="mp4">MP4 (H.264)</option>
                <option value="webm">WebM (VP9)</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Superposer la webcam')}<small>${t("Ajoute votre webcam dans la vidéo. Déplacez la fenêtre de prévisualisation où vous voulez avant de lancer l'enregistrement.")}</small></div>
            <div class="fr">
              <label class="toggle">
                <input type="checkbox" id="webcam-overlay" />
                <span class="track"></span>
              </label>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Source de la webcam')}<small>${t('Choisissez la caméra et le micro utilisés pour la vidéo.')}</small></div>
            <div class="fr">
              <select class="select" id="sel-cam-device">
                <option value="">${t('Par défaut (Windows)')}</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Source du micro')}</div>
            <div class="fr">
              <select class="select" id="sel-mic-device">
                <option value="">${t('Par défaut (Windows)')}</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Enregistrer le micro')}<small>${t('Ajoute votre voix au son de la vidéo.')}</small></div>
            <div class="fr">
              <label class="toggle">
                <input type="checkbox" id="audio-mic" />
                <span class="track"></span>
              </label>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t("Enregistrer le son de l'ordinateur")}<small>${t('Ajoute le son qui sort de vos haut-parleurs (navigateur, musique, applications).')}</small></div>
            <div class="fr">
              <label class="toggle">
                <input type="checkbox" id="audio-sound" />
                <span class="track"></span>
              </label>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Dossier des captures')}<small>${t('Les fichiers sont nommés Capture_date_heure.')}</small></div>
            <div class="fr">
              <div class="path-display" id="save-dir"></div>
              <button class="btn sm" id="btn-choose-dir">${t('Choisir…')}</button>
              <button class="btn sm" id="btn-open-dir">${t('Ouvrir')}</button>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Délai avant capture')}<small>${t("Laisse le temps de préparer l'écran.")}</small></div>
            <div class="fr">
              <input class="num-input" id="num-delay" type="number" min="0" max="10" step="1" />
              <span class="muted">${t('secondes')}</span>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Taille de la région fixe')}<small>${t('Largeur × hauteur en pixels.')}</small></div>
            <div class="fr">
              <input class="num-input" id="num-fw" type="number" min="20" max="8000" step="10" />
              <span class="muted">×</span>
              <input class="num-input" id="num-fh" type="number" min="20" max="8000" step="10" />
            </div>
          </div>
        </section>

        <section class="panel">
          <h2>${t('Démarrage')}</h2>
          <p class="sub">${t('OpenCap se lance avec Windows et reste dans la barre de notifications.')}</p>
          <div class="field-row">
            <div class="fl">${t('Langue')}<small>${t("Langue de l'interface. Automatique suit la langue d'affichage de Windows.")}</small></div>
            <div class="fr">
              <select class="select" id="sel-language">
                <option value="auto">${t('Automatique (Windows)')}</option>
                ${window.I18N.LANGS.map((l) => `<option value="${l.code}">${l.label}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Démarrer avec Windows')}<small>${t("L'icône apparaît dans la zone de notification, sans fenêtre.")}</small></div>
            <div class="fr">
              <label class="toggle">
                <input type="checkbox" id="auto-start" />
                <span class="track"></span>
              </label>
            </div>
          </div>
          <div class="field-row">
            <div class="fl">${t('Mises à jour')}<small id="update-status">${t('OpenCap vérifie GitHub automatiquement au démarrage.')}</small></div>
            <div class="fr">
              <button class="btn sm" id="btn-update">${t('Vérifier les mises à jour')}</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;

  const $ = (sel) => root.querySelector(sel);
  let state = null;
  let recordingKey = null;
  const deviceIds = { cam: [], mic: [] };

  // List cameras and microphones, then offer them as sources for the video.
  async function loadDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    let devices = [];
    try { devices = await navigator.mediaDevices.enumerateDevices(); } catch (_) { devices = []; }
    const cams = devices.filter((d) => d.kind === 'videoinput');
    const mics = devices.filter((d) => d.kind === 'audioinput');
    // Windows hides the device names until the page gets a media permission.
    if ((cams.length > 1 || mics.length > 1) && ![...cams, ...mics].some((d) => d.label)) {
      try {
        const unlock = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        unlock.getTracks().forEach((tr) => tr.stop());
        devices = await navigator.mediaDevices.enumerateDevices();
      } catch (_) { /* keep the unnamed list */ }
    }
    const vids = devices.filter((d) => d.kind === 'videoinput');
    const auds = devices.filter((d) => d.kind === 'audioinput');
    deviceIds.cam = vids.map((d) => d.deviceId);
    deviceIds.mic = auds.map((d) => d.deviceId);
    const fill = (el, list, fallbackName) => {
      el.innerHTML = `<option value="">${t('Par défaut (Windows)')}</option>` + list.map((d, i) =>
        `<option value="${d.deviceId}">${(d.label || `${fallbackName} ${i + 1}`).replace(/</g, '&lt;')}</option>`).join('');
    };
    fill($('#sel-cam-device'), vids, t('Caméra'));
    fill($('#sel-mic-device'), auds, t('Microphone'));
    if (state) applyState(state);
  }

  function applyState(newState) {
    if (window.I18N && newState.lang && newState.lang !== window.I18N.getLang()) {
      location.reload();
      return;
    }
    state = newState;
    const s = state.settings;
    $('#sel-language').value = s.language || 'auto';
    $('#sel-output').value = s.output;
    $('#sel-after-capture').value = s.afterCaptureWindow || 'show';
    $('#sel-format').value = s.format;
    $('#sel-video-format').value = s.videoFormat === 'webm' ? 'webm' : 'mp4';
    $('#webcam-overlay').checked = !!s.webcamOverlay;
    $('#sel-cam-device').value = deviceIds.cam.includes(s.webcamDevice) ? s.webcamDevice : '';
    $('#sel-mic-device').value = deviceIds.mic.includes(s.micDevice) ? s.micDevice : '';
    $('#audio-mic').checked = s.audioMic !== false;
    $('#audio-sound').checked = s.audioSound !== false;
    $('#num-delay').value = s.delay;
    $('#num-fw').value = s.fixedWidth;
    $('#num-fh').value = s.fixedHeight;
    $('#save-dir').textContent = s.saveDir;
    $('#save-dir').title = s.saveDir;
    $('#auto-start').checked = !!state.autoStart;

    let conflictCount = 0;
    root.querySelectorAll('.hk-btn').forEach((btn) => {
      const key = btn.dataset.key;
      const accel = s.hotkeys[key];
      const conflict = state.conflicts && state.conflicts[key];
      if (conflict) conflictCount++;
      if (recordingKey === key) return;
      btn.textContent = accel ? fmtAccel(accel) : t('Non défini');
      btn.classList.toggle('conflict', !!conflict);
      btn.classList.toggle('empty', !accel);
      btn.title = conflict ? t('Indisponible : ce raccourci est déjà pris par Windows ou une autre application.') : '';
    });
    const note = $('#conflict-note');
    if (conflictCount > 0) {
      note.style.display = 'block';
      note.textContent = t("{n} raccourci(s) n'ont pas pu être enregistrés car ils sont déjà utilisés. Choisissez une autre combinaison.", { n: conflictCount });
    } else {
      note.style.display = 'none';
    }
  }

  async function refresh() {
    const st = await window.opencap.invoke('state:get');
    applyState(st);
  }

  async function patch(p) {
    const st = await window.opencap.invoke('state:set', p);
    applyState(st);
  }

  function codeToKey(e) {
    const code = e.code || '';
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit[0-9]$/.test(code)) return code.slice(5);
    if (/^Numpad[0-9]$/.test(code)) return 'num' + code.slice(6);
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) return code;
    if (code === 'PrintScreen') return 'PrintScreen';
    const map = {
      Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
      Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      Space: 'Space', Tab: 'Tab', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
      Insert: 'Insert', Delete: 'Delete', Backspace: 'Backspace', Enter: 'Return', NumpadAdd: 'numadd',
      NumpadSubtract: 'numsub', NumpadMultiply: 'nummult', NumpadDivide: 'numdiv'
    };
    return map[code] || null;
  }

  function buildAccel(e) {
    if (/^(Control|Shift|Alt|Meta)(Left|Right)$/.test(e.code || '')) return null;
    const key = codeToKey(e);
    if (!key) return null;
    const mods = [];
    if (e.ctrlKey) mods.push('CommandOrControl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Super');
    return [...mods, key].join('+');
  }

  root.addEventListener('click', async (e) => {
    const hkBtn = e.target.closest('.hk-btn');
    if (hkBtn) {
      if (recordingKey === hkBtn.dataset.key) {
        stopRecording();
        return;
      }
      stopRecording();
      recordingKey = hkBtn.dataset.key;
      root.querySelectorAll('.hk-btn').forEach((b) => b.classList.remove('recording'));
      hkBtn.classList.add('recording');
      hkBtn.textContent = t('Appuyez sur une combinaison…');
      window.addEventListener('keydown', onRecordKey, true);
      return;
    }

    const out = e.target.closest('#sel-output');
    if (out) return patch({ output: out.value });

    if (e.target.closest('#reset-hotkeys')) {
      const st = await window.opencap.invoke('state:resetHotkeys');
      applyState(st);
      return;
    }
    if (e.target.closest('#btn-choose-dir')) {
      const dir = await window.opencap.invoke('dir:choose', state.settings.saveDir);
      if (dir) await patch({ saveDir: dir });
      return;
    }
    if (e.target.closest('#btn-open-dir')) {
      await window.opencap.invoke('dir:open', state.settings.saveDir);
      return;
    }
    if (e.target.closest('#btn-update')) {
      const status = $('#update-status');
      const btn = e.target.closest('#btn-update');
      btn.disabled = true;
      status.textContent = t('Recherche d\'une mise à jour…');
      try {
        const res = await window.opencap.invoke('updater:check');
        status.textContent = (res && res.message) || t('Aucune réponse.');
        if (res && res.url) window.opencap.send('link:open', res.url);
      } catch (_) {
        status.textContent = t('Impossible de vérifier les mises à jour.');
      }
      btn.disabled = false;
      return;
    }
    if (e.target.closest('#btn-close')) {
      window.opencap.send('win:close');
    }
  });

  function stopRecording() {
    recordingKey = null;
    window.removeEventListener('keydown', onRecordKey, true);
    if (state) applyState(state);
  }

  async function onRecordKey(e) {
    if (!recordingKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      stopRecording();
      return;
    }
    if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      const key = recordingKey;
      stopRecording();
      await patch({ hotkeys: { [key]: '' } });
      return;
    }
    const accel = buildAccel(e);
    if (!accel) return;
    const key = recordingKey;
    stopRecording();
    const st = await window.opencap.invoke('state:set', { hotkeys: { [key]: accel } });
    applyState(st);
  }

  root.addEventListener('change', async (e) => {
    if (e.target.id === 'sel-language') await patch({ language: e.target.value });
    if (e.target.id === 'sel-after-capture') await patch({ afterCaptureWindow: e.target.value });
    if (e.target.id === 'sel-format') await patch({ format: e.target.value });
    if (e.target.id === 'sel-video-format') await patch({ videoFormat: e.target.value });
    if (e.target.id === 'webcam-overlay') await patch({ webcamOverlay: e.target.checked });
    if (e.target.id === 'sel-cam-device') await patch({ webcamDevice: e.target.value });
    if (e.target.id === 'sel-mic-device') await patch({ micDevice: e.target.value });
    if (e.target.id === 'audio-mic') await patch({ audioMic: e.target.checked });
    if (e.target.id === 'audio-sound') await patch({ audioSound: e.target.checked });
    if (e.target.id === 'num-delay') await patch({ delay: Math.max(0, Math.min(10, parseInt(e.target.value, 10) || 0)) });
    if (e.target.id === 'num-fw') await patch({ fixedWidth: Math.max(20, parseInt(e.target.value, 10) || 400) });
    if (e.target.id === 'num-fh') await patch({ fixedHeight: Math.max(20, parseInt(e.target.value, 10) || 300) });
    if (e.target.id === 'auto-start') await patch({ autoStart: e.target.checked });
  });

  $('#btn-close').addEventListener('click', () => window.opencap.send('win:close'));

  refresh();
  loadDevices();
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
    navigator.mediaDevices.addEventListener('devicechange', loadDevices);
  }
  window.opencap.on('state:changed', applyState);
};
