import { setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { quantityLabel } from '../../services/quantities/quantities.js';
import { cleanPrice } from '../../services/stats/money.js';
import { locationOf } from '../reference/locations.js';
import { db } from './connection.js';
import { initialDates } from './fridge-dates.js';
import { countName, logChange, productDiff, productSummary, quantityRich } from './history.js';
import { isEmptied } from './mappers.js';
import { cancelLastMovements, recordMovement } from './movements.js';
import { productFields, productPatch } from './product-fields.js';
import { rememberPrices } from './prices.js';
import { rememberRecipeLinks } from './recipes.js';
import { state } from './state.js';
import { canWrite, ref, write } from './writes.js';

export function saveProduct(product, { log = true, purchase = log, base } = {}) {
  if (!canWrite()) return '';
  const current = state.products.find((p) => p.id === product.id);
  if (base && !current) return 'gone';
  const from = base ?? current;
  const fields = productFields(product);
  if (log) {
    if (!from) {
      logChange({ scope: 'stock', action: 'ajout', name: fields.name, itemId: product.id, details: [productSummary(product)] });
    } else {
      const changes = productDiff(from, { ...product, name: fields.name, count: fields.count, dateKind: fields.dateKind, unitPrice: fields.unitPrice });
      if (changes.length) logChange({ scope: 'stock', action: 'modification', name: fields.name, itemId: product.id, details: changes });
    }
  }
  if (!from) {
    write(setDoc(ref('produits', product.id), fields));
    if (purchase) recordMovement('achat', product, fields.count);
  } else {
    const patch = productPatch(from, product);
    if (Object.keys(patch).length) write(updateDoc(ref('produits', product.id), patch));
  }
  if (log) rememberPrices([product]);
  return 'saved';
}

export function removeEmptied(docs) {
  const emptied = docs.filter((d) => isEmptied(d.data()));
  if (!emptied.length || !canWrite()) return;
  const batch = writeBatch(db);
  emptied.forEach((d) => batch.delete(ref('produits', d.id)));
  write(batch.commit());
}

export function removeProducts(ids) {
  if (!canWrite()) return [];
  const removed = state.products.filter((p) => ids.includes(p.id));
  if (!removed.length) return [];
  rememberRecipeLinks(removed);
  const batch = writeBatch(db);
  removed.forEach((p) => batch.delete(ref('produits', p.id)));
  write(batch.commit());
  return removed;
}

export function restoreProducts(products, { movements = true } = {}) {
  if (movements) cancelLastMovements(products.map((p) => p.id));
  products.forEach((p) => {
    logChange({ scope: 'stock', action: 'annulation', name: p.name, itemId: p.id, details: [quantityLabel(p) ? { k: 'hist.restockedQty', p: { qty: quantityRich(p) } } : { k: 'hist.restocked' }] });
    saveProduct(p, { log: false });
  });
}

export function addReceiptProducts(items, shoppingIdsToRemove = [], { source = 'ticket' } = {}) {
  if (!canWrite() || !items.length) return 0;
  const batch = writeBatch(db);
  const now = Date.now();
  const added = [];
  items.forEach((item, index) => {
    const location = locationOf(item.location).id;
    const { dateKind, expiry, frozenAt } = initialDates({ name: item.name, category: item.category, location, barcode: item.barcode });
    const id = crypto.randomUUID();
    const count = Math.max(1, Math.round(Number(item.count) || 1));
    added.push({ id, name: item.name.trim(), lang: item.lang, category: item.category || 'autre', location, measure: item.measure, unitPrice: cleanPrice(item.unitPrice), count, barcode: item.barcode || '' });
    batch.set(ref('produits', id), productFields({
      name: item.name,
      lang: item.lang,
      expiry,
      location,
      dateKind,
      frozenAt,
      category: item.category,
      quantity: item.quantity,
      measure: item.measure,
      count,
      barcode: item.barcode,
      createdAt: now + index,
      image: item.image,
      imageUrl: item.imageUrl,
      unitPrice: item.unitPrice
    }));
  });
  shoppingIdsToRemove.forEach((id) => batch.delete(ref('courses', id)));
  write(batch.commit());
  added.forEach((product) => recordMovement('achat', product, product.count));
  rememberPrices(added);
  const bought = state.shopping.filter((i) => shoppingIdsToRemove.includes(i.id)).map((i) => i.name);
  const names = items.map((i) => (i.count > 1 ? `${i.name} ×${i.count}` : i.name)).join(', ');
  const name = countName('count.products', items.length);
  if (source === 'courses') logChange({ scope: 'courses', action: 'rangement', name, details: [names] });
  else if (source === 'scan') logChange({ scope: 'stock', action: 'ajout', name, details: [names] });
  else logChange({ scope: 'stock', action: 'ticket', name, details: [names, bought.length ? { k: 'hist.fromList', p: { names: bought.join(', ') } } : ''] });
  return items.length;
}
