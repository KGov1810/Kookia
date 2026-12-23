import { setDoc, writeBatch } from 'firebase/firestore';
import { DAY, addDays, hasDate, isoInDays, parseISODate, startOfDay, toISODate } from '../../services/dates/dates.js';
import { fridgeEstimable } from '../../services/stock/fridge-days.js';
import { remainingOf } from '../../services/stock/opened.js';
import { dateKindOf, estimateFreshDays, freezerLimit, isDateEstimated, keptCold } from '../../services/stock/stock-dates.js';
import { db } from './connection.js';
import { reportMemoryError } from './errors.js';
import { memoryKeys, priceKeys } from './memory-keys.js';
import { state } from './state.js';
import { canWrite, ref, write } from './writes.js';

const MAX_DAYS = 365;

export function learnedShelfDays(product) {
  for (const key of memoryKeys(product)) {
    const days = Number(state.shelfDays[key]?.days);
    if (Number.isInteger(days) && days >= 1 && days <= MAX_DAYS) return days;
  }
  return null;
}

export function estimatedDays(product) {
  const learned = fridgeEstimable(product.category, product.location) ? learnedShelfDays(product) : null;
  return learned ?? estimateFreshDays(product.name, product.location || 'frigo', product.category || '', keptCold(product));
}

export function initialDates(product) {
  const location = product.location || 'frigo';
  if (location === 'congelateur') {
    const today = isoInDays(0);
    return { dateKind: 'congele', frozenAt: today, expiry: freezerLimit(product.category, today) };
  }
  if (isDateEstimated({ ...product, location })) return { dateKind: 'estimee', expiry: isoInDays(estimatedDays({ ...product, location })), frozenAt: '' };
  return { dateKind: location === 'placard' ? 'aucune' : 'dlc', expiry: '', frozenAt: '' };
}

export function rememberShelfLife(product) {
  if (!canWrite() || (product.location || 'frigo') !== 'frigo') return;
  if (!['dlc', 'ddm'].includes(dateKindOf(product)) || !hasDate(product.expiry)) return;
  if (remainingOf(product) < 1 || product.openedAt) return;
  const bought = startOfDay(new Date(product.createdAt || Date.now()));
  const days = Math.round((parseISODate(product.expiry) - bought) / DAY);
  if (days < 1 || days > MAX_DAYS) return;
  const entries = {};
  for (const key of priceKeys(product)) {
    if (state.shelfDays[key]?.days !== days) entries[key] = { days, at: Date.now() };
  }
  if (!Object.keys(entries).length) return;
  state.shelfDays = { ...state.shelfDays, ...entries };
  setDoc(ref('prix', 'dates'), { entries }, { merge: true }).catch(reportMemoryError);
}

const estimated = new Set();

export function estimateMissingDates() {
  if (!canWrite() || !state.productsLoaded || !state.shelfDaysLoaded) return;
  const todo = state.products.filter((p) => !estimated.has(p.id) && !hasDate(p.expiry)
    && !['aucune', 'congele'].includes(dateKindOf(p)) && fridgeEstimable(p.category, p.location));
  if (!todo.length) return;
  const batch = writeBatch(db);
  todo.forEach((p) => {
    estimated.add(p.id);
    const added = startOfDay(new Date(p.createdAt || Date.now()));
    batch.update(ref('produits', p.id), { dateKind: 'estimee', expiry: toISODate(addDays(added, estimatedDays(p))) });
  });
  write(batch.commit());
}
