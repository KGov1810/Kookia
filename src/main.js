import './styles/index.css';
import * as store from './data/store/index.js';
import { wireEvents } from './views/app/events.js';
import { render } from './views/app/navigation.js';
import { onStoreChange } from './views/app/router.js';

function boot() {
  wireEvents();
  store.subscribe(onStoreChange);
  render();
  store.start();
  markReady();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    navigator.serviceWorker.ready.then((registration) => registration.active?.postMessage('cleanup')).catch(() => {});
  }
}

function markReady() {
  window.__kookiaReady = true;
  document.getElementById('boot-help')?.remove();
  try {
    sessionStorage.removeItem('kookia.reload');
  } catch {
  }
}

boot();
