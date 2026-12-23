import { describe, expect, it } from 'vitest';
import { FOODS } from '../../src/data/reference/i18n/foods.js';
import { PRODUCE } from '../../src/data/reference/produce.js';
import { memoryKeys, priceKeys } from '../../src/data/store/memory-keys.js';
import { catalogueFood, foodKey, foodName, foodNames, foodWords, sameFood } from '../../src/services/stock/food-names.js';
import { frequentPurchases, sameItem } from '../../src/services/stats/purchases.js';
import { topWasted } from '../../src/services/stats/stats.js';
import { matchesSearch, matchesShoppingItem, resolveIngredient } from '../../src/services/stock/matching.js';

describe('noms des fruits et légumes du catalogue', () => {
  it('chaque nom, dans chaque langue, désigne un seul produit', () => {
    const seen = new Map();
    for (const item of PRODUCE) {
      for (const name of [item.name, ...FOODS[`fv.${item.name}`]]) {
        const words = foodWords(name);
        expect(seen.get(words) ?? item.name, `${name} : ${seen.get(words)} et ${item.name}`).toBe(item.name);
        seen.set(words, item.name);
      }
    }
  });

  it('affiché dans la langue demandée ; un nom modifié reste tel quel', () => {
    expect([foodName('Apples', 'fr'), foodName('Pommes', 'en'), foodName('Zanahorias', 'pt'), foodName('Brussels sprouts', 'fr')])
      .toEqual(['Pommes', 'Apples', 'Cenouras', 'Choux de Bruxelles']);
    expect(foodName('pomme', 'fr')).toBe('pomme');
    expect(foodName('Pommes Gala', 'en')).toBe('Gala apples');
    expect(foodName('Pommes golden', 'en')).toBe('Pommes golden');
    expect(foodName('Pommes (1 kg)', 'en')).toBe('Apples (1 kg)');
    expect(foodName('Danette', 'en')).toBe('Danette');
    expect(catalogueFood('Danette')).toBe(null);
  });

  it('un seul produit quelle que soit la langue', () => {
    expect([foodKey('Apples'), foodKey('Maçãs'), foodKey('pomme'), foodKey('Danette')]).toEqual(['Pommes', 'Pommes', 'Pommes', 'Danette']);
    expect(sameFood('Carrots', 'Zanahorias') && !sameFood('Carrots', 'Pommes') && !sameFood('Danette', 'Danette')).toBe(true);
    expect(foodNames('Apples')).toEqual(['Pommes', 'Apples', 'Manzanas', 'Maçãs']);
    expect(foodNames('Danette')).toEqual(['Danette']);
  });

  it('recherche, liste de courses, recettes', () => {
    const apples = { name: 'Apples', category: 'fruits' };
    expect(matchesSearch(apples, 'pommes') && matchesSearch(apples, 'apple')).toBe(true);
    expect(matchesShoppingItem('Pommes', apples) && matchesShoppingItem('Apples', { name: 'Pommes', category: 'fruits' })).toBe(true);
    expect(matchesShoppingItem('Carottes', apples)).toBe(false);
    expect(resolveIngredient({ name: 'Pommes', category: 'fruits' }, [{ ...apples, id: 'a', expiry: '' }])?.product.id).toBe('a');
  });

  it('stats, « À racheter » et mémoire réunis', () => {
    const moves = [{ type: 'jete', name: 'Apples', count: 1, unitPrice: 0.4 }, { type: 'jete', name: 'Pommes', count: 1, unitPrice: 0.5 }];
    expect(topWasted(moves).map((r) => [r.name, r.count, r.amount])).toEqual([['Pommes', 2, 0.9]]);
    const day = 86_400_000;
    const bought = [{ type: 'achat', name: 'Apples', clientAt: 1 }, { type: 'achat', name: 'Pommes', clientAt: 1 + 2 * day }];
    expect(frequentPurchases(bought).map((g) => [g.name, g.times])).toEqual([['Pommes', 2]]);
    expect(sameItem('Apples', 'Pommes') && !sameItem('Apples', 'Carottes')).toBe(true);
    expect(priceKeys({ name: 'Apples' })).toEqual(priceKeys({ name: 'Pommes' }));
    expect(memoryKeys({ name: 'Pommes' })).toEqual(['nom:pomme', 'nom:apple', 'nom:manzana', 'nom:maca']);
    expect(memoryKeys({ name: 'Danette', barcode: '123' })).toEqual(['ean:123', 'nom:danette']);
  });
});
