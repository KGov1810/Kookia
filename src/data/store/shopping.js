import { setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { language } from '../../services/i18n/i18n.js';
import { sanitizeCount, splitItemName, toShoppingEntry } from '../../services/quantities/quantities.js';
import { sameFood } from '../../services/stock/food-names.js';
import { measureOf } from '../../services/stock/measures.js';
import { db } from './connection.js';
import { countName, countRich, logChange } from './history.js';
import { rememberedMeasure } from './placements.js';
import { state } from './state.js';
import { canWrite, ref, write } from './writes.js';

function quantityOf(item) {
  const quantity = String(item.quantity ?? '');
  return /^\d+$/.test(quantity) ? countRich(Number(quantity), item) : quantity;
}

export function addShoppingItem(name, quantity = '', { updateQuantity = false, log = true, lang = language(), measure } = {}) {
  const raw = String(quantity ?? '').trim();
  const entry = /^\d*$/.test(raw)
    ? { name: (name ?? '').trim(), quantity: sanitizeCount(raw) }
    : toShoppingEntry(name, raw);
  const trimmed = entry.name;
  const amount = entry.quantity;
  const typed = measure ?? entry.measure;
  if (!trimmed || !canWrite()) return false;
  const base = splitItemName(trimmed).base;
  const existing = state.shopping.find((i) => !i.checked && (splitItemName(i.name).base.localeCompare(base, 'fr', { sensitivity: 'base' }) === 0
    || sameFood(splitItemName(i.name).base, base)));
  if (existing) {
    const patch = {
      ...(amount && amount !== existing.quantity ? { quantity: amount } : {}),
      ...(typed !== undefined && typed !== (existing.measure ?? '') ? { measure: typed } : {})
    };
    if (!updateQuantity || !Object.keys(patch).length) return false;
    updateShoppingItem(existing.id, patch, { log });
    return 'updated';
  }
  const id = crypto.randomUUID();
  const item = { name: trimmed, quantity: amount, measure: typed ?? rememberedMeasure({ name: base }) };
  if (log) logChange({ scope: 'courses', action: 'ajout', name: trimmed, itemId: id, details: [amount ? { k: 'hist.qty', p: { qty: quantityOf(item) } } : ''] });
  write(setDoc(ref('courses', id), {
    ...item, checked: false, addedBy: state.settings.userName, lang, createdAt: Date.now()
  }));
  return 'added';
}

export function updateShoppingItem(id, patch, { log = true } = {}) {
  if (!canWrite()) return;
  const data = {};
  if (patch.name !== undefined && patch.name.trim()) data.name = patch.name.trim();
  if (data.name !== undefined && data.name !== state.shopping.find((i) => i.id === id)?.name) data.lang = language();
  if (patch.quantity !== undefined) data.quantity = sanitizeCount(patch.quantity);
  if (patch.measure !== undefined) data.measure = patch.measure;
  const item = state.shopping.find((i) => i.id === id);
  if (log && item) {
    const changes = [];
    const change = (field, from, to) => changes.push({ k: 'hist.change', p: { field: { k: `hfield.${field}` }, from, to } });
    if (data.name !== undefined && data.name !== item.name) change('name', item.name, data.name);
    const next = { ...item, ...data };
    if ((next.quantity || item.quantity) && (next.quantity !== (item.quantity ?? '') || measureOf(next) !== measureOf(item))) change('shopQty', quantityOf(item) || '—', quantityOf(next) || '—');
    if (changes.length) logChange({ scope: 'courses', action: 'modification', name: data.name ?? item.name, itemId: id, details: changes });
  }
  if (Object.keys(data).length) write(updateDoc(ref('courses', id), data));
}

export function toggleShoppingItem(id) {
  const item = state.shopping.find((i) => i.id === id);
  if (!item || !canWrite()) return;
  write(updateDoc(ref('courses', id), { checked: !item.checked }));
}

export function deleteShoppingItems(ids, { log = true, reason = '' } = {}) {
  if (!canWrite() || !ids.length) return;
  if (log) {
    state.shopping.filter((i) => ids.includes(i.id)).forEach((i) => logChange({
      scope: 'courses', action: reason === 'rangement' ? 'rangement' : 'suppression', name: i.name, itemId: i.id,
      details: [i.quantity ? { k: 'hist.qty', p: { qty: quantityOf(i) } } : '']
    }));
  }
  const batch = writeBatch(db);
  ids.forEach((id) => batch.delete(ref('courses', id)));
  write(batch.commit());
}

export function clearCheckedShopping() {
  const checked = state.shopping.filter((i) => i.checked);
  if (!checked.length) return;
  logChange({ scope: 'courses', action: 'panier', name: countName('count.items', checked.length), details: [checked.map((i) => i.name).join(', ')] });
  deleteShoppingItems(checked.map((i) => i.id), { log: false });
}
