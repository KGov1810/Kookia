import { LANGUAGE_IDS } from '../../data/reference/i18n/languages.js';
import { brandedFoodName, catalogueFood, foodWords } from '../stock/food-names.js';
import { isTranslationKey, TRANSLATION_MAX_LENGTH } from './memory.js';
import { nameLanguages } from './source-language.js';

const TRANSLATION_RUN_LIMIT = 200;

function isSettled(entry, key, lang) {
  if (!entry) return false;
  if (entry.kept?.[lang] || entry.manual?.[lang]) return true;
  return Boolean(entry[lang]) && entry.src !== lang && foodWords(entry[lang]) !== key;
}

function memberLanguage(author, members, self) {
  const wanted = String(author ?? '').trim().toLocaleLowerCase();
  if (!wanted || wanted === String(self ?? '').trim().toLocaleLowerCase()) return null;
  const matching = Object.values(members ?? {})
    .filter((m) => m && LANGUAGE_IDS.includes(m.lang) && String(m.name ?? '').trim().toLocaleLowerCase() === wanted)
    .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
  return matching[0]?.lang ?? null;
}

export function sourceLanguage(item, { members = {}, entry = null, self = '' } = {}) {
  const candidates = nameLanguages(item.name);
  if (candidates?.size === 1) return [...candidates][0];
  const hints = [LANGUAGE_IDS.includes(item.lang) ? item.lang : null, entry?.src, memberLanguage(item.author, members, self)];
  return hints.find((lang) => lang && (!candidates || candidates.has(lang))) ?? null;
}

export function pendingTranslations(items, lang, { members = {}, entries = {}, self = '' } = {}) {
  const settled = new Set();
  const pending = [];
  for (const item of items) {
    const text = String(item?.name ?? '').trim().replace(/\s+/g, ' ');
    const key = foodWords(text);
    if (!text || text.length > TRANSLATION_MAX_LENGTH || !isTranslationKey(key) || settled.has(key)) continue;
    if (catalogueFood(text, lang) || brandedFoodName(text, lang) || isSettled(entries[key], key, lang)) {
      settled.add(key);
      continue;
    }
    const from = sourceLanguage({ ...item, name: text }, { members, entry: entries[key], self });
    if (!from) continue;
    settled.add(key);
    if (from === lang || nameLanguages(text)?.has(lang)) continue;
    pending.push({ key, text, from });
    if (pending.length >= TRANSLATION_RUN_LIMIT) break;
  }
  return pending;
}
