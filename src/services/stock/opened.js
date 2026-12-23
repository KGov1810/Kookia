import { PRODUCE_CATEGORIES } from '../../data/reference/categories.js';
import * as O from '../../data/reference/opening.js';
import { addDays, hasDate, isoInDays, parseISODate, toISODate } from '../dates/dates.js';
import { categoryTokens, isPreparedProduce } from './categorization.js';
import { keptCold } from './stock-dates.js';

const round3 = (n) => Math.round(n * 1000) / 1000;

export function remainingOf(product) {
  const r = Number(product?.remaining);
  return r > 0 && r < 1 ? round3(r) : 1;
}

export function isOpened(product) {
  return remainingOf(product) < 1;
}

export function stockAmount(product) {
  return Math.max(1, Math.round(Number(product?.count) || 1)) - 1 + remainingOf(product);
}

export function unitsAmount(product, units) {
  return round3(Math.min(stockAmount(product), remainingOf(product) + Math.max(1, Math.round(units)) - 1));
}

export function splitAfter(product, amount) {
  const total = stockAmount(product);
  const left = round3(total - Math.max(0, amount));
  if (left <= 0.02) return { taken: total, whole: 0, opened: null };
  const whole = Math.floor(left + 1e-9);
  const fraction = round3(left - whole);
  if (fraction < 0.02) return { taken: round3(total - whole), whole, opened: null };
  if (fraction > 0.98) return { taken: round3(total - whole - 1), whole: whole + 1, opened: null };
  return { taken: round3(total - left), whole, opened: fraction };
}

export function remainingLabel(remaining) {
  const marks = { 0.75: '¾', 0.5: '½', 0.25: '¼' };
  const near = Object.keys(marks).map(Number).find((m) => Math.abs(m - remaining) < 0.02);
  return near ? marks[near] : `${Math.round(remaining * 100)} %`;
}

const WORD_RULES = [...O.OPENED_WORDS, ...O.OPENED_WORDS_INTL].map(([text, fridge, room]) => [categoryTokens(text), { fridge, room }]);
const CUT = new Set(O.CUT_PRODUCE_WORDS.split(' ').map((w) => categoryTokens(w)[0]));

function indexOf(tokens, phrase) {
  return tokens.findIndex((_, i) => phrase.every((t, k) => tokens[i + k] === t));
}

export function openedRule(product) {
  const tokens = categoryTokens(product.name);
  let best = null;
  for (const [phrase, rule] of WORD_RULES) {
    const at = indexOf(tokens, phrase);
    if (at >= 0 && (!best || at < best.at || (at === best.at && phrase.length > best.length))) best = { at, length: phrase.length, rule };
  }
  if (best) return best.rule.fridge === null ? null : best.rule;
  if (PRODUCE_CATEGORIES.includes(product.category) && !tokens.some((t) => CUT.has(t)) && !isPreparedProduce(product.name)) return null;
  const days = O.OPENED_DAYS_BY_CATEGORY[product.category === 'fruits_legumes' ? 'legumes' : product.category];
  return days ? { fridge: days[0], room: days[1] } : null;
}

export function openedDays(product, cold = !product.location || keptCold(product)) {
  const rule = openedRule(product);
  if (!rule) return null;
  return cold ? rule.fridge : rule.room ?? O.OUT_OF_FRIDGE_DAYS;
}

export function keepsCold(product) {
  return openedRule(product)?.room === null;
}

export function proposedOpeningPlace(product) {
  const rule = openedRule(product);
  if (!rule || product.location === 'congelateur' || keptCold(product)) return product.location;
  return rule.room === null || rule.fridge > rule.room ? 'frigo' : product.location;
}

export function openingPlaces(product, today = new Date()) {
  const rule = openedRule(product);
  if (!rule || product.location === 'congelateur' || keptCold(product)) return [];
  if (rule.fridge === (rule.room ?? O.OUT_OF_FRIDGE_DAYS)) return [];
  const proposed = proposedOpeningPlace(product);
  return [['frigo', true], [product.location, false]].map(([location, cold]) => ({
    location, cold, proposed: location === proposed, expiry: openingChanges(product, today, location).expiry ?? product.expiry
  }));
}

function openedKind(product, location, days, moved) {
  if (location === 'placard') return 'ddm';
  if (location === 'fruits' || (PRODUCE_CATEGORIES.includes(product.category) && !isPreparedProduce(product.name))) return 'estimee';
  if (moved || ['aucune', 'estimee', ''].includes(product.dateKind ?? '')) return days <= 7 ? 'dlc' : 'ddm';
  return product.dateKind;
}

export function openingChanges(product, today = new Date(), location = proposedOpeningPlace(product)) {
  const changes = {};
  if (product.location === 'congelateur') return changes;
  if (location !== product.location) changes.location = location;
  const days = openedDays(product, location === product.location ? keptCold(product) : location === 'frigo');
  if (days === null) return changes;
  const limit = isoInDays(days, today);
  const expiry = hasDate(product.expiry) && product.expiry < limit ? product.expiry : limit;
  if (expiry !== product.expiry) changes.expiry = expiry;
  const dateKind = openedKind(product, location, days, Boolean(changes.location));
  if (dateKind !== product.dateKind) changes.dateKind = dateKind;
  return changes;
}

export function openedLimit(product) {
  const days = openedDays(product);
  return days === null || !hasDate(product.openedAt) ? null : toISODate(addDays(parseISODate(product.openedAt), days));
}

export function openedPlaceChange(previous, next) {
  if (!isOpened(next) || next.location === 'congelateur' || previous.location === 'congelateur') return null;
  if (keptCold(previous) === keptCold(next)) return null;
  const limit = openedLimit(next);
  if (!limit) return null;
  const followed = !hasDate(previous.expiry) || previous.expiry === openedLimit(previous);
  const expiry = followed || limit < previous.expiry ? limit : previous.expiry;
  return { expiry, dateKind: openedKind(next, next.location, openedDays(next), true) };
}
