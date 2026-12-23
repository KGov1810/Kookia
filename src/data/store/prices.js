import { collection, onSnapshot, setDoc } from 'firebase/firestore';
import { cleanPrice } from '../../services/stats/money.js';
import { measureOf } from '../../services/stock/measures.js';
import { db } from './connection.js';
import { reportMemoryError } from './errors.js';
import { memoryKeys, priceKeys } from './memory-keys.js';
import { emit, state } from './state.js';
import { applyTranslations } from './translations.js';
import { expireWeekPlan } from './week-plan.js';
import { canWrite, ref } from './writes.js';

function pricedMeasure(entry, product) {
  return entry?.measure ?? measureOf({ ...product, measure: '' });
}

export function lastKnownPrice(product) {
  const measure = measureOf(product);
  for (const key of memoryKeys(product)) {
    const entry = state.prices[key];
    const price = cleanPrice(entry?.price);
    if (price !== null && pricedMeasure(entry, product) === measure) return price;
  }
  return null;
}

export function rememberPrices(products) {
  if (!canWrite()) return;
  const entries = {};
  for (const product of products) {
    const price = cleanPrice(product.unitPrice);
    if (price === null) continue;
    const measure = measureOf(product);
    for (const key of priceKeys(product)) {
      const known = state.prices[key];
      if (cleanPrice(known?.price) !== price || pricedMeasure(known, product) !== measure) entries[key] = { price, at: Date.now(), measure };
    }
  }
  if (!Object.keys(entries).length) return;
  state.prices = { ...state.prices, ...entries };
  setDoc(ref('prix', 'memoire'), { prices: entries }, { merge: true }).catch(reportMemoryError);
}

export function listenPrices(code, onLoaded = () => {}) {
  return onSnapshot(collection(db, 'foyers', code, 'prix'), (snapshot) => {
    const memo = snapshot.docs.find((d) => d.id === 'memoire');
    state.prices = memo?.data().prices ?? {};
    const placements = snapshot.docs.find((d) => d.id === 'categories')?.data().entries ?? {};
    const aisleOrder = snapshot.docs.find((d) => d.id === 'rayons')?.data().order ?? null;
    const aislesChanged = JSON.stringify([placements, aisleOrder]) !== JSON.stringify([state.placements, state.aisleOrder]);
    state.placements = placements;
    state.aisleOrder = aisleOrder;
    state.shelfDays = snapshot.docs.find((d) => d.id === 'dates')?.data().entries ?? {};
    state.shelfDaysLoaded = true;
    state.languages = snapshot.docs.find((d) => d.id === 'langues')?.data().members ?? {};
    applyTranslations(snapshot.docs.find((d) => d.id === 'traductions')?.data());
    const plan = snapshot.docs.find((d) => d.id === 'semaine')?.data() ?? null;
    if (JSON.stringify(plan) !== JSON.stringify(state.plan)) {
      state.plan = plan;
      emit('plan');
      expireWeekPlan();
    }
    if (aislesChanged) emit('aisles');
    onLoaded();
  }, reportMemoryError);
}
