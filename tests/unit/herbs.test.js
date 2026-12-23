import { afterEach, describe, expect, it, vi } from 'vitest';
import * as R from '../../src/data/reference/index.js';
import * as S from '../../src/services/index.js';
import { currentCategory, toMovement, toProduct } from '../../src/data/store/mappers.js';
import { productPatch } from '../../src/data/store/product-fields.js';

const HERBS = R.PRODUCE.filter((item) => item.type === 'herbes');

describe('catégorie Herbes', () => {
  it.each([
    ['Persil', 'herbes'], ['Persil plat bio', 'herbes'], ['Coriandre fraîche', 'herbes'], ['Basilic', 'herbes'], ['Aneth', 'herbes'], ['Sauge', 'herbes'],
    ['Herbes fraîches', 'herbes'], ['Thym frais', 'herbes'], ['Fresh rosemary', 'herbes'], ['Parsley', 'herbes'], ['Perejil', 'herbes'], ['Salsinha', 'herbes'], ['Coriander', 'herbes'],
    ['Thym', 'condiments'], ['Origan', 'condiments'], ['Oregano', 'condiments'], ['Orégano', 'condiments'], ['Rosemary', 'condiments'], ['Laurel', 'condiments'],
    ['Persil séché', 'condiments'], ['Basilic en bocal', 'condiments'], ['Herbes de Provence', 'condiments'], ['Persil surgelé', 'surgele'],
    ['Tomates basilic', 'legumes'], ['Pesto basilic', 'condiments'], ['Basil pesto', 'condiments'], ['Mint tea', 'boisson'], ['Thé à la menthe', 'boisson'], ['Mint chocolate', 'sucre'], ['Sage sausage', 'charcuterie'],
    ['Gingembre', 'legumes'], ['Ail', 'legumes'], ['Piments', 'legumes']
  ])('%s : %s', (name, category) => {
    expect(S.guessCategory(name)).toBe(category);
  });

  it('chaque herbe du catalogue se compte en botte ou à la pièce, en grammes, avec ses quatre noms', () => {
    for (const { name, place } of HERBS) {
      const product = { name, category: 'herbes', location: place, count: 1, quantity: '' };
      expect([name, S.measureOf(product)]).toEqual([name, name === 'Citronnelle' ? 'unite' : 'botte']);
      expect([S.usualUnit(product), S.unitsFor('herbes')]).toEqual(['g', ['g', 'kg']]);
      expect(S.defaultLocationFor('herbes', name)).toBe(place);
    }
    expect(['Hierbabuena', 'Mint', 'Hortelã'].map((name) => S.foodName(name, 'fr'))).toEqual(['Menthe', 'Menthe', 'Menthe']);
    expect([S.foodName('Coriander', 'fr'), S.foodName('Folhas de louro', 'fr'), S.foodName('Cebollino', 'fr')]).toEqual(['Coriandre', 'Laurier', 'Ciboulette']);
  });

  it('mêmes règles que les légumes : date estimée, congélation, rayon, sachet entamé', () => {
    expect([S.estimatedByDefault('herbes', 'Persil'), S.isDateEstimated({ category: 'herbes', name: 'Persil', location: 'placard' })]).toEqual([true, true]);
    expect([S.estimateFreshDays('Persil', 'frigo', 'herbes'), S.estimateFreshDays('Verveine', 'frigo', 'herbes')]).toEqual([7, 7]);
    expect(R.AISLES.find((aisle) => aisle.categories.includes('herbes')).id).toBe('fruits_legumes');
    expect(S.openedDays({ name: 'Persil', category: 'herbes', location: 'frigo' })).toBe(null);
    expect(S.freezerLimit('herbes', '2026-10-01')).toBe('2027-10-01');
  });
});

describe('herbes déjà enregistrées', () => {
  const stored = (name, category, categoryVersion) => toProduct('x', { name, category, categoryVersion, count: 1, location: 'frigo', dateKind: 'estimee' });

  it('une herbe rangée dans Légumes passe dans Herbes, sauf si elle y a été remise à la main', () => {
    expect([stored('Persil', 'legumes', 2).category, stored('Thym', 'legumes', 2).category, stored('Parsley', 'legumes', 2).category]).toEqual(['herbes', 'herbes', 'herbes']);
    expect([stored('Persil', 'fruits_legumes').category, stored('Persil', 'legumes').category]).toEqual(['herbes', 'herbes']);
    expect(stored('Persil', 'legumes', 3).category).toBe('legumes');
    expect([stored('Carottes', 'legumes', 2).category, stored('Tomates basilic', 'legumes', 2).category, stored('Persil séché', 'legumes', 2).category]).toEqual(['legumes', 'legumes', 'legumes']);
    expect([stored('Soupe basilic', 'legumes', 2).category, stored('Basilic en bocal', 'legumes', 2).category, stored('Herbes de Provence', 'legumes', 2).category]).toEqual(['legumes', 'legumes', 'legumes']);
    expect(stored('Thym', 'condiments', 2).category).toBe('condiments');
  });

  it('les produits déjà au bon format ne sont pas réécrits en entier', () => {
    expect([stored('Persil', 'legumes', 2).legacy, stored('Riz', 'feculents', 2).legacy, stored('Riz', 'feculents', 1).legacy]).toEqual([false, false, true]);
    const base = stored('Persil', 'legumes', 2);
    expect(productPatch(base, { ...base, quantity: '30 g' })).toEqual({ quantity: '30 g' });
    expect(productPatch(base, { ...base, category: 'legumes' })).toEqual({ category: 'legumes', categoryVersion: 3 });
  });

  it('statistiques et mémoire suivent la même règle', () => {
    const move = (extra) => toMovement('m', { type: 'achat', name: 'Persil', category: 'legumes', clientAt: 1, ...extra }).category;
    expect([move({}), move({ categoryVersion: 3 }), move({ name: 'Carottes' })]).toEqual(['herbes', 'legumes', 'legumes']);
    expect([currentCategory('legumes', 'Menthe'), currentCategory('legumes', 'Menthe', 3), currentCategory('legumes', undefined)]).toEqual(['herbes', 'legumes', 'legumes']);
  });
});

describe('herbes lues par le code-barres, la photo ou le ticket', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (json) => vi.stubGlobal('fetch', async () => ({ ok: true, status: 200, json: async () => json }));
  const claude = (input) => answer({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'x', input }] });

  it('un nom d’herbe l’emporte sur « légumes », pas sur les autres catégories', async () => {
    const scanned = async (name, tag) => {
      answer({ status: 1, product: { product_name_fr: name, brands: '', categories_tags: [tag] } });
      return (await S.lookupBarcode('3017620422003')).category;
    };
    expect([await scanned('Persil frisé', 'en:vegetables'), await scanned('Origan', 'en:spices'), await scanned('Poireaux', 'en:vegetables')]).toEqual(['herbes', 'condiments', 'legumes']);
    claude({ aliment: true, est_alimentaire: true, nom: 'Thym', categorie: 'legumes' });
    expect((await S.analyzeProduct({ key: 'k', model: 'm', base64: 'x' })).category).toBe('herbes');
  });

  it('nom d’herbe : la première herbe nommée compte, pas ce qu’elle parfume', () => {
    expect(['Thym citron', 'Origan grec', 'Fresh mint', 'Persil frisé'].map(S.isHerb)).toEqual([true, true, true, true]);
    expect(['Sauce menthe', 'Poivre', 'Thym séché', 'Mint tea', 'Carottes'].map(S.isHerb)).toEqual([false, false, false, false, false]);
  });
});
