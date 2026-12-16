// Kookia — Ce qui reste d'un produit entamé, en grammes ou en millilitres quand on connaît le poids d'une unité
// (sachet de pommes de terre de 1 kg : « il en reste ≈ 700 g ») ; sinon en part (¾ ½ ¼).

import { formatWeight, parseWeight } from '../quantities/weights.js';
import { remainingLabel, remainingOf } from './opened.js';

const STEPS = [5, 10, 25, 50, 100, 250, 500];

/** Poids ou volume d'une unité ({ base: 'g' | 'ml', amount }), ou null s'il n'est pas connu. */
export function unitSize(product) {
  return parseWeight(product?.quantity);
}

/** Pas du curseur « il en reste » : une vingtaine de crans (1 kg : 50 g ; 500 g : 25 g ; 1,5 L : 100 ml). */
export function restStep(total) {
  return STEPS.find((step) => step >= total / 20) ?? STEPS.at(-1);
}

/** Quantité arrondie pour l'affichage : à 10 près au-dessus de 100, à 5 près en dessous (5 au moins). */
function rounded(amount) {
  return Math.max(5, Math.round(amount / (amount >= 100 ? 10 : 5)) * (amount >= 100 ? 10 : 5));
}

/** « 700 g », « 250 ml » : la part « remaining » d'une unité, null si son poids n'est pas connu. */
export function remainingAmount(product, remaining = remainingOf(product)) {
  const size = unitSize(product);
  return size ? formatWeight({ base: size.base, amount: rounded(size.amount * remaining) }) : null;
}

/** Ce qui reste en clair : « ≈ 700 g » si le poids d'une unité est connu (« 1 kg » si elle est intacte), sinon « ½ », « 60 % ». */
export function remainingText(product, remaining = remainingOf(product)) {
  const amount = remainingAmount(product, remaining);
  if (!amount) return remainingLabel(remaining);
  return remaining >= 1 ? amount : `≈ ${amount}`;
}

/**
 * Curseur « il en reste » d'une unité de poids connu : { base, total, step, max } en g ou ml, max étant ce qui reste
 * aujourd'hui (arrondi au cran) ; null si le poids n'est pas connu, ou s'il reste trop peu pour un curseur.
 */
export function restSlider(product) {
  const size = unitSize(product);
  if (!size || size.amount < 50) return null;
  const step = restStep(size.amount);
  const left = size.amount * remainingOf(product);
  const max = Math.floor(left / step + 1e-9) * step;
  return max < step * 2 ? null : { base: size.base, total: size.amount, step, max };
}

/** Part restante (0 à 1) pour une quantité restante en g ou ml lue sur le curseur. */
export function remainingFromAmount(product, amount) {
  const size = unitSize(product);
  if (!size) return null;
  return Math.round(Math.min(1, Math.max(0, amount / size.amount)) * 1000) / 1000;
}
