import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

test('Produits courants du lexique affichés dans la langue de l\'iPhone', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'LEXIQ-UENOM';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(10), category: 'laitier', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'dlc', frozenAt: '', barcode: '', addedBy: 'Sam', createdAt: 1, image: '', imageUrl: '', ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/milk', prod('Milk')],
    [F + 'produits/pate', prod('Pâté', { category: 'charcuterie' })],
    [F + 'produits/danette', prod('Danette chocolat')],
    [F + 'courses/leite', { name: 'Leite', quantity: '', checked: false, addedBy: 'Ana', createdAt: 1 }],
    [F + 'courses/pasta', { name: 'Pasta', quantity: '', checked: false, addedBy: 'Sam', createdAt: 2 }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('lexique', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick, w } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const names = () => $$('.product-name').map((n) => n.textContent);
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  const shop = () => $$('.shop-text span').map((s) => s.textContent);
  await tick(80);

  log(names().includes('Lait') && !names().includes('Milk'), `Stock : « Milk » s'affiche « Lait » (${names().join(', ')})`);
  log(names().includes('Pâté') && names().includes('Danette chocolat'), 'Pâté reste pâté, une marque reste telle quelle');

  await click(row('Lait').querySelector('.product-main'), 400);
  log(sheet().querySelector('[name="name"]').value === 'Lait', 'Fiche : « Lait »');
  const writes = globalThis.__db.writes;
  await click(sheet().querySelector('[data-action="close"]'), 300);
  log(docs('produits').find((d) => d.id === 'milk').name === 'Milk' && globalThis.__db.writes === writes, 'Fermée sans changement : « Milk » n\'est pas réécrit');

  await click('.tab[data-tab="courses"]', 120);
  log(shop().includes('Lait') && shop().includes('Pâtes'), `Liste : « Leite » et « Pasta » s'affichent « Lait » et « Pâtes » (${shop().join(', ')})`);
  await type('#new-item', 'lait');
  $('#add-item').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(80);
  log(docs('courses').length === 2, 'Ajouter « lait » : déjà sur la liste (« Leite »), pas de doublon');

  await click('.tab[data-tab="frigo"]'); await click('[data-action="open-settings"]');
  $('#language').value = 'en'; $('#language').dispatchEvent(new w.Event('change', { bubbles: true })); await tick(80);
  await click('.tab[data-tab="courses"]', 120);
  log(shop().includes('Milk') && shop().includes('Pasta'), `En anglais : « Milk » et « Pasta » (${shop().join(', ')})`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
