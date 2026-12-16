// Tests : produits entamés (part restante, date après ouverture) et quantités utilisées par une recette.
import { describe, it, expect } from 'vitest';
import { isoInDays } from '../../src/services/dates/dates.js';
import { lineAmount } from '../../src/services/stats/money.js';
import { stockValue } from '../../src/services/stats/stock-value.js';
import { remainingAmount, remainingFromAmount, remainingText, restSlider, restStep } from '../../src/services/stock/opened-amounts.js';
import {
  keepsCold, openedDays, openedPlaceChange, openedRule, openingChanges, openingPlaces, proposedOpeningPlace,
  remainingLabel, remainingOf, splitAfter, stockAmount, unitsAmount
} from '../../src/services/stock/opened.js';
import { recipeUnits } from '../../src/services/stock/recipe-usage.js';

const today = new Date(2026, 9, 11);
const p = (name, extra) => ({ name, count: 1, remaining: 1, category: 'laitier', location: 'frigo', dateKind: 'dlc', expiry: '', ...extra });

describe('part restante', () => {
  it('quantité en stock, unités choisies à la main', () => {
    expect(remainingOf(p('Lait', { remaining: 0.5 }))).toBe(0.5);
    expect(remainingOf(p('Lait', { remaining: 0 }))).toBe(1);
    expect(stockAmount(p('Lardons', { count: 3 }))).toBe(3);
    expect(stockAmount(p('Lait', { remaining: 0.25 }))).toBe(0.25);
    expect(unitsAmount(p('Lait', { remaining: 0.5 }), 1)).toBe(0.5); // le rond finit l'unité entamée
    expect(unitsAmount(p('Lardons', { count: 3 }), 2)).toBe(2);
  });

  it.each([
    [{ count: 1 }, 0.5, { taken: 0.5, whole: 0, opened: 0.5 }],
    [{ count: 3 }, 0.25, { taken: 0.25, whole: 2, opened: 0.75 }], // l'unité ouverte est mise à part
    [{ count: 3 }, 1, { taken: 1, whole: 2, opened: null }],
    [{ count: 1, remaining: 0.5 }, 0.25, { taken: 0.25, whole: 0, opened: 0.25 }],
    [{ count: 1, remaining: 0.25 }, 0.25, { taken: 0.25, whole: 0, opened: null }],
    [{ count: 1 }, 5, { taken: 1, whole: 0, opened: null }],
    [{ count: 2 }, 0.4, { taken: 0.4, whole: 1, opened: 0.6 }]
  ])('splitAfter(%j, %s)', (extra, amount, expected) => {
    expect(splitAfter(p('X', extra), amount)).toEqual(expected);
  });

  it('libellés', () => {
    expect([0.75, 0.5, 0.25, 0.6].map(remainingLabel)).toEqual(['¾', '½', '¼', '60 %']);
  });

  it('prix d\'une part, valeur du stock', () => {
    expect(lineAmount(1.2, 0.5)).toBe(0.6);
    const v = stockValue([p('Lait', { unitPrice: 1.2, remaining: 0.5 }), p('Lardons', { unitPrice: 1.5, count: 3 })], 2, today);
    expect(v.total).toBe(5.1); // 0,60 + 4,50
  });
});

describe('après ouverture', () => {
  it('jours après ouverture : le mot du nom, sinon la catégorie', () => {
    expect(openedDays(p('Lait demi-écrémé'))).toBe(4);
    expect(openedDays(p('Lait de coco', { category: 'conserves' }))).toBe(3);
    expect(openedDays(p('Confiture de fraises', { category: 'sucre' }))).toBe(30);
    expect(openedDays(p('Comté', { category: 'fromage' }))).toBe(10);
    expect(openedDays(p('Pâtes', { category: 'feculents' }))).toBe(null);
  });

  it('lait UHT au placard : au frigo, date limite dans 4 jours', () => {
    expect(openingChanges(p('Lait UHT', { location: 'placard', dateKind: 'aucune' }), today))
      .toEqual({ location: 'frigo', expiry: isoInDays(4, today), dateKind: 'dlc' });
  });

  it('confiture : au frigo, « de préférence » dans 30 jours ; café moulu : reste au placard', () => {
    expect(openingChanges(p('Confiture', { category: 'sucre', location: 'placard', dateKind: 'aucune' }), today))
      .toEqual({ location: 'frigo', expiry: isoInDays(30, today), dateKind: 'ddm' });
    expect(openingChanges(p('Café moulu', { category: 'boisson', location: 'placard', dateKind: 'aucune' }), today))
      .toEqual({ expiry: isoInDays(30, today), dateKind: 'ddm' });
  });

  it('date jamais repoussée ; melon coupé au frigo ; rien au congélateur ni pour les pâtes', () => {
    expect(openingChanges(p('Crème', { expiry: isoInDays(2, today) }), today)).toEqual({});
    expect(openingChanges(p('Melon', { category: 'fruits', location: 'fruits', dateKind: 'estimee', expiry: isoInDays(5, today) }), today))
      .toEqual({ location: 'frigo', expiry: isoInDays(3, today) });
    expect(openingChanges(p('Petits pois', { category: 'surgele', location: 'congelateur', dateKind: 'congele' }), today)).toEqual({});
    expect(openingChanges(p('Pâtes', { category: 'feculents', location: 'placard', dateKind: 'aucune' }), today)).toEqual({});
  });
});

describe('après ouverture : au frigo ou hors du frigo', () => {
  const cupboard = (name, category = 'condiments', extra) => p(name, { category, location: 'placard', dateKind: 'ddm', expiry: isoInDays(300, today), ...extra });

  it('deux durées ; le premier aliment nommé l\'emporte', () => {
    expect(openedRule(cupboard('Sauce tomate basilic'))).toEqual({ fridge: 5, room: null });
    expect(openedRule(cupboard('Ketchup'))).toEqual({ fridge: 180, room: 30 });
    expect(openedRule(cupboard('Thon à l\'huile', 'conserves'))).toEqual({ fridge: 2, room: null }); // pas l'huile
    expect(openedRule(cupboard('Cornichons au vinaigre', 'conserves'))).toEqual({ fridge: 60, room: null });
    expect(openedRule(cupboard('Vinaigre de vin'))).toBe(null); // pas le vin
    expect(openedRule(cupboard('Huile d\'olive'))).toBe(null);
    expect(openedRule(cupboard('Beurre de cacahuète', 'sucre'))).toBe(null);
    expect(openedRule(cupboard('Sauce soja'))).toEqual({ fridge: 90, room: 90 });
    expect(openedDays(cupboard('Sauce tomate'))).toBe(1); // à garder au frais : laissée dehors, à finir demain
    expect(openedDays(cupboard('Sauce tomate'), true)).toBe(5);
    expect(openedDays({ name: 'Lait', category: 'laitier' })).toBe(4); // lieu inconnu : au frigo
    expect(keepsCold(cupboard('Lait UHT', 'laitier')) && !keepsCold(cupboard('Ketchup'))).toBe(true);
  });

  it('fruits et légumes : un sachet entamé reste entier, un melon coupé va au frigo', () => {
    const veg = (name, extra) => p(name, { category: 'legumes', location: 'fruits', dateKind: 'estimee', expiry: isoInDays(30, today), ...extra });
    expect(openedRule(veg('Pommes de terre', { quantity: '1 kg' }))).toBe(null);
    expect(openingChanges(veg('Oignons jaunes'), today)).toEqual({});
    expect(openedRule(veg('Choux de Bruxelles'))).toBe(null);
    expect(openingChanges(veg('Potiron'), today)).toEqual({ location: 'frigo', expiry: isoInDays(3, today) });
    expect(openingChanges(veg('Carottes râpées', { location: 'frigo', dateKind: 'dlc' }), today)).toEqual({ expiry: isoInDays(3, today) }); // date de l'emballage
  });

  it('choix proposés à l\'ouverture, avec la date de chacun', () => {
    expect(proposedOpeningPlace(cupboard('Sauce tomate'))).toBe('frigo');
    expect(proposedOpeningPlace(cupboard('Ketchup'))).toBe('frigo'); // s'y garde plus longtemps
    expect(proposedOpeningPlace(cupboard('Café moulu', 'boisson'))).toBe('placard');
    expect(openingPlaces(cupboard('Sauce tomate'), today)).toEqual([
      { location: 'frigo', cold: true, proposed: true, expiry: isoInDays(5, today) },
      { location: 'placard', cold: false, proposed: false, expiry: isoInDays(1, today) }
    ]);
    expect(openingChanges(cupboard('Ketchup'), today, 'placard')).toEqual({ expiry: isoInDays(30, today) });
    expect(openingPlaces(cupboard('Sauce soja'), today)).toEqual([]); // même durée partout
    expect(openingPlaces(p('Lait'), today)).toEqual([]); // déjà au frigo
    expect(openingPlaces(cupboard('Pâtes', 'feculents'), today)).toEqual([]);
  });

  it('entamé puis changé de place : la date suit, comptée depuis l\'ouverture', () => {
    const openedAt = isoInDays(-2);
    const sauce = { ...cupboard('Sauce tomate'), location: 'frigo', remaining: 0.5, openedAt, expiry: isoInDays(3), dateKind: 'dlc' };
    expect(openedPlaceChange(sauce, { ...sauce, location: 'placard' })).toEqual({ expiry: isoInDays(-1), dateKind: 'ddm' });
    const back = { ...sauce, location: 'placard', expiry: isoInDays(-1), dateKind: 'ddm' };
    expect(openedPlaceChange(back, { ...back, location: 'frigo' })).toEqual({ expiry: isoInDays(3), dateKind: 'dlc' });
    const packaged = { ...sauce, expiry: isoInDays(1) }; // date de l'emballage plus proche : jamais repoussée
    expect(openedPlaceChange({ ...packaged, location: 'placard', expiry: isoInDays(1) }, { ...packaged, location: 'frigo' })).toEqual({ expiry: isoInDays(1), dateKind: 'dlc' });
    expect(openedPlaceChange(sauce, { ...sauce, location: 'frigo' })).toBe(null);
    expect(openedPlaceChange({ ...sauce, remaining: 1 }, { ...sauce, remaining: 1, location: 'placard' })).toBe(null); // pas entamée
    expect(openedPlaceChange(sauce, { ...sauce, location: 'congelateur' })).toBe(null);
  });
});

describe('ce qui reste, en grammes', () => {
  it('libellés et curseur', () => {
    const bag = p('Pommes de terre', { quantity: '1 kg' });
    expect([remainingText(bag, 0.7), remainingAmount(bag, 0.25), remainingText(p('Sauce'), 0.5), remainingText(p('Vin', { quantity: '75 cl' }), 0.333)])
      .toEqual(['≈ 700 g', '250 g', '½', '≈ 250 ml']);
    expect([restStep(1000), restStep(500), restStep(250), restStep(1500), restStep(5000)]).toEqual([50, 25, 25, 100, 250]);
    expect(restSlider(bag)).toEqual({ base: 'g', total: 1000, step: 50, max: 1000 });
    expect(restSlider({ ...bag, remaining: 0.333 })).toEqual({ base: 'g', total: 1000, step: 50, max: 300 });
    expect(restSlider({ ...bag, remaining: 0.08 })).toBe(null); // trop peu pour un curseur
    expect(restSlider(p('Sauce'))).toBe(null);
    expect(restSlider(p('Levure', { quantity: '11 g' }))).toBe(null);
    expect(remainingFromAmount(bag, 700)).toBe(0.7);
  });
});

describe('quantité utilisée par une recette', () => {
  const ing = (quantity, amount = 0, unit = '') => ({ quantity, amount, unit });
  it.each([
    ['200 g de pâtes (paquet de 500 g)', ing('200 g', 200, 'g'), p('Pâtes', { quantity: '500 g' }), 1, 0.4],
    ['10 cl de crème (brique de 20 cl)', ing('10 cl', 10, 'cl'), p('Crème', { quantity: '20 cl' }), 1, 0.5],
    ['0,5 L de lait (brique de 1 L)', ing('0,5 L'), p('Lait', { quantity: '1 L' }), 1, 0.5],
    ['3 œufs', ing('3', 3, ''), p('Œufs', { count: 6 }), 1, 3],
    ['½ citron', ing('½ citron'), p('Citrons', { count: 4 }), 1, 0.5],
    ['portions doublées', ing('200 g', 200, 'g'), p('Pâtes', { quantity: '500 g' }), 2, 0.8],
    ['1 c. à soupe de moutarde (pot de 300 g)', ing('1 c. à soupe', 1, 'c. à soupe'), p('Moutarde', { quantity: '300 g' }), 1, 0.05]
  ])('%s', (_label, ingredient, product, factor, expected) => {
    expect(recipeUnits(ingredient, product, factor)).toBeCloseTo(expected, 5);
  });

  it('pas calculable : une unité entière (l\'appelant)', () => {
    expect(recipeUnits(ing('une pincée'), p('Sel', { quantity: '1 kg' }))).toBe(null);
    expect(recipeUnits(ing('2 tranches'), p('Jambon'))).toBe(null);
    expect(recipeUnits(ing('100 g', 100, 'g'), p('Fromage'))).toBe(null); // poids du produit inconnu
  });
});
