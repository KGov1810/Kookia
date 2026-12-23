import { setDoc } from 'firebase/firestore';
import { AISLE_IDS } from '../reference/aisles.js';
import { CATEGORY_IDS } from '../reference/categories.js';
import { LOCATIONS } from '../reference/locations.js';
import { MEASURE_IDS } from '../reference/measures.js';
import { measureOverride } from '../../services/stock/measures.js';
import { reportMemoryError } from './errors.js';
import { CATEGORY_VERSION, currentCategory } from './mappers.js';
import { memoryKeys, priceKeys } from './memory-keys.js';
import { state } from './state.js';
import { canWrite, ref } from './writes.js';

export function rememberedPlacement(product) {
  const found = {};
  for (const key of memoryKeys(product)) {
    const entry = state.placements[key];
    if (!entry) continue;
    if (!found.category && CATEGORY_IDS.includes(entry.category)) found.category = currentCategory(entry.category, product.name, entry.categoryVersion);
    if (!found.location && LOCATIONS.some((l) => l.id === entry.location)) found.location = entry.location;
    if (!found.aisle && AISLE_IDS.includes(entry.aisle)) found.aisle = entry.aisle;
    if (!found.measure && MEASURE_IDS.includes(entry.measure)) found.measure = entry.measure;
  }
  return found;
}

export function rememberedMeasure(product) {
  const { measure } = rememberedPlacement(product);
  return measure ? measureOverride(product, measure) : '';
}

export function rememberPlacement(product, { category, location, aisle, measure } = {}) {
  if (!canWrite() || (!category && !location && !aisle && !measure)) return;
  const entries = {};
  for (const key of priceKeys(product)) {
    const entry = { ...(state.placements[key] ?? {}), at: Date.now() };
    if (category) Object.assign(entry, { category, categoryVersion: CATEGORY_VERSION });
    if (location) entry.location = location;
    if (aisle) entry.aisle = aisle;
    if (measure) entry.measure = measure;
    entries[key] = entry;
  }
  if (!Object.keys(entries).length) return;
  state.placements = { ...state.placements, ...entries };
  setDoc(ref('prix', 'categories'), { entries }, { merge: true }).catch(reportMemoryError);
}
