import { CATEGORY_IDS, PRODUCE_CATEGORIES, categoryFamily } from '../../data/reference/categories.js';
import * as WI from '../../data/reference/category-words-intl.js';
import * as W from '../../data/reference/category-words.js';
import { PRODUCE } from '../../data/reference/produce.js';
import { nameMatchScore, simplify } from '../text/text.js';
import { produceCells } from './food-words.js';

const produceNames = (item) => [...new Set(produceCells(item).flat())];

export function produceFor(name) {
  let best = null;
  let bestScore = 0;
  for (const item of PRODUCE) {
    const score = Math.max(...produceNames(item).map((known) => nameMatchScore(name, known)));
    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}

const STRONG = new Map();
const WEAK = new Map();
const PHRASE_BY_FIRST = new Map();

function normalizeWord(raw) {
  const lower = raw.toLowerCase();
  if (/^p[aâ]tés?$/.test(lower)) return 'pateviande';
  if (/^th?és?$/.test(lower)) return 'thebev';
  const plain = simplify(lower.replace(/œ/g, 'oe').replace(/æ/g, 'ae'));
  const single = plain.length >= 4 ? plain.replace(/[sx]$/, '') : plain;
  return single.length > 4 && single.endsWith('ee') ? single.slice(0, -1) : single;
}

export function categoryTokens(name) {
  return String(name ?? '').replace(/\([^)]*\)/g, ' ').split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !/^\d/.test(w) && (w.length > 1 || /^[aà]$/i.test(w)))
    .map(normalizeWord);
}

function addPhrase(tokens, id) {
  const list = PHRASE_BY_FIRST.get(tokens[0]) ?? [];
  list.push({ tokens, id });
  list.sort((a, b) => b.tokens.length - a.tokens.length);
  PHRASE_BY_FIRST.set(tokens[0], list);
}

function addWords(map, table) {
  for (const [id, words] of Object.entries(table)) {
    for (const word of words.split(' ')) {
      const tokens = categoryTokens(word);
      if (tokens.length > 1) addPhrase(tokens, id);
      else if (tokens.length && !map.has(tokens[0])) map.set(tokens[0], id);
    }
  }
}

addWords(STRONG, W.STRONG_WORDS);
addWords(WEAK, W.WEAK_WORDS);
for (const [id, phrases] of Object.entries(W.PHRASES)) phrases.forEach((text) => addPhrase(categoryTokens(text), id));
const ENGLISH = 1;
const HERB_WORDS = new Set();
for (const item of PRODUCE) {
  const herb = item.type === 'herbes';
  const id = herb ? STRONG.get(categoryTokens(item.name)[0]) ?? item.type : item.type;
  const english = herb ? [produceCells(item)[ENGLISH]].flat() : [];
  for (const known of produceNames(item)) {
    const tokens = categoryTokens(known);
    const words = english.includes(known) ? WEAK : STRONG;
    if (herb && tokens.length === 1) HERB_WORDS.add(tokens[0]);
    if (tokens.length > 1) addPhrase(tokens, id);
    if (tokens.length && !STRONG.has(tokens[0]) && !words.has(tokens[0])) words.set(tokens[0], id);
  }
}
addWords(STRONG, WI.STRONG_WORDS_INTL);
addWords(WEAK, WI.WEAK_WORDS_INTL);
for (const [id, phrases] of Object.entries(WI.PHRASES_INTL)) phrases.forEach((text) => addPhrase(categoryTokens(text), id));
const wordSet = (...texts) => new Set(texts.join(' ').split(' ').map(normalizeWord));
const QUALIFIERS = wordSet(W.QUALIFIER_WORDS, WI.QUALIFIER_WORDS_INTL);
const FROZEN = wordSet(W.FROZEN_WORDS, WI.FROZEN_WORDS_INTL);
const CONTAINERS = wordSet(W.CONTAINER_WORDS, WI.CONTAINER_WORDS_INTL);
const DRIED = wordSet(W.DRIED_WORDS, WI.DRIED_WORDS_INTL);
const isJarred = (tokens) => tokens.some((t) => DRIED.has(t) || CONTAINERS.has(t));
const PREPARED = wordSet(W.PREPARED_WORDS, WI.PREPARED_WORDS_INTL);
const CANNABLE = new Set(['fruits', 'legumes', 'poisson', 'viande', 'volaille', 'legumineuses', 'traiteur', 'feculents', null]);

function phraseAt(tokens, i) {
  return (PHRASE_BY_FIRST.get(tokens[i]) ?? []).find((ph) => ph.tokens.every((t, k) => tokens[i + k] === t)) ?? null;
}

export function headTokens(name) {
  const all = categoryTokens(name);
  const cut = all.findIndex((t, i) => i > 0 && QUALIFIERS.has(t));
  const tokens = cut > 0 ? all.slice(0, cut) : all;
  const strong = tokens.findIndex((t, i) => phraseAt(tokens, i) || STRONG.has(t));
  const start = strong >= 0 ? strong : tokens.findIndex((t) => WEAK.has(t));
  return tokens.slice(Math.max(0, start));
}

export function isDried(name) {
  return categoryTokens(name).some((t) => DRIED.has(t));
}

export function isFrozenName(name) {
  return categoryTokens(name).some((t) => FROZEN.has(t));
}

function headCategory(tokens) {
  let weak = null;
  for (let i = 0; i < tokens.length; i += 1) {
    const strong = phraseAt(tokens, i)?.id ?? STRONG.get(tokens[i]);
    if (strong) return strong;
    weak ??= WEAK.get(tokens[i]) ?? null;
  }
  return weak;
}

export function guessCategory(name) {
  const tokens = categoryTokens(name);
  if (!tokens.length) return null;
  const cut = tokens.findIndex((t, i) => i > 0 && QUALIFIERS.has(t));
  const head = headCategory(cut > 0 ? tokens.slice(0, cut) : tokens) ?? produceFor(name)?.type ?? null;
  if (tokens.some((t) => FROZEN.has(t))) return 'surgele';
  if (head === 'herbes' && isJarred(tokens)) return 'condiments';
  if (CANNABLE.has(head) && tokens.some((t) => CONTAINERS.has(t))) return 'conserves';
  if ((head === 'fruits' || head === 'legumes') && tokens.some((t) => DRIED.has(t))) return 'fruits_secs';
  return head;
}

const FRIDGE = new Set(['viande', 'volaille', 'charcuterie', 'poisson', 'oeufs', 'laitier', 'fromage', 'traiteur']);

export function isHerb(name) {
  const guess = guessCategory(name);
  return guess === 'herbes' || (guess === 'condiments' && HERB_WORDS.has(headTokens(name)[0]) && !isJarred(categoryTokens(name)));
}

export function withHerbs(id, name) {
  return id === 'legumes' && isHerb(name) ? 'herbes' : id;
}

export function normalizeCategory(id, name) {
  const guess = guessCategory(name);
  const sameFamily = guess && categoryFamily(guess) === categoryFamily(id);
  switch (id) {
    case 'fruits_legumes': return withHerbs(sameFamily ? guess : 'legumes', name);
    case 'legumes': return withHerbs(id, name);
    case 'laitier': case 'viande': case 'epicerie': return sameFamily ? guess : id;
    default: return CATEGORY_IDS.includes(id) ? id : (guess ?? 'autre');
  }
}

export function isPreparedProduce(name) {
  return categoryTokens(name).some((t) => PREPARED.has(t));
}

export function defaultLocationFor(categoryId, name = '', current = '') {
  if (categoryId === 'surgele') return 'congelateur';
  if (current === 'congelateur') return null;
  if (categoryFamily(categoryId) === 'epicerie' || categoryId === 'boisson' || categoryId === 'boulangerie') return 'placard';
  if (PRODUCE_CATEGORIES.includes(categoryId)) {
    return isPreparedProduce(name) ? 'frigo' : produceFor(name)?.place ?? (categoryId === 'fruits' ? 'fruits' : 'frigo');
  }
  if (FRIDGE.has(categoryId)) return 'frigo';
  return null;
}
