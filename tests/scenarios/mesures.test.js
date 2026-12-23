import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

test('Mesures : bottes, têtes et tranches dans le stock, la fiche, les courses et les recettes', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'MESURES';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(6), category: 'legumes', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'estimee', frozenAt: '', barcode: '', addedBy: 'Kevin', lang: 'fr', createdAt: 1, image: '', imageUrl: '', ...extra });
  const ingredient = (name, quantity, amount, unit, productId) => ({ name, quantity, amount, unit, source: 'stock', productId, category: 'legumes' });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/persil', prod('Persil', { count: 2 })],
    [F + 'produits/coriandre', prod('Coriandre', { quantity: '1 botte' })],
    [F + 'produits/ail', prod('Ail', { location: 'fruits' })],
    [F + 'produits/jambon', prod('Jambon', { category: 'charcuterie', dateKind: 'dlc' })],
    [F + 'recettes/pesto', { title: 'Beurre maître d’hôtel', summary: '', difficulty: 'facile', totalMinutes: 10, prepMinutes: 5, servings: 2, batchCooking: false, storageDays: 0, storageTips: '', createdAt: 5, favorite: false, steps: ['Hacher.'], usedProductIds: ['persil', 'ail'],
      ingredients: [ingredient('Persil', '½ botte', 0.5, 'botte', 'persil'), ingredient('Ail', '3 gousses', 3, 'gousses', 'ail'), ingredient('Jambon', 'un peu', 0, '', 'jambon'), { name: 'Ciboulette', quantity: '10 brins', amount: 10, unit: 'brins', source: 'a_acheter', productId: null }] }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('mesures', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const doc = (path) => globalThis.__db.docs.get(F + path);
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  const meta = (name) => row(name)?.querySelector('.product-meta')?.textContent ?? '';
  const open = async (name) => click(row(name).querySelector('[data-action="edit"]'), 400);
  await tick(80);

  log(meta('Persil') === '2 bottes, au frigo', `Persil déjà en stock, sans rien modifier : « ${meta('Persil')} »`);
  log(meta('Coriandre') === '1 botte, au frigo', `« 1 botte » noté comme poids par une ancienne version : « ${meta('Coriandre')} »`);
  log(meta('Ail').startsWith('1 tête'), `Ail : « ${meta('Ail')} »`);
  log(meta('Jambon') === '1 paquet, au frigo', `Jambon : « ${meta('Jambon')} »`);

  await open('Persil');
  const select = () => sheet().querySelector('select[name="measure"]');
  log(select().value === 'botte' && select().selectedOptions[0].textContent === 'bottes', `Fiche : mesure « ${select().selectedOptions[0]?.textContent} » à côté du nombre`);
  log([...select().querySelectorAll('optgroup')].length === 4 && select().querySelector('option').value === 'unite', 'Choix : unité, puis les 4 familles');
  log(sheet().querySelector('.hero-chips').textContent.includes('2 bottes'), 'En-tête de la fiche : 2 bottes');
  await click(sheet().querySelector('[data-action="consume"]'));
  log(sheet().querySelector('.units-box').textContent.includes('1 sur 2 bottes') && sheet().querySelector('[data-action="units-confirm"]').textContent === 'Consommer 1 botte', `Consommer : « ${sheet().querySelector('.units-box output').textContent} », « ${sheet().querySelector('[data-action="units-confirm"]').textContent} »`);
  await click(sheet().querySelector('[data-action="units-confirm"]'), 400);
  log($('#toast').textContent.includes('Persil : consommé (1 botte), il en reste 1 botte'), `Message : « ${$('#toast').textContent.trim()} »`);
  log(docs('historique').at(-1).details.join(' · ') === '1 sur 2 bottes · il en reste 1 botte', `Historique : « ${docs('historique').at(-1).details.join(' · ')} »`);
  log(meta('Persil') === '1 botte, au frigo' && doc('produits/persil').count === 1, `Reste : « ${meta('Persil')} »`);

  await open('Jambon');
  select().value = 'tranche';
  select().dispatchEvent(new P.w.Event('change', { bubbles: true }));
  await tick();
  for (let i = 0; i < 3; i += 1) await click(sheet().querySelector('[data-action="count-plus"]'));
  log(select().selectedOptions[0].textContent === 'tranches', 'Nombre passé à 4 : « tranches » au pluriel');
  await click(sheet().querySelector('[data-action="save"]'), 400);
  log(doc('produits/jambon').measure === 'tranche' && doc('produits/jambon').count === 4 && meta('Jambon') === '4 tranches, au frigo', `Jambon compté en tranches : « ${meta('Jambon')} »`);
  log(docs('historique').at(-1).details.some((d) => d.includes('Mesure : paquet → tranche')), `Historique : « ${docs('historique').at(-1).details.join(' · ')} »`);
  log(doc('prix/categories')?.entries?.['nom:jambon']?.measure === 'tranche', 'Choix retenu pour le prochain jambon');
  await open('Persil');
  log(!('measure' in doc('produits/persil')) || doc('produits/persil').measure === '', 'Mesure proposée : pas enregistrée comme un choix');
  await click(sheet().querySelector('[data-action="set-remaining"][data-value="0.5"]'), 400);
  log(meta('Persil') === 'Reste ½ botte, au frigo', `Entamé : « ${meta('Persil')} »`);

  await click('.tab[data-tab="recettes"]');
  await click($$('.recipe-card').find((b) => b.textContent.includes('Beurre maître')), 400);
  let asked = '';
  P.w.confirm = (message) => { asked = message; return true; };
  await click(sheet().querySelector('[data-action="add-missing"]'), 50);
  log(docs('courses').find((c) => c.name === 'Ciboulette')?.quantity === '', `10 brins à acheter : une botte (${JSON.stringify(docs('courses').map((c) => [c.name, c.quantity]))})`);
  await click(sheet().querySelector('[data-action="cooked"]'), 400);
  log(doc('produits/ail')?.remaining === 0.75, `3 gousses : il reste ¾ de tête (${doc('produits/ail')?.remaining})`);
  log(!doc('produits/persil'), 'La demi-botte qui restait est finie');
  log(asked.includes('Ail : 3 gousses → il en reste ¾ tête') && asked.includes('Jambon : 1 tranche → il en reste 3 tranches'), `Confirmation : « ${asked} »`);
  log(doc('produits/jambon').count === 3, 'Sans quantité chiffrée : une tranche retirée, pas une « unité »');

  await click('.tab[data-tab="courses"]');
  await type('#new-item', '4 tranches de jambon');
  $('#add-item').dispatchEvent(new P.w.Event('submit', { bubbles: true, cancelable: true }));
  await tick(50);
  const jambon = docs('courses').find((c) => c.name === 'Jambon');
  log(jambon?.quantity === '4' && jambon?.measure === 'tranche', `« 4 tranches de jambon » : ${JSON.stringify(jambon)}`);
  const pill = (name) => $$('.shop-item').find((r) => r.textContent.includes(name))?.querySelector('.qty-pill')?.textContent;
  log(pill('Jambon') === '4 tranches', `Liste de courses : « ${pill('Jambon')} »`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
