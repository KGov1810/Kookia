import { deleteDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { scaleIngredient } from '../../services/quantities/portions.js';
import { splitItemName } from '../../services/quantities/quantities.js';
import { localRecipe } from '../../services/recipes/localize.js';
import { matchesFilters, maxPurchases } from '../../services/recipes/recipe-filters.js';
import { foodKey, foodWords } from '../../services/stock/food-names.js';
import { resolveIngredient } from '../../services/stock/matching.js';
import { stockAmount } from '../../services/stock/opened.js';
import { recipeUnits } from '../../services/stock/recipe-usage.js';
import { db } from './connection.js';
import { countName, logChange } from './history.js';
import { productStatus } from './selectors.js';
import { addShoppingItem } from './shopping.js';
import { emit, state } from './state.js';
import { canWrite, ref, write } from './writes.js';

export function saveRecipes(recipes, { log = true } = {}) {
  if (!canWrite() || !recipes.length) return;
  if (log) logChange({ scope: 'recettes', action: 'generation', name: countName('count.recipes', recipes.length), details: [recipes.map((r) => r.title).join(', ')] });
  const batch = writeBatch(db);
  recipes.forEach(({ id, ...data }) => batch.set(ref('recettes', id), data));
  const planned = new Set((state.plan?.slots ?? []).map((s) => s.recipeId));
  const all = [...recipes, ...state.recipes.filter((r) => !recipes.some((n) => n.id === r.id))];
  all.filter((r) => !r.favorite && !planned.has(r.id))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(40)
    .forEach((r) => batch.delete(ref('recettes', r.id)));
  write(batch.commit());
}

export function toggleFavorite(id) {
  const recipe = state.recipes.find((r) => r.id === id);
  if (!recipe || !canWrite()) return;
  logChange({ scope: 'recettes', action: recipe.favorite ? 'favori-retire' : 'favori', name: recipe.title, itemId: id });
  write(updateDoc(ref('recettes', id), { favorite: !recipe.favorite }));
}

export function saveRecipeTranslation(id, lang, translation) {
  const recipe = state.recipes.find((r) => r.id === id);
  if (!recipe || !translation || !canWrite()) return;
  recipe.translations = { ...(recipe.translations ?? {}), [lang]: translation };
  write(updateDoc(ref('recettes', id), { [`translations.${lang}`]: translation }));
  emit('recipes');
}

export function deleteRecipe(id) {
  if (!canWrite()) return;
  const recipe = state.recipes.find((r) => r.id === id);
  if (recipe) logChange({ scope: 'recettes', action: 'suppression', name: recipe.title, itemId: id });
  write(deleteDoc(ref('recettes', id)));
}

export function addMissingIngredients(recipe, factor = 1) {
  return recipeAvailability(recipe).missing
    .reduce((count, i) => count + (addShoppingItem(i.name, scaleIngredient(i, factor)) ? 1 : 0), 0);
}

export function rememberRecipeLinks(products) {
  if (!canWrite() || !products.length || !state.recipes.length) return;
  const byId = new Map(products.map((p) => [p.id, p]));
  const updates = [];
  for (const recipe of state.recipes) {
    let changed = false;
    const ingredients = recipe.ingredients.map((ingredient) => {
      const product = ingredient.productId ? byId.get(ingredient.productId) : null;
      if (!product) return ingredient;
      const patch = {};
      if (product.barcode && !ingredient.barcode) patch.barcode = product.barcode;
      if (!ingredient.productName) patch.productName = product.name;
      if (!ingredient.category) patch.category = product.category;
      if (!Object.keys(patch).length) return ingredient;
      changed = true;
      return { ...ingredient, ...patch };
    });
    if (changed) {
      recipe.ingredients = ingredients;
      updates.push([recipe.id, ingredients]);
    }
  }
  if (!updates.length) return;
  const batch = writeBatch(db);
  updates.forEach(([id, ingredients]) => batch.update(ref('recettes', id), { ingredients }));
  write(batch.commit());
}

function listedNames() {
  return new Set(state.shopping.flatMap((item) => {
    const base = splitItemName(item.name).base;
    return [foodWords(base), foodWords(foodKey(base))];
  }));
}

export function recipeAvailability(recipe, priorityIds = new Set()) {
  const listed = listedNames();
  const rows = localRecipe(recipe).ingredients.map((ingredient) => {
    const match = resolveIngredient(ingredient, state.products);
    const inShopping = !match && ingredient.source !== 'placard'
      && (listed.has(foodWords(ingredient.name)) || listed.has(foodWords(foodKey(ingredient.name))));
    return { ingredient, product: match?.product ?? null, via: match?.via ?? null, inShopping };
  });
  const inFridge = [...new Map(rows.filter((r) => r.product).map((r) => [r.product.id, r.product])).values()];
  const missing = rows.filter((r) => !r.product && r.ingredient.source !== 'placard').map((r) => r.ingredient);
  const priorityUsed = inFridge.filter((p) => priorityIds.has(p.id)).length;
  const urgentUsed = inFridge.filter((p) => ['expired', 'check', 'soon'].includes(productStatus(p))).length;
  return { rows, inFridge, missing, priorityUsed, urgentUsed };
}

export function recipeUses(recipe, factor = 1) {
  const uses = new Map();
  for (const row of recipeAvailability(recipe).rows.filter((r) => r.product)) {
    const units = recipeUnits(row.ingredient, row.product, factor);
    const use = uses.get(row.product.id) ?? { product: row.product, amount: 0, quantity: [], computed: true };
    use.amount += units ?? 1;
    use.computed &&= units !== null;
    use.quantity.push(scaleIngredient(row.ingredient, factor));
    uses.set(row.product.id, use);
  }
  return [...uses.values()].map((u) => ({ ...u, amount: Math.min(u.amount, stockAmount(u.product)), quantity: u.quantity.filter(Boolean).join(' + ') }));
}

export function compatibleRecipes({ priorityIds = new Set(), filters = {}, limit = 5 } = {}) {
  return state.recipes
    .filter((recipe) => matchesFilters(recipe, filters))
    .map((recipe) => ({ recipe, ...recipeAvailability(recipe, priorityIds) }))
    .filter((r) => r.inFridge.length > 0 && r.missing.length <= maxPurchases(filters))
    .sort((a, b) => (b.priorityUsed - a.priorityUsed)
      || (b.urgentUsed - a.urgentUsed)
      || (a.missing.length - b.missing.length)
      || (b.inFridge.length - a.inFridge.length)
      || (Number(Boolean(b.recipe.favorite)) - Number(Boolean(a.recipe.favorite)))
      || ((b.recipe.createdAt ?? 0) - (a.recipe.createdAt ?? 0)))
    .slice(0, limit);
}
