import { setDoc } from 'firebase/firestore';
import { fromShoppingEntry } from '../../services/quantities/quantities.js';
import { aisleOfCategory, orderedAisles } from '../../services/stock/aisles.js';
import { guessCategory } from '../../services/stock/categorization.js';
import { reportMemoryError } from './errors.js';
import { rememberedPlacement, rememberPlacement } from './placements.js';
import { emit, state } from './state.js';
import { canWrite, ref } from './writes.js';

export function aisleOrder() {
  return orderedAisles(state.aisleOrder);
}

export function saveAisleOrder(order) {
  if (!canWrite()) return;
  state.aisleOrder = orderedAisles(order);
  emit('aisles');
  setDoc(ref('prix', 'rayons'), { order: state.aisleOrder, at: Date.now() }).catch(reportMemoryError);
}

const baseName = (item) => fromShoppingEntry(item).name;

export function shoppingAisle(item) {
  const memo = rememberedPlacement({ name: baseName(item) });
  return memo.aisle ?? aisleOfCategory(memo.category ?? guessCategory(baseName(item)));
}

export function rememberAisle(item, aisle) {
  if (aisle === shoppingAisle(item)) return;
  rememberPlacement({ name: baseName(item) }, { aisle });
  emit('aisles');
}
