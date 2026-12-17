import { FOODS } from '../../data/reference/i18n/foods.js';
import { PRODUCE } from '../../data/reference/produce.js';
import { produceName } from '../i18n/labels.js';
import { simplify } from '../text/text.js';

export function foodWords(name) {
  return simplify(String(name ?? '').replace(/œ/gi, 'oe')).split(/[^a-z0-9]+/).filter(Boolean)
    .map((word) => (word.length >= 4 ? word.replace(/[sx]$/, '') : word)).join(' ');
}

const BY_WORDS = new Map();
for (const item of PRODUCE) {
  for (const known of [item.name, ...(FOODS[`fv.${item.name}`] ?? [])]) {
    const words = foodWords(known);
    if (words && !BY_WORDS.has(words)) BY_WORDS.set(words, item);
  }
}

export function catalogueFood(name) {
  return BY_WORDS.get(foodWords(name)) ?? null;
}

export function foodName(name, lang) {
  const item = catalogueFood(name);
  if (!item) return name;
  const local = produceName(item.name, lang);
  return foodWords(local) === foodWords(name) ? name : local;
}

export function foodNames(name) {
  const item = catalogueFood(name);
  return item ? [...new Set([item.name, ...(FOODS[`fv.${item.name}`] ?? [])])] : [name];
}

export function foodKey(name) {
  return catalogueFood(name)?.name ?? name;
}

export function sameFood(a, b) {
  const item = catalogueFood(a);
  return Boolean(item) && item === catalogueFood(b);
}
