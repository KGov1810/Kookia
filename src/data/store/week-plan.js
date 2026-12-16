import { deleteDoc, setDoc } from 'firebase/firestore';
import { localPlan } from '../../services/recipes/localize.js';
import { planDayIndex } from '../../services/recipes/week-dates.js';
import { countName, logChange } from './history.js';
import { saveRecipes } from './recipes.js';
import { addShoppingItem } from './shopping.js';
import { emit, state } from './state.js';
import { canWrite, ref, write } from './writes.js';

const planRef = () => ref('prix', 'semaine');

function writePlan(plan) {
  state.plan = plan;
  write(setDoc(planRef(), plan));
  emit('plan');
}

export function saveWeekPlan({ recipes, slots, batch, shopping, strategy, start, servings, lang = 'fr', translations = {} }) {
  if (!canWrite()) return null;
  saveRecipes(recipes, { log: false });
  const plan = {
    start, servings, strategy: strategy ?? '',
    lang, translations,
    slots: slots.map((s) => ({ day: s.day, meal: s.meal, recipeId: s.recipeId, leftovers: Boolean(s.leftovers), done: false })),
    batch: batch ?? null,
    shopping: (shopping ?? []).map((item) => ({ name: item.name, quantity: item.quantity ?? '', added: false })),
    createdAt: Date.now(),
    createdBy: state.settings.userName || ''
  };
  logChange({ scope: 'recettes', action: 'planning', name: countName('count.meals', plan.slots.length), details: [recipes.map((r) => r.title).join(', ')] });
  writePlan(plan);
  return plan;
}

export function setPlanSlot(index, recipeId) {
  const plan = state.plan;
  const target = plan?.slots[index];
  if (!target || !canWrite()) return;
  const dinner = target.leftovers ? null : target.recipeId;
  const slots = plan.slots.map((s, i) => {
    if (i === index) return recipeId ? { ...s, recipeId, leftovers: false, done: false } : null;
    if (dinner && s.leftovers && s.recipeId === dinner) return recipeId ? { ...s, recipeId, done: false } : { ...s, recipeId: null, leftovers: false, done: false };
    return s;
  }).filter(Boolean);
  writePlan({ ...plan, slots });
}

export function markPlanCooked(recipeId, done = true) {
  const plan = state.plan;
  if (!plan || !canWrite()) return;
  const index = plan.slots.findIndex((s) => s.recipeId === recipeId && !s.leftovers && Boolean(s.done) !== done);
  if (index < 0) return;
  writePlan({ ...plan, slots: plan.slots.map((s, i) => (i === index ? { ...s, done } : s)) });
}

export function addPlanShopping(indexes) {
  const plan = state.plan;
  if (!plan || !canWrite()) return 0;
  let added = 0;
  const local = localPlan(plan).shopping;
  const shopping = plan.shopping.map((item, i) => {
    if (!indexes.includes(i) || item.added) return item;
    if (addShoppingItem(local[i].name, local[i].quantity)) added += 1;
    return { ...item, added: true };
  });
  writePlan({ ...plan, shopping });
  return added;
}

function clearWeekPlan() {
  if (!state.plan || !canWrite()) return;
  state.plan = null;
  write(deleteDoc(planRef()));
  emit('plan');
}

export function expireWeekPlan(today = new Date()) {
  const plan = state.plan;
  if (!plan?.start || planDayIndex(plan.start, today) < 7 || !canWrite()) return null;
  state.endedPlan = { start: plan.start };
  clearWeekPlan();
  return plan;
}
