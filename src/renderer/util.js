(function () {
  window.fmtAccel = function (accel) {
    if (!accel) return '';
    return accel
      .split('+')
      .map((part) => {
        const p = part.trim();
        const map = {
          CommandOrControl: 'Ctrl',
          CmdOrCtrl: 'Ctrl',
          Control: 'Ctrl',
          Ctrl: 'Ctrl',
          Alt: 'Alt',
          Shift: t('Maj'),
          Super: 'Win',
          Meta: 'Win',
          PrintScreen: t('Impr. écran'),
          Up: '↑',
          Down: '↓',
          Left: '←',
          Right: '→',
          Return: t('Entrée'),
          Enter: t('Entrée'),
          Escape: t('Échap'),
          Space: t('Espace')
        };
        return map[p] || p;
      })
      .join(' + ');
  };

  window.escapeHtml = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };

  window.hexToRgb = function (hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!m) return { r: 0, g: 0, b: 0 };
    return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
  };

  window.rgbToHex = function (r, g, b) {
    return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  };
})();
