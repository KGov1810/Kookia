import { toISODate } from '../../services/dates/dates.js';
import { t } from '../../services/i18n/i18n.js';
import { cleanPrice } from '../../services/stats/money.js';
import { remainingText } from '../../services/stock/opened-amounts.js';
import { countText, measureOf } from '../../services/stock/measures.js';
import { openingChanges, remainingOf, splitAfter } from '../../services/stock/opened.js';
import { countRich, logChange, measureRich } from './history.js';
import { recordMovement } from './movements.js';
import { removeProducts, restoreProducts, saveProduct } from './products.js';
import { state } from './state.js';
import { canWrite } from './writes.js';

function openedUnit(product, remaining, place) {
  const fresh = remainingOf(product) >= 1;
  return {
    ...product, count: 1, remaining,
    ...(fresh ? { openedAt: toISODate(new Date()), ...openingChanges(product, new Date(), place) } : {})
  };
}

function applyRest(product, { whole, opened }, place) {
  if (!whole && opened === null) {
    removeProducts([product.id]);
    return [];
  }
  const intact = { ...product, count: whole, remaining: 1, openedAt: '' };
  if (opened === null) {
    saveProduct(intact, { log: false });
    return [];
  }
  if (!whole) {
    saveProduct(openedUnit(product, opened, place), { log: false });
    return [];
  }
  const id = crypto.randomUUID();
  saveProduct(intact, { log: false });
  saveProduct({ ...openedUnit(intact, opened, place), id, createdAt: Date.now() }, { log: false, purchase: false });
  return [id];
}

export function restText({ whole, opened }, lang, product) {
  if (!whole && opened === null) return t('rest.none', {}, lang);
  const units = countText(whole, measureOf(product), lang);
  if (opened === null) return t('rest.whole', { n: units }, lang);
  const rest = remainingText(product, opened);
  return whole ? t('rest.both', { n: units, rest }, lang) : t('rest.opened', { rest }, lang);
}

export function fracRich(opened, product) {
  return { frac: opened, ...(product?.quantity ? { of: product.quantity } : {}), ...measureRich(product) };
}

export function restRich({ whole, opened }, product) {
  if (!whole && opened === null) return { k: 'rest.none' };
  if (opened === null) return { k: 'rest.whole', p: { n: countRich(whole, product) } };
  const rest = fracRich(opened, product);
  return whole ? { k: 'rest.both', p: { n: countRich(whole, product), rest } } : { k: 'rest.opened', p: { rest } };
}

export function takeAmounts(entries, { type, details, unitPrice, action, place }) {
  const done = { before: [], created: [] };
  if (!canWrite()) return done;
  for (const { product, amount } of entries) {
    const stored = state.products.find((p) => p.id === product.id);
    if (!stored || !(amount > 0)) continue;
    const rest = splitAfter(stored, amount);
    if (!(rest.taken > 0)) continue;
    done.before.push({ ...stored });
    const priced = unitPrice === undefined ? stored : { ...stored, unitPrice: cleanPrice(unitPrice) };
    logChange({
      scope: 'stock', action: action ?? (type === 'jete' ? 'jete' : 'consommation'),
      name: stored.name, itemId: stored.id, details: details(stored, rest).filter(Boolean)
    });
    recordMovement(type, priced, rest.taken);
    done.created.push(...applyRest(priced, rest, place));
  }
  return done;
}

export function undoTake({ before = [], created = [] } = {}) {
  if (!canWrite()) return;
  if (created.length) removeProducts(created);
  restoreProducts(before);
}

export function openProduct(id, remaining, { unitPrice, place } = {}) {
  const product = state.products.find((p) => p.id === id);
  if (!product || remaining >= remainingOf(product)) return { before: [], created: [] };
  return takeAmounts([{ product, amount: remainingOf(product) - remaining }], {
    type: 'consomme',
    unitPrice,
    place,
    action: 'entame',
    details: (p) => [(p.count ?? 1) > 1 ? { k: 'units.ofTotal', p: { n: 1, total: countRich(p.count, p) } } : '', { k: 'hist.rest', p: { rest: fracRich(remaining, p) } }]
  });
}
