import { category } from '../../data/reference/categories.js';
import { originOf } from '../../data/reference/origins.js';
import { quantityLabel } from '../quantities/quantities.js';
import { foodKey, foodName } from '../stock/food-names.js';
import { remainingText } from '../stock/opened-amounts.js';
import { isOpened } from '../stock/opened.js';
import { promptStock } from '../stock/stock-status.js';
import { nameMatchScore } from '../text/text.js';
import { parseTranslations, splitLanguages } from './languages.js';

export function stockDescriber() {
  const refs = new Map();
  const describe = (p) => {
    const ref = `P${refs.size + 1}`;
    refs.set(ref, p.id);
    const parts = [`[${ref}] ${foodName(p.name, 'fr')}`];
    if (quantityLabel(p, 'fr')) parts.push(`quantité : ${quantityLabel(p, 'fr')}`);
    parts.push(category(p.category).label.toLowerCase(), promptStock(p));
    if (isOpened(p)) parts.push(`entamé, il en reste ${remainingText(p)} : à finir en priorité`);
    return `- ${parts.join(' – ')}`;
  };
  return { refs, describe };
}

export function shoppingLines(shopping) {
  return shopping.map((i) => `- ${i.name}${i.quantity ? ` (${i.quantity})` : ''}${i.checked ? ' – déjà acheté' : ''}`);
}

export function parseRecipe(r, { products, refs, servings, createdAt, langs = ['fr'] }) {
  const ingredients = (r.ingredients ?? []).map((item) => {
    let source = ['stock', 'courses', 'placard', 'a_acheter'].includes(item.source) ? item.source : 'a_acheter';
    const ref = String(item.ref_stock ?? '').replace(/[[\]\s]/g, '').toUpperCase();
    let product = products.find((p) => p.id === refs.get(ref)) ?? null;
    if (!product && source === 'stock') {
      product = products
        .map((p) => ({ p, score: Math.max(nameMatchScore(item.nom, p.name), nameMatchScore(foodKey(item.nom), foodKey(p.name))) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)[0]?.p ?? null;
    }
    if (product) source = 'stock';
    return {
      name: item.nom ?? '',
      quantity: item.quantite ?? '',
      amount: Number(item.valeur) > 0 ? Number(item.valeur) : null,
      unit: String(item.unite ?? '').trim(),
      source,
      productId: product?.id ?? null,
      barcode: product?.barcode ?? '',
      productName: product?.name ?? '',
      category: product?.category ?? ''
    };
  });
  return {
    id: crypto.randomUUID(),
    title: r.titre ?? 'Recette',
    summary: r.resume ?? '',
    difficulty: ['facile', 'moyen', 'difficile'].includes(r.difficulte) ? r.difficulte : 'moyen',
    totalMinutes: Number(r.temps_total_minutes) || 30,
    prepMinutes: Number(r.temps_preparation_minutes) || 15,
    servings: Number(r.portions) || servings,
    diet: ['vegan', 'vegetarien', 'omnivore'].includes(r.regime) ? r.regime : 'omnivore',
    origin: originOf(r.origine) ? r.origine : 'autre',
    kcal: Number(r.calories_par_portion) > 0 ? Math.round(Number(r.calories_par_portion)) : null,
    batchCooking: Boolean(r.batch_cooking),
    storageDays: Number(r.conservation_jours) || 0,
    storageTips: r.conseils_conservation ?? '',
    ingredients,
    steps: r.etapes ?? [],
    usedProductIds: [...new Set(ingredients.map((x) => x.productId).filter(Boolean))],
    lang: splitLanguages(langs).base,
    translations: parseTranslations(r.traductions, langs),
    createdAt,
    favorite: false
  };
}
