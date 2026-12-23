import { toast } from '../../components/toast.js';
import * as store from '../../data/store/index.js';
import { state } from '../../data/store/state.js';
import { t } from '../../services/i18n/i18n.js';
import * as S from '../../services/index.js';

function namesText(products) {
  if (products.length > 3) return t('count.products', { n: products.length });
  return S.listText(products.map((p) => p.name));
}

export function planFactor(recipe) {
  const servings = state.plan?.servings;
  return servings ? servings / Math.max(1, recipe.servings || 2) : 1;
}

export function cookedPreview(recipe, factor = planFactor(recipe)) {
  const uses = store.recipeUses(recipe, factor);
  return uses.length ? t('cook.preview', { names: namesText(uses.map((u) => u.product)) }) : '';
}

export function cookRecipe(recipe, { factor = planFactor(recipe), confirm = false } = {}) {
  const uses = store.recipeUses(recipe, factor);
  if (!uses.length) {
    store.markPlanCooked(recipe.id);
    toast(t('cook.noted'), t('common.cancel'), () => store.markPlanCooked(recipe.id, false));
    return;
  }
  if (confirm) {
    const list = uses.map((u) => `• ${S.foodName(u.product.name)} : ${u.computed && u.quantity ? u.quantity : S.countText(1, S.measureOf(u.product))} → ${store.restText(S.splitAfter(u.product, u.amount), undefined, u.product)}`).join('\n');
    if (!window.confirm(`${t('cook.confirm')}\n${list}`)) return;
  }
  const done = store.consumeAmounts(uses.map((u) => ({ id: u.product.id, amount: u.amount })), { reason: { k: 'hist.recipe', p: { title: recipe.title } } });
  store.markPlanCooked(recipe.id);
  const text = t('cook.updated', { n: done.before.length });
  toast(done.before.length <= 3 ? t('cook.detail', { text, names: namesText(done.before) }) : text, t('common.cancel'), () => {
    store.undoTake(done);
    store.markPlanCooked(recipe.id, false);
  });
}
