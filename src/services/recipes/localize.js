import { language } from '../i18n/i18n.js';

export function recipeLanguage(recipe) {
  return recipe?.lang || 'fr';
}

export function lacksLanguage(recipe, lang = language()) {
  return Boolean(recipe) && recipeLanguage(recipe) !== lang && !recipe.translations?.[lang];
}

export function localRecipe(recipe, lang = language()) {
  if (!recipe || recipeLanguage(recipe) === lang) return recipe;
  const tr = recipe.translations?.[lang];
  if (!tr) return recipe;
  return {
    ...recipe,
    title: tr.title || recipe.title,
    summary: tr.summary ?? recipe.summary,
    storageTips: tr.storageTips ?? recipe.storageTips,
    steps: tr.steps?.length ? tr.steps : recipe.steps,
    ingredients: (recipe.ingredients ?? []).map((ingredient, i) => {
      const local = tr.ingredients?.[i];
      return local?.name ? { ...ingredient, name: local.name, quantity: local.quantity || ingredient.quantity, unit: local.unit ?? ingredient.unit } : ingredient;
    })
  };
}

export function localPlan(plan, lang = language()) {
  if (!plan || (plan.lang || 'fr') === lang) return plan;
  const tr = plan.translations?.[lang];
  if (!tr) return plan;
  return {
    ...plan,
    strategy: tr.strategy || plan.strategy,
    batch: plan.batch ? { ...plan.batch, steps: tr.batchSteps?.length ? tr.batchSteps : plan.batch.steps } : plan.batch,
    shopping: (plan.shopping ?? []).map((item, i) => {
      const local = tr.shopping?.[i];
      return local?.name ? { ...item, name: local.name, quantity: local.quantity || item.quantity } : item;
    })
  };
}
