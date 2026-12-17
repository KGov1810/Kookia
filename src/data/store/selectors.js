import { splitItemName } from '../../services/quantities/quantities.js';
import { hasDate } from '../../services/dates/dates.js';
import { localRecipe } from '../../services/recipes/localize.js';
import { foodKey, foodName } from '../../services/stock/food-names.js';
import { ageInDays } from '../../services/stock/stock-dates.js';
import { stockStatus } from '../../services/stock/stock-status.js';
import { nameMatchScore } from '../../services/text/text.js';
import { state } from './state.js';

export function sortedProducts() {
  const undated = (p) => Number(!hasDate(p.expiry));
  return [...state.products].sort((a, b) => undated(a) - undated(b)
    || (undated(a) ? ageInDays(b) - ageInDays(a) : a.expiry.localeCompare(b.expiry))
    || foodName(a.name).localeCompare(foodName(b.name), 'fr'));
}

export function productStatus(product) {
  return stockStatus(product, state.settings.alertDays);
}

export function productsIn(location = '') {
  return sortedProducts().filter((p) => !location || (p.location || 'frigo') === location);
}

export function stockMatches(name) {
  const base = splitItemName(name).base;
  return state.products.filter((p) => nameMatchScore(base, p.name) > 0 || nameMatchScore(foodKey(base), foodKey(p.name)) > 0);
}

export function urgentProducts() {
  return sortedProducts().filter((p) => ['expired', 'check', 'soon'].includes(productStatus(p)));
}

export function soonProducts() {
  return sortedProducts().filter((p) => ['soon', 'check'].includes(productStatus(p)));
}

export function productById(id) {
  return state.products.find((p) => p.id === id) ?? null;
}

export function recipeById(id) {
  return localRecipe(state.recipes.find((r) => r.id === id)) ?? null;
}

export function uncheckedCount() {
  return state.shopping.filter((i) => !i.checked).length;
}

export function badgeCount() {
  return urgentProducts().length;
}

export function hasClaudeKey() {
  return Boolean(state.settings.claudeKey);
}

export function claudeAccess() {
  return { key: state.settings.claudeKey, model: state.settings.model };
}

export function partnerName() {
  const me = (state.settings.userName || '').trim().toLowerCase();
  const seen = new Map();
  for (const item of [...state.products, ...state.shopping]) {
    const name = (item.addedBy || '').trim();
    if (!name || name.toLowerCase() === me) continue;
    const entry = seen.get(name) ?? { count: 0, last: 0 };
    seen.set(name, { count: entry.count + 1, last: Math.max(entry.last, item.createdAt || 0) });
  }
  return [...seen].sort((a, b) => b[1].count - a[1].count || b[1].last - a[1].last)[0]?.[0] ?? '';
}
