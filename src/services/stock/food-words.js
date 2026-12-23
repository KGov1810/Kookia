import { GROCERIES } from '../../data/reference/groceries/index.js';
import { FOODS } from '../../data/reference/i18n/foods.js';
import { LANGUAGE_IDS } from '../../data/reference/i18n/languages.js';
import { PRODUCE, PRODUCE_ALIASES } from '../../data/reference/produce.js';
import { simplify } from '../text/text.js';

export function produceCells(item) {
  const cells = FOODS[`fv.${item.name}`] ?? [item.name];
  const aliases = PRODUCE_ALIASES[item.name];
  return aliases ? cells.map((cell, index) => [cell, ...aliases[index]]) : cells;
}

const CACHE_LIMIT = 5000;
const MIN_WORD_LENGTH = 3;
const wordsCache = new Map();

export function singular(word) {
  return word.length >= 4 ? word.replace(/[sx]$/, '') : word;
}

export function foodWords(name) {
  const key = String(name ?? '');
  let words = wordsCache.get(key);
  if (words === undefined) {
    if (wordsCache.size >= CACHE_LIMIT) wordsCache.clear();
    words = simplify(key.replace(/œ/gi, 'oe')).split(/[^a-z0-9]+/).filter(Boolean).map(singular).join(' ');
    wordsCache.set(key, words);
  }
  return words;
}

const WORD_LANGUAGES = new Map();

function learn(cells) {
  cells.forEach((cell, index) => {
    for (const name of [cell].flat()) {
      for (const word of foodWords(name).split(' ')) {
        if (word.length < MIN_WORD_LENGTH) continue;
        if (!WORD_LANGUAGES.has(word)) WORD_LANGUAGES.set(word, new Set());
        WORD_LANGUAGES.get(word).add(LANGUAGE_IDS[index]);
      }
    }
  });
}

for (const item of PRODUCE) learn(produceCells(item));
for (const row of GROCERIES) learn(row);

export function wordLanguages(word) {
  return WORD_LANGUAGES.get(word) ?? null;
}

export function isKnownFoodWord(word) {
  const words = foodWords(word).split(' ').filter(Boolean);
  return words.length > 0 && words.every((w) => WORD_LANGUAGES.has(w));
}
