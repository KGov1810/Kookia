import { cleanPrice } from '../../services/stats/money.js';
import { MEASURE_IDS } from '../reference/measures.js';
import { remainingOf } from '../../services/stock/opened.js';
import { normalizeCategory, withHerbs } from '../../services/stock/categorization.js';
import { measureOverride, pickMeasure, splitMeasure } from '../../services/stock/measures.js';

export const CATEGORY_VERSION = 3;
const FIRST_CHOSEN_VERSION = 2;

export function currentCategory(category, name, version = 1) {
  return version >= CATEGORY_VERSION ? category : withHerbs(category, name);
}

const knownMeasure = (measure) => (MEASURE_IDS.includes(measure) ? measure : '');

function measureInQuantity(d) {
  const found = d.measure ? null : splitMeasure(d.quantity);
  return found?.value === 1 && !found.rest ? found.ids : null;
}

export function toProduct(id, d) {
  if (!d.name) return null;
  if (isEmptied(d)) return null;
  const product = storedProduct(id, d);
  const ids = measureInQuantity(d);
  if (!ids) return product;
  const counted = { ...product, quantity: '', legacy: true };
  return { ...counted, measure: measureOverride(counted, pickMeasure(ids, counted)) };
}

function storedProduct(id, d) {
  const version = d.categoryVersion ?? 1;
  const old = version < FIRST_CHOSEN_VERSION;
  const category = d.category ?? 'autre';
  return {
    id,
    name: d.name ?? '',
    expiry: d.expiry ?? '',
    category: old ? normalizeCategory(category, d.name) : currentCategory(category, d.name, version),
    quantity: d.quantity ?? '',
    measure: knownMeasure(d.measure),
    count: Number(d.count) >= 1 ? Math.round(Number(d.count)) : 1,
    remaining: Number(d.count) > 1 ? 1 : remainingOf(d),
    openedAt: d.openedAt ?? '',
    location: d.location || 'frigo',
    cold: typeof d.cold === 'boolean' ? d.cold : null,
    dateKind: d.dateKind || 'dlc',
    frozenAt: d.frozenAt ?? '',
    barcode: d.barcode ?? '',
    addedBy: d.addedBy ?? '',
    lang: d.lang ?? '',
    createdAt: d.createdAt ?? 0,
    image: d.image ?? '',
    imageUrl: d.imageUrl ?? '',
    unitPrice: cleanPrice(d.unitPrice),
    legacy: old || !(Number(d.count) >= 1) || !d.location || !d.dateKind
  };
}

export function isEmptied(d) {
  return Number.isFinite(d.count) && d.count <= 0;
}

const MOVEMENT_TYPES = ['achat', 'consomme', 'jete'];

export function toMovement(id, d) {
  if (!MOVEMENT_TYPES.includes(d.type) || !Number.isFinite(d.clientAt)) return null;
  return {
    id,
    type: d.type,
    name: d.name ?? '',
    category: currentCategory(d.category || 'autre', d.name, d.categoryVersion),
    location: d.location || 'frigo',
    count: Number(d.count) > 0 ? Math.round(Number(d.count) * 1000) / 1000 : 1,
    unitPrice: cleanPrice(d.unitPrice),
    by: d.by ?? '',
    lang: d.lang ?? '',
    clientAt: d.clientAt
  };
}

export function toShoppingItem(id, d) {
  if (!d.name) return null;
  return {
    id,
    name: d.name ?? '',
    quantity: d.quantity ?? '',
    measure: knownMeasure(d.measure),
    checked: Boolean(d.checked),
    addedBy: d.addedBy ?? '',
    lang: d.lang ?? '',
    createdAt: d.createdAt ?? 0
  };
}

export function toRecipe(id, d) {
  if (!d.title) return null;
  return { ...d, id, ingredients: d.ingredients ?? [], steps: d.steps ?? [], usedProductIds: d.usedProductIds ?? [] };
}
