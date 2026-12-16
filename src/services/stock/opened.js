// Kookia — Produits entamés : part restante, quantité en stock, date et rangement après ouverture.
// Une ligne entamée a toujours un seul exemplaire : on met à part l'unité qu'on ouvre.

import * as O from '../../data/reference/opening.js';
import { addDays, hasDate, isoInDays, parseISODate, toISODate } from '../dates/dates.js';
import { categoryTokens, isPreparedProduce } from './categorization.js';
import { keptCold } from './stock-dates.js';

const round3 = (n) => Math.round(n * 1000) / 1000;

/** Part restante de l'unité entamée (1 : intacte). */
export function remainingOf(product) {
  const r = Number(product?.remaining);
  return r > 0 && r < 1 ? round3(r) : 1;
}

export function isOpened(product) {
  return remainingOf(product) < 1;
}

/** Quantité en stock, en unités : 3 pots dont un à moitié = 2,5. */
export function stockAmount(product) {
  return Math.max(1, Math.round(Number(product?.count) || 1)) - 1 + remainingOf(product);
}

/** « n unités » choisies à la main : l'unité entamée compte pour ce qu'il en reste. */
export function unitsAmount(product, units) {
  return round3(Math.min(stockAmount(product), remainingOf(product) + Math.max(1, Math.round(units)) - 1));
}

/**
 * Retire « amount » unités (fractions comprises). Renvoie la quantité retirée et ce qui reste :
 * whole unités intactes et, s'il y a lieu, une unité entamée (part restante opened).
 */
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

/** ¾, ½, ¼, ou un pourcentage. */
export function remainingLabel(remaining) {
  const marks = { 0.75: '¾', 0.5: '½', 0.25: '¼' };
  const near = Object.keys(marks).map(Number).find((m) => Math.abs(m - remaining) < 0.02);
  return near ? marks[near] : `${Math.round(remaining * 100)} %`;
}

// Règles de toutes les langues : [mots, { fridge, room }].
const WORD_RULES = [...O.OPENED_WORDS, ...O.OPENED_WORDS_INTL].map(([text, fridge, room]) => [categoryTokens(text), { fridge, room }]);
const PRODUCE = ['fruits', 'legumes', 'fruits_legumes'];
const CUT = new Set(O.CUT_PRODUCE_WORDS.split(' ').map((w) => categoryTokens(w)[0]));

/** Position de l'expression dans le nom (-1 : absente). */
function indexOf(tokens, phrase) {
  return tokens.findIndex((_, i) => phrase.every((t, k) => tokens[i + k] === t));
}

/**
 * Durées après ouverture : { fridge, room } en jours (room null : à garder au frais), ou null s'il n'y a pas
 * de date à raccourcir. Le premier aliment nommé l'emporte, une expression avant ses mots ; sinon la catégorie.
 */
export function openedRule(product) {
  const tokens = categoryTokens(product.name);
  let best = null;
  for (const [phrase, rule] of WORD_RULES) {
    const at = indexOf(tokens, phrase);
    if (at >= 0 && (!best || at < best.at || (at === best.at && phrase.length > best.length))) best = { at, length: phrase.length, rule };
  }
  if (best) return best.rule.fridge === null ? null : best.rule;
  if (PRODUCE.includes(product.category) && !tokens.some((t) => CUT.has(t)) && !isPreparedProduce(product.name)) return null;
  const days = O.OPENED_DAYS_BY_CATEGORY[product.category === 'fruits_legumes' ? 'legumes' : product.category];
  return days ? { fridge: days[0], room: days[1] } : null;
}

/** Jours de conservation après ouverture, au frais ou non (lieu inconnu : au frigo ; null : pas de date à raccourcir). */
export function openedDays(product, cold = !product.location || keptCold(product)) {
  const rule = openedRule(product);
  if (!rule) return null;
  return cold ? rule.fridge : rule.room ?? O.OUT_OF_FRIDGE_DAYS;
}

/** À garder au frais une fois ouvert (sauce tomate, lait…) : hors du frigo, il est à finir le lendemain. */
export function keepsCold(product) {
  return openedRule(product)?.room === null;
}

/**
 * Où ranger un produit qu'on ouvre : le frigo s'il doit y être ou s'il s'y garde plus longtemps (ketchup),
 * sinon là où il est. Au frigo ou au congélateur, il y reste.
 */
export function proposedOpeningPlace(product) {
  const rule = openedRule(product);
  if (!rule || product.location === 'congelateur' || keptCold(product)) return product.location;
  return rule.room === null || rule.fridge > rule.room ? 'frigo' : product.location;
}

/**
 * Choix proposés à l'ouverture d'un produit rangé hors du frigo : [{ location, cold, expiry, proposed }],
 * le frigo d'abord. [] s'il n'y a pas de choix (déjà au frais, congelé, pas de date à raccourcir, ou même durée
 * partout : sauce soja, café).
 */
export function openingPlaces(product, today = new Date()) {
  const rule = openedRule(product);
  if (!rule || product.location === 'congelateur' || keptCold(product)) return [];
  if (rule.fridge === (rule.room ?? O.OUT_OF_FRIDGE_DAYS)) return [];
  const proposed = proposedOpeningPlace(product);
  return [['frigo', true], [product.location, false]].map(([location, cold]) => ({
    location, cold, proposed: location === proposed, expiry: openingChanges(product, today, location).expiry ?? product.expiry
  }));
}

/** Type de date d'un produit entamé selon son rangement (days : jours après ouverture). */
function openedKind(product, location, days, moved) {
  if (location === 'placard') return 'ddm';
  // Fruit ou légume entier coupé : date estimée ; déjà préparé (carottes râpées) : celle de l'emballage.
  if (location === 'fruits' || (PRODUCE.includes(product.category) && !isPreparedProduce(product.name))) return 'estimee';
  if (moved || ['aucune', 'estimee', ''].includes(product.dateKind ?? '')) return days <= 7 ? 'dlc' : 'ddm';
  return product.dateKind;
}

/**
 * Ce qui change quand on ouvre une unité, rangée à « location » (par défaut, le rangement proposé) :
 * date raccourcie (jamais repoussée) et type de date adapté. {} si rien ne change.
 */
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

/** Date limite d'un produit entamé, comptée depuis son ouverture, d'après son rangement (null : aucune). */
export function openedLimit(product) {
  const days = openedDays(product);
  return days === null || !hasDate(product.openedAt) ? null : toISODate(addDays(parseISODate(product.openedAt), days));
}

/**
 * Produit entamé changé de place (placard → frigo, ou l'inverse) : sa date suit, comptée depuis l'ouverture.
 * Une date qui était celle de l'ouverture est recalculée ; une autre (emballage, saisie) n'est jamais repoussée.
 * Renvoie { expiry, dateKind }, ou null si rien ne change (pas entamé, même température, congélateur…).
 */
export function openedPlaceChange(previous, next) {
  if (!isOpened(next) || next.location === 'congelateur' || previous.location === 'congelateur') return null;
  if (keptCold(previous) === keptCold(next)) return null;
  const limit = openedLimit(next);
  if (!limit) return null;
  const followed = !hasDate(previous.expiry) || previous.expiry === openedLimit(previous);
  const expiry = followed || limit < previous.expiry ? limit : previous.expiry;
  return { expiry, dateKind: openedKind(next, next.location, openedDays(next), true) };
}
