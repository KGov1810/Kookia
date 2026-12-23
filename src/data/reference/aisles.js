import { PRODUCE_CATEGORIES } from './categories.js';

export const AISLES = [
  { id: 'fruits_legumes', emoji: '🥕', categories: PRODUCE_CATEGORIES },
  { id: 'boulangerie', emoji: '🥖', categories: ['boulangerie'] },
  { id: 'boucherie', emoji: '🥩', categories: ['viande', 'volaille'] },
  { id: 'poissonnerie', emoji: '🐟', categories: ['poisson'] },
  { id: 'charcuterie', emoji: '🥓', categories: ['charcuterie', 'traiteur'] },
  { id: 'cremerie', emoji: '🧀', categories: ['laitier', 'fromage', 'oeufs'] },
  { id: 'epicerie_salee', emoji: '🍝', categories: ['feculents', 'legumineuses', 'conserves', 'condiments', 'snacks', 'epicerie'] },
  { id: 'epicerie_sucree', emoji: '🍪', categories: ['patisserie', 'sucre', 'fruits_secs'] },
  { id: 'boissons', emoji: '🧃', categories: ['boisson'] },
  { id: 'surgeles', emoji: '🧊', categories: ['surgele'] },
  { id: 'autre', emoji: '🛒', categories: ['autre'] }
];

export const AISLE_IDS = AISLES.map((a) => a.id);
