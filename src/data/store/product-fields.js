import { increment } from 'firebase/firestore';
import { toISODate } from '../../services/dates/dates.js';
import { language } from '../../services/i18n/i18n.js';
import { cleanPrice } from '../../services/stats/money.js';
import { remainingOf } from '../../services/stock/opened.js';
import { dateKindOf } from '../../services/stock/stock-dates.js';
import { CATEGORY_VERSION } from './mappers.js';
import { state } from './state.js';

function openedFields(product, count) {
  const remaining = count > 1 ? 1 : remainingOf(product);
  return { remaining, openedAt: remaining < 1 ? product.openedAt || toISODate(new Date()) : '' };
}

export function productFields(product) {
  const count = Math.max(1, Math.round(Number(product.count) || 1));
  return {
    name: (product.name ?? '').trim(),
    expiry: product.expiry ?? '',
    category: product.category || 'autre',
    categoryVersion: CATEGORY_VERSION,
    quantity: (product.quantity ?? '').trim(),
    measure: product.measure || '',
    count,
    location: product.location || 'frigo',
    cold: product.location === 'fruits' && typeof product.cold === 'boolean' ? product.cold : null,
    dateKind: dateKindOf(product),
    frozenAt: product.frozenAt || '',
    barcode: product.barcode || '',
    addedBy: product.addedBy || state.settings.userName,
    lang: product.lang ?? language(),
    createdAt: product.createdAt || Date.now(),
    image: product.image || '',
    imageUrl: product.imageUrl || '',
    unitPrice: cleanPrice(product.unitPrice),
    ...openedFields(product, count)
  };
}

const FIXED = ['addedBy', 'createdAt'];

export function productPatch(base, product) {
  const after = productFields(product);
  if (base.legacy) return after;
  const before = productFields(base);
  const patch = {};
  for (const [key, value] of Object.entries(after)) {
    if (key !== 'count' && !FIXED.includes(key) && before[key] !== value) patch[key] = value;
  }
  if (patch.name !== undefined) patch.lang = language();
  if (patch.category !== undefined) patch.categoryVersion = CATEGORY_VERSION;
  if (after.count !== before.count) patch.count = increment(after.count - before.count);
  return patch;
}
