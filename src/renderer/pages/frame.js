window.PAGES = window.PAGES || {};

// Border that marks the recorded area. It is shown by the main process on top of
// the screen, lets clicks pass through and is excluded from the video capture.
window.PAGES.frame = function (root, params) {
  const pad = Math.max(0, parseInt(params.get('pad'), 10) || 0);
  const w = parseInt(params.get('w'), 10) || 0;
  const h = parseInt(params.get('h'), 10) || 0;

  root.innerHTML = `
    <div class="frame-box" id="frame-box" style="left:${pad}px; top:${pad}px; right:${pad}px; bottom:${pad}px;">
      <div class="frame-tag"><span class="frame-dot"></span><span id="frame-label">${w} × ${h}</span></div>
    </div>
  `;

  const box = root.querySelector('#frame-box');
  const label = root.querySelector('#frame-label');

  function apply(state) {
    box.classList.remove('recording', 'paused');
    if (state === 'recording') {
      box.classList.add('recording');
      label.textContent = 'REC';
    } else if (state === 'paused') {
      box.classList.add('paused');
      label.textContent = 'PAUSE';
    } else {
      label.textContent = `${w} × ${h}`;
    }
  }

  apply('ready');
  window.opencap.on('frame:state', apply);
};
