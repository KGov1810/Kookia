import { GROUPED_MEASURES } from '../../data/reference/measures.js';
import { parseAmount } from '../quantities/portions.js';
import { parseWeight } from '../quantities/weights.js';
import { foodWords } from './food-words.js';
import { measureIds, measureOf, measureRule, partIds, splitMeasure } from './measures.js';

const SPOONS = [
  [/^(c\.?\s*à\s*s(oupe)?\.?|cuill[eè]res?\s*à\s*soupe|cas|tbsps?\.?|tablespoons?|cdas?\.?|cucharadas?|colher(es)?\s*de\s*sopa)$/i, 15, 'soupe'],
  [/^(c\.?\s*à\s*c(afé)?\.?|cuill[eè]res?\s*à\s*café|cac|tsps?\.?|teaspoons?|cdtas?\.?|cucharaditas?|colher(es)?\s*de\s*ch[aá])$/i, 5, 'cafe']
];
const MASS_VOLUME = [
  [/^(g|gr|grammes?|grams?|gramos?|gramas?)$/i, 'g', 1], [/^(kg|kilos?|kilogramos?|quilos?)$/i, 'g', 1000],
  [/^ml$/i, 'ml', 1], [/^cl$/i, 'ml', 10], [/^(l|litres?|liters?|litros?)$/i, 'ml', 1000]
];
const ONE = /^\s*(?:une?|an?|una?|uma?)\s+/i;

export function amountOf(text) {
  return parseAmount(String(text ?? '').replace(ONE, '1 '));
}

function averagesOf(product) {
  const rule = measureRule(product);
  return rule?.measure === measureOf(product) ? rule : null;
}

const isNameWord = (word, product) => word.length >= 3 && foodWords(product.name).split(' ').includes(foodWords(word));

function piecesInside(product) {
  const size = String(product.quantity ?? '').trim();
  const inside = splitMeasure(size)?.rest ?? size;
  const amount = parseAmount(inside);
  if (!amount || amount.value < 2 || !Number.isInteger(amount.value)) return null;
  const counted = amount.unit ? isNameWord(amount.unit, product) : inside !== size || product.category === 'oeufs';
  return counted ? amount.value : null;
}

function piecesNeeded(value, product) {
  const inside = piecesInside(product);
  if (inside) return value / inside;
  const pieces = averagesOf(product)?.parts?.piece;
  if (pieces) return value / pieces;
  return value > 1 && GROUPED_MEASURES.includes(measureOf(product)) ? null : value;
}

export function unitsNeeded(amount, product) {
  if (!amount || !(amount.value > 0)) return null;
  const { value } = amount;
  const unit = amount.unit.trim();
  if (!unit) return piecesNeeded(value, product);
  const ids = measureIds(unit);
  if (ids.includes(measureOf(product))) return value;
  const content = splitMeasure(product.quantity);
  if (content?.ids.some((id) => ids.includes(id))) return value / content.value;
  if (isNameWord(unit, product)) return piecesNeeded(value, product);
  const spoon = SPOONS.find(([pattern]) => pattern.test(unit));
  const known = MASS_VOLUME.find(([pattern]) => pattern.test(unit));
  const size = parseWeight(product.quantity);
  if (size && (spoon || known)) return (value * (spoon?.[1] ?? known[2])) / size.amount;
  const averages = averagesOf(product);
  const part = (spoon ? [spoon[2]] : partIds(unit)).find((id) => averages?.parts?.[id]);
  if (part) return value / averages.parts[part];
  return known?.[1] === 'g' && averages?.grams ? (value * known[2]) / averages.grams : null;
}

export function recipeUnits(ingredient, product, factor = 1) {
  const amount = Number(ingredient.amount) > 0
    ? { value: Number(ingredient.amount), unit: String(ingredient.unit ?? '') }
    : amountOf(ingredient.quantity);
  return unitsNeeded(amount && { ...amount, value: amount.value * (factor || 1) }, product);
}
