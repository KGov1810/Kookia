import { DAY } from '../../services/dates/dates.js';
import { splitItemName } from '../../services/quantities/quantities.js';
import { frequentPurchases, sameItem } from '../../services/stats/purchases.js';
import { db } from './connection.js';
import { readMovements, stopReading } from './movement-feed.js';
import { emit, state } from './state.js';

const WINDOW_DAYS = 90;
const MAX_SUGGESTIONS = 8;

let watched = null;

export function watchPurchases() {
  const code = state.settings.householdCode;
  if (!db || !code || watched === code) return;
  watched = code;
  readMovements(code, 'purchases', Date.now() - WINDOW_DAYS * DAY, (movements) => {
    state.purchases = movements.filter((m) => m.type === 'achat');
    emit('purchases');
  }, () => {
    state.purchases = [];
  });
}

export function stopPurchases() {
  stopReading('purchases');
  watched = null;
  state.purchases = [];
}

export function restockSuggestions() {
  const known = [...state.products.map((p) => p.name), ...state.shopping.map((i) => splitItemName(i.name).base)];
  return frequentPurchases(state.purchases)
    .filter((p) => !known.some((name) => sameItem(name, p.name)))
    .slice(0, MAX_SUGGESTIONS);
}
