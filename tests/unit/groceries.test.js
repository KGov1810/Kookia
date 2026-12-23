import { describe, expect, it } from 'vitest';
import { GROCERIES } from '../../src/data/reference/groceries/index.js';
import { LANGUAGE_IDS } from '../../src/data/reference/i18n/languages.js';
import { memoryKeys, priceKeys } from '../../src/data/store/memory-keys.js';
import { frequentPurchases } from '../../src/services/stats/purchases.js';
import { catalogueFood, foodKey, foodName, foodNames, sameFood } from '../../src/services/stock/food-names.js';
import { matchesShoppingItem } from '../../src/services/stock/matching.js';

const cellNames = (cell) => [cell].flat();

describe('lexique des produits courants', () => {
  it('chaque produit a un nom dans les 4 langues', () => {
    for (const row of GROCERIES) {
      expect(row.length, JSON.stringify(row)).toBe(4);
      for (const cell of row) expect(cellNames(cell).every((name) => typeof name === 'string' && name.trim() === name && name.length > 0), JSON.stringify(row)).toBe(true);
    }
  });

  it('chaque nom, dans sa langue, désigne un seul produit (lexique et fruits et légumes)', () => {
    for (const row of GROCERIES) {
      const canonical = cellNames(row[0])[0];
      row.forEach((cell, index) => {
        for (const name of cellNames(cell)) expect(catalogueFood(name, LANGUAGE_IDS[index])?.name, `${name} (${canonical})`).toBe(canonical);
      });
    }
  });

  it('un accent tapé compte : « Pâté » n’est pas « Pâtes », mais « pates » sans accent reste les pâtes', () => {
    expect([catalogueFood('Pâté')?.name, catalogueFood('Pâtes')?.name, catalogueFood('pates')?.name, catalogueFood('Patê')?.name])
      .toEqual(['Pâté', 'Pâtes', 'Pâtes', 'Pâté']);
    expect(foodName('Pâté', 'en')).toBe('Pâté');
    expect(foodName('Pâtes', 'en')).toBe('Pasta');
    expect([catalogueFood('Pêches')?.name, catalogueFood('peches')?.name, catalogueFood('Péchés')]).toEqual(['Pêches', 'Pêches', null]);
  });

  it('faux amis : un nom de la langue de l’iPhone reste tel quel', () => {
    expect([foodName('Raisins', 'en'), foodName('Raisins secs', 'en'), foodName('Raisin', 'pt'), foodName('Raisins', 'fr')]).toEqual(['Raisins', 'Raisins', 'Uvas', 'Raisins']);
    expect([foodName('Prunes', 'en'), foodName('Pruneaux', 'en'), foodName('Prunes', 'pt')]).toEqual(['Prunes', 'Prunes', 'Ameixas']);
  });

  it('compte au moins 350 produits', () => {
    expect(GROCERIES.length).toBeGreaterThanOrEqual(350);
  });

  it('affiché dans la langue demandée', () => {
    expect([foodName('Lait', 'en'), foodName('Milk', 'fr'), foodName('leite', 'es'), foodName('Mantequilla', 'pt')])
      .toEqual(['Milk', 'Lait', 'Leche', 'Manteiga']);
    expect(foodName('Beurre doux', 'en')).toBe('Unsalted butter');
    expect(foodName('Baguette', 'en')).toBe('Baguette');
  });

  it('un nom de la langue demandée reste tel qu’il a été tapé, synonyme ou majuscules', () => {
    expect(foodName('lait', 'fr')).toBe('lait');
    expect(foodName('Minced meat', 'en')).toBe('Minced meat');
    expect(foodName('Minced meat', 'fr')).toBe('Viande hachée');
  });

  it('un nom inconnu du lexique ne change pas', () => {
    expect(foodName('Lait Lactel bio', 'en')).toBe('Lait Lactel bio');
    expect(catalogueFood('Danette')).toBe(null);
    expect(foodKey('Danette')).toBe('Danette');
  });

  it('un même produit quelle que soit la langue', () => {
    expect([foodKey('Milk'), foodKey('Leche'), foodKey('leite')]).toEqual(['Lait', 'Lait', 'Lait']);
    expect(sameFood('Ground beef', 'Viande hachée') && !sameFood('Milk', 'Butter')).toBe(true);
    expect(foodNames('Milk')).toEqual(['Lait', 'Milk', 'Leche', 'Leite']);
  });

  it('prix retenus, « À racheter » et liste de courses réunis', () => {
    expect(priceKeys({ name: 'Milk' })).toEqual(priceKeys({ name: 'Lait' }));
    expect(memoryKeys({ name: 'Lait' })).toEqual(['nom:lait', 'nom:milk', 'nom:leche', 'nom:leite']);
    const day = 86_400_000;
    const bought = [{ type: 'achat', name: 'Milk', clientAt: 1 }, { type: 'achat', name: 'Lait', clientAt: 1 + 2 * day }];
    expect(frequentPurchases(bought).map((g) => g.times)).toEqual([2]);
    expect(matchesShoppingItem('Leite', { name: 'Lait', category: 'laitier' })).toBe(true);
  });
});
