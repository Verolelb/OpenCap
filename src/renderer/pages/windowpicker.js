window.PAGES = window.PAGES || {};

window.PAGES.windowpicker = async function (root, params) {
  root.innerHTML = `
    <div class="app-shell" data-page="windowpicker">
      <header class="titlebar">
        <div class="brand">${icon('window')} ${t('Choisir une fenêtre')}</div>
        <div class="spacer"></div>
        <button class="win-btn danger" id="btn-close" title="${t('Fermer')}">${icon('close')}</button>
      </header>
      <div class="wp-scroll">
        <div class="wp-grid" id="wp-grid"><div class="wp-empty">${t('Chargement des fenêtres…')}</div></div>
      </div>
    </div>
  `;

  const grid = root.querySelector('#wp-grid');
  const list = await window.opencap.invoke('windows:list');

  if (!list || !list.length) {
    grid.innerHTML = `<div class="wp-empty">${t("Aucune fenêtre à capturer n'a été trouvée.")}</div>`;
    return;
  }

  grid.innerHTML = list.map((w) => `
    <button class="wp-card" data-id="${escapeHtml(w.id)}">
      <img class="wp-thumb" src="${w.dataURL}" alt="" draggable="false" />
      <div class="wp-name">
        ${w.icon ? `<img src="${w.icon}" alt="" />` : icon('window')}
        <span>${escapeHtml(w.name)}</span>
      </div>
    </button>`).join('');

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.wp-card');
    if (card) window.opencap.send('window:pick', card.dataset.id);
  });

  root.querySelector('#btn-close').addEventListener('click', () => window.opencap.send('win:close'));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.opencap.send('win:close');
  });
};
