import { collection, onSnapshot, setDoc } from 'firebase/firestore';
import { cleanPrice } from '../../services/stats/money.js';
import { db } from './connection.js';
import { reportMemoryError } from './errors.js';
import { memoryKeys, priceKeys } from './memory-keys.js';
import { emit, state } from './state.js';
import { applyTranslations } from './translations.js';
import { expireWeekPlan } from './week-plan.js';
import { canWrite, ref } from './writes.js';

export function lastKnownPrice(product) {
  for (const key of memoryKeys(product)) {
    const price = cleanPrice(state.prices[key]?.price);
    if (price !== null) return price;
  }
  return null;
}

export function rememberPrices(products) {
  if (!canWrite()) return;
  const entries = {};
  for (const product of products) {
    const price = cleanPrice(product.unitPrice);
    if (price === null) continue;
    for (const key of priceKeys(product)) {
      if (cleanPrice(state.prices[key]?.price) !== price) entries[key] = { price, at: Date.now() };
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
