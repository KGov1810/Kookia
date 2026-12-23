import { PRODUCE_CATEGORIES } from '../../data/reference/categories.js';

const NUMBER = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

const UNITS = [
  [/^(kg|kgs|kilos?|kilogrammes?)$/i, 'g', 1000],
  [/^(g|gr|grs|grammes?)$/i, 'g', 1],
  [/^(l|litres?)$/i, 'ml', 1000],
  [/^cl$/i, 'ml', 10],
  [/^ml$/i, 'ml', 1]
];

export function parseWeight(text) {
  const m = /^(\d+(?:[.,]\d+)?)\s*([a-zA-Z]*)\.?$/.exec(String(text ?? '').trim());
  if (!m) return null;
  const value = Number(m[1].replace(',', '.'));
  if (!(value > 0)) return null;
  if (!m[2]) return value >= 50 ? { base: 'g', amount: value } : { base: 'g', amount: value * 1000 };
  const unit = UNITS.find(([pattern]) => pattern.test(m[2]));
  return unit ? { base: unit[1], amount: value * unit[2] } : null;
}

export function formatWeight({ base, amount }) {
  if (amount >= 1000) return `${NUMBER.format(amount / 1000)} ${base === 'g' ? 'kg' : 'L'}`;
  return `${Math.max(1, Math.round(amount))} ${base}`;
}

export function weightPerPiece(text, count = 1) {
  const typed = String(text ?? '').trim();
  if (!typed) return '';
  const weight = parseWeight(typed);
  const pieces = Math.max(1, Math.round(Number(count) || 1));
  if (!weight) return pieces === 1 ? typed : null;
  return formatWeight({ ...weight, amount: weight.amount / pieces });
}

export const PRODUCE_UNITS = ['g', 'kg'];
export const QUANTITY_UNITS = ['g', 'kg', 'cl', 'L'];

const CANONICAL = [[/^(kg|kgs|kilos?|kilogrammes?)$/i, 'kg'], [/^(g|gr|grs|grammes?)$/i, 'g'],
  [/^(l|litres?)$/i, 'L'], [/^cl$/i, 'cl'], [/^ml$/i, 'ml']];

export function defaultUnit(category) {
  return PRODUCE_CATEGORIES.includes(category) && category !== 'herbes' ? 'kg' : 'g';
}

export function amountValue(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  const value = Number(clean);
  return value > 0 ? value : null;
}

export function joinAmount(amount, unit) {
  if (!String(amount ?? '').trim()) return '';
  const value = amountValue(amount);
  return value === null ? null : `${String(value).replace('.', ',')} ${unit}`;
}

export function splitAmount(text, units = QUANTITY_UNITS) {
  const typed = String(text ?? '').trim();
  if (!typed) return { amount: '', unit: null };
  const m = /^(\d+(?:[.,]\d+)?)\s*([a-zA-Z]*)\.?$/.exec(typed);
  if (!m) return null;
  const value = Number(m[1].replace(',', '.'));
  if (!m[2]) return { amount: String(value).replace('.', ','), unit: null };
  let unit = CANONICAL.find(([pattern]) => pattern.test(m[2]))?.[1];
  let amount = value;
  if (unit === 'ml' && !units.includes('ml') && units.includes('cl')) [unit, amount] = ['cl', value / 10];
  if (!unit || !units.includes(unit)) return null;
  return { amount: String(Math.round(amount * 1000) / 1000).replace('.', ','), unit };
}

export function unitsFor(category) {
  return PRODUCE_CATEGORIES.includes(category) ? PRODUCE_UNITS : QUANTITY_UNITS;
}

export function receiptAmount(text, category, usual = defaultUnit(category)) {
  const split = splitAmount(text, unitsFor(category));
  const typed = String(text ?? '').trim();
  if (!split) return { qtyAmount: typed, qtyUnit: null, qtyLegacy: true, quantity: typed };
  const unit = split.unit ?? usual;
  return { qtyAmount: split.amount, qtyUnit: unit, qtyLegacy: false, quantity: joinAmount(split.amount, unit) ?? '' };
}
