import { GROCERIES } from '../../data/reference/groceries/index.js';
import { FOODS } from '../../data/reference/i18n/foods.js';
import { LANGUAGE_IDS } from '../../data/reference/i18n/languages.js';
import { PRODUCE } from '../../data/reference/produce.js';
import { language } from '../i18n/i18n.js';
import { simplify } from '../text/text.js';
import { joinBrand, splitBrand } from '../translation/brands.js';
import { translationEntries, translationOf } from '../translation/memory.js';
import { nameLanguages } from '../translation/source-language.js';
import { foodWords, singular } from './food-words.js';

export { foodWords } from './food-words.js';

const CACHE_LIMIT = 5000;
const lookups = new Map();

function accentWords(name) {
  return String(name ?? '').normalize('NFC').toLowerCase().replace(/œ/g, 'oe')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(singular).join(' ');
}

function compatible(typed, known) {
  if (typed.length !== known.length) return true;
  for (let i = 0; i < typed.length; i += 1) {
    if (typed[i] !== known[i] && typed[i] !== simplify(known[i])) return false;
  }
  return true;
}

function catalogueEntry(name, cells) {
  const names = cells.map((cell) => [cell].flat());
  return { name, names, words: names.map((list) => new Set(list.map(foodWords))) };
}

const ENTRIES = [
  ...PRODUCE.map((item) => catalogueEntry(item.name, FOODS[`fv.${item.name}`] ?? [item.name])),
  ...GROCERIES.map((cells) => catalogueEntry([cells[0]].flat()[0], cells))
];

function spelling(name) {
  return { raw: String(name ?? '').normalize('NFC').toLowerCase().replace(/œ/g, 'oe').replace(/\s+/g, ' ').trim(), accent: accentWords(name) };
}

const BY_WORDS = new Map();
for (const entry of ENTRIES) {
  const found = new Map();
  entry.names.forEach((list, index) => {
    for (const name of list) {
      const words = foodWords(name);
      if (words) found.set(words, [...(found.get(words) ?? []), { index, ...spelling(name) }]);
    }
  });
  for (const [words, spellings] of found) BY_WORDS.set(words, [...(BY_WORDS.get(words) ?? []), { entry, spellings }]);
}

function rank(spellings, typed, index) {
  let best = Infinity;
  for (const known of spellings) {
    const local = known.index === index;
    if (known.raw === typed.raw) best = Math.min(best, local ? 0 : 2);
    else if (known.accent === typed.accent) best = Math.min(best, local ? 1 : 3);
    else if (compatible(typed.accent, known.accent)) best = Math.min(best, 4);
  }
  return best;
}

function findEntry(name, lang) {
  const typed = spelling(name);
  const index = LANGUAGE_IDS.indexOf(lang);
  let found = null;
  let best = Infinity;
  for (const { entry, spellings } of BY_WORDS.get(foodWords(name)) ?? []) {
    const tier = rank(spellings, typed, index);
    if (tier < best) [found, best] = [entry, tier];
  }
  return found;
}

export function catalogueFood(name, lang = '') {
  let byName = lookups.get(lang);
  if (!byName) lookups.set(lang, (byName = new Map()));
  const key = String(name ?? '');
  let entry = byName.get(key);
  if (entry === undefined) {
    if (byName.size >= CACHE_LIMIT) byName.clear();
    entry = findEntry(key, lang);
    byName.set(key, entry);
  }
  return entry;
}

function localName(entry, name, lang) {
  const index = LANGUAGE_IDS.indexOf(lang);
  if (entry.words[index]?.has(foodWords(name))) return name;
  return entry.names[index]?.[0] ?? name;
}

export function brandedFoodName(name, lang = language()) {
  const { rest, brand } = splitBrand(name, { leading: true });
  const entry = brand && rest ? catalogueFood(rest, lang) : null;
  const local = entry ? localName(entry, rest, lang) : rest;
  return local === rest ? null : joinBrand(local, brand, lang);
}

function machineTranslation(name, lang) {
  const key = foodWords(name);
  if (nameLanguages(name)?.has(lang) && !translationEntries()[key]?.manual?.[lang]) return null;
  return translationOf(key, lang);
}

export function foodName(name, lang = language()) {
  const entry = catalogueFood(name, lang);
  if (entry) return localName(entry, name, lang);
  return machineTranslation(name, lang) ?? brandedFoodName(name, lang) ?? name;
}

export function isMachineTranslated(name, lang = language()) {
  return !catalogueFood(name, lang) && machineTranslation(name, lang) !== null;
}

export function foodNames(name) {
  const entry = catalogueFood(name);
  return entry ? [...new Set([entry.name, ...entry.names.flat()])] : [name];
}

export function foodKey(name) {
  return catalogueFood(name)?.name ?? name;
}

export function sameFood(a, b) {
  const entry = catalogueFood(a);
  return Boolean(entry) && entry === catalogueFood(b);
}
