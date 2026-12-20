import { isGibberish, TRANSLATION_MAX_LENGTH } from './memory.js';
import { isKnownFoodWord } from '../stock/food-words.js';

const ARTICLES = {
  fr: /^(?:(?:du|des|de la|le|la|les|un|une)\s+|(?:de l|l)['’]\s*)/i,
  en: /^(?:the|a|an|some)\s+/i,
  es: /^(?:el|la|los|las|un|una|unos|unas)\s+/i,
  pt: /^(?:o|a|os|as|um|uma|uns|umas)\s+/i
};

function tidy(text) {
  return String(text ?? '').trim().replace(/\s+/g, ' ');
}

function firstWord(text) {
  return (text.split(/[\s'’]+/)[0] ?? '').toLocaleLowerCase();
}

function restoreCase(text, source) {
  const capitals = new Map(source.split(' ')
    .filter((word) => word !== word.toLocaleLowerCase() && !isKnownFoodWord(word))
    .map((word) => [word.toLocaleLowerCase(), word]));
  return text.split(' ').map((word) => capitals.get(word.toLocaleLowerCase()) ?? word).join(' ');
}

function capitalised(word) {
  return /^\P{L}*\p{Lu}/u.test(word);
}

export function prepareForTranslation(text, lang) {
  const words = tidy(text).split(' ');
  const titled = words.filter((word) => /\p{L}/u.test(word)).every(capitalised);
  return words.map((word, index) => (titled || index === 0 || word === word.toLocaleUpperCase(lang) ? word.toLocaleLowerCase(lang) : word)).join(' ');
}

export function cleanTranslation(output, lang, source) {
  const original = tidy(source);
  let text = tidy(output).replace(/\.+$/, '').trim();
  if (ARTICLES[lang] && firstWord(text) !== firstWord(original)) text = text.replace(ARTICLES[lang], '');
  text = restoreCase(text, original);
  if (!text || text.length > TRANSLATION_MAX_LENGTH || text.length > 3 * original.length + 20 || isGibberish(text)) return null;
  return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
}
