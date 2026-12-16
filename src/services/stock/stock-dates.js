import { BREAD_DAYS, LONG_LIFE_BREAD_WORDS, PACKAGED_BREAD_WORDS } from '../../data/reference/bread.js';
import { FREEZER_MONTHS } from '../../data/reference/categories.js';
import { PREPARED_PRODUCE_DAYS, UNKNOWN_PRODUCE_DAYS } from '../../data/reference/produce.js';
import { DAY, addDays, addMonths, parseISODate, startOfDay, toISODate } from '../dates/dates.js';
import { simplify } from '../text/text.js';
import { isPreparedProduce, produceFor } from './categorization.js';
import { fridgeDays, fridgeEstimable } from './fridge-days.js';

export function dateKindOf(product) {
  return product?.dateKind || 'dlc';
}

export function freezerLimit(category, frozenAtISO) {
  const frozen = parseISODate(frozenAtISO) ?? startOfDay();
  return toISODate(addMonths(frozen, FREEZER_MONTHS[category] ?? 6));
}

function breadText(name) {
  const words = simplify(String(name ?? '').replace(/’/g, "'"))
    .split(/[^a-z']+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w));
  return ` ${words.join(' ')} `;
}

const hasWord = (text, word) => text.includes(` ${word} `);

export function breadDays(name) {
  const text = breadText(name);
  if (LONG_LIFE_BREAD_WORDS.some((w) => hasWord(text, w))) return null;
  return PACKAGED_BREAD_WORDS.some((w) => hasWord(text, w)) ? BREAD_DAYS.packaged : BREAD_DAYS.fresh;
}

const PRODUCE_CATEGORIES = ['fruits', 'legumes', 'fruits_legumes'];

export function estimatedByDefault(category, name) {
  if (PRODUCE_CATEGORIES.includes(category)) return !isPreparedProduce(name);
  return category === 'boulangerie' && breadDays(name) !== null;
}

export function isDateEstimated({ category = '', name = '', location = 'frigo' }) {
  return estimatedByDefault(category, name) || location === 'fruits' || fridgeEstimable(category, location);
}

export function needsPackageDate(product) {
  return (product.location || 'frigo') === 'frigo' && !isDateEstimated(product);
}

export function keptCold(product) {
  if (product.location === 'frigo') return true;
  if (product.location !== 'fruits') return false;
  return typeof product.cold === 'boolean' ? product.cold : produceFor(product.name)?.place === 'frigo';
}

export function estimateFreshDays(name, location = 'frigo', category = '', cold = keptCold({ name, location })) {
  if (category === 'boulangerie' && breadDays(name) !== null) return breadDays(name);
  if (fridgeEstimable(category, location)) return fridgeDays(name, category);
  const produce = !category || PRODUCE_CATEGORIES.includes(category);
  if (produce && isPreparedProduce(name)) return cold ? PREPARED_PRODUCE_DAYS.fridge : PREPARED_PRODUCE_DAYS.room;
  const item = produceFor(name);
  if (item) return cold ? item.fridgeDays : item.roomDays;
  return cold ? UNKNOWN_PRODUCE_DAYS.fridge : UNKNOWN_PRODUCE_DAYS.room;
}

export function estimatedExpiry(product) {
  const added = startOfDay(new Date(product.createdAt || Date.now()));
  return toISODate(addDays(added, estimateFreshDays(product.name, product.location, product.category, keptCold(product))));
}

export function ageInDays(product, today = new Date()) {
  const since = product.dateKind === 'congele' && parseISODate(product.frozenAt)
    ? parseISODate(product.frozenAt)
    : new Date(product.createdAt || Date.now());
  return Math.max(0, Math.floor((startOfDay(today) - startOfDay(since)) / DAY));
}
