import { t } from '../i18n/i18n.js';

export async function startCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error(t('device.noCamera')), { name: 'NotSupportedError' });
  }
  const attempts = [
    { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
    { audio: false, video: { facingMode: 'environment' } },
    { audio: false, video: true }
  ];
  let stream = null;
  let lastError = null;
  for (const constraints of attempts) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      break;
    } catch (error) {
      lastError = error;
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') throw error;
    }
  }
  if (!stream) throw lastError ?? new Error(t('device.cameraUnavailable'));

  video.setAttribute('playsinline', '');
  video.setAttribute('muted', '');
  video.muted = true;
  video.playsInline = true;
  video.autoplay = true;
  video.srcObject = stream;

  let playing = true;
  try {
    await video.play();
  } catch {
    playing = false;
  }
  const stop = () => {
    stream.getTracks().forEach((track) => track.stop());
    video.pause?.();
    video.srcObject = null;
  };
  return { stream, playing, stop };
}
