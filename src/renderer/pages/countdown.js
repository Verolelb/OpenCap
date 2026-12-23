window.PAGES = window.PAGES || {};

window.PAGES.countdown = function (root) {
  root.innerHTML = `
    <div class="cd-wrap">
      <div class="cd-ring"><span class="cd-num" id="cd-num">3</span></div>
      <div class="cd-label">${t('Enregistrement…')}</div>
    </div>
  `;

  const numEl = root.querySelector('#cd-num');
  let n = 3;
  const timer = setInterval(() => {
    n -= 1;
    if (n < 1) {
      clearInterval(timer);
      return;
    }
    numEl.textContent = String(n);
    // Restart the pop animation for each digit.
    numEl.style.animation = 'none';
    void numEl.offsetWidth;
    numEl.style.animation = '';
  }, 1000);

  window.addEventListener('beforeunload', () => clearInterval(timer));
};
