import { isKnownFoodWord } from '../stock/food-words.js';

const GROUP = /\([^()]*\)/g;
const LINKS = new Set(['de', 'du', 'des', 'of', 'da', 'do', 'das', 'dos', 'del']);

function isUpperWord(word) {
  return word.length >= 2 && /\p{L}/u.test(word) && word === word.toLocaleUpperCase();
}

function isBrandWord(word) {
  return /^\P{L}*\p{Lu}/u.test(word) && !isKnownFoodWord(word);
}

function words(text) {
  return text.replace(GROUP, ' ').split(/\s+/).filter(Boolean);
}

export function splitBrand(name, { leading = false } = {}) {
  const text = String(name ?? '').trim();
  const list = words(text);
  const fromStart = leading || isUpperWord(list[0] ?? '');
  let start = 0;
  while (fromStart && start < list.length && isBrandWord(list[start])) start += 1;
  let end = list.length;
  while (end > Math.max(start, fromStart ? 0 : 1) && isBrandWord(list[end - 1])) end -= 1;
  if (LINKS.has(list[end - 1]?.toLocaleLowerCase())) end = list.length;
  return {
    rest: list.slice(start, end).join(' '),
    brand: [...list.slice(0, start), ...list.slice(end), ...(text.match(GROUP) ?? [])].join(' ')
  };
}

export function joinBrand(rest, brand, lang) {
  const groups = brand.match(GROUP) ?? [];
  const named = words(brand).join(' ');
  let text = rest;
  if (named) text = !text ? named : lang === 'en' ? `${named} ${text.charAt(0).toLocaleLowerCase(lang)}${text.slice(1)}` : `${text} ${named}`;
  return [text, ...groups].filter(Boolean).join(' ');
}
