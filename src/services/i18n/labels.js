import { category } from '../../data/reference/categories.js';
import { LANGUAGES } from '../../data/reference/i18n/languages.js';
import { locationOf } from '../../data/reference/locations.js';
import { language, localeTag, t } from './i18n.js';

export function placeName(id, lang) {
  return t(`loc.${locationOf(id).id}`, {}, lang);
}

export function placeAt(id, lang) {
  return t(`at.${locationOf(id).id}`, {}, lang);
}

export function categoryName(id, lang) {
  return t(`cat.${category(id).id}`, {}, lang);
}

export function groupName(group, lang) {
  return t(`group.${group}`, {}, lang);
}

export function kindName(kind, lang) {
  return t(`kind.${kind}`, {}, lang);
}

export function produceName(name, lang) {
  const key = `fv.${name}`;
  const text = t(key, {}, lang);
  return text === key ? name : text;
}

export function originName(id, lang) {
  return t(`origin.${id}`, {}, lang);
}

export function dietName(id, lang) {
  return t(`diet.${id ?? ''}`, {}, lang);
}

export function difficultyName(id, lang) {
  const key = `difficulty.${id ?? ''}`;
  const text = t(key, {}, lang);
  return text === key ? String(id ?? '') : text;
}

export function inSentence(text, lang = language()) {
  return lang === 'en' ? String(text ?? '') : String(text ?? '').toLocaleLowerCase(localeTag(lang));
}

export function languageLabel(id) {
  return LANGUAGES.find((l) => l.id === id)?.label ?? String(id ?? '');
}

export function capitalize(text) {
  return String(text ?? '').replace(/^./, (c) => c.toUpperCase());
}
