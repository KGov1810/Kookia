import { parseAmount } from '../quantities/portions.js';
import { parseWeight } from '../quantities/weights.js';
import { simplify } from '../text/text.js';

const SPOONS = [
  [/^(c\.?\s*à\s*s(oupe)?\.?|cuill[eè]res?\s*à\s*soupe|cas|tbsps?\.?|tablespoons?|cdas?\.?|cucharadas?|colher(es)?\s*de\s*sopa)$/i, 15],
  [/^(c\.?\s*à\s*c(afé)?\.?|cuill[eè]res?\s*à\s*café|cac|tsps?\.?|teaspoons?|cdtas?\.?|cucharaditas?|colher(es)?\s*de\s*ch[aá])$/i, 5]
];
const MASS_VOLUME = [
  [/^(g|gr|grammes?|grams?|gramos?|gramas?)$/i, 'g', 1], [/^(kg|kilos?|kilogramos?|quilos?)$/i, 'g', 1000],
  [/^ml$/i, 'ml', 1], [/^cl$/i, 'ml', 10], [/^(l|litres?|liters?|litros?)$/i, 'ml', 1000]
];

export function recipeUnits(ingredient, product, factor = 1) {
  const parsed = Number(ingredient.amount) > 0
    ? { value: Number(ingredient.amount), unit: String(ingredient.unit ?? '').trim() }
    : parseAmount(ingredient.quantity);
  if (!parsed || !(parsed.value > 0)) return null;
  const need = parsed.value * (factor || 1);
  const unit = parsed.unit.trim();
  if (!unit) return need;
  const word = simplify(unit).replace(/s$/, '');
  if (word.length >= 3 && simplify(product.name).includes(word)) return need;
  const size = parseWeight(product.quantity);
  if (!size) return null;
  const spoon = SPOONS.find(([pattern]) => pattern.test(unit));
  if (spoon) return (need * spoon[1]) / size.amount;
  const known = MASS_VOLUME.find(([pattern]) => pattern.test(unit));
  if (!known) return null;
  return (need * known[2]) / size.amount;
}
