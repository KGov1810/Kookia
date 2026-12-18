import { isKnownFoodWord } from '../stock/food-words.js';

function isUpperWord(word) {
  return word.length >= 2 && /\p{L}/u.test(word) && word === word.toLocaleUpperCase();
}

export function splitBrand(name, { leading = false } = {}) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  const brandWord = (word, index) => /\p{Lu}/u.test(word) && !isKnownFoodWord(word) && (index > 0 || leading || isUpperWord(word));
  return {
    rest: words.filter((word, index) => !brandWord(word, index)).join(' '),
    brand: words.filter(brandWord).join(' ')
  };
}

export function joinBrand(rest, brand, lang) {
  if (!brand) return rest;
  if (!rest) return brand;
  return lang === 'en' ? `${brand} ${rest.charAt(0).toLocaleLowerCase(lang)}${rest.slice(1)}` : `${rest} ${brand}`;
}
