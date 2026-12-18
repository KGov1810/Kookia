import { setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { language } from '../../services/i18n/i18n.js';
import { sanitizeCount, splitItemName, toShoppingEntry } from '../../services/quantities/quantities.js';
import { sameFood } from '../../services/stock/food-names.js';
import { db } from './connection.js';
import { countName, logChange } from './history.js';
import { state } from './state.js';
import { canWrite, ref, write } from './writes.js';

export function addShoppingItem(name, quantity = '', { updateQuantity = false, log = true, lang = language() } = {}) {
  const raw = String(quantity ?? '').trim();
  const entry = /^\d*$/.test(raw)
    ? { name: (name ?? '').trim(), quantity: sanitizeCount(raw) }
    : toShoppingEntry(name, raw);
  const trimmed = entry.name;
  const amount = entry.quantity;
  if (!trimmed || !canWrite()) return false;
  const base = splitItemName(trimmed).base;
  const existing = state.shopping.find((i) => !i.checked && (splitItemName(i.name).base.localeCompare(base, 'fr', { sensitivity: 'base' }) === 0
    || sameFood(splitItemName(i.name).base, base)));
  if (existing) {
    if (updateQuantity && amount && amount !== existing.quantity) {
      updateShoppingItem(existing.id, { quantity: amount }, { log });
      return 'updated';
    }
    return false;
  }
  const id = crypto.randomUUID();
  if (log) logChange({ scope: 'courses', action: 'ajout', name: trimmed, itemId: id, details: [amount ? { k: 'hist.qty', p: { qty: amount } } : ''] });
  write(setDoc(ref('courses', id), {
    name: trimmed, quantity: amount, checked: false, addedBy: state.settings.userName, lang, createdAt: Date.now()
  }));
  return 'added';
}

export function updateShoppingItem(id, patch, { log = true } = {}) {
  if (!canWrite()) return;
  const data = {};
  if (patch.name !== undefined && patch.name.trim()) data.name = patch.name.trim();
  if (data.name !== undefined && data.name !== state.shopping.find((i) => i.id === id)?.name) data.lang = language();
  if (patch.quantity !== undefined) data.quantity = sanitizeCount(patch.quantity);
  const item = state.shopping.find((i) => i.id === id);
  if (log && item) {
    const changes = [];
    const change = (field, from, to) => changes.push({ k: 'hist.change', p: { field: { k: `hfield.${field}` }, from, to } });
    if (data.name !== undefined && data.name !== item.name) change('name', item.name, data.name);
    if (data.quantity !== undefined && data.quantity !== (item.quantity ?? '')) change('shopQty', item.quantity || '—', data.quantity || '—');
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
      details: [i.quantity ? { k: 'hist.qty', p: { qty: i.quantity } } : '']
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
