import { category, categoryFamily } from '../../data/reference/categories.js';
import { hasDate } from '../dates/dates.js';
import { categoryName } from '../i18n/labels.js';
import { nameMatchScore, nameTokens, normalizeBarcode, simplify } from '../text/text.js';
import { guessCategory } from './categorization.js';
import { foodKey, foodName } from './food-names.js';

const NO_DATE = '9999-12-31';

export function matchesSearch(product, search) {
  const query = simplify(String(search ?? '').trim());
  return !query || simplify(product.name).includes(query) || simplify(foodName(product.name)).includes(query)
    || simplify(category(product.category).label).includes(query)
    || simplify(categoryName(product.category)).includes(query);
}

export function resolveIngredient(ingredient, products) {
  if (!ingredient || ingredient.source === 'placard') return null;
  if (ingredient.productId) {
    const original = products.find((p) => p.id === ingredient.productId);
    if (original) return { product: original, via: 'origine' };
  }
  const barcode = normalizeBarcode(ingredient.barcode);
  if (barcode) {
    const same = products.find((p) => normalizeBarcode(p.barcode) === barcode);
    if (same) return { product: same, via: 'code-barres' };
  }
  let best = null;
  let bestScore = 0;
  const wanted = [...new Set([ingredient.name, foodKey(ingredient.name), ingredient.productName, foodKey(ingredient.productName)].filter(Boolean))];
  for (const product of products) {
    if (ingredient.category && ingredient.category !== 'autre' && product.category !== 'autre'
      && categoryFamily(product.category) !== categoryFamily(ingredient.category)) continue;
    const key = foodKey(product.name);
    const names = key === product.name ? [key] : [product.name, key];
    const score = Math.max(...wanted.flatMap((name) => names.map((known) => nameMatchScore(name, known))));
    if (score > bestScore || (score > 0 && score === bestScore && expiresBefore(product, best))) {
      best = product;
      bestScore = score;
    }
  }
  return best ? { product: best, via: 'nom' } : null;
}

function expiresBefore(a, b) {
  return (hasDate(a.expiry) ? a.expiry : NO_DATE) < (hasDate(b.expiry) ? b.expiry : NO_DATE);
}

export function matchesShoppingItem(listName, product) {
  if (matchesListName(listName, product)) return true;
  const key = foodKey(listName);
  const productKey = foodKey(product.name);
  return (key !== listName || productKey !== product.name) && matchesListName(key, { ...product, name: productKey });
}

function matchesListName(listName, product) {
  const wanted = nameTokens(listName);
  if (!wanted.length) return false;
  const names = [product.name, product.receiptText].filter(Boolean);
  const contained = names.some((name) => {
    const have = new Set(nameTokens(name));
    return wanted.every((t) => have.has(t));
  });
  if (!contained) return false;
  const guess = guessCategory(listName);
  if (!guess) return names.some((name) => nameMatchScore(listName, name) > 0);
  return guess === product.category || (categoryFamily(guess) === 'epicerie' && categoryFamily(product.category) === 'epicerie');
}
