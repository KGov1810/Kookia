import { formatWeight, parseWeight } from '../quantities/weights.js';
import { remainingLabel, remainingOf } from './opened.js';

const STEPS = [5, 10, 25, 50, 100, 250, 500];

export function unitSize(product) {
  return parseWeight(product?.quantity);
}

export function restStep(total) {
  return STEPS.find((step) => step >= total / 20) ?? STEPS.at(-1);
}

function rounded(amount) {
  return Math.max(5, Math.round(amount / (amount >= 100 ? 10 : 5)) * (amount >= 100 ? 10 : 5));
}

export function remainingAmount(product, remaining = remainingOf(product)) {
  const size = unitSize(product);
  return size ? formatWeight({ base: size.base, amount: rounded(size.amount * remaining) }) : null;
}

export function remainingText(product, remaining = remainingOf(product)) {
  const amount = remainingAmount(product, remaining);
  if (!amount) return remainingLabel(remaining);
  return remaining >= 1 ? amount : `≈ ${amount}`;
}

export function restSlider(product) {
  const size = unitSize(product);
  if (!size || size.amount < 50) return null;
  const step = restStep(size.amount);
  const left = size.amount * remainingOf(product);
  const max = Math.floor(left / step + 1e-9) * step;
  return max < step * 2 ? null : { base: size.base, total: size.amount, step, max };
}

export function remainingFromAmount(product, amount) {
  const size = unitSize(product);
  if (!size) return null;
  return Math.round(Math.min(1, Math.max(0, amount / size.amount)) * 1000) / 1000;
}
