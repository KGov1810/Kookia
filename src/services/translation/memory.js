import { LANGUAGE_IDS } from '../../data/reference/i18n/languages.js';

export const TRANSLATION_MAX_LENGTH = 120;
const MAX_KEY_LENGTH = 200;
const MAX_ENTRIES = 8000;
const KEY_PATTERN = /^[a-z0-9]+(?: [a-z0-9]+)*$/;

let entries = {};

function cleanText(value) {
  if (typeof value !== 'string') return null;
  const text = value.trim().replace(/\s+/g, ' ');
  return text && text.length <= TRANSLATION_MAX_LENGTH ? text : null;
}

function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const entry = {};
  if (LANGUAGE_IDS.includes(raw.src)) entry.src = raw.src;
  for (const lang of LANGUAGE_IDS) {
    const text = cleanText(raw[lang]);
    if (text) entry[lang] = text;
  }
  for (const flag of ['manual', 'kept']) {
    const langs = LANGUAGE_IDS.filter((lang) => raw[flag]?.[lang] === true && (flag === 'kept' || entry[lang]));
    if (langs.length) entry[flag] = Object.fromEntries(langs.map((lang) => [lang, true]));
  }
  return Object.keys(entry).length ? entry : null;
}

export function isTranslationKey(key) {
  return typeof key === 'string' && key.length <= MAX_KEY_LENGTH && KEY_PATTERN.test(key);
}

export function setTranslationEntries(raw) {
  const next = {};
  const source = raw && typeof raw === 'object' ? Object.entries(raw) : [];
  for (const [key, value] of source.slice(0, MAX_ENTRIES)) {
    const entry = isTranslationKey(key) ? cleanEntry(value) : null;
    if (entry) next[key] = entry;
  }
  const changed = JSON.stringify(next) !== JSON.stringify(entries);
  entries = next;
  return changed;
}

export function mergeTranslationEntry(key, patch) {
  const before = entries[key] ?? {};
  const entry = isTranslationKey(key) ? cleanEntry({ ...before, ...patch, manual: { ...before.manual, ...patch.manual }, kept: { ...before.kept, ...patch.kept } }) : null;
  if (entry) entries = { ...entries, [key]: entry };
  return entry;
}

export function translationEntries() {
  return entries;
}

export function translationOf(key, lang) {
  const entry = entries[key];
  return entry && entry.src !== lang ? entry[lang] ?? null : null;
}
