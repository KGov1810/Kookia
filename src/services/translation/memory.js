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

export function isGibberish(text) {
  const words = String(text ?? '').toLocaleLowerCase().split(/\s+/).filter(Boolean);
  let run = 1;
  for (let i = 1; i < words.length; i += 1) {
    run = words[i] === words[i - 1] ? run + 1 : 1;
    if (run >= 3) return true;
  }
  return words.length >= 6 && new Set(words).size / words.length < 0.5;
}

function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const entry = {};
  const flags = { manual: [], ok: [], kept: [] };
  const flagged = (flag, lang) => raw[flag]?.[lang] === true;
  if (LANGUAGE_IDS.includes(raw.src)) entry.src = raw.src;
  for (const lang of LANGUAGE_IDS) {
    const text = cleanText(raw[lang]);
    if (text && (flagged('manual', lang) || (flagged('ok', lang) && !isGibberish(text)))) {
      entry[lang] = text;
      if (flagged('manual', lang)) flags.manual.push(lang);
      if (flagged('ok', lang)) flags.ok.push(lang);
    } else if (!text && flagged('ok', lang) && flagged('kept', lang)) {
      flags.kept.push(lang);
      flags.ok.push(lang);
    }
  }
  for (const [flag, langs] of Object.entries(flags)) {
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
  const entry = isTranslationKey(key) ? cleanEntry({ ...before, ...patch, manual: { ...before.manual, ...patch.manual }, kept: { ...before.kept, ...patch.kept }, ok: { ...before.ok, ...patch.ok } }) : null;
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
