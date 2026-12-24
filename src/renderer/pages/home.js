window.PAGES = window.PAGES || {};

window.PAGES.home = function (root, params) {
  const hk = (key) => `<span class="kbd" data-hk="${key}"></span>`;

  const captureCards = [
    { tool: 'region', icon: 'region', cls: 'c1', title: 'Région', desc: 'Glissez pour entourer la zone à capturer.', hk: 'region' },
    { tool: 'fullscreen', icon: 'fullscreen', cls: 'c2', title: 'Plein écran', desc: 'Capture tout l\'écran où se trouve la souris.', hk: 'fullscreen' },
    { tool: 'window', icon: 'window', cls: 'c3', title: 'Fenêtre', desc: 'Choisissez une fenêtre ouverte dans une grille.', hk: 'window' },
    { tool: 'fixed', icon: 'fixed', cls: 'c4', title: 'Région fixe', desc: 'Un cadre de taille fixe que vous déplacez.', hk: 'fixed' },
    { tool: 'freehand', icon: 'freehand', cls: 'c5', title: 'Main levée', desc: 'Dessinez une forme libre autour de la zone.', hk: 'freehand' },
    { tool: 'repeat', icon: 'repeat', cls: 'c1', title: 'Répéter', desc: 'Refait la dernière capture avec le même cadre.', hk: 'repeat' },
    { tool: 'video', icon: 'video', cls: 'c2', title: 'Vidéo', desc: "Enregistrez l'écran ou une région en vidéo.", hk: 'video' },
    { tool: 'videofixed', icon: 'video', cls: 'c3', title: 'Vidéo (région fixe)', desc: 'Enregistrez un cadre de taille fixe que vous déplacez.', hk: 'videofixed' },
    { tool: 'audio', icon: 'sound', cls: 'c4', title: 'Audio', desc: "Enregistrez le son de l'ordinateur en WAV ou MP3.", hk: '' }
  ];

  const toolCards = [
    { tool: 'editor', icon: 'editor', cls: 'c1', title: 'Éditeur' },
    { tool: 'colorpicker', icon: 'eyedropper', cls: 'c2', title: 'Pipette', hk: 'colorpicker' },
    { tool: 'magnifier', icon: 'magnifier', cls: 'c3', title: 'Loupe', hk: 'magnifier' },
    { tool: 'ruler', icon: 'ruler', cls: 'c4', title: 'Règle', hk: 'ruler' },
    { tool: 'whiteboard', icon: 'whiteboard', cls: 'c5', title: 'Tableau blanc', hk: 'whiteboard' }
  ];

  root.innerHTML = `
    <div class="app-shell" data-page="home">
      <header class="titlebar">
        <div class="brand">${icon('logo')} OpenCap <span class="ver" id="ver-pill">1.0</span></div>
        <div class="spacer"></div>
        <div class="lang-wrap" id="lang-wrap">
          <button class="win-btn lang-btn" id="btn-lang" title="${t('Changer la langue')}" aria-label="${t('Changer la langue')}" aria-haspopup="true">
            <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18"/></svg>
            <span id="lang-code">${window.I18N.getLang().toUpperCase()}</span>
          </button>
          <div class="lang-menu" id="lang-menu" hidden>
            <div class="lang-title">${t('Choisir la langue')}</div>
            <button class="lang-item" data-lang="auto"><span>${t('Automatique (Windows)')}</span></button>
            ${window.I18N.LANGS.map((l) => `<button class="lang-item" data-lang="${l.code}"><span>${l.label}</span></button>`).join('')}
          </div>
        </div>
        <button class="win-btn" id="btn-settings" title="${t('Paramètres')}">${icon('settings')}</button>
        <button class="win-btn" id="btn-min" title="${t('Réduire')}">${icon('minimize')}</button>
        <button class="win-btn" id="btn-max" title="${t('Agrandir')}">${icon('maximize')}</button>
        <button class="win-btn danger" id="btn-close" title="${t('Fermer')}">${icon('close')}</button>
      </header>

      <div class="home-scroll">
        <section class="hero">
          <div>
            <h1>${t('Capturez à la vitesse de')} <span>${t("l'idée")}</span>.</h1>
            <p>${t("Un raccourci, une région, et l'image est prête à annoter. OpenCap reste discret dans la barre de notifications.")}</p>
          </div>
          <div class="hero-cta">
            <button class="btn primary" id="quick-region">${icon('region')} ${t('Capturer une région')} ${hk('region')}</button>
          </div>
        </section>

        <div class="update-bar" id="update-bar" hidden>
          <span class="update-ic">${icon('download')}</span>
          <span class="update-text" id="update-text"></span>
          <div class="update-actions">
            <button class="btn primary" id="update-action"></button>
            <button class="btn ghost sm" id="update-later">${t('Plus tard')}</button>
          </div>
        </div>

        <div class="section-head"><h2>${t('Capturer')}</h2><div class="line"></div></div>
        <div class="cards">
          ${captureCards.map((c) => `
            <button class="card ${c.cls}" data-tool="${c.tool}">
              <div class="card-top"><div class="glyph">${icon(c.icon)}</div></div>
              <h3>${t(c.title)}</h3>
              <p>${t(c.desc)}</p>
              ${c.hk ? hk(c.hk) : '<span class="kbd" style="visibility:hidden">—</span>'}
            </button>`).join('')}
        </div>

        <div class="section-head"><h2>${t('Outils')}</h2><div class="line"></div></div>
        <div class="cards tools">
          ${toolCards.map((c) => `
            <button class="card tool ${c.cls}" data-tool="${c.tool}">
              <div class="glyph">${icon(c.icon)}</div>
              <h3>${t(c.title)}</h3>
              ${c.hk ? hk(c.hk) : '<span class="kbd" style="visibility:hidden">—</span>'}
            </button>`).join('')}
        </div>

        <div class="home-footer">
          <div class="output-row">
            <span class="label">${t('Après la capture :')}</span>
            <div class="seg" id="output-seg">
              <button data-out="editor">${t('Éditeur')}</button>
              <button data-out="clipboard">${t('Presse-papiers')}</button>
              <button data-out="save">${t('Enregistrer')}</button>
              <button data-out="both">${t('Enregistrer + copier')}</button>
            </div>
          </div>
          <div class="footer-right">
            <div class="swatches" id="recent-colors"></div>
            <label class="toggle" title="${t("Lancer OpenCap à l'ouverture de Windows")}">
              <input type="checkbox" id="auto-start" />
              <span class="track"></span>
              <span>${t('Démarrer avec Windows')}</span>
            </label>
          </div>
        </div>

        <div class="home-bottom">
          <button class="donate-link" id="btn-donate" title="${t('Ouvrir PayPal pour soutenir OpenCap')}">
            <span class="donate-heart">♥</span> Buy me a coffee
          </button>
        </div>
      </div>
    </div>
  `;

  const $ = (sel) => root.querySelector(sel);
  let curSettings = {};
  let updateInfo = null;
  let upToDateTimer = null;
  let upToDateShown = false;

  function renderUpdate() {
    const bar = $('#update-bar');
    if (!bar) return;
    const ic = bar.querySelector('.update-ic');
    const textEl = $('#update-text');
    const actionBtn = $('#update-action');
    const laterBtn = $('#update-later');
    const st = updateInfo && updateInfo.state;
    const packaged = !!(updateInfo && updateInfo.packaged);

    if (!st || st.status !== 'uptodate') upToDateShown = false;
    if (upToDateTimer && (!st || st.status !== 'uptodate')) {
      clearTimeout(upToDateTimer);
      upToDateTimer = null;
    }
    if (!packaged || !st) {
      bar.hidden = true;
      return;
    }

    // Checking shows a small panel so the user knows what happens.
    if (st.status === 'checking') {
      bar.hidden = false;
      ic.classList.add('spin');
      textEl.textContent = t("Recherche d'une mise à jour…");
      actionBtn.hidden = true;
      laterBtn.hidden = true;
      return;
    }
    ic.classList.remove('spin');

    if (st.status === 'uptodate') {
      if (upToDateShown) {
        if (!upToDateTimer) bar.hidden = true;
        return;
      }
      upToDateShown = true;
      bar.hidden = false;
      textEl.textContent = t('OpenCap {v} est à jour.', { v: updateInfo.currentVersion || '' });
      actionBtn.hidden = true;
      laterBtn.hidden = true;
      if (!upToDateTimer) {
        upToDateTimer = setTimeout(() => {
          upToDateTimer = null;
          bar.hidden = true;
        }, 3000);
      }
      return;
    }

    const ok = st.version && ['available', 'downloading', 'downloaded'].includes(st.status);
    if (!ok || curSettings.dismissedUpdateVersion === st.version) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    if (st.status === 'downloaded') {
      textEl.textContent = t('Mise à jour {v} prête.', { v: st.version });
      actionBtn.textContent = t('Redémarrer maintenant');
      actionBtn.hidden = false;
      laterBtn.hidden = false;
    } else if (st.status === 'available' && st.portable) {
      textEl.textContent = t('Mise à jour {v} disponible.', { v: st.version });
      actionBtn.textContent = t('Télécharger');
      actionBtn.hidden = false;
      laterBtn.hidden = false;
    } else {
      textEl.textContent = t('Mise à jour {v} en cours de téléchargement… ({p} %)', { v: st.version, p: st.percent || 0 });
      actionBtn.hidden = true;
      laterBtn.hidden = true;
    }
  }

  function applyState(state) {
    if (window.I18N && state.lang && state.lang !== window.I18N.getLang()) {
      location.reload();
      return;
    }
    const s = state.settings;
    curSettings = s;
    renderUpdate();
    root.querySelectorAll('[data-hk]').forEach((el) => {
      const key = el.dataset.hk;
      const accel = s.hotkeys[key];
      const conflict = state.conflicts && state.conflicts[key];
      el.textContent = accel ? fmtAccel(accel) : t('Non défini');
      el.classList.toggle('conflict', !!conflict);
      el.title = conflict ? t('Raccourci indisponible : déjà utilisé') : '';
    });
    root.querySelectorAll('#output-seg button').forEach((b) => {
      b.classList.toggle('active', b.dataset.out === s.output);
    });
    $('#auto-start').checked = !!state.autoStart;
    if (state.version) $('#ver-pill').textContent = 'v' + state.version;
    if (state.lang) $('#lang-code').textContent = state.lang.toUpperCase();
    const pref = (s.language || 'auto');
    root.querySelectorAll('#lang-menu .lang-item').forEach((b) => {
      b.classList.toggle('active', b.dataset.lang === pref);
    });
    const colors = s.recentColors || [];
    const wrap = $('#recent-colors');
    if (!colors.length) {
      wrap.innerHTML = `<span class="muted">${t('Les couleurs copiées apparaissent ici.')}</span>`;
    } else {
      wrap.innerHTML = colors.slice(0, 8).map((c) => `<button class="swatch-dot" data-color="${c}" title="${t('Copier {c}', { c })}" style="background:${c}"></button>`).join('');
    }
  }

  root.addEventListener('click', async (e) => {
    const toolBtn = e.target.closest('[data-tool]');
    if (toolBtn) {
      await window.opencap.invoke('tool:run', toolBtn.dataset.tool);
      return;
    }
    const outBtn = e.target.closest('#output-seg button');
    if (outBtn) {
      await window.opencap.invoke('state:set', { output: outBtn.dataset.out });
      return;
    }
    const sw = e.target.closest('[data-color]');
    if (sw) {
      await window.opencap.invoke('color:copy', sw.dataset.color);
      return;
    }
    if (e.target.closest('#update-action')) {
      await window.opencap.invoke('update:restart');
      return;
    }
    if (e.target.closest('#update-later')) {
      const st = updateInfo && updateInfo.state;
      if (st && st.version) {
        $('#update-bar').hidden = true;
        await window.opencap.invoke('update:dismiss', st.version);
      }
    }
  });

  const langMenu = $('#lang-menu');
  $('#btn-lang').addEventListener('click', (e) => {
    e.stopPropagation();
    langMenu.hidden = !langMenu.hidden;
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#lang-wrap')) langMenu.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') langMenu.hidden = true;
  });
  langMenu.addEventListener('click', async (e) => {
    const item = e.target.closest('.lang-item');
    if (!item) return;
    langMenu.hidden = true;
    await window.opencap.invoke('state:set', { language: item.dataset.lang });
  });
  $('#btn-settings').addEventListener('click', () => window.opencap.invoke('tool:run', 'settings'));
  $('#btn-min').addEventListener('click', () => window.opencap.send('win:minimize'));
  const btnMax = $('#btn-max');
  function updateMaxBtn(isMax) {
    btnMax.innerHTML = icon(isMax ? 'restore' : 'maximize');
    btnMax.title = t(isMax ? 'Restaurer' : 'Agrandir');
  }
  updateMaxBtn(!!window.opencap.isMaximized());
  btnMax.addEventListener('click', () => window.opencap.send('win:toggleMax'));
  window.opencap.on('win:maximized', updateMaxBtn);
  $('#btn-close').addEventListener('click', () => window.opencap.send('win:hide'));
  $('#quick-region').addEventListener('click', () => window.opencap.invoke('tool:run', 'region'));
  $('#btn-donate').addEventListener('click', () => window.opencap.send('link:open', 'https://paypal.me/NicolasDEROUSSEAUX'));
  $('#auto-start').addEventListener('change', (e) => {
    window.opencap.invoke('state:set', { autoStart: e.target.checked });
  });

  window.opencap.invoke('state:get').then(applyState);
  window.opencap.on('state:changed', applyState);
  window.opencap.invoke('update:get').then((info) => {
    updateInfo = info || null;
    renderUpdate();
  });
  window.opencap.on('update:state', (st) => {
    updateInfo = { ...(updateInfo || {}), state: st };
    renderUpdate();
  });
};
