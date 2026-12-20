import { foodWords, wordLanguages } from '../stock/food-words.js';

export function nameLanguages(name) {
  let found = null;
  for (const word of foodWords(name).split(' ')) {
    const languages = wordLanguages(word);
    if (languages) found = found ? new Set([...found].filter((lang) => languages.has(lang))) : new Set(languages);
  }
  return found?.size ? found : null;
}
