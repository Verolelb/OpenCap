window.PAGES = window.PAGES || {};

window.PAGES.webcam = async function (root, params) {
  const camId = (params && params.get('camId')) || '';
  root.innerHTML = `
    <div class="cam-wrap" id="cam-wrap">
      <video class="cam-video" id="cam-video" autoplay muted playsinline></video>
      <div class="cam-msg" id="cam-msg" hidden>${t('Webcam indisponible')}</div>
    </div>
  `;

  const wrap = root.querySelector('#cam-wrap');
  const video = root.querySelector('#cam-video');
  const msg = root.querySelector('#cam-msg');

  try {
    const videoOpts = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
    if (camId) videoOpts.deviceId = { exact: camId };
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: videoOpts });
    } catch (_) {
      // Saved camera is missing: fall back to the default camera.
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } });
    }
    video.srcObject = stream;
    await video.play();
    window.addEventListener('beforeunload', () => {
      try { stream.getTracks().forEach((tr) => tr.stop()); } catch (_) { /* ignore */ }
    });
  } catch (_) {
    video.hidden = true;
    msg.hidden = false;
    wrap.classList.add('no-cam');
  }
};
