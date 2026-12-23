import { deleteDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { language } from '../../services/i18n/i18n.js';
import { cleanPrice } from '../../services/stats/money.js';
import { auth, db } from './connection.js';
import { errorMessage, reportMemoryError, reportStatsDenied } from './errors.js';
import { CATEGORY_VERSION } from './mappers.js';
import { readMovements, stopReading } from './movement-feed.js';
import { emit, state } from './state.js';
import { canWrite, ref } from './writes.js';

const undoable = new Map();

export function recordMovement(type, product, count = 1) {
  if (!canWrite()) return '';
  const id = crypto.randomUUID();
  setDoc(ref('mouvements', id), {
    type,
    name: (product.name ?? '').trim(),
    productId: product.id ?? '',
    category: product.category || 'autre',
    categoryVersion: CATEGORY_VERSION,
    location: product.location || 'frigo',
    count: Math.round(Math.max(0.001, Number(count) || 1) * 1000) / 1000,
    unitPrice: cleanPrice(product.unitPrice),
    by: state.settings.userName || '',
    lang: product.lang ?? language(),
    uid: auth?.currentUser?.uid ?? '',
    clientAt: Date.now(),
    at: serverTimestamp()
  }).catch(reportMemoryError);
  if (type !== 'achat' && product.id) {
    const list = undoable.get(product.id) ?? [];
    list.push(id);
    undoable.set(product.id, list.slice(-20));
  }
  return id;
}

export function cancelLastMovements(productIds) {
  if (!canWrite()) return;
  for (const productId of productIds) {
    const id = undoable.get(productId)?.pop();
    if (id) deleteDoc(ref('mouvements', id)).catch(() => {});
  }
}

let watched = null;

export function watchMovements(since) {
  const code = state.settings.householdCode;
  if (!db || !code) return;
  if (watched && watched.code === code && watched.since === since) return;
  watched = { code, since };
  state.movementsLoaded = false;
  readMovements(code, 'stats', since, (movements) => {
    state.movements = movements;
    state.movementsLoaded = true;
    state.movementsError = null;
    emit('movements');
  }, (error) => {
    state.movements = [];
    state.movementsLoaded = true;
    if (!reportStatsDenied(error)) {
      state.movementsError = errorMessage(error);
      emit('movements');
    }
  });
}

export function stopMovements() {
  stopReading('stats');
  watched = null;
  state.movements = [];
  state.movementsLoaded = false;
}
