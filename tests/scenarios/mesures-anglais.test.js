import { test, expect } from 'vitest';
import { createPhone } from '../helpers/phone.js';

test('Mesures dans une autre langue : stock, choix, courses', async () => {
  const log = (ok, msg) => expect.soft(Boolean(ok), msg).toBe(true);
  const CODE = 'MESURES-EN';
  const F = `foyers/${CODE}/`;
  const prod = (name, extra) => ({ name, expiry: '', category: 'legumes', categoryVersion: 2, quantity: '', count: 1, location: 'frigo', dateKind: 'aucune', frozenAt: '', barcode: '', addedBy: 'Kevin', lang: 'fr', createdAt: 1, ...extra });
  globalThis.__db = { docs: new Map([
    [`foyers/${CODE}`, { createdBy: 'Kevin' }],
    [F + 'produits/persil', prod('Persil', { count: 2 })],
    [F + 'produits/ail', prod('Ail', { location: 'fruits' })]
  ]), listeners: new Set(), writes: 0, network: [] };
  const settings = { userName: 'Kevin', alertDays: 2, language: 'en', householdCode: CODE, firebaseConfig: { apiKey: 'k', projectId: 'p', appId: 'a' }, onboardingDone: true, installHintDismissed: true };
  const P = await createPhone('mesures-en', { standalone: true, storage: { 'frigo.settings.v1': JSON.stringify(settings) } });
  const { $, $$, click, type, tick, w } = P;
  const row = (name) => $$('.product').find((r) => r.querySelector('.product-name').textContent === name);
  await tick(80);
  log(row('Parsley')?.querySelector('.product-meta').textContent.startsWith('2 bunches'), `Stock : « ${row('Parsley')?.querySelector('.product-meta').textContent} »`);
  await click(row('Garlic').querySelector('[data-action="edit"]'), 400);
  const select = $$('.sheet').at(-1).querySelector('select[name="measure"]');
  log(select.selectedOptions[0].textContent === 'head' && select.getAttribute('aria-label') === 'Measure', `Fiche : « ${select.selectedOptions[0].textContent} », libellé « ${select.getAttribute('aria-label')} »`);
  await click($$('.sheet').at(-1).querySelector('[data-action="close"]'), 400);
  await click('.tab[data-tab="courses"]');
  await type('#new-item', '3 bunches of parsley');
  $('#add-item').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await tick(50);
  const added = [...globalThis.__db.docs.entries()].find(([k]) => k.startsWith(`${F}courses/`))?.[1];
  log(added?.quantity === '3' && $('.qty-pill')?.textContent === '3 bunches', `Courses : « ${added?.name} », « ${$('.qty-pill')?.textContent} »`);
  log(!P.errors.length, `Aucune erreur JS ${P.errors.join(' ')}`);
});
