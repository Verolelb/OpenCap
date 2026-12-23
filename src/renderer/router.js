(function () {
  const params = new URLSearchParams(location.search);
  const page = params.get('page') || 'home';
  const root = document.getElementById('app');

  const load = (src) =>
    new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.body.appendChild(s);
    });

  // Apply the interface language before any page renders.
  if (window.I18N) {
    const lang = window.I18N.setLang(window.opencap.getLang());
    window.t = window.I18N.t;
    document.documentElement.lang = lang;
  }
  document.documentElement.dataset.page = page;

  load(`pages/${page}.js`)
    .then(() => {
      if (window.PAGES && typeof window.PAGES[page] === 'function') {
        window.PAGES[page](root, params);
      } else {
        root.textContent = t('Page introuvable : ') + page;
      }
    })
    .catch((err) => {
      root.textContent = t('Erreur de chargement : ') + err;
    });
})();
