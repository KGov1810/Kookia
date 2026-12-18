import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

test('Fruits et légumes affichés dans la langue de l\'iPhone', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'LANGU-ENOMS';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(10), category: 'fruits', categoryVersion: 2, quantity: '', count: 1, location: 'fruits', dateKind: 'estimee', frozenAt: '', barcode: '', addedBy: 'Marie', createdAt: 1, image: '', imageUrl: '', ...extra });
  const move = (id, type, name, unitPrice) => [F + `mouvements/${id}`, { type, name, category: 'fruits', location: 'fruits', count: 1, unitPrice, by: 'Marie', clientAt: Date.now() - 1000, productId: '' }];
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/apples', prod('Apples', { count: 3 })],
    [F + 'produits/gala', prod('Gala apples', { count: 2 })],
    [F + 'produits/lait', prod('Lait', { category: 'laitier', location: 'frigo', dateKind: 'dlc' })],
    [F + 'courses/zana', { name: 'Zanahorias', quantity: '2', checked: false, addedBy: 'Marie', createdAt: 1 }],
    [F + 'historique/h1', { scope: 'stock', action: 'ajout', name: 'Apples', details: [], by: 'Marie', clientAt: Date.now() - 5000 }],
    move('m1', 'jete', 'Apples', 0.4),
    move('m2', 'jete', 'Pommes', 0.5),
    [F + 'prix/memoire', { prices: { 'nom:carrot': { price: 1.2, at: 1 } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('noms-langues', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick, w } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const names = () => $$('.product-name').map((n) => n.textContent);
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  await tick(80);

  console.log('\n— Stock —');
  log(names().includes('Pommes') && !names().includes('Apples'), `« Apples » enregistré par Marie s'affiche « Pommes » (${names().join(', ')})`);
  log(names().includes('Pommes Gala') && names().includes('Lait'), `Variété : « Gala apples » s'affiche « Pommes Gala » (${names().join(', ')})`);
  await type($('#search'), 'pommes', 'input');
  log(names().join(',') === 'Pommes,Pommes Gala', `Recherche « pommes » : ${names().join(', ')}`);
  await type($('#search'), '', 'input');

  console.log('\n— Fiche : le nom d\'origine est gardé tant qu\'on ne le change pas —');
  await click(row('Pommes').querySelector('.product-main'), 400);
  log(sheet().querySelector('h1')?.textContent === 'Pommes' && sheet().querySelector('[name="name"]').value === 'Pommes', 'Fiche : « Pommes », titre et champ');
  const writes = globalThis.__db.writes;
  await click(sheet().querySelector('[data-action="close"]'), 300);
  log(docs('produits').find((d) => d.id === 'apples').name === 'Apples' && globalThis.__db.writes === writes, 'Fermée sans changement : rien n\'est réécrit');
  await click(row('Pommes').querySelector('.product-main'), 400);
  await type(sheet().querySelector('[name="price"]'), '0,45', 'input');
  await click(sheet().querySelector('[data-action="close"]'), 300);
  const apples = () => docs('produits').find((d) => d.id === 'apples');
  log(apples().unitPrice === 0.45 && apples().name === 'Apples', `Prix changé dans la fiche : le nom d'origine est gardé (${apples().name})`);
  log(!docs('historique').some((h) => h.action === 'modification' && JSON.stringify(h.details).includes('hfield.name')), 'Historique : pas de faux changement de nom');
  await click(row('Pommes').querySelector('.product-main'), 400);
  await type(sheet().querySelector('[name="name"]'), 'Pommes Golden', 'input');
  await click(sheet().querySelector('[data-action="close"]'), 300);
  log(docs('produits').find((d) => d.id === 'apples').name === 'Pommes Golden' && names().includes('Pommes Golden'), 'Nom changé : enregistré tel quel');

  console.log('\n— Courses —');
  await click('.tab[data-tab="courses"]', 120);
  const shop = () => $$('.shop-text span').map((s) => s.textContent);
  log(shop().includes('Carottes') && !shop().includes('Zanahorias'), `Liste : « Zanahorias » s'affiche « Carottes » (${shop().join(', ')})`);
  await type('#new-item', 'Carottes');
  $('#add-item').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick(80);
  log(docs('courses').length === 1, 'Ajouter « Carottes » : déjà sur la liste, pas de doublon');
  await click('[data-action="edit-item"][data-id="zana"]', 80);
  log(sheet().querySelector('[name="name"]').value === 'Carottes', 'Fiche de l\'article : « Carottes »');
  await type(sheet().querySelector('[name="quantity"]'), '3', 'input');
  await click(sheet().querySelector('[data-action="save"]'), 120);
  const zana = docs('courses').find((d) => d.id === 'zana');
  log(zana.name === 'Zanahorias' && zana.quantity === '3', `Quantité changée, nom d'origine gardé (${JSON.stringify(zana)})`);

  console.log('\n— Historique, stats et mémoire —');
  await click('.tab[data-tab="frigo"]');
  await click('[data-action="open-history"]', 400);
  log([...sheet().querySelectorAll('.history-item p')].some((p) => p.textContent === 'Marie a ajouté Pommes'), 'Historique : « Marie a ajouté Pommes »');
  await click(sheet().querySelector('[data-action="close"]'), 300);
  await click('.tab[data-tab="stats"]', 150);
  const wasted = $$('.waste-row').map((r) => r.textContent.replace(/\s+/g, ' ').trim());
  log(wasted.length === 1 && wasted[0].startsWith('Pommes ×2') && wasted[0].includes('0,90'), `Stats : « Apples » et « Pommes » jetés font une seule ligne (${wasted.join(' | ')})`);
  const store = await import('../../src/data/store/index.js');
  log(store.lastKnownPrice({ name: 'Carottes' }) === 1.2, 'Prix retenu sous « carrot » (iPhone en anglais) retrouvé pour « Carottes »');
  store.rememberPrices([{ name: 'Carottes', unitPrice: 1.5 }]);
  const prices = globalThis.__db.docs.get(F + 'prix/memoire').prices;
  log(prices['nom:carotte']?.price === 1.5 && store.lastKnownPrice({ name: 'Zanahorias' }) === 1.5, 'Nouveau prix : retenu une fois, pour toutes les langues');

  console.log('\n— L\'iPhone passe en anglais —');
  await click('.tab[data-tab="frigo"]'); await click('[data-action="open-settings"]');
  $('#language').value = 'en'; $('#language').dispatchEvent(new w.Event('change', { bubbles: true })); await tick(80);
  await click('.tab[data-tab="courses"]', 120);
  log(shop().includes('Carrots'), `En anglais : « Carrots » (${shop().join(', ')})`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
