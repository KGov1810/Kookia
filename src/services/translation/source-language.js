import { foodWords, wordLanguages } from '../stock/food-words.js';

export function nameLanguage(name) {
  const found = new Set();
  for (const word of foodWords(name).split(' ')) {
    const languages = wordLanguages(word);
    if (languages?.size === 1) found.add([...languages][0]);
  }
  return found.size === 1 ? [...found][0] : null;
}
