import { t } from '../i18n/i18n.js';

export function durationText(days, lang) {
  if (days < 60) return t('dur.days', { n: days }, lang);
  if (days < 730) return t('dur.months', { n: Math.round(days / 30.4) }, lang);
  return t('dur.years', { n: Math.floor(days / 365) }, lang);
}

const STOPWORDS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'au', 'aux', 'a', 'en', 'et', 'un', 'une',
  'bio', 'avec', 'sans', 'pour', 'sur', 'the', 'and', 'of', 'with', 'for', 'organic',
  'del', 'los', 'las', 'con', 'sin', 'para', 'una', 'com', 'sem', 'uma', 'organico']);

const tokensCache = new Map();
const CACHE_LIMIT = 5000;

export function nameTokens(name) {
  const key = String(name ?? '');
  let tokens = tokensCache.get(key);
  if (!tokens) {
    if (tokensCache.size >= CACHE_LIMIT) tokensCache.clear();
    tokens = Object.freeze(computeTokens(key));
    tokensCache.set(key, tokens);
  }
  return tokens;
}

export function nameKey(name) {
  const words = [...new Set(nameTokens(name).flatMap((t) => t.split('-')).filter((t) => t.length >= 2))].sort().join(' ');
  return words || simplify(name).trim().replace(/[.~*/[\]]/g, '');
}

function computeTokens(name) {
  const text = simplify(name.replace(/\([^)]*\)/g, ' ').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae'))
    .replace(/([a-z])\s*-\s*([a-z])/g, '$1-$2')
    .replace(/([a-z]{3,})\s+a\s+([a-z]{3,})/g, '$1-a-$2');
  return [...new Set(text.split(/[^a-z0-9-]+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
    .map((t) => (t.length > 3 ? t.replace(/[sx]$/, '') : t)))];
}

export function nameMatchScore(a, b) {
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (!ta.length || !tb.length) return 0;
  const [small, large] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  const largeSet = new Set(large);
  if (!small.every((t) => largeSet.has(t))) return 0;
  const score = small.length / large.length;
  return score >= 0.5 ? score : 0;
}

export function normalizeBarcode(code) {
  return String(code ?? '').replace(/\D/g, '').replace(/^0+/, '');
}

export const simplify = (text) => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
