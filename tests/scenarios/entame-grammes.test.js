// Scénario : entamer un produit dont on connaît le poids (curseur « il en reste » en grammes), choisir où le garder
// une fois ouvert (frigo ou placard, chacun avec sa date), le changer de place ensuite (la date suit), et un sachet de
// pommes de terre dont on prend une partie (le reste est entier : ni frigo, ni date raccourcie).
import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';
import { iso } from '../helpers/dates.js';

test('Entamer en grammes, au frigo ou au placard', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'GRAMM-ESTOK';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: iso(200), category: 'condiments', categoryVersion: 2, quantity: '', count: 1, location: 'placard', dateKind: 'ddm', frozenAt: '', barcode: '', addedBy: 'Kevin', createdAt: 1, image: '', imageUrl: '', ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/sauce', prod('Sauce tomate basilic', { quantity: '400 g', unitPrice: 2 })],
    [F + 'produits/pdt', prod('Pommes de terre', { category: 'legumes', quantity: '1 kg', location: 'fruits', dateKind: 'estimee', expiry: iso(30), unitPrice: 1.5 })],
    [F + 'produits/ketchup', prod('Ketchup', {})],
    [F + 'produits/soja', prod('Sauce soja', {})]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('entame-grammes', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick } = P;
  const sheet = () => $$('.sheet').at(-1);
  const docs = (sub) => [...globalThis.__db.docs.entries()].filter(([k]) => k.startsWith(F + sub + '/')).map(([k, v]) => ({ id: k.split('/').pop(), ...v }));
  const one = (name) => docs('produits').find((d) => d.name === name);
  const history = () => docs('historique').sort((a, b) => a.clientAt - b.clientAt).at(-1);
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  const openFiche = (name) => click(row(name).querySelector('.product-main'), 400);
  const place = (value) => sheet().querySelector(`[data-action="opening-place"][data-value="${value}"]`);
  const slider = () => sheet().querySelector('[name="rest-amount"]');
  const saveButton = () => sheet().querySelector('[data-action="set-rest-amount"]');
  await tick(80);

  console.log('\n— Sauce tomate de 400 g : curseur et rangement —');
  await openFiche('Sauce tomate basilic');
  log(place('frigo')?.getAttribute('aria-pressed') === 'true' && place('placard')?.getAttribute('aria-pressed') === 'false', 'Une fois ouverte : le frigo est proposé');
  log(!sheet().querySelector('[data-action="set-remaining"]') && slider()?.max === '400' && slider().step === '25' && slider().min === '25', `Poids connu : curseur de 25 g à 400 g, par 25 g (${slider()?.min}–${slider()?.max}, pas ${slider()?.step})`);
  log(saveButton()?.disabled && saveButton().textContent.includes('Glissez'), 'Bouton inactif tant que le curseur n\'a pas bougé');
  log(!sheet().querySelector('.opening-warn'), 'Au frigo : pas d\'avertissement');
  await click(place('placard'), 60);
  log(place('placard').getAttribute('aria-pressed') === 'true' && sheet().querySelector('.opening-warn')?.textContent.includes('À garder au frais'), 'Au placard : « À garder au frais : à finir demain »');
  await click(place('frigo'), 60);
  await type(slider(), '250', 'input');
  log(sheet().querySelector('.rest-value').textContent === '≈ 250 g' && slider().getAttribute('aria-valuetext') === 'Il en reste ≈ 250 g', 'Le curseur affiche ce qui reste (VoiceOver aussi)');
  log(!saveButton().disabled && saveButton().textContent === 'Enregistrer : il en reste ≈ 250 g', `Bouton : « ${saveButton().textContent} »`);
  await click(saveButton(), 350);
  const sauce = () => one('Sauce tomate basilic');
  log(sauce().remaining === 0.625 && sauce().location === 'frigo' && sauce().expiry === iso(5) && sauce().dateKind === 'dlc' && sauce().openedAt === iso(0), `Sauce : reste 250 g, au frigo, à finir dans 5 jours (${JSON.stringify({ r: sauce().remaining, l: sauce().location, e: sauce().expiry })})`);
  log($('#toast').textContent.includes('Sauce tomate basilic : entamé, reste ≈ 250 g') && $('#toast').textContent.includes('rangé au frigo'), `Message : ${$('#toast').textContent}`);
  const meta = row('Sauce tomate basilic').querySelector('.product-meta');
  log(meta.textContent === 'Reste ≈ 250 g, au frigo' && meta.querySelector('.opened-gauge'), `Liste : « Reste ≈ 250 g » à côté de la jauge, sans « 400 g » en double (${meta.textContent})`);
  log(history().action === 'entame' && history().details.includes('reste ≈ 250 g'), `Historique : ${history().details}`);

  console.log('\n— Changée de place : la date suit —');
  await openFiche('Sauce tomate basilic');
  log(!place('frigo') && slider()?.max === '250' && /Entamé le .+, il en reste ≈ 250 g/.test(sheet().textContent), 'Déjà ouverte : plus de choix de rangement ; curseur jusqu\'à 250 g');
  await click(sheet().querySelector('[data-action="set-loc"][data-value="placard"]'), 60);
  await click(sheet().querySelector('[data-action="close"]'), 350);
  log(sauce().location === 'placard' && sauce().expiry === iso(1) && sauce().dateKind === 'ddm', `Rangée au placard : à finir demain (${sauce().expiry})`);
  await openFiche('Sauce tomate basilic');
  await click(sheet().querySelector('[data-action="set-loc"][data-value="frigo"]'), 60);
  await click(sheet().querySelector('[data-action="close"]'), 350);
  log(sauce().location === 'frigo' && sauce().expiry === iso(5), `Remise au frigo : 5 jours depuis l'ouverture (${sauce().expiry})`);

  console.log('\n— Sachet de pommes de terre de 1 kg —');
  await openFiche('Pommes de terre');
  log(!place('frigo') && slider()?.max === '1000' && slider().step === '50', 'Pas de choix de rangement ; curseur jusqu\'à 1 kg, par 50 g');
  await type(slider(), '700', 'input');
  await click(saveButton(), 350);
  const pdt = () => one('Pommes de terre');
  log(pdt().remaining === 0.7 && pdt().location === 'fruits' && pdt().expiry === iso(30) && pdt().dateKind === 'estimee', 'Il en reste 700 g, toujours avec les fruits et légumes, même date (le reste est entier)');
  log($('#toast').textContent.includes('Pommes de terre : entamé, reste ≈ 700 g') && !$('#toast').textContent.includes('à finir'), `Message : ${$('#toast').textContent}`);
  const parts = [...row('Pommes de terre').querySelectorAll('[data-action="swipe-rest"]')];
  log(parts.map((b) => b.textContent).join(' ') === '750 g 500 g 250 g' && parts[0].disabled && !parts[1].disabled, 'Glisser : « 750 g · 500 g · 250 g » (750 g dépassé)');

  console.log('\n— Ketchup : au placard s\'il le faut —');
  await openFiche('Ketchup');
  log(place('frigo')?.getAttribute('aria-pressed') === 'true' && place('frigo').textContent.includes(new Date(iso(180)).getDate()), 'Ketchup : frigo proposé (6 mois)');
  await click(place('placard'), 60);
  log(!sheet().querySelector('.opening-warn'), 'Au placard : pas d\'avertissement (il s\'y garde un mois)');
  await click([...sheet().querySelectorAll('[data-action="set-remaining"]')].find((b) => b.textContent === '½'), 350);
  log(one('Ketchup').location === 'placard' && one('Ketchup').expiry === iso(30) && one('Ketchup').remaining === 0.5, 'Ketchup entamé, gardé au placard : un mois');

  console.log('\n— Sauce soja : même durée partout —');
  await openFiche('Sauce soja');
  log(!place('frigo') && sheet().querySelector('[data-action="set-remaining"]'), 'Pas de choix de rangement quand la durée est la même');
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
