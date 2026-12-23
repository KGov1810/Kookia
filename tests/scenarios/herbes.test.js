import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { tapProduce } from '../helpers/produce.js';
import { iso } from '../helpers/dates.js';

test('Herbes : onglets de la fiche, catégorie dans tout le stock, choix manuel gardé', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'HERBES';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(6), category: 'legumes', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'estimee', frozenAt: '', barcode: '', addedBy: 'Kevin', lang: 'fr', createdAt: 1, ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/persil', prod('Persil')],
    [F + 'produits/carottes', prod('Carottes')],
    [F + 'produits/menthe', prod('Menthe', { categoryVersion: 3 })],
    [F + 'prix/categories', { entries: { 'nom:coriandre': { category: 'legumes', at: 1 } } }],
    [F + 'courses/aneth', { name: 'Aneth', quantity: '', checked: false, addedBy: 'Kevin', lang: 'fr', createdAt: 1 }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('herbes', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $$, click, type, tick, w } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([, v]) => v);
  const product = (name) => docs('produits').find((d) => d.name === name);
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  const emoji = (name) => row(name)?.querySelector('.thumb').textContent.trim();
  const category = () => sheet().querySelector('[name="category"]');
  const choose = async (value) => {
    category().value = value;
    category().dispatchEvent(new w.Event('change', { bubbles: true }));
    await tick();
  };
  await tick(80);

  log(emoji('Persil') === '🌿' && emoji('Carottes') === '🥕', `Déjà en stock : persil ${emoji('Persil')}, carottes ${emoji('Carottes')}`);
  log(emoji('Menthe') === '🥕', 'Menthe rangée à la main dans Légumes : elle y reste');
  log(product('Persil').category === 'legumes', 'Rien n\'est réécrit tant qu\'on ne modifie pas le produit');
  await click(row('Persil').querySelector('[data-action="edit"]'), 400);
  log(category().value === 'herbes' && category().selectedOptions[0].textContent.includes('Herbes'), `Fiche : « ${category().selectedOptions[0].textContent.trim()} »`);
  await choose('legumes');
  await click(sheet().querySelector('[data-action="save"]'), 400);
  log(product('Persil').category === 'legumes' && product('Persil').categoryVersion === 3 && emoji('Persil') === '🥕', 'Persil remis dans Légumes à la main : le choix est gardé');

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="produce"]'), 400);
  const tabs = () => [...sheet().querySelectorAll('[data-action="set-group"]')];
  const chips = () => [...sheet().querySelectorAll('.produce-chip')].map((c) => c.dataset.name);
  const open = (id) => click(tabs().find((b) => b.dataset.value === id));
  log(tabs().map((b) => b.textContent.trim()).join(' | ') === 'Fruits | Légumes | Herbes' && tabs()[0].getAttribute('aria-selected') === 'true', `Onglets : ${tabs().map((b) => b.textContent.trim()).join(' | ')}`);
  log(chips().includes('Fraises') && !chips().includes('Carottes') && !chips().includes('Persil'), 'Fruits : que des fruits');
  await open('legumes');
  log(['Carottes', 'Ail', 'Gingembre', 'Piments', 'Tomates'].every((n) => chips().includes(n)) && !chips().includes('Persil') && !chips().includes('Fraises'), 'Légumes : avec l\'ail, le gingembre et les piments, sans herbes');
  await open('herbes');
  log(chips().length === 17 && ['Persil', 'Coriandre', 'Basilic', 'Ciboulette', 'Menthe', 'Thym', 'Romarin', 'Laurier', 'Aneth', 'Estragon', 'Cerfeuil', 'Sauge', 'Origan', 'Marjolaine', 'Oseille', 'Citronnelle'].every((n) => chips().includes(n)), `Herbes : ${chips().join(', ')}`);

  await tapProduce(P, 'Persil');
  await tapProduce(P, 'Coriandre');
  await tapProduce(P, 'Thym');
  await tapProduce(P, 'Basilic');
  await tapProduce(P, 'Pommes');
  log(sheet().querySelectorAll('.produce-line').length === 5, 'La sélection garde les choix de tous les onglets');
  const line = (name) => [...sheet().querySelectorAll('.produce-line')].find((l) => l.querySelector('[data-action="plus"]').dataset.name === name);
  log(line('Thym').querySelector('output').textContent === '1 botte' && line('Basilic').querySelector('.cold-choice [aria-pressed="true"]').dataset.value === 'ambiant', 'Thym en botte ; basilic proposé hors du frigo');
  await click(line('Thym').querySelector('.cold-choice [data-value="frigo"]'));
  log(line('Basilic').textContent.includes('≈ 7 jours') && line('Thym').textContent.includes('≈ 14 jours'), 'Durées : basilic 7 jours hors du frigo, thym 14 jours au frigo');

  const search = (text) => type(sheet().querySelector('[name="produce-search"]'), text);
  await search('me');
  const groups = () => [...sheet().querySelectorAll('.produce-group')].map((h) => h.textContent);
  log(!tabs().length && groups().join(' | ') === 'Fruits | Légumes | Herbes' && chips().includes('Menthe') && chips().includes('Melon'), `Recherche dans les trois groupes : ${groups().join(' | ')}`);
  await search('menthe');
  log(chips().join() === 'Menthe', 'Nom connu : pas de « Ajouter »');
  await search('verveine');
  log(chips().join() === 'verveine' && !groups().length, 'Nom inconnu : « Ajouter « verveine » »');
  await search('');
  log(tabs().length === 3, 'Recherche vidée : les onglets reviennent');
  await open('herbes');
  await search('Verveine');
  await click(sheet().querySelector('.produce-chip.custom'));
  await click(sheet().querySelector('.sheet-body [data-action="confirm"]'), 400);
  log(['Coriandre', 'Thym', 'Basilic', 'Verveine'].every((n) => product(n)?.category === 'herbes') && product('Pommes').category === 'fruits', `Enregistrés : ${docs('produits').map((d) => `${d.name} ${d.category}`).join(', ')}`);
  log(product('Thym').location === 'frigo' && product('Verveine').location === 'frigo' && product('Basilic').location === 'fruits', 'Herbe inconnue au frigo, basilic avec les fruits et légumes');
  log(docs('mouvements').find((m) => m.name === 'Thym')?.category === 'herbes', 'Statistiques : achat noté dans Herbes');
  const parsley = docs('produits').filter((d) => d.name === 'Persil');
  log(parsley.length === 2 && parsley.every((d) => d.category === 'legumes') && docs('mouvements').find((m) => m.name === 'Persil')?.categoryVersion === 3, 'Persil racheté : le rangement choisi à la main (Légumes) est retenu');

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="produce"]'), 400);
  for (const name of ['Zorglub', 'Origan grec']) {
    await search(name);
    await click(sheet().querySelector('.produce-chip.custom'));
  }
  await click(sheet().querySelector('.sheet-body [data-action="confirm"]'), 400);
  log(product('Zorglub').category === 'legumes' && product('Origan grec').category === 'herbes', `Sans choisir d'onglet : ${product('Zorglub').category}, ${product('Origan grec').category}`);

  await click('.tab[data-tab="courses"]');
  log($$('.shop-item').some((r) => r.textContent.includes('Aneth')) && P.text().includes('Fruits et légumes'), 'Courses : l\'aneth reste au rayon Fruits et légumes');
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
