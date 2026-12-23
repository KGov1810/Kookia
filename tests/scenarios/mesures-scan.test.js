import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';

test('Mesures : scan en rafale, même produit, liste de courses et fiche', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'MESURES-SCAN';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: '', category: 'autre', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'aucune', frozenAt: '', barcode: '', addedBy: 'Kevin', lang: 'fr', createdAt: 1, ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/comte', prod('Comté', { category: 'fromage', measure: 'tranche', count: 4, barcode: '3270190207924' })],
    [F + 'produits/coriandre', prod('Coriandre', { category: 'legumes', quantity: '20 cl' })],
    [F + 'courses/roquette', { name: 'Roquette', quantity: '1', measure: '', checked: false, addedBy: 'Kevin', lang: 'fr', createdAt: 1 }],
    [F + 'courses/salt', { name: 'Zorglub', quantity: '', measure: '', checked: false, addedBy: 'Léa', lang: 'en', createdAt: 2 }],
    [F + 'prix/categories', { entries: { 'nom:blanc jambon': { measure: 'tranche', at: 1 } } }]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'fr', claudeKey: '', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('mesures-scan', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick, w } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([, v]) => v);
  const product = (name) => docs('produits').find((d) => d.name === name);
  const OFF = {
    3017620422003: { product_name_fr: 'Champignons de Paris', brands: '', quantity: '2 barquettes de 250 g', categories_tags: ['en:mushrooms'] },
    3228021170015: { product_name_fr: 'Jambon blanc', brands: '', quantity: '', categories_tags: ['en:hams'] },
    3270190207924: { product_name_fr: 'Comté', brands: '', quantity: '', categories_tags: ['en:cheeses'] }
  };
  globalThis.fetch = async (url) => {
    const code = Object.keys(OFF).find((c) => String(url).includes(c));
    return code ? { ok: true, status: 200, json: async () => ({ status: 1, product: OFF[code] }) } : { ok: false, status: 404, json: async () => ({ status: 0 }) };
  };
  const submit = (selector) => $(selector).dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  const scan = async (digits) => {
    await type('.scan-manual input', digits);
    submit('.scan-manual');
    await tick(60);
  };
  await tick(80);

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="scan"]'), 450);
  await scan('3017620422003');
  await scan('3228021170015');
  await click('.scan-done', 400);
  const line = (name) => [...sheet().querySelectorAll('.batch-line')].find((l) => l.querySelector('input').value.includes(name));
  log(line('Champignons').querySelector('output').textContent === '2 barquettes', `Rafale, mesure lue sur la fiche du produit : « ${line('Champignons').querySelector('output').textContent} »`);
  log(line('Jambon').querySelector('output').textContent === '1 tranche', `Rafale, mesure retenue : « ${line('Jambon').querySelector('output').textContent} »`);
  await click(sheet().querySelector('#batch-confirm [data-action="confirm"]'), 400);
  log(product('Jambon blanc')?.measure === 'tranche' && product('Champignons de Paris')?.quantity === '250 g', 'Mesures enregistrées avec les produits scannés');

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="scan"]'), 450);
  await scan('3270190207924');
  await click('.scan-done', 120);
  log(sheet().querySelector('[data-action="add-to-same"]').textContent.includes('1 tranche'), `Même produit : « ${sheet().querySelector('[data-action="add-to-same"]').textContent} », dans la mesure de celui du stock`);
  await click(sheet().querySelector('[data-action="add-to-same"]'), 350);
  log(product('Comté').count === 5 && $('#toast').textContent.includes('5 tranches'), `Ajouté : « ${$('#toast').textContent.trim()} »`);

  await click($$('.product-main').find((b) => b.textContent.includes('Coriandre')), 400);
  const units = () => [...sheet().querySelectorAll('.unit-field [data-action="set-unit"]')].filter((b) => !b.hidden).map((b) => b.dataset.unit).join('|');
  log(units() === 'g|kg|cl|L', 'Une contenance déjà notée en cl garde son unité affichée');
  await click(sheet().querySelector('[data-action="close"]'), 400);

  await click('[data-action="add-menu"]');
  await click(sheet().querySelector('[data-action="manual"]'), 400);
  const select = () => sheet().querySelector('.measure-select');
  select().value = 'bocal';
  select().dispatchEvent(new w.Event('change', { bubbles: true }));
  await tick();
  await type(sheet().querySelector('[name="name"]'), 'Persil', 'change');
  log(select().value === 'bocal', 'Mesure choisie à la main : gardée quand le nom change');
  await click(sheet().querySelector('[data-action="close"]'), 400);

  await click('.tab[data-tab="courses"]');
  const add = async (text) => {
    await type('#new-item', text);
    submit('#add-item');
    await tick(50);
  };
  const pill = (name) => $$('.shop-item').find((r) => r.textContent.includes(name))?.querySelector('.qty-pill')?.textContent;
  await add('2 jambon blanc');
  log(pill('Jambon blanc') === '2 tranches', `Courses, mesure retenue : « ${pill('Jambon blanc')} »`);
  await add('2 paquets de jambon blanc');
  await add('jambon blanc');
  log(pill('Jambon blanc') === '2 paquets' && $('#toast').textContent.includes('Déjà'), `Retapé sans nombre : le nombre et la mesure restent (« ${pill('Jambon blanc')} », « ${$('#toast').textContent.trim()} »)`);
  log(pill('Jambon blanc') === '2 paquets' && docs('courses').filter((c) => c.name.toLowerCase() === 'jambon blanc').length === 1, `Même article, autre mesure tapée : « ${pill('Jambon blanc')} »`);
  log(docs('historique').at(-1).details[0] === 'Quantité : 2 tranches → 2 paquets', `Historique : « ${docs('historique').at(-1).details[0]} »`);
  await add('3 tranches de mimolette');
  log(pill('Mimolette') === '3 tranches', `Mesure tapée : « ${pill('Mimolette')} »`);
  await add('1 tranche de pastrami');
  log(pill('Pastrami') === '1 tranche', `Mesure tapée avec 1 : « ${pill('Pastrami')} »`);

  const open = (name) => click($$('.shop-text').find((b) => b.textContent.includes(name)), 400);
  const picker = () => sheet().querySelector('[name="measure"]');
  await add('persil');
  const logged = docs('historique').length;
  await open('Persil');
  picker().value = 'sachet';
  picker().dispatchEvent(new w.Event('change', { bubbles: true }));
  await click(sheet().querySelector('[data-action="save"]'), 400);
  log(docs('courses').find((c) => c.name === 'Persil').measure === 'sachet' && docs('historique').length === logged, 'Mesure changée sans nombre : enregistrée, sans ligne vide dans l\'historique');
  const zorglub = () => globalThis.__db.docs.get(F + 'courses/salt');
  await open('Zorglub');
  await click(sheet().querySelector('[data-action="set-qty"][data-value="3"]'));
  await click(sheet().querySelector('[data-action="save"]'), 400);
  log(zorglub().quantity === '3' && zorglub().lang === 'en' && docs('historique').at(-1).details[0] === 'Quantité : — → 3', `Nombre ajouté : « ${docs('historique').at(-1).details[0]} », langue du nom inchangée`);
  await open('Zorglub');
  await type(sheet().querySelector('[name="name"]'), 'Zorglubs');
  await click(sheet().querySelector('[data-action="save"]'), 400);
  log(zorglub().name === 'Zorglubs' && zorglub().lang === 'fr', 'Nom retapé : langue de cet iPhone');
  await add('radis');
  await open('Radis');
  await type(sheet().querySelector('[name="name"]'), 'Pommes');
  log(picker().value === 'unite', `Nom changé dans la fiche de l'article : la mesure affichée suit (${picker().value})`);
  await click(sheet().querySelector('[data-action="close"]'), 400);

  await click('.tab[data-tab="frigo"]');
  await click($$('.product-main').find((b) => b.textContent.includes('Champignons')), 400);
  await click(sheet().querySelector('[data-action="to-shopping"]'));
  const again = docs('courses').find((c) => c.name.startsWith('Champignons'));
  log(again?.name === 'Champignons de Paris (250 g)' && again.quantity === '2', `Racheter 2 barquettes de 250 g : « ${again?.name} », nombre ${again?.quantity}`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
