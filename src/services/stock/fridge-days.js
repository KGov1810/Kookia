import { PRODUCE_CATEGORIES } from '../../data/reference/categories.js';
import { FRIDGE_CATEGORY_DAYS, FRIDGE_DEFAULT_DAYS, FRIDGE_WORDS, MANUAL_DATE_CATEGORIES } from '../../data/reference/fridge-days.js';
import { nameTokens } from '../text/text.js';

const OWN_ESTIMATE = [...PRODUCE_CATEGORIES, 'boulangerie'];

export function manualDate(category) {
  return MANUAL_DATE_CATEGORIES.includes(category);
}

export function fridgeEstimable(category, location) {
  return (location || 'frigo') === 'frigo' && Boolean(category) && !manualDate(category) && !OWN_ESTIMATE.includes(category);
}

const WORDS = FRIDGE_WORDS.map(([days, words]) => [days, new Set(words.split(' '))]);

export function fridgeDays(name, category) {
  for (const token of nameTokens(name).flatMap((word) => word.split('-'))) {
    const found = WORDS.find(([, words]) => words.has(token));
    if (found) return found[0];
  }
  return FRIDGE_CATEGORY_DAYS[category] ?? FRIDGE_DEFAULT_DAYS;
}
