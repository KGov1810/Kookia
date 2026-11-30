// Kookia — Dates du stock : type de date, congélation, estimation, ancienneté.

import { BREAD_DAYS, LONG_LIFE_BREAD_WORDS, PACKAGED_BREAD_WORDS } from '../../data/reference/bread.js';
import { FREEZER_MONTHS } from '../../data/reference/categories.js';
import { PREPARED_PRODUCE_DAYS, UNKNOWN_PRODUCE_DAYS } from '../../data/reference/produce.js';
import { DAY, addDays, addMonths, parseISODate, startOfDay, toISODate } from '../dates/dates.js';
import { simplify } from '../text/text.js';
import { isPreparedProduce, produceFor } from './categorization.js';
import { fridgeDays, fridgeEstimable } from './fridge-days.js';

export function dateKindOf(product) {
  return product?.dateKind || 'dlc'; // anciens produits : date limite imprimée
}

/** Date limite conseillée d'un produit congelé maison. */
export function freezerLimit(category, frozenAtISO) {
  const frozen = parseISODate(frozenAtISO) ?? startOfDay();
  return toISODate(addMonths(frozen, FREEZER_MONTHS[category] ?? 6));
}

/** Nom sans accents, mots au singulier : « Pains au lait » → « pain au lait ». */
function breadText(name) {
  const words = simplify(String(name ?? '').replace(/’/g, "'"))
    .split(/[^a-z']+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/[sx]$/, '') : w));
  return ` ${words.join(' ')} `;
}

const hasWord = (text, word) => text.includes(` ${word} `);

/**
 * Pain et viennoiseries : 2 jours frais (baguette, croissants), 7 jours emballé (pain de mie, brioche, wraps),
 * null pour ce qui se garde longtemps (biscottes, pain grillé, chapelure) : pas de date estimée.
 */
export function breadDays(name) {
  const text = breadText(name);
  if (LONG_LIFE_BREAD_WORDS.some((w) => hasWord(text, w))) return null;
  return PACKAGED_BREAD_WORDS.some((w) => hasWord(text, w)) ? BREAD_DAYS.packaged : BREAD_DAYS.fresh;
}

const PRODUCE_CATEGORIES = ['fruits', 'legumes', 'fruits_legumes'];

/** Date estimée par défaut : fruits et légumes (sauf déjà préparés : râpés, cuits…), et pain (sauf longue conservation). */
export function estimatedByDefault(category, name) {
  if (PRODUCE_CATEGORIES.includes(category)) return !isPreparedProduce(name);
  return category === 'boulangerie' && breadDays(name) !== null;
}

/**
 * Date estimée plutôt que celle de l'emballage (règle unique : fiche, ticket, scan, « Tout ranger ») : fruits,
 * légumes, pain, tout ce qui est rangé avec les fruits et légumes, et le frigo hors viande, poisson, charcuterie et traiteur.
 */
export function isDateEstimated({ category = '', name = '', location = 'frigo' }) {
  return estimatedByDefault(category, name) || location === 'fruits' || fridgeEstimable(category, location);
}

/**
 * Produit du frigo dont la date se lit sur l'emballage, « à compléter » après un ajout sans fiche : viande, poisson,
 * charcuterie, traiteur, fruits et légumes déjà préparés (râpés, cuits…).
 */
export function needsPackageDate(product) {
  return (product.location || 'frigo') === 'frigo' && !isDateEstimated(product);
}

/**
 * Au frais : au frigo, ou rangé avec les fruits et légumes dans le frigo. Pour « Fruits & légumes », le choix
 * fait dans la fiche (cold), sinon l'habitude du produit (carottes au frigo, bananes hors du frigo).
 */
export function keptCold(product) {
  if (product.location === 'frigo') return true;
  if (product.location !== 'fruits') return false;
  return typeof product.cold === 'boolean' ? product.cold : produceFor(product.name)?.place === 'frigo';
}

/**
 * Durée de conservation estimée (jours) d'un produit sans date imprimée, au frais ou non ; pour un produit du frigo
 * (yaourts, beurre…), durée prudente en attendant la date de l'emballage.
 */
export function estimateFreshDays(name, location = 'frigo', category = '', cold = keptCold({ name, location })) {
  if (category === 'boulangerie' && breadDays(name) !== null) return breadDays(name);
  if (fridgeEstimable(category, location)) return fridgeDays(name, category);
  // Fruit ou légume déjà préparé (grille des fruits et légumes : sans catégorie) ; pas un « jambon cuit ».
  const produce = !category || PRODUCE_CATEGORIES.includes(category);
  if (produce && isPreparedProduce(name)) return cold ? PREPARED_PRODUCE_DAYS.fridge : PREPARED_PRODUCE_DAYS.room;
  const item = produceFor(name);
  if (item) return cold ? item.fridgeDays : item.roomDays;
  return cold ? UNKNOWN_PRODUCE_DAYS.fridge : UNKNOWN_PRODUCE_DAYS.room;
}

/** Date estimée d'un produit en stock, comptée depuis son ajout, pour son rangement actuel. */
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
