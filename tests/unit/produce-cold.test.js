// Tests : durée des fruits et légumes selon le rangement (au frigo ou non), et date qui suit le rangement.
import { test, expect } from 'vitest';
import { estimatedExpiry, estimateFreshDays, keptCold, promptStock } from '../../src/services/index.js';

test('Fruits et légumes : au frigo ou hors du frigo', () => {
  const check = (cond, msg) => expect.soft(Boolean(cond), msg).toBe(true);
  check(estimateFreshDays('Pommes', 'fruits') === 14 && estimateFreshDays('Pommes', 'frigo') === 45, 'Pommes : 14 jours hors du frigo, 45 au frigo');
  check(estimateFreshDays('Fraises', 'frigo') === 3 && estimateFreshDays('Fraises', 'fruits', '', false) === 1, 'Fraises : 3 jours au frigo, 1 hors du frigo');
  check(estimateFreshDays('Pommes de terre', 'placard') === 45, 'Placard : hors du frigo');
  // « Fruits & légumes » : le choix de la fiche, sinon l'habitude du produit.
  check(keptCold({ name: 'Carottes', location: 'fruits' }) && !keptCold({ name: 'Bananes', location: 'fruits' }), 'Habitude : carottes au frais, bananes non');
  check(keptCold({ name: 'Bananes', location: 'fruits', cold: true }) && !keptCold({ name: 'Carottes', location: 'fruits', cold: false }), 'Choix de la fiche');
  check(keptCold({ name: 'Bananes', location: 'frigo', cold: false }) && !keptCold({ name: 'Carottes', location: 'placard' }), 'Frigo toujours au frais, placard jamais');
  const added = new Date(2026, 9, 10).getTime();
  check(estimatedExpiry({ name: 'Carottes', location: 'fruits', cold: false, createdAt: added }) === '2026-10-15', 'Date estimée comptée depuis l\'ajout (carottes hors du frigo : 5 jours)');
  check(estimatedExpiry({ name: 'Carottes', location: 'fruits', createdAt: added }) === '2026-10-31', 'Carottes au frais : 21 jours');
  check(promptStock({ name: 'Bananes', location: 'fruits', dateKind: 'estimee', expiry: '2026-10-20', createdAt: added }, new Date(2026, 9, 12)).startsWith('avec les fruits et légumes (hors du frigo)'), 'Claude sait si c\'est au frais');
});

test('Catalogue : légumes et fruits de saison, chacun avec ses deux durées', async () => {
  const check = (cond, msg) => expect.soft(Boolean(cond), msg).toBe(true);
  const { produceFor, guessCategory, produceName } = await import('../../src/services/index.js');
  const { PRODUCE } = await import('../../src/data/reference/produce.js');
  // Avant : absents du catalogue, 5 jours hors du frigo et 7 au frigo quel que soit le légume.
  for (const [name, room, fridge] of [['Endives', 2, 7], ['Navets', 5, 14], ['Betteraves', 5, 14], ['Panais', 5, 21], ['Céleri-rave', 7, 21], ['Litchis', 3, 10]]) {
    check(produceFor(name)?.name === name, `${name} reconnu`);
    check(estimateFreshDays(name, 'fruits', '', false) === room && estimateFreshDays(name, 'frigo') === fridge, `${name} : ${room} jours hors du frigo, ${fridge} au frigo`);
  }
  check(produceFor('Choux de Bruxelles')?.name === 'Choux de Bruxelles' && estimateFreshDays('Choux de Bruxelles', 'frigo') === 10, 'Choux de Bruxelles : plus confondus avec le chou (30 jours)');
  check(produceFor('Chou rouge')?.name === 'Chou' && produceFor('Céleri branche')?.name === 'Céleri', 'Chou rouge et céleri branche : inchangés');
  check(produceFor('Oignons rouges')?.name === 'Oignons' && produceFor('Oignons nouveaux')?.name === 'Oignons nouveaux', 'Oignons rouges ≠ oignons nouveaux');
  check(produceFor('Potimarron')?.place === 'fruits' && estimateFreshDays('Potimarron', 'frigo') < estimateFreshDays('Potimarron', 'fruits', '', false), 'Potimarron : mieux hors du frigo');
  check(guessCategory('Mâche') === 'legumes' && guessCategory('Fruits de la passion') === 'fruits', 'Catégorie devinée d\'après le catalogue');
  check(produceName('Navets', 'en') === 'Turnips' && produceFor('Turnips')?.name === 'Navets', 'Nom traduit, reconnu dans la langue de l\'iPhone');
  const { FOODS } = await import('../../src/data/reference/i18n/foods.js');
  check(PRODUCE.every((x) => x.fridgeDays > 0 && x.roomDays > 0 && FOODS[`fv.${x.name}`]?.length === 4), 'Chaque produit a ses durées et ses traductions');
});

test('Fruits et légumes déjà préparés : la date de l\'emballage, pas celle du produit cru', async () => {
  const check = (cond, msg) => expect.soft(Boolean(cond), msg).toBe(true);
  const S = await import('../../src/services/index.js');
  const { initialDates } = await import('../../src/data/store/fridge-dates.js');
  for (const name of ['Carottes râpées', 'Betteraves cuites', 'Salade prête à consommer', 'Champignons émincés', 'Haricots verts prêts à cuire', 'Betteraves sous vide', 'Grated carrots', 'Zanahoria rallada']) {
    check(S.isPreparedProduce(name), `${name} : déjà préparé`);
  }
  // Lavé ou en sachet : vendu entier (pommes de terre lavées, carottes en sachet), il se garde comme d'habitude.
  for (const name of ['Carottes', 'Pommes de terre à cuire', 'Betteraves', 'Salade', 'Tomates cerises', 'Pommes de terre lavées', 'Carottes sachet 1kg', 'Oignons sachet', 'Mâche lavée', 'Washed potatoes']) {
    check(!S.isPreparedProduce(name), `${name} : produit entier`);
  }
  const washed = { name: 'Pommes de terre lavées', category: S.guessCategory('Pommes de terre lavées') };
  washed.location = S.defaultLocationFor(washed.category, washed.name);
  check(washed.location === 'fruits' && S.isDateEstimated(washed) && S.estimateFreshDays(washed.name, washed.location, washed.category) === 45, `Pommes de terre lavées : hors du frigo, 45 jours estimés (${JSON.stringify(washed)})`);
  check(S.estimateFreshDays('Carottes sachet', 'frigo', 'legumes') === 21, 'Carottes en sachet : 21 jours, comme des carottes');
  check(S.estimateFreshDays('Jambon cuit', 'frigo', 'charcuterie') === S.estimateFreshDays('Jambon', 'frigo', 'charcuterie'), 'Jambon cuit : pas la règle des légumes préparés');
  check(S.defaultLocationFor('legumes', 'Pommes de terre épluchées') === 'frigo' && S.defaultLocationFor('legumes', 'Pommes de terre') === 'fruits', 'Préparé : au frigo, même si le produit entier se garde hors du frigo');
  const grated = { name: 'Carottes râpées', category: 'legumes', location: 'frigo' };
  check(!S.isDateEstimated(grated) && S.needsPackageDate(grated), 'Carottes râpées au frigo : date de l\'emballage');
  const dates = initialDates(grated);
  check(dates.dateKind === 'dlc' && dates.expiry === '', `Ajout par ticket : « Date à compléter » (${JSON.stringify(dates)})`);
  check(S.estimateFreshDays('Carottes râpées', 'frigo', 'legumes') === 3 && S.estimateFreshDays('Carottes', 'frigo', 'legumes') === 21, 'Estimation forcée : 3 jours au lieu des 21 des carottes entières');
  check(S.estimateFreshDays('Carottes râpées', 'fruits', 'legumes', false) === 1, 'Hors du frigo : 1 jour');
  check(initialDates({ name: 'Carottes', category: 'legumes', location: 'frigo' }).dateKind === 'estimee', 'Carottes entières : toujours estimées');
  check(S.needsPackageDate({ name: 'Steak haché', category: 'viande', location: 'frigo' }) && !S.needsPackageDate({ name: 'Yaourt', category: 'laitier', location: 'frigo' }) && !S.needsPackageDate({ name: 'Steak haché', category: 'viande', location: 'congelateur' }), 'Viande au frigo : à compléter ; yaourt : estimé ; congélateur : non');
});
