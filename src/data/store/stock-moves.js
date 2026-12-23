import { isoInDays } from '../../services/dates/dates.js';
import { cleanPrice } from '../../services/stats/money.js';
import { freezerLimit } from '../../services/stock/stock-dates.js';
import { unitsAmount } from '../../services/stock/opened.js';
import { countRich, logChange } from './history.js';
import { recordMovement } from './movements.js';
import { restRich, takeAmounts } from './opening.js';
import { removeProducts, saveProduct } from './products.js';
import { state } from './state.js';
import { canWrite } from './writes.js';

const byIds = (ids) => state.products.filter((p) => ids.includes(p.id));

export function consumeOne(ids, { reason = '' } = {}) {
  return takeAmounts(byIds(ids).map((product) => ({ product, amount: unitsAmount(product, 1) })), {
    type: 'consomme',
    details: (p, rest) => [restRich(rest, p), reason]
  });
}

function takeChosen(id, units, type, unitPrice) {
  const n = Math.max(1, Math.round(Number(units) || 1));
  return takeAmounts(byIds([id]).map((product) => ({ product, amount: unitsAmount(product, n) })), {
    type,
    unitPrice,
    details: (p, rest) => [(p.count ?? 1) > 1 ? { k: 'units.ofTotal', p: { n: Math.min(n, p.count), total: countRich(p.count, p) } } : '', restRich(rest, p)]
  });
}

export function consumeUnits(id, units, { unitPrice } = {}) {
  return takeChosen(id, units, 'consomme', unitPrice);
}

export function discardUnits(id, units, { unitPrice } = {}) {
  return takeChosen(id, units, 'jete', unitPrice);
}

export function consumeAmounts(uses, { reason = '' } = {}) {
  const entries = uses.map(({ id, amount }) => ({ product: state.products.find((p) => p.id === id), amount })).filter((e) => e.product);
  return takeAmounts(entries, { type: 'consomme', details: (p, rest) => [restRich(rest, p), reason] });
}

export function freezeUnits(product, units) {
  if (!canWrite()) return null;
  const stored = state.products.find((p) => p.id === product.id);
  if (!stored) return null;
  const total = stored.count ?? 1;
  const taken = Math.min(total, Math.max(1, Math.round(Number(units) || 1)));
  const frozenAt = isoInDays(0);
  const frozen = { location: 'congelateur', dateKind: 'congele', frozenAt, expiry: freezerLimit(product.category, frozenAt) };
  const before = { ...stored };
  if (taken >= total) {
    saveProduct({ ...stored, ...frozen });
    return { before, frozenId: '', product: { ...product, ...frozen } };
  }
  const frozenId = crypto.randomUUID();
  logChange({ scope: 'stock', action: 'congelation', name: product.name, itemId: product.id, details: [{ k: 'units.ofTotal', p: { n: taken, total: countRich(total, stored) } }, { k: 'rest.whole', p: { n: countRich(total - taken, stored) } }] });
  saveProduct({ ...stored, count: total - taken }, { log: false });
  saveProduct({ ...product, ...frozen, id: frozenId, count: taken, createdAt: Date.now() }, { log: false, purchase: false });
  return { before, frozenId, product: { ...product, ...frozen } };
}

export function undoFreeze({ before, frozenId }) {
  if (!canWrite()) return;
  if (frozenId) removeProducts([frozenId]);
  logChange({ scope: 'stock', action: 'annulation', name: before.name, itemId: before.id, details: [{ k: 'hist.freezeUndone' }] });
  saveProduct(before, { log: false });
}

export function addUnits(product, units, unitPrice) {
  if (!canWrite()) return;
  const price = cleanPrice(unitPrice) ?? cleanPrice(product.unitPrice);
  const added = Math.max(1, Math.round(Number(units) || 1));
  const stored = state.products.find((p) => p.id === product.id) ?? product;
  saveProduct({ ...stored, count: (stored.count ?? 1) + added, unitPrice: price });
  recordMovement('achat', { ...product, unitPrice: price }, added);
}
