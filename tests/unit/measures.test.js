import { describe, expect, it } from 'vitest';
import * as R from '../../src/data/reference/index.js';
import { STRINGS } from '../../src/data/reference/i18n/index.js';
import * as S from '../../src/services/index.js';
import { countRich, quantityRich } from '../../src/data/store/history.js';
import { toProduct } from '../../src/data/store/mappers.js';

const product = (name, extra = {}) => ({ name, category: S.guessCategory(name) ?? 'autre', count: 1, quantity: '', location: 'frigo', dateKind: 'estimee', ...extra });

describe('mesure proposée d’après l’aliment', () => {
  it.each([
    ['Persil', 'botte'], ['Coriandre', 'botte'], ['Ciboulette', 'botte'], ['Persil plat bio', 'botte'], ['Aneth', 'botte'], ['Radis roses', 'botte'],
    ['Asperges vertes', 'botte'], ['Ail rose', 'tete'], ['Raisin blanc', 'grappe'], ['Fraises Gariguette', 'barquette'], ['Tomates cerises', 'barquette'],
    ['Roquette', 'sachet'], ['Beurre doux Président', 'plaquette'], ['Yaourt nature Danone', 'pot'], ['Crème fraîche épaisse', 'pot'], ['Jambon blanc', 'paquet'],
    ['Farine de blé', 'paquet'], ['Spaghetti Barilla', 'paquet'], ['Chocolat noir', 'tablette'], ['Confiture de fraises', 'pot'], ['Cornichons', 'bocal'],
    ["Huile d'olive", 'bouteille'], ['Vin rouge', 'bouteille'], ['Lait demi-écrémé Lactel', 'brique'], ['Maïs en conserve', 'conserve'],
    ['Steaks hachés', 'steak'], ['Filets de cabillaud', 'filet'], ['Pavés de saumon', 'pave'], ['Saumon fumé', 'paquet'], ['Baguette', 'baguette']
  ])('%s : %s', (name, measure) => {
    expect(S.measureOf(product(name))).toBe(measure);
  });

  it('dans les quatre langues', () => {
    expect(['Parsley', 'Perejil', 'Salsinha', 'Cilantro', 'Chives', 'Cebollín'].map((name) => S.measureOf(product(name, { category: 'legumes' })))).toEqual(Array(6).fill('botte'));
    expect(['Garlic', 'Ajo', 'Alho'].map((name) => S.measureOf(product(name)))).toEqual(Array(3).fill('tete'));
    expect([S.measureOf(product('Strawberries')), S.measureOf(product('Manteiga')), S.measureOf(product('Dark chocolate'))]).toEqual(['barquette', 'plaquette', 'tablette']);
  });

  it('aucune pour ce qui se compte à la pièce, ni pour un aliment qui n’est que cité', () => {
    for (const name of ['Pommes', 'Avocats', 'Œufs', 'Céleri-rave', 'Tomates basilic', 'Beurre de cacahuète', 'Ail en poudre', 'Chocolat en poudre', 'Biscuits au chocolat', 'Fromage ail et fines herbes']) {
      expect([name, ['botte', 'tete', 'plaquette', 'tablette'].includes(S.measureOf(product(name)))]).toEqual([name, false]);
    }
    expect(['Pommes', 'Avocats', 'Œufs'].map((name) => S.measureOf(product(name)))).toEqual(['unite', 'unite', 'unite']);
    expect([S.measureOf(product('Basilic', { category: 'condiments' })), S.measureOf(product('Persil', { category: 'surgele' }))]).toEqual(['unite', 'unite']);
  });

  it('une herbe séchée, surgelée ou rangée au placard n’est pas en botte ; congelée à la maison, elle le reste', () => {
    expect(S.measureOf(product('Persil séché', { category: 'legumes' }))).toBe('unite');
    expect(S.measureOf(product('Persil surgelé', { category: 'legumes' }))).toBe('unite');
    expect(S.measureOf(product('Persil', { location: 'placard' }))).toBe('unite');
    expect(S.measureOf(product('Persil', { location: 'congelateur', dateKind: 'ddm' }))).toBe('unite');
    expect(S.measureOf(product('Persil', { location: 'congelateur', dateKind: 'congele' }))).toBe('botte');
    expect(S.measureOf(product('Ail', { location: 'placard' }))).toBe('tete');
  });

  it('un lot « 4 x 125 g » garde ses unités', () => {
    expect(S.measureOf(product('Yaourt nature', { count: 2, quantity: '4 x 125 g' }))).toBe('unite');
  });

  it('le choix de l’utilisateur passe avant, et n’est gardé que s’il change quelque chose', () => {
    expect(S.measureOf(product('Persil', { measure: 'unite' }))).toBe('unite');
    expect(S.measureOf(product('Jambon', { measure: 'tranche' }))).toBe('tranche');
    expect(S.measureOf(product('Persil', { measure: 'inconnue' }))).toBe('botte');
    expect([S.measureOverride(product('Persil'), 'botte'), S.measureOverride(product('Persil'), 'unite'), S.measureOverride(product('Persil', { measure: 'sachet' }), 'botte')]).toEqual(['', 'unite', '']);
  });
});

describe('affichage', () => {
  it('le nombre avec sa mesure, dans la langue demandée', () => {
    expect([S.quantityLabel(product('Persil', { count: 2 }), 'fr'), S.quantityLabel(product('Persil'), 'fr')]).toEqual(['2 bottes', '1 botte']);
    expect(['en', 'es', 'pt'].map((lang) => S.quantityLabel(product('Persil', { count: 2 }), lang))).toEqual(['2 bunches', '2 manojos', '2 maços']);
  });

  it('avec le poids d’une unité quand il est connu', () => {
    expect(S.quantityLabel(product('Fraises', { count: 2, quantity: '250 g' }), 'fr')).toBe('2 barquettes de 250 g');
    expect(S.quantityLabel(product('Riz', { category: 'feculents', count: 2, quantity: 'paquet de 1 kg' }), 'fr')).toBe('2 paquets de 1 kg');
    expect(S.quantityLabel(product('Jambon', { category: 'charcuterie', count: 2, quantity: 'paquet familial' }), 'fr')).toBe('2 × paquet familial');
    expect(S.quantityLabel(product('Jambon', { category: 'charcuterie', count: 1, quantity: 'paquet familial', measure: 'paquet' }), 'fr')).toBe('paquet familial');
    expect(S.quantityLabel(product('Œufs', { category: 'oeufs', count: 2, quantity: 'boîte de 6' }), 'fr')).toBe('2 × boîte de 6');
    expect(S.quantityLabel(product('Œufs', { category: 'oeufs', count: 2, quantity: 'boîte de 6', measure: 'boite' }), 'fr')).toBe('2 boîtes de 6');
    expect(S.quantityLabel(product('Fraises', { count: 2, quantity: '250 g' }), 'en')).toBe('2 trays of 250 g');
    expect(S.quantityLabel(product('Jambon', { count: 2, quantity: '4 tranches' }), 'fr')).toBe('2 paquets de 4 tranches');
  });

  it('un seul emballage dont le poids est connu : le poids suffit, sauf mesure choisie à la main', () => {
    expect(S.quantityLabel(product("Huile d'olive", { quantity: '75 cl' }), 'fr')).toBe('75 cl');
    expect(S.quantityLabel(product("Huile d'olive", { quantity: '75 cl', measure: 'bocal' }), 'fr')).toBe('1 bocal de 75 cl');
  });

  it('sans mesure particulière, rien ne change', () => {
    expect([S.quantityLabel(product('Pommes', { count: 3 }), 'fr'), S.quantityLabel(product('Pommes'), 'fr'), S.quantityLabel(product('Pommes', { count: 2, quantity: '150 g' }), 'fr')]).toEqual(['3 unités', '', '2 × 150 g']);
    expect([S.countText(3, 'unite'), S.countText(3, 'tete'), S.countText(1, 'tete')]).toEqual(['3', '3 têtes', '1 tête']);
  });

  it('ce qui reste d’une botte entamée', () => {
    expect(S.remainingText(product('Persil', { remaining: 0.5 }))).toBe('½ botte');
    expect(S.remainingText(product('Ail', { remaining: 0.917 }))).toBe('92 %');
    expect(S.remainingText(product('Pommes', { remaining: 0.5 }))).toBe('½');
    expect(S.remainingText(product('Fraises', { remaining: 0.5, quantity: '250 g' }))).toBe('≈ 130 g');
  });

  it('chaque mesure a un nom au singulier et au pluriel dans les quatre langues, sans doublon dans une langue', () => {
    for (const lang of [0, 1, 2, 3]) {
      const words = R.MEASURE_IDS.map((id) => STRINGS[`measure.${id}`][lang]);
      expect(words.every((forms) => forms.length === 2 && forms.every(Boolean))).toBe(true);
      expect(new Set(words.map(([one]) => one)).size).toBe(words.length);
    }
    expect(R.MEASURE_GROUPS.flatMap((group) => group.measures).sort()).toEqual(R.MEASURE_IDS.filter((id) => id !== 'unite').sort());
  });
});

describe('ce qui est enregistré', () => {
  it('ancien poids : « 1 botte » devient une mesure, un contenu reste un contenu', () => {
    const stored = (quantity, extra = {}) => toProduct('x', { ...product('Jambon'), ...extra, quantity });
    expect(stored('1 botte', { name: 'Persil', category: 'legumes' })).toMatchObject({ quantity: '', measure: '' });
    expect(stored('1 sachet', { name: 'Persil', category: 'legumes' })).toMatchObject({ quantity: '', measure: 'sachet' });
    expect(stored('4 tranches')).toMatchObject({ quantity: '4 tranches', measure: '' });
    expect(stored('boîte de 6', { name: 'Œufs', category: 'oeufs' })).toMatchObject({ quantity: 'boîte de 6', measure: '' });
    expect(stored('', { measure: 'inconnue' }).measure).toBe('');
  });

  it('historique : la mesure est notée seulement si elle est particulière', () => {
    expect([countRich(3, product('Pommes')), countRich(3, product('Persil'))]).toEqual([3, { n: 3, measure: 'botte' }]);
    expect(quantityRich(product('Pommes', { count: 3 }))).toEqual({ qty: { count: 3, quantity: '' } });
    expect(quantityRich(product('Persil', { count: 3 }))).toEqual({ qty: { count: 3, quantity: '', measure: 'botte' } });
  });
});

describe('texte lu ou tapé', () => {
  it('un mot qui désigne deux mesures suit l’aliment', () => {
    expect(S.splitCount('2 boîtes', product('Maïs', { category: 'conserves' })).measure).toBe('conserve');
    expect(S.splitCount('2 boîtes', product('Œufs')).measure).toBe('boite');
  });

  it('poids proposé : gramme pour une botte ou une tête, sinon selon la catégorie', () => {
    expect([S.usualUnit(product('Persil')), S.usualUnit(product('Ail')), S.usualUnit(product('Pommes')), S.usualUnit(product('Riz'))]).toEqual(['g', 'g', 'kg', 'g']);
  });

  it('nombre, mesure et contenu', () => {
    expect(S.splitCount('2 bottes')).toEqual({ count: 2, quantity: '', measure: 'botte' });
    expect(S.splitCount('2 barquettes de 250 g')).toEqual({ count: 2, quantity: '250 g', measure: 'barquette' });
    expect(S.splitCount('2 trays of 250 g')).toEqual({ count: 2, quantity: '250 g', measure: 'barquette' });
    expect(S.splitCount('4 x 125 g')).toEqual({ count: 4, quantity: '125 g' });
  });

  it.each([
    ['2 bottes de persil', { name: 'Persil', quantity: '2', measure: '' }],
    ['1 tête d’ail', { name: 'Ail', quantity: '', measure: '' }],
    ['3 têtes d\'ail', { name: 'Ail', quantity: '3', measure: '' }],
    ['4 tranches de jambon', { name: 'Jambon', quantity: '4', measure: 'tranche' }],
    ['2 sachets de persil', { name: 'Persil', quantity: '2', measure: 'sachet' }],
    ['2 pots de crème fraîche', { name: 'Crème fraîche', quantity: '2', measure: '' }],
    ['2 bunches of parsley', { name: 'Parsley', quantity: '2', measure: '' }],
    ['2 manojos de perejil', { name: 'Perejil', quantity: '2', measure: '' }],
    ['persil', { name: 'Persil', quantity: '' }]
  ])('liste de courses « %s »', (text, expected) => {
    expect(S.parseShoppingInput(text)).toEqual(expected);
  });

  it('quantité d’une recette à acheter : en bottes ou en têtes entières', () => {
    expect(S.toShoppingEntry('Persil', '½ botte')).toEqual({ name: 'Persil', quantity: '', measure: '' });
    expect(S.toShoppingEntry('Persil', '2 bottes')).toEqual({ name: 'Persil', quantity: '2', measure: '' });
    expect(S.toShoppingEntry('Ail', '3 gousses')).toEqual({ name: 'Ail', quantity: '' });
    expect(S.toShoppingEntry('Ail', '15 gousses')).toEqual({ name: 'Ail', quantity: '2' });
    expect(S.toShoppingEntry('Ciboulette', '10 brins')).toEqual({ name: 'Ciboulette', quantity: '' });
    expect(S.toShoppingEntry('Persil', 'une poignée')).toEqual({ name: 'Persil', quantity: '' });
    expect(S.toShoppingEntry('Coriandre', '20 g')).toEqual({ name: 'Coriandre', quantity: '' });
    expect(S.toShoppingEntry('Jambon', '2 tranches')).toEqual({ name: 'Jambon', quantity: '2', measure: 'tranche' });
    expect(S.toShoppingEntry('Fraises', '2 barquettes de 250 g')).toEqual({ name: 'Fraises (250 g)', quantity: '2', measure: '' });
    expect(S.toShoppingEntry('Champignons', '300 g')).toEqual({ name: 'Champignons (300 g)', quantity: '' });
    expect(S.toShoppingEntry('Persil', '2 bottes de 250 g')).toEqual({ name: 'Persil (250 g)', quantity: '2', measure: '' });
    expect(S.toShoppingEntry('Persil', '1 botte de 250 g')).toEqual({ name: 'Persil (250 g)', quantity: '', measure: '' });
    expect(S.toShoppingEntry('Jambon', '2 paquets de 4 tranches')).toEqual({ name: 'Jambon (4 tranches)', quantity: '2', measure: '' });
    expect(S.toShoppingEntry('Œufs', '2 × 6')).toEqual({ name: 'Œufs', quantity: '12' });
  });

  it('reste d’un produit : exact quand il est entier, environ sinon', () => {
    expect([S.remainingText(product('Pâtes', { quantity: '500 g' }), 1), S.remainingText(product('Pâtes', { quantity: '500 g' }), 0.5)]).toEqual(['500 g', '≈ 250 g']);
  });

  it('racheter un produit du stock : même nombre, même contenu, même mesure', () => {
    const again = (name, extra) => S.restockEntry(product(name, extra));
    expect(again('Persil', { count: 2, quantity: '250 g' })).toEqual({ name: 'Persil (250 g)', quantity: '2', measure: '' });
    expect(again('Persil', { quantity: '100 g' })).toEqual({ name: 'Persil (100 g)', quantity: '', measure: '' });
    expect(again('Jambon', { count: 2, quantity: '4 tranches' })).toEqual({ name: 'Jambon (4 tranches)', quantity: '2', measure: '' });
    expect(again('Jambon', { quantity: '4 tranches' })).toEqual({ name: 'Jambon (4 tranches)', quantity: '1', measure: '' });
    expect(again('Jambon', { measure: 'tranche' })).toEqual({ name: 'Jambon', quantity: '1', measure: 'tranche' });
    expect(again('Pommes', {})).toEqual({ name: 'Pommes', quantity: '', measure: '' });
    for (const [name, extra] of [['Persil', { count: 2, quantity: '250 g' }], ['Jambon', { count: 1, quantity: '4 tranches' }], ['Lait', { count: 6, quantity: '1 L' }], ['Ail', { count: 2, measure: 'sachet', quantity: '200 g' }]]) {
      const kept = product(name, extra);
      expect(S.fromShoppingEntry(S.restockEntry(kept))).toMatchObject({ name, count: kept.count, quantity: kept.quantity, measure: kept.measure ?? '' });
    }
  });

  it.each([
    ['une botte de persil', { name: 'Persil', quantity: '', measure: '' }],
    ['a can of tuna', { name: 'Tuna', quantity: '1', measure: 'conserve' }],
    ['1 tranche de jambon', { name: 'Jambon', quantity: '1', measure: 'tranche' }],
    ['1 sachet de levure', { name: 'Levure', quantity: '1', measure: 'sachet' }],
    ['2 filets de poulet', { name: 'Filets de poulet', quantity: '2' }],
    ['3 steaks de boeuf', { name: 'Steaks de boeuf', quantity: '3' }],
    ['2 pavés de saumon', { name: 'Saumon', quantity: '2', measure: '' }],
    ["2 filets d'oranges", { name: "Filets d'oranges", quantity: '2' }],
    ['4 portions de fromage', { name: 'Portions de fromage', quantity: '4' }],
    ["2 cartons d'œufs", { name: 'Œufs', quantity: '2', measure: 'boite' }],
    ['2 cartons de lait', { name: 'Lait', quantity: '2', measure: '' }],
    ["2 cartons de jus d'orange", { name: "Jus d'orange", quantity: '2', measure: 'brique' }]
  ])('« %s » : le nom et la mesure restent ceux qu’on a tapés', (text, expected) => {
    expect(S.parseShoppingInput(text)).toEqual(expected);
  });

  it('« portion » n’est pas une mesure : le contenu lu sur un paquet reste un texte', () => {
    expect(S.splitCount('8 portions', product('Vache qui rit'))).toEqual({ count: 1, quantity: '8 portions' });
    expect(S.measureIds('portions')).toEqual([]);
  });

  it('article de la liste rangé dans le stock', () => {
    expect(S.fromShoppingEntry({ name: 'Jambon', quantity: '4', measure: 'tranche' })).toEqual({ name: 'Jambon', quantity: '', count: 4, measure: 'tranche' });
    expect(S.fromShoppingEntry({ name: 'Persil (2 bottes)', quantity: '' })).toEqual({ name: 'Persil', quantity: '', count: 2, measure: '' });
    expect(S.fromShoppingEntry({ name: 'Persil', quantity: '2' })).toEqual({ name: 'Persil', quantity: '', count: 2 });
  });
});

describe('part retirée par une recette', () => {
  const units = (quantity, unit, amount, name, extra) => S.recipeUnits({ quantity, unit, amount }, product(name, extra));

  it.each([
    ['½ botte', 'botte', 0.5, 'Persil', {}, 0.5],
    ['3 gousses', 'gousses', 3, 'Ail', {}, 0.25],
    ['3', '', 3, 'Ail', {}, 0.25],
    ['3 cloves', 'cloves', 3, 'Garlic', {}, 0.25],
    ['15 brins', 'brins', 15, 'Ciboulette', {}, 0.5],
    ['1 poignée', 'poignée', 1, 'Coriandre', {}, 0.25],
    ['2 c. à soupe', 'c. à soupe', 2, 'Persil', {}, 0.2],
    ['25 g', 'g', 25, 'Persil', {}, 0.5],
    ['10', '', 10, 'Radis', {}, 0.5],
    ['1', '', 1, 'Persil', {}, 1],
    ['50 g', 'g', 50, 'Beurre', {}, 0.2],
    ['50 g', 'g', 50, 'Beurre', { quantity: '125 g' }, 0.4],
    ['2 tranches', 'tranches', 2, 'Jambon', { quantity: '4 tranches' }, 0.5],
    ['2 tranches', 'tranches', 2, 'Jambon', { measure: 'tranche', count: 4 }, 2],
    ['1 boîte', 'boîte', 1, 'Maïs en conserve', {}, 1],
    ['2', '', 2, 'Yaourt nature', { count: 4 }, 2],
    ['2', '', 2, 'Pommes', { count: 4 }, 2],
    ['3', '', 3, 'Œufs', { quantity: 'boîte de 6' }, 0.5],
    ['3 œufs', 'œufs', 3, 'Œufs', { quantity: '6 œufs' }, 0.5],
    ['3', '', 3, 'Œufs', { category: 'oeufs', quantity: '6' }, 0.5],
    ['3 œufs', 'œufs', 3, 'Œufs', { count: 6 }, 3],
    ['1', '', 1, 'Œufs', { quantity: 'boîte de 2' }, 0.5],
    ['2', '', 2, 'Avocats', { quantity: 'filet de 4' }, 0.5],
    ['2', '', 2, 'Avocats', { count: 3, quantity: '4' }, 2],
    ['6 ail', 'ail', 6, 'Ail', {}, 0.5],
    ['2 biscottes', 'biscottes', 2, 'Biscottes', { quantity: '34 biscottes' }, 2 / 34],
    ['10 radis', 'radis', 10, 'Radis', {}, 0.5],
    ['1 filet', 'filet', 1, 'Filets de poulet', { quantity: '2 filets' }, 0.5],
    ['2 filets', 'filets', 2, 'Filets de poulet', { count: 4 }, 2]
  ])('%s (%s) de %s', (quantity, unit, amount, name, extra, expected) => {
    expect(units(quantity, unit, amount, name, extra)).toBeCloseTo(expected, 5);
  });

  it('sans équivalence connue, rien n’est inventé', () => {
    expect(units('2 tranches', 'tranches', 2, 'Jambon', {})).toBe(null);
    expect(units('4', '', 4, 'Biscuits', {})).toBe(null);
    expect(units('4 biscuits', 'biscuits', 4, 'Biscuits', { count: 5 })).toBe(null);
    expect(units('2 tranches', 'tranches', 2, 'Fromage en tranches', { count: 3 })).toBe(null);
    expect(units('10 brins', 'brins', 10, 'Persil', { measure: 'sachet' })).toBe(null);
  });
});
