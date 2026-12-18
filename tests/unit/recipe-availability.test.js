import { afterEach, describe, expect, it } from 'vitest';
import { state } from '../../src/data/store/state.js';
import { recipeAvailability } from '../../src/data/store/recipes.js';

const recipe = (names) => ({ id: 'r', title: 'Recette', language: 'fr', ingredients: names.map((name) => ({ name, quantity: '1', source: 'frigo' })), steps: [] });
const listed = (rows) => rows.filter((r) => r.inShopping).map((r) => r.ingredient.name);

describe('recette : ingrédients sur la liste de courses', () => {
  afterEach(() => {
    state.products = [];
    state.shopping = [];
  });

  it('reconnaît un article noté autrement : casse, accents, pluriel, quantité, autre langue', () => {
    state.products = [];
    state.shopping = [
      { id: 'a', name: 'Apples', checked: false },
      { id: 'b', name: 'Œufs (12)', checked: false },
      { id: 'c', name: 'tomate', checked: false },
      { id: 'd', name: 'Crème fraîche', checked: true }
    ];
    const { rows } = recipeAvailability(recipe(['pommes', 'oeufs', 'Tomates', 'creme fraiche', 'Carottes']));
    expect(listed(rows)).toEqual(['pommes', 'oeufs', 'Tomates', 'creme fraiche']);
  });

  it('un ingrédient en stock ou du placard ne compte pas comme à acheter', () => {
    state.products = [{ id: 'p', name: 'Pommes', category: 'fruits', expiry: '' }];
    state.shopping = [{ id: 'a', name: 'Pommes', checked: false }, { id: 'b', name: 'Sel', checked: false }];
    const r = recipe(['pommes', 'sel']);
    r.ingredients[1].source = 'placard';
    const { rows, inFridge } = recipeAvailability(r);
    expect(listed(rows)).toEqual([]);
    expect(inFridge.map((p) => p.id)).toEqual(['p']);
  });
});
