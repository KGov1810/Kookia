import { BUNCHED_MEASURES, CATEGORY_MEASURES, FOOD_MEASURES, MEASURE_IDS, MEASURE_SYNONYMS, PART_WORDS, PLAIN_MEASURE, POURED_CATEGORIES, VAGUE_WORDS } from '../../data/reference/measures.js';
import { MEASURES } from '../../data/reference/i18n/measures.js';
import { language, t } from '../i18n/i18n.js';
import { parseAmount } from '../quantities/portions.js';
import { defaultUnit } from '../quantities/weights.js';
import { categoryTokens, guessCategory, headTokens, isDried, isFrozenName } from './categorization.js';
import { foodNames, foodWords } from './food-names.js';

const RULES_BY_FIRST = new Map();

for (const rule of FOOD_MEASURES) {
  for (const food of rule.foods) {
    const names = Array.isArray(food) ? food : foodNames(food);
    for (const tokens of names.map(categoryTokens)) {
      RULES_BY_FIRST.set(tokens[0], [...(RULES_BY_FIRST.get(tokens[0]) ?? []), { tokens, rule }]);
    }
  }
}
for (const list of RULES_BY_FIRST.values()) list.sort((a, b) => b.tokens.length - a.tokens.length);

const MULTIPACK = /\d\s*[x×*]\s*\d/i;

function isPreserved(product) {
  return isDried(product.name) || isFrozenName(product.name) || product.location === 'placard'
    || (product.location === 'congelateur' && product.dateKind !== 'congele');
}

export function measureRule(product) {
  if (!product?.name || MULTIPACK.test(product.quantity ?? '')) return null;
  const category = product.category || guessCategory(product.name);
  const tokens = headTokens(product.name);
  const found = (RULES_BY_FIRST.get(tokens[0]) ?? [])
    .find(({ tokens: phrase, rule }) => rule.categories.includes(category) && phrase.every((token, i) => tokens[i] === token));
  if (found) return found.rule.fresh && isPreserved(product) ? null : found.rule;
  return CATEGORY_MEASURES[category] ? { measure: CATEGORY_MEASURES[category] } : null;
}

export function measureOf(product) {
  return MEASURE_IDS.includes(product?.measure) ? product.measure : measureRule(product)?.measure ?? PLAIN_MEASURE;
}

export function isBunched(product) {
  return BUNCHED_MEASURES.includes(measureOf(product));
}

export function usualUnit(product) {
  return isBunched(product) ? 'g' : defaultUnit(product.category);
}

export function measureOverride(product, measure) {
  return measure === measureOf({ ...product, measure: '' }) ? '' : measure;
}

export function measureWord(measure, n, lang = language()) {
  return t(`measure.${measure}`, { n }, lang);
}

export function countText(n, measure, lang = language()) {
  return measure === PLAIN_MEASURE ? String(n) : `${n} ${measureWord(measure, n, lang)}`;
}

function indexWords(entries) {
  const byWord = new Map();
  for (const [id, words] of entries) {
    for (const word of words.map(foodWords)) byWord.set(word, [...new Set([...(byWord.get(word) ?? []), id])]);
  }
  return byWord;
}

const MEASURE_WORDS = indexWords(MEASURE_IDS.filter((id) => id !== PLAIN_MEASURE)
  .flatMap((id) => [[id, MEASURES[`measure.${id}`].flat().filter((word) => !VAGUE_WORDS.includes(word))], [id, (MEASURE_SYNONYMS[id] ?? '').split(' ').filter(Boolean)]]));
const PARTS = indexWords(Object.entries(PART_WORDS).map(([id, words]) => [id, words.split(' ')]));

function idsIn(words, text) {
  for (const word of String(text ?? '').split(/\s+/)) {
    const ids = words.get(foodWords(word));
    if (ids) return ids;
  }
  return [];
}

export const measureIds = (text) => idsIn(MEASURE_WORDS, text);

export const partIds = (text) => [...idsIn(PARTS, text), ...measureIds(text)];

const ONE = /^(?:une?|an?|una?|uma?)\s+/i;
const LINK = /^(?:de\s+la\s+|de\s+l['’]\s*|de\s+|d['’]\s*|du\s+|des\s+|del\s+|of\s+|do\s+|da\s+)/i;

export function splitMeasure(text) {
  const typed = String(text ?? '').trim().replace(ONE, '1 ');
  const amount = parseAmount(typed) ?? { value: 1, unit: typed };
  const [, word, after = ''] = /^(\S+)(?:\s+(.*))?$/.exec(amount.unit) ?? [];
  const ids = MEASURE_WORDS.get(foodWords(word)) ?? [];
  if (!word || !ids.length) return null;
  return { value: amount.value, ids, rest: after.replace(LINK, '').trim(), linked: LINK.test(after) };
}

export function pickMeasure(ids, product) {
  const suggested = measureOf({ ...product, measure: '' });
  if (ids.includes(suggested)) return suggested;
  const poured = POURED_CATEGORIES.includes(product.category || guessCategory(product.name));
  return poured && ids.includes('brique') ? 'brique' : ids[0];
}
